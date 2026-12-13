'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import Image from 'next/image'
import * as Dialog from '@radix-ui/react-dialog'
import { Clock, X, Loader2 } from 'lucide-react'
import { useCartStore } from '@/store/cartStore'
import { acceptUpsell, declineUpsell } from '@/lib/api'
import { getProductBySlug, getOffersForProduct } from '@/lib/products'
import {
  UPSELL_PRICE,
  UPSELL_OFFER_COUNTDOWN_SECONDS,
  clearPendingUpsell,
} from '@/lib/upsell'
import { trackPurchaseOnce } from '@/lib/tracking'
import { buildThankYouPath } from '@/lib/thankYouPath'
import { cn } from '@/lib/utils'

export default function UpsellModal() {
  const router = useRouter()
  const pathname = usePathname()
  const { isUpsellOpen, upsellProduct, closeUpsell } = useCartStore()

  const [secondsLeft, setSecondsLeft] = useState(UPSELL_OFFER_COUNTDOWN_SECONDS)
  const [isAccepting, setIsAccepting] = useState(false)
  const [isDeclining, setIsDeclining] = useState(false)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  // Reset and start countdown whenever modal opens
  useEffect(() => {
    if (!isUpsellOpen) {
      if (timerRef.current) clearInterval(timerRef.current)
      setSecondsLeft(UPSELL_OFFER_COUNTDOWN_SECONDS)
      return
    }

    setSecondsLeft(UPSELL_OFFER_COUNTDOWN_SECONDS)
    timerRef.current = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          clearInterval(timerRef.current!)
          handleDecline()
          return 0
        }
        return s - 1
      })
    }, 1000)

    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isUpsellOpen])

  // If the customer closes the tab during upsell, still notify backend (COD sync).
  useEffect(() => {
    if (!isUpsellOpen) return

    const beaconDecline = () => {
      try {
        const raw = sessionStorage.getItem('nasama_order')
        if (!raw) return
        const order = JSON.parse(raw) as { order_id?: string; upsell_item?: unknown }
        if (!order.order_id || order.upsell_item) return
        navigator.sendBeacon?.(
          `/api/orders/${order.order_id}/upsell/decline`,
          new Blob([], { type: 'application/json' }),
        )
      } catch {
        // Best-effort only — periodic backend sync catches stragglers.
      }
    }

    window.addEventListener('pagehide', beaconDecline)
    return () => window.removeEventListener('pagehide', beaconDecline)
  }, [isUpsellOpen])

  type StoredOrder = {
    order_id: string
    order_number: string
    event_id?: string
    subtotal?: number
    upsell_total?: number
    total: number
    customer_name?: string
    phone?: string
    items?: Array<{
      slug: string
      name_ar: string
      qty: number
      price: number
      image: string
    }>
    upsell_item?: {
      slug: string
      name_ar: string
      price: number
      image?: string
    } | null
    created_at?: string
  }

  const getOrderFromSession = (): StoredOrder | null => {
    try {
      const raw = sessionStorage.getItem('nasama_order')
      if (!raw) return null
      return JSON.parse(raw) as StoredOrder
    } catch {
      return null
    }
  }

  const navigateToThankYou = (orderNumber: string, orderTotal: number) => {
    const stored = getOrderFromSession()
    const thankYouPath = buildThankYouPath({
      orderNumber,
      total: orderTotal,
      name: stored?.customer_name,
      phone: stored?.phone,
    })
    if (pathname === '/thank-you') return
    router.push(thankYouPath)
  }

  const fireFinalPurchase = (order: StoredOrder) => {
    const contentIds = [
      ...(order.items?.map((item) => item.slug) ?? []),
      ...(order.upsell_item?.slug ? [order.upsell_item.slug] : []),
    ]
    trackPurchaseOnce({
      value: order.total,
      content_ids: contentIds,
      contents: [
        ...(order.items ?? []).map((item) => ({
          content_id: item.slug,
          content_name: item.name_ar,
          content_type: 'product',
          quantity: item.qty || 1,
          price: item.price,
        })),
        ...(order.upsell_item?.slug
          ? [
              {
                content_id: order.upsell_item.slug,
                content_name: order.upsell_item.name_ar,
                content_type: 'product',
                quantity: 1,
                price: order.upsell_item.price,
              },
            ]
          : []),
      ],
      // Use the event_id sent to the backend (stored in nasama_order by order forms).
      // This matches the CAPI event_id so Meta can deduplicate browser + server events.
      event_id: order.event_id ?? order.order_id,
      order_id: order.order_id,
      phone: order.phone,
    })
  }

  const finishUpsell = async (orderNumber: string, orderTotal: number) => {
    const order = getOrderFromSession()
    if (order) {
      fireFinalPurchase({ ...order, total: orderTotal })
    }
    clearPendingUpsell()
    closeUpsell()
    navigateToThankYou(orderNumber, orderTotal)
  }

  const notifyUpsellDeclined = async (orderId: string) => {
    try {
      await declineUpsell(orderId)
    } catch {
      // Still continue to thank-you even if COD sync fails.
    }
  }

  const handleAccept = async () => {
    if (isAccepting || !upsellProduct) return
    if (timerRef.current) clearInterval(timerRef.current)
    setIsAccepting(true)

    const order = getOrderFromSession()

    try {
      if (order) {
        await acceptUpsell(order.order_id, {
          product_slug: upsellProduct.product_slug,
          quantity: 1,
          event_id: order.event_id,
        })

        const upsellProductData = getProductBySlug(upsellProduct.product_slug)
        const thisUpsellPrice = upsellProduct.price ?? UPSELL_PRICE
        const newTotal = order.total + thisUpsellPrice
        sessionStorage.setItem(
          'nasama_order',
          JSON.stringify({
            ...order,
            upsell_total: (order.upsell_total ?? 0) + thisUpsellPrice,
            total: newTotal,
            upsell_item: {
              slug: upsellProduct.product_slug,
              name_ar: upsellProduct.name_ar,
              price: thisUpsellPrice,
              image: upsellProduct.image ?? upsellProductData?.image,
            },
          }),
        )

        finishUpsell(order.order_number, newTotal)
      } else {
        clearPendingUpsell()
        closeUpsell()
        router.push('/thank-you')
      }
    } catch {
      if (order) {
        finishUpsell(order.order_number, order.total)
      } else {
        clearPendingUpsell()
        closeUpsell()
        router.push('/thank-you')
      }
    } finally {
      setIsAccepting(false)
    }
  }

  const handleDecline = () => {
    if (isDeclining || isAccepting) return
    if (timerRef.current) clearInterval(timerRef.current)
    setIsDeclining(true)

    const order = getOrderFromSession()

    void (async () => {
      if (order) {
        await notifyUpsellDeclined(order.order_id)
        finishUpsell(order.order_number, order.total)
      } else {
        clearPendingUpsell()
        closeUpsell()
        router.push('/thank-you')
      }
      setIsDeclining(false)
    })()
  }

  const progressPct = (secondsLeft / UPSELL_OFFER_COUNTDOWN_SECONDS) * 100
  const upsellImage = upsellProduct?.image
    ?? (upsellProduct ? getProductBySlug(upsellProduct.product_slug)?.image : undefined)
  const upsellPrice = upsellProduct?.price ?? UPSELL_PRICE
  const upsellRegularPrice = upsellProduct?.regular_price
    ?? (upsellProduct ? getOffersForProduct(upsellProduct.product_slug)[0]?.price ?? 169 : 169)
  const upsellSavings = Math.max(upsellRegularPrice - upsellPrice, 0)

  return (
    <Dialog.Root
      open={isUpsellOpen}
      onOpenChange={(open) => {
        if (!open) handleDecline()
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm animate-fade-in" />
        <Dialog.Content
          className="fixed left-1/2 top-1/2 z-50 w-[92vw] max-w-sm -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-2xl bg-ivory shadow-2xl outline-none"
          dir="rtl"
          aria-describedby="upsell-description"
          onEscapeKeyDown={(e) => e.preventDefault()}
          onPointerDownOutside={(e) => e.preventDefault()}
        >
          <Dialog.Title className="sr-only">عرض خاص</Dialog.Title>
          <Dialog.Description id="upsell-description" className="sr-only">
            عرض خاص بعد الطلب — فرصة لإضافة منتج بسعر مخفض
          </Dialog.Description>

          {/* Countdown progress bar */}
          <div className="h-1 w-full bg-sage/30">
            <div
              className="h-full bg-gold transition-all duration-1000 ease-linear"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          {/* Header — compact */}
          <div className="bg-gradient-teal px-4 py-2.5 text-center text-white">
            <div className="flex items-center justify-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-gold" />
              <span className="text-xs font-bold text-gold">
                عرض ينتهي خلال {secondsLeft} ثانية
              </span>
            </div>
            <h2 className="mt-0.5 text-sm font-extrabold">🎁 أضفه الآن قبل انتهاء الطلب!</h2>
          </div>

          {/* Product offer — centered image, info below */}
          <div className="p-4">
            <div className="mb-3 overflow-hidden rounded-xl bg-white shadow-sm">
              {/* Square centered image */}
              {upsellImage && (
                <div className="relative mx-auto aspect-square w-full overflow-hidden">
                  <Image
                    src={upsellImage}
                    alt={upsellProduct?.name_ar ?? 'منتج إضافي'}
                    fill
                    className="object-cover object-center"
                    sizes="(max-width: 384px) 92vw, 384px"
                  />
                </div>
              )}
              {/* Info below image */}
              <div className="px-4 pb-4 pt-3 text-center">
                <p className="text-sm font-bold leading-snug text-charcoal line-clamp-3">
                  {upsellProduct?.name_ar ?? 'ودّع ريحة الفم والجسم المزعجة'}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-charcoal/50">
                  {upsellProduct?.offer_text ?? 'عرض خاص لعملاء نَفَس فقط'}
                </p>
                <div className="mt-2 flex items-center justify-center gap-2">
                  <span className="text-xl font-extrabold text-teal">{upsellPrice} ر.س</span>
                  <span className="text-xs text-charcoal/40 line-through">{upsellRegularPrice} ر.س</span>
                  {upsellSavings > 0 && (
                    <span className="rounded-full bg-gold/20 px-2 py-0.5 text-[10px] font-extrabold text-gold-dark">
                      وفّر {upsellSavings} ر.س
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Accept button — branded teal gradient */}
            <button
              onClick={handleAccept}
              disabled={isAccepting || isDeclining}
              className={cn(
                'relative flex w-full items-center justify-center gap-2 overflow-hidden rounded-2xl py-4 text-sm font-extrabold text-white shadow-lg transition-all duration-200 active:scale-[0.97]',
                isAccepting || isDeclining
                  ? 'cursor-not-allowed bg-charcoal/30'
                  : 'bg-gradient-teal shadow-teal/40 hover:brightness-110',
              )}
            >
              {/* shimmer effect */}
              {!isAccepting && !isDeclining && (
                <span className="pointer-events-none absolute inset-0 -translate-x-full animate-[shimmer_2s_infinite] bg-gradient-to-r from-transparent via-white/15 to-transparent" />
              )}
              {isAccepting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  جاري الإضافة...
                </>
              ) : (
                <span className="flex items-center gap-2">
                  <span className="text-base">🛒</span>
                  أضفه الآن بـ {upsellPrice} ريال فقط
                </span>
              )}
            </button>

            {/* Decline button — branded gold outline */}
            <button
              onClick={handleDecline}
              disabled={isAccepting || isDeclining}
              className={cn(
                'mt-2 flex w-full items-center justify-center gap-2 rounded-2xl border-2 py-3 text-sm font-bold transition-all duration-200 active:scale-[0.97]',
                isAccepting || isDeclining
                  ? 'cursor-not-allowed border-charcoal/20 text-charcoal/30'
                  : 'border-gold/60 text-gold-dark hover:border-gold hover:bg-gold/5',
              )}
            >
              {isDeclining ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <X className="h-4 w-4" />
              )}
              لا شكراً، سأكمل الطلب بدونه
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
