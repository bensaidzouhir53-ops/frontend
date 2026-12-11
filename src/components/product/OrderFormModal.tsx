'use client'

import { useEffect, useRef, useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  AlertCircle,
  Banknote,
  BadgeCheck,
  Loader2,
  Phone,
  ShieldCheck,
  Truck,
  UserRound,
  X,
} from 'lucide-react'
import type { Offer, Product } from '@/types'
import { useCartStore } from '@/store/cartStore'
import { createOrder } from '@/lib/api'
import { storePendingUpsell, CIGARETTE_FILTER_UPSELL } from '@/lib/upsell'
import {
  captureAttribution,
  generateEventId,
  trackAddToCart,
  trackInitiateCheckoutOnce,
  trackPurchaseOnce,
} from '@/lib/tracking'
import {
  checkoutSchema,
  isWhitelistedPhone,
  normalizeSaudiPhone,
  type CheckoutFormData,
} from '@/lib/validation'
import { cn } from '@/lib/utils'

const CHECKOUT_EVENT_ID_KEY = 'nasama_checkout_event_id'

interface OrderFormModalProps {
  open: boolean
  onClose: () => void
  product: Product
  offer: Offer
}

export default function OrderFormModal({
  open,
  onClose,
  product,
  offer,
}: OrderFormModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)
  const submitLockRef = useRef(false)
  const openUpsell = useCartStore((state) => state.openUpsell)

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<CheckoutFormData>({
    resolver: zodResolver(checkoutSchema),
    mode: 'onChange',
  })

  // Fire InitiateCheckout when modal opens
  useEffect(() => {
    if (!open) return
    const sessionKey = `nasama_ic_${product.slug}`
    const eventId = generateEventId()
    trackInitiateCheckoutOnce({
      value: offer.price,
      content_ids: [product.slug],
      event_id: eventId,
      session_key: sessionKey,
    })
  }, [open, offer.price, product.slug])

  const handleClose = () => {
    if (isSubmitting) return
    onClose()
    reset()
    setServerError(null)
  }

  const offerTitle = offer.cardTitle ?? offer.qtyLabel ?? `${offer.qty} قطع`
  const priceFormatted = offer.price.toLocaleString('en-US')

  const onSubmit = async (data: CheckoutFormData) => {
    if (submitLockRef.current || isSubmitting) return
    submitLockRef.current = true
    setIsSubmitting(true)
    setServerError(null)

    if (!isWhitelistedPhone(data.phone) && !normalizeSaudiPhone(data.phone)) {
      setServerError('رقم الجوال يجب أن يكون 10 أرقام ويبدأ بـ 05 أو +966 (مثال: 0512345678)')
      submitLockRef.current = false
      setIsSubmitting(false)
      return
    }

    const normalizedPhone = isWhitelistedPhone(data.phone)
      ? data.phone.trim()
      : (normalizeSaudiPhone(data.phone) as string)

    const eventId = generateEventId()
    try {
      sessionStorage.setItem(CHECKOUT_EVENT_ID_KEY, eventId)
    } catch {
      // ignore
    }

    trackAddToCart({
      value: offer.price,
      content_ids: [product.slug],
      event_id: generateEventId(),
    })

    const attribution = captureAttribution()

    try {
      const response = await createOrder({
        customer_name: data.name,
        phone: normalizedPhone,
        items: [{ product_slug: product.slug, quantity: offer.qty }],
        landing_page: attribution.landing_page,
        utm: attribution.utm
          ? {
              source: attribution.utm.source,
              medium: attribution.utm.medium,
              campaign: attribution.utm.campaign,
              content: attribution.utm.content,
              term: attribution.utm.term,
            }
          : undefined,
        click_ids: {
          fbclid: attribution.fbclid ?? '',
          ttclid: attribution.ttclid ?? '',
          sc_click_id: attribution.sc_click_id ?? '',
        },
        cookies: {
          _fbp: attribution._fbp ?? '',
          _fbc: attribution._fbc ?? '',
          _ttp: attribution._ttp ?? '',
          _scid: attribution._scid ?? '',
        },
        event_id: eventId,
        user_agent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
      })

      const purchaseId = response.order_id || eventId
      trackPurchaseOnce({
        value: response.total ?? offer.price,
        currency: 'SAR',
        content_ids: [product.slug],
        content_type: 'product',
        contents: [
          {
            content_id: product.slug,
            content_name: product.nameAr,
            content_type: 'product',
            quantity: offer.qty,
            price: offer.price,
          },
        ],
        order_id: purchaseId,
        // eventId was sent to the backend as body.event_id; CAPI fires with that same UUID.
        // Using it here lets Meta deduplicate the browser + CAPI events into one Purchase.
        event_id: eventId,
        phone: normalizedPhone,
      })

      reset()
      sessionStorage.setItem(
        'nasama_order',
        JSON.stringify({
          order_id: response.order_id,
          order_number: response.order_number,
          event_id: eventId,
          subtotal: response.subtotal ?? offer.price,
          upsell_total: 0,
          total: response.total,
          customer_name: data.name,
          phone: normalizedPhone,
          items: [
            {
              slug: product.slug,
              name_ar: product.nameAr,
              qty: offer.qty,
              price: offer.price,
              image: product.image,
            },
          ],
          upsell_item: null,
          created_at: new Date().toISOString(),
        }),
      )
      storePendingUpsell(CIGARETTE_FILTER_UPSELL)
      // Close order form immediately, then show upsell after 15 seconds on this page.
      // UpsellModal navigates to thank-you after accept/decline.
      onClose()
      setTimeout(() => {
        openUpsell(CIGARETTE_FILTER_UPSELL)
      }, 15_000)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'حدث خطأ، يرجى المحاولة مجدداً'
      setServerError(message)
      submitLockRef.current = false
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && handleClose()}>
      <Dialog.Portal>
        {/* Backdrop */}
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm animate-fade-in" />

        {/* Sheet — bottom on mobile, centered on tablet+ */}
        <Dialog.Content
          className={cn(
            'fixed z-50 mx-auto w-full max-w-md outline-none',
            // mobile: bottom sheet
            'inset-x-0 bottom-0 max-h-[92dvh] overflow-y-auto rounded-t-[2rem]',
            // tablet+: centered dialog
            'sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2 sm:max-h-[95dvh] sm:rounded-[2rem]',
            // background
            'bg-gradient-to-b from-teal-dark via-apothecary-dark to-charcoal shadow-2xl shadow-black/60',
          )}
          dir="rtl"
          aria-describedby="order-modal-desc"
        >
          <Dialog.Title className="sr-only">إتمام الطلب</Dialog.Title>
          <Dialog.Description id="order-modal-desc" className="sr-only">
            أدخل اسمك ورقم جوالك لإتمام طلبك — الدفع عند الاستلام
          </Dialog.Description>

          {/* ── Drag handle (mobile) ── */}
          <div className="flex justify-center pt-3 pb-1 sm:hidden">
            <div className="h-1 w-10 rounded-full bg-white/25" />
          </div>

          {/* ── Sticky header ── */}
          <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-white/10 bg-teal-dark/90 px-5 py-4 backdrop-blur-md">
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold uppercase tracking-widest text-white/50">
                إتمام الطلب
              </p>
              <h2 className="truncate text-base font-extrabold leading-tight text-white">
                {offerTitle}
              </h2>
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <div className="text-left">
                <p className="text-[10px] font-bold text-white/50">المبلغ</p>
                <p className="text-xl font-extrabold tabular-nums leading-tight text-gold">
                  {priceFormatted}
                  <span className="ms-1 text-xs font-bold text-white/60">ريال</span>
                </p>
              </div>
              <Dialog.Close asChild>
                <button
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white/60 transition hover:bg-white/20 hover:text-white"
                  aria-label="إغلاق"
                  disabled={isSubmitting}
                >
                  <X className="h-4 w-4" />
                </button>
              </Dialog.Close>
            </div>
          </div>

          {/* ── Body ── */}
          <div className="px-5 pb-8 pt-5">
            {/* Trust chips */}
            <div className="mb-5 grid grid-cols-3 gap-2">
              {(
                [
                  { icon: Banknote, label: 'الدفع عند الاستلام' },
                  { icon: Truck, label: 'شحن مجاني' },
                  { icon: ShieldCheck, label: 'ضمان 30 يوم' },
                ] as const
              ).map(({ icon: Icon, label }) => (
                <div
                  key={label}
                  className="flex flex-col items-center rounded-2xl border border-white/10 bg-white/[0.06] px-2 py-3 text-center"
                >
                  <Icon className="mb-1.5 h-5 w-5 text-gold" />
                  <span className="text-[11px] font-bold leading-tight text-white/80">
                    {label}
                  </span>
                </div>
              ))}
            </div>

            {/* Form */}
            <form
              onSubmit={handleSubmit(onSubmit)}
              noValidate
              className="flex flex-col gap-4"
            >
              {/* Name field */}
              <div>
                <label
                  htmlFor="order-modal-name"
                  className="mb-2 flex items-center gap-1.5 text-sm font-extrabold text-white"
                >
                  <UserRound className="h-4 w-4 text-gold" />
                  الاسم الكريم
                  <span className="text-gold">*</span>
                </label>
                <input
                  id="order-modal-name"
                  type="text"
                  autoComplete="name"
                  enterKeyHint="next"
                  placeholder="أدخل اسمك الكريم"
                  /* text-[16px] prevents iOS auto-zoom on focus */
                  className={cn(
                    'w-full rounded-2xl border-2 bg-white/[0.08] px-4 py-4 text-[16px] leading-normal text-white placeholder-white/30 outline-none transition-colors',
                    errors.name
                      ? 'border-red-400 focus:border-red-400'
                      : 'border-white/20 focus:border-gold focus:bg-white/12',
                  )}
                  {...register('name')}
                />
                {errors.name && (
                  <p className="mt-1.5 flex items-center gap-1 text-xs text-red-300">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    {errors.name.message}
                  </p>
                )}
              </div>

              {/* Phone field */}
              <div>
                <label
                  htmlFor="order-modal-phone"
                  className="mb-2 flex items-center gap-1.5 text-sm font-extrabold text-white"
                >
                  <Phone className="h-4 w-4 text-gold" />
                  رقم الجوال
                  <span className="text-gold">*</span>
                </label>
                <input
                  id="order-modal-phone"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel"
                  enterKeyHint="done"
                  placeholder="05XXXXXXXX"
                  minLength={10}
                  maxLength={13}
                  dir="ltr"
                  /* text-[16px] prevents iOS auto-zoom on focus */
                  className={cn(
                    'w-full rounded-2xl border-2 bg-white/[0.08] px-4 py-4 text-[16px] leading-normal text-right text-white placeholder-white/30 outline-none transition-colors',
                    errors.phone
                      ? 'border-red-400 focus:border-red-400'
                      : 'border-white/20 focus:border-gold focus:bg-white/12',
                  )}
                  {...register('phone')}
                />
                <p className="mt-1.5 text-[11px] font-medium text-white/40">
                  10 أرقام — يبدأ بـ 05 أو +966
                </p>
                {errors.phone && (
                  <p className="mt-1 flex items-center gap-1 text-xs text-red-300">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    {errors.phone.message}
                  </p>
                )}
              </div>

              {/* Server error */}
              {serverError && (
                <div className="flex items-start gap-2 rounded-xl border border-red-400/30 bg-red-500/10 px-3 py-3">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-300" />
                  <p className="text-sm text-red-200">{serverError}</p>
                </div>
              )}

              {/* Reassurance note */}
              <p className="rounded-2xl border border-white/10 bg-white/[0.05] px-4 py-3 text-center text-[12px] font-bold leading-relaxed text-white/60">
                اسمك ورقمك فقط — ما تدفع الآن، المندوب يوصّل ثم تدفع كاش 💚
              </p>

              {/* ── THE OBVIOUS BUY BUTTON ── */}
              <button
                type="submit"
                disabled={isSubmitting}
                className={cn(
                  'relative mt-1 flex min-h-[64px] w-full items-center justify-center gap-3 overflow-hidden rounded-2xl px-5 text-[18px] font-extrabold tracking-wide shadow-2xl transition-all active:scale-[0.98]',
                  isSubmitting
                    ? 'cursor-not-allowed bg-white/20 text-white/50 shadow-none'
                    : [
                        'bg-gradient-to-b from-gold to-gold-dark text-charcoal',
                        'shadow-[0_12px_32px_rgba(215,168,92,0.5)]',
                        'hover:from-[#F0C97A] hover:to-gold',
                      ].join(' '),
                )}
              >
                {/* glow behind button when active */}
                {!isSubmitting && (
                  <span
                    className="pointer-events-none absolute inset-0 rounded-2xl bg-white/15 opacity-0 transition-opacity hover:opacity-100"
                    aria-hidden
                  />
                )}
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-6 w-6 animate-spin" />
                    <span>جاري تسجيل طلبك...</span>
                  </>
                ) : (
                  <>
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-teal-dark text-gold shadow-inner">
                      <BadgeCheck className="h-5 w-5" strokeWidth={2.25} />
                    </span>
                    <span className="text-right">
                      اطلب الآن — {priceFormatted} ريال
                      <span className="mt-0.5 block text-[12px] font-bold text-charcoal/65">
                        الدفع عند الاستلام
                      </span>
                    </span>
                  </>
                )}
              </button>

              <p className="text-center text-[11px] text-white/35">
                الدفع عند الاستلام · شحن مجاني · ضمان 30 يوم
              </p>
            </form>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
