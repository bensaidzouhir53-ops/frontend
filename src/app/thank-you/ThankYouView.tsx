'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Banknote,
  BellRing,
  ChevronDown,
  Copy,
  Headset,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  PhoneCall,
  Sparkles,
  Star,
  Sun,
  Truck,
  Volume2,
  type LucideIcon,
} from 'lucide-react'
import { getCatalogProducts, getOffersForProduct, getProductBySlug } from '@/lib/products'
import { MOLIEN_DROPS_REVIEWS } from '@/lib/productReviews'
import { WHATSAPP_PHONE_WA, buildWhatsAppUrl } from '@/lib/contact'
import { cn } from '@/lib/utils'
import { trackPurchaseOnce } from '@/lib/tracking'

type StoredOrderItem = {
  slug: string
  name_ar: string
  qty: number
  price: number
  image: string
}

type StoredUpsellItem = {
  slug: string
  name_ar: string
  price: number
  image?: string
}

type StoredOrder = {
  order_id: string
  order_number: string
  event_id?: string
  subtotal?: number
  upsell_total?: number
  total: number
  customer_name?: string
  phone?: string
  items?: StoredOrderItem[]
  upsell_item?: StoredUpsellItem | null
  created_at?: string
}

interface ThankYouViewProps {
  fallbackOrderNumber: string
  fallbackTotal: number | null
  fallbackName: string
  fallbackPhone: string
}

const CALL_START_HOUR = 9
const CALL_END_HOUR = 21
const CALL_WINDOW_SECONDS = 10 * 60
const CALL_ANCHOR_KEY = 'nasama_call_anchor'

type ClockPart = { value: string; label: string }
type DayPart = 'open' | 'early' | 'night'
type CallPhase =
  | { phase: 'countdown'; seconds: number }
  | { phase: 'calling' }
  | { phase: 'closed'; when: 'early' | 'night' }

function displayPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '')
  let local = digits
  if (digits.startsWith('966') && digits.length >= 12) local = `0${digits.slice(3)}`
  else if (digits.startsWith('5') && digits.length === 9) local = `0${digits}`
  if (local.length === 10 && local.startsWith('05')) {
    return `${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6)}`
  }
  return phone.trim()
}

function formatSar(value: number): string {
  return new Intl.NumberFormat('ar-SA', {
    style: 'decimal',
    maximumFractionDigits: 0,
  }).format(Math.round(value || 0))
}

function pad(value: number) {
  return String(value).padStart(2, '0')
}

function riyadhParts(date: Date) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Riyadh',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  })
    .formatToParts(date)
    .reduce<Record<string, string>>((acc, part) => {
      if (part.type !== 'literal') acc[part.type] = part.value
      return acc
    }, {})
  return {
    hour: Number(parts.hour),
    minute: Number(parts.minute),
    second: Number(parts.second),
  }
}

function dayPart(date: Date): DayPart {
  const { hour, minute } = riyadhParts(date)
  const minutes = hour * 60 + minute
  if (minutes >= CALL_START_HOUR * 60 && minutes < CALL_END_HOUR * 60) return 'open'
  if (hour < CALL_START_HOUR) return 'early'
  return 'night'
}

function clockParts(totalSeconds: number): ClockPart[] {
  const safe = Math.max(0, totalSeconds)
  const minutes = Math.floor(safe / 60)
  const seconds = safe % 60
  return [
    { value: pad(minutes), label: 'دقيقة' },
    { value: pad(seconds), label: 'ثانية' },
  ]
}

function resolveAnchor(now: Date) {
  if (dayPart(now) !== 'open') return now.getTime()
  try {
    const saved = sessionStorage.getItem(CALL_ANCHOR_KEY)
    const savedMs = saved ? Number(saved) : NaN
    if (!Number.isNaN(savedMs)) {
      const age = now.getTime() - savedMs
      if (age >= 0 && age < CALL_WINDOW_SECONDS * 1000) return savedMs
    }
    const stamp = now.getTime()
    sessionStorage.setItem(CALL_ANCHOR_KEY, String(stamp))
    return stamp
  } catch {
    return now.getTime()
  }
}

function getCallPhase(now: Date, anchorMs: number): CallPhase {
  const when = dayPart(now)
  if (when !== 'open') return { phase: 'closed', when }
  const remain = Math.ceil((anchorMs + CALL_WINDOW_SECONDS * 1000 - now.getTime()) / 1000)
  if (remain > 0) return { phase: 'countdown', seconds: remain }
  return { phase: 'calling' }
}

function itemTitle(slug: string, fallback: string) {
  const card = getProductBySlug(slug)?.cardTitleAr
  if (card) return card
  const cut = fallback.split(/[؟?]/)[0]?.trim()
  return cut || fallback
}

function fromPrice(slug: string) {
  const offers = getOffersForProduct(slug)
  return Math.min(...offers.map((offer) => offer.price))
}

export default function ThankYouView({
  fallbackOrderNumber,
  fallbackTotal,
  fallbackName,
  fallbackPhone,
}: ThankYouViewProps) {
  const [order, setOrder] = useState<StoredOrder | null>(null)
  const [copiedField, setCopiedField] = useState<string | null>(null)
  const [now, setNow] = useState<Date | null>(null)
  const [anchor, setAnchor] = useState<number | null>(null)
  const tiktokPurchaseFired = useRef(false)

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem('nasama_order')
      if (raw) setOrder(JSON.parse(raw) as StoredOrder)
    } catch {
      setOrder(null)
    }
  }, [])

  useEffect(() => {
    if (tiktokPurchaseFired.current) return
    try {
      const raw = sessionStorage.getItem('nasama_order')
      if (!raw) return
      const parsed = JSON.parse(raw) as StoredOrder
      if (!parsed.order_id) return
      const contents = [
        ...(parsed.items ?? []).map((item) => ({
          content_id: item.slug,
          content_name: item.name_ar,
          content_type: 'product',
          quantity: item.qty || 1,
          price: item.price,
        })),
        ...(parsed.upsell_item?.slug
          ? [
              {
                content_id: parsed.upsell_item.slug,
                content_name: parsed.upsell_item.name_ar,
                content_type: 'product',
                quantity: 1,
                price: parsed.upsell_item.price,
              },
            ]
          : []),
      ]
      const fired = trackPurchaseOnce({
        value: parsed.total ?? fallbackTotal ?? 0,
        content_ids: contents.map((item) => item.content_id),
        contents,
        event_id: parsed.order_id,
        order_id: parsed.order_id,
        phone: parsed.phone,
      })
      if (fired) tiktokPurchaseFired.current = true
    } catch {
      // Purchase may already have fired from checkout.
    }
  }, [fallbackTotal])

  useEffect(() => {
    const current = new Date()
    setNow(current)
    setAnchor(resolveAnchor(current))
    const id = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(id)
  }, [])

  const orderNumber = order?.order_number || fallbackOrderNumber
  const orderTotal = order?.total ?? fallbackTotal ?? 0
  const subtotal = order?.subtotal ?? orderTotal
  const upsellTotal = order?.upsell_total ?? 0
  const customerFirstName = useMemo(() => {
    const name = (order?.customer_name || fallbackName || '').trim()
    if (!name) return ''
    return name.split(/\s+/)[0]
  }, [order?.customer_name, fallbackName])
  const phone = order?.phone || fallbackPhone || ''

  const phase = useMemo(() => {
    if (!now || anchor === null) return null
    return getCallPhase(now, anchor)
  }, [now, anchor])

  const itemsForDisplay = order?.items ?? []
  const cartSlugs = useMemo(() => {
    const set = new Set<string>()
    itemsForDisplay.forEach((item) => set.add(item.slug))
    if (order?.upsell_item?.slug) set.add(order.upsell_item.slug)
    return set
  }, [itemsForDisplay, order?.upsell_item])
  const suggestions = useMemo(
    () => getCatalogProducts().filter((product) => !cartSlugs.has(product.slug)).slice(0, 3),
    [cartSlugs],
  )
  const shownPhone = phone ? displayPhone(phone) : ''
  const whatsappCorrectLink = useMemo(() => {
    const lines = ['السلام عليكم']
    lines.push(orderNumber ? `رقم طلبي: ${orderNumber}` : 'عندي طلب وأبي أصحّح رقم الجوال')
    if (shownPhone) lines.push(`الرقم المسجّل: ${shownPhone}`)
    lines.push('الرقم الصحيح:')
    return buildWhatsAppUrl(lines.join('\n'))
  }, [orderNumber, shownPhone])

  function copy(value: string, field: string) {
    if (!value || typeof navigator === 'undefined' || !navigator.clipboard) return
    void navigator.clipboard.writeText(value).then(() => {
      setCopiedField(field)
      setTimeout(() => setCopiedField(null), 1800)
    })
  }

  const callCopy = getCallCopy(phase, customerFirstName, shownPhone)
  const parts = clockParts(phase?.phase === 'countdown' ? phase.seconds : CALL_WINDOW_SECONDS)

  return (
    <div className="min-h-screen bg-teal-dark pb-24 text-white" dir="rtl">
      <section className="mx-auto w-full max-w-lg px-4 pb-8 pt-5 sm:pt-8">
        <div className="mb-4 flex items-start gap-3 rounded-2xl border border-[#E6C36A] bg-[#F6E3B0] px-3.5 py-3 text-charcoal shadow-[0_10px_30px_rgba(0,0,0,0.18)]">
          <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-dark text-[#F6E3B0]">
            <BellRing className="h-4 w-4" strokeWidth={2.4} />
          </span>
          <p className="text-[14px] font-extrabold leading-snug">{callCopy.banner}</p>
        </div>

        <div className="mb-5 flex flex-col items-center text-center">
          <GoldMark icon={phase?.phase === 'closed' ? Sun : PhoneCall} />
          <p className="mt-3 text-sm font-extrabold text-[#F6E3B0]">{callCopy.heroKicker}</p>
          <h1 className="mt-1 max-w-sm text-[1.85rem] font-extrabold leading-tight text-white sm:text-4xl">
            {callCopy.heroTitle}
          </h1>
          <p className="mt-2 max-w-sm text-[15px] font-extrabold leading-snug text-white/90">{callCopy.heroSub}</p>
        </div>

        <div className="rounded-[1.4rem] border-2 border-[#E6C36A] bg-gradient-to-b from-[#FFFCF3] via-[#F8E7C2] to-[#E7C56A] p-3.5 text-charcoal shadow-[0_18px_40px_rgba(0,0,0,0.28)] sm:p-5">
          <p className="text-center text-[15px] font-extrabold leading-snug">{callCopy.cardLead}</p>

          {phase?.phase === 'closed' ? (
            <div className="mt-3 rounded-2xl bg-teal-dark px-3 py-5 text-center text-white">
              <p className="text-[12px] font-extrabold text-[#F6E3B0]">موعد المكالمة</p>
              <p className="mt-2 text-4xl font-extrabold leading-none text-[#F6E3B0]">{callCopy.closedMark}</p>
              <p className="mx-auto mt-3 max-w-sm text-[13px] font-bold leading-relaxed text-white/85">
                {callCopy.timerNote}
              </p>
            </div>
          ) : phase?.phase === 'calling' ? (
            <div className="mt-3 rounded-2xl bg-teal-dark px-3 py-5 text-center text-white">
              <p className="text-[12px] font-extrabold text-[#F6E3B0]">وقت المكالمة</p>
              <p className="mt-2 text-5xl font-extrabold leading-none text-[#F6E3B0]">الحين</p>
              <p className="mx-auto mt-3 max-w-sm text-[13px] font-bold leading-relaxed text-white/85">
                {callCopy.timerNote}
              </p>
            </div>
          ) : (
            <div className="mt-3 rounded-2xl bg-teal-dark px-3 py-4 text-center text-white">
              <p className="text-[12px] font-extrabold text-[#F6E3B0]">باقي على المكالمة</p>
              <div className="mt-2 flex items-end justify-center gap-1" aria-label="باقي على المكالمة">
                {parts.map((part, index) => (
                  <div key={part.label} className="flex items-end gap-1">
                    {index > 0 && <span className="mb-4 text-xl font-extrabold text-[#F6E3B0]">:</span>}
                    <div className="min-w-[4.2rem]">
                      <p className="text-5xl font-extrabold tabular-nums leading-none text-[#F6E3B0]">{part.value}</p>
                      <p className="mt-1 text-[11px] font-bold text-white/70">{part.label}</p>
                    </div>
                  </div>
                ))}
              </div>
              <p className="mx-auto mt-3 max-w-sm text-[13px] font-bold leading-relaxed text-white/85">
                {callCopy.timerNote}
              </p>
            </div>
          )}

          <div className="mt-3 rounded-2xl bg-teal-dark px-4 py-4 text-white">
            <p className="text-[12px] font-bold text-white/70">
              {customerFirstName ? `يا ${customerFirstName}، المكالمة بتجيك على` : 'المكالمة بتجيك على'}
            </p>
            <p className="mt-1 text-3xl font-extrabold tracking-wide text-[#F6E3B0]" dir="ltr">
              {shownPhone || 'رقمك المسجّل'}
            </p>
            <p className="mt-2 text-[13px] font-bold leading-relaxed text-white/85">
              بنأكد عليه عنوانك قبل الشحن. الرقم يمكن ما يكون محفوظ، هذا نحن، لا تسكت المكالمة.
            </p>
            <a
              href={whatsappCorrectLink}
              target="_blank"
              rel="noreferrer"
              className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-extrabold text-[#25D366] underline decoration-2 underline-offset-4"
            >
              <MessageCircle className="h-4 w-4" />
              الرقم غلط؟ صحّحه واتساب
            </a>
          </div>

          {orderNumber && (
            <button
              type="button"
              onClick={() => copy(orderNumber, 'order')}
              className="mt-3 flex w-full items-center justify-between gap-2 rounded-xl bg-white/70 px-3 py-2.5 text-start ring-1 ring-[#E0C07A]"
            >
              <span>
                <span className="block text-[11px] font-bold text-charcoal/55">رقم الطلب</span>
                <span className="text-sm font-extrabold text-charcoal" dir="ltr">
                  {orderNumber}
                </span>
              </span>
              <span className="flex items-center gap-1 text-[12px] font-extrabold text-teal-dark">
                <Copy className="h-4 w-4" />
                {copiedField === 'order' ? 'تم النسخ' : 'انسخ'}
              </span>
            </button>
          )}
        </div>

        <div className="mt-3 grid grid-cols-3 gap-1.5 sm:gap-2">
          {CONFIRM_ACTIONS.map((item) => (
            <article
              key={item.title}
              className="flex min-w-0 flex-col items-center rounded-2xl border border-gold/30 bg-white/5 px-1.5 py-3 text-center"
            >
              <GoldMark icon={item.icon} size="sm" />
              <p className="mt-2 text-[12px] font-extrabold leading-tight">{item.title}</p>
              <p className="mt-1 text-[10px] font-bold leading-snug text-white/65">{item.body}</p>
            </article>
          ))}
        </div>

        <section className="mt-8">
          <p className="text-[11px] font-extrabold tracking-[0.16em] text-[#F6E3B0]">ليش ترد</p>
          <h2 className="mt-1 text-xl font-extrabold">المكالمة تفتح الشحن</h2>
          <p className="mt-1 text-[13px] font-bold leading-relaxed text-white/70">
            {customerFirstName ? `يا ${customerFirstName}، ` : ''}
            المكالمة قصيرة. نأكد اسمك والحي والكمية، وبعدها طلبك يتحرك للباب.
          </p>
          <ol className="mt-4 space-y-2.5">
            {PROCESS.map((step, index) => (
              <li key={step.title} className="flex items-start gap-3 rounded-2xl border border-gold/25 bg-white/[0.04] p-3">
                <span className="relative">
                  <GoldMark icon={step.icon} />
                  <span className="absolute -top-1 -start-1 flex h-[18px] w-[18px] items-center justify-center rounded-full bg-teal text-[10px] font-extrabold text-[#F6E3B0] ring-2 ring-teal-dark">
                    {index + 1}
                  </span>
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <h3 className="text-sm font-extrabold">{step.title}</h3>
                    <span className="rounded-full bg-[#F6E3B0]/15 px-2 py-0.5 text-[10px] font-extrabold text-[#F6E3B0]">
                      {step.time}
                    </span>
                  </div>
                  <p className="mt-1 text-[13px] font-bold leading-relaxed text-white/70">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="mt-8">
          <p className="text-[11px] font-extrabold tracking-[0.16em] text-[#F6E3B0]">بعد ما يوصلك</p>
          <h2 className="mt-1 text-xl font-extrabold">اللي مستنيك مع الطلب</h2>
          <div className="mt-4 space-y-2.5">
            {RESULTS.map((item) => (
              <article key={item.title} className="flex items-start gap-3 rounded-2xl border border-gold/25 bg-white/[0.04] p-3">
                <GoldMark icon={item.icon} />
                <div>
                  <p className="text-[11px] font-extrabold text-[#F6E3B0]">{item.when}</p>
                  <h3 className="mt-0.5 text-sm font-extrabold">{item.title}</h3>
                  <p className="mt-1 text-[13px] font-bold leading-relaxed text-white/70">{item.body}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        <div className="mt-4 rounded-2xl bg-teal px-3.5 py-3.5 text-white shadow-sm ring-1 ring-white/10">
          <p className="flex items-center gap-2 text-sm font-extrabold">
            <Truck className="h-4 w-4 shrink-0 text-[#F6E3B0]" />
            يوم التوصيل
          </p>
          <p className="mt-1.5 text-[13px] font-bold leading-relaxed text-white/90">
            المندوب يتصل قبل لا يجي. استلم الطلب وشوفه، وبعدين ادفع كاش أو شبكة. ما تدفع شي الحين، وما تحوّل لأحد.
          </p>
        </div>

        <section className="mt-8">
          <p className="text-[11px] font-extrabold tracking-[0.16em] text-[#F6E3B0]">طلبك</p>
          <h2 className="mt-1 text-xl font-extrabold">ملخص الطلب</h2>
          <div className="mt-4 space-y-2">
            {itemsForDisplay.length === 0 && !order?.upsell_item && (
              <p className="rounded-2xl border border-gold/25 bg-white/[0.04] px-4 py-4 text-[13px] font-bold leading-relaxed text-white/70">
                القطع والكمية بنتأكدها معك بالمكالمة، قبل ما يطلع الشحن.
              </p>
            )}
            {itemsForDisplay.map((item) => (
              <article key={item.slug} className="rounded-2xl border border-gold/25 bg-white/[0.04] p-3">
                <div className="flex items-center gap-3">
                  <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-white/10">
                    {item.image && <Image src={item.image} alt="" fill sizes="64px" className="object-cover" />}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-extrabold leading-snug">{itemTitle(item.slug, item.name_ar)}</p>
                    <p className="mt-1 text-[12px] font-bold text-white/55">الكمية {item.qty}</p>
                    <p className="mt-1 text-base font-extrabold text-[#F6E3B0]">
                      {formatSar(item.price)} <span className="text-[12px] text-white/70">ر.س</span>
                    </p>
                  </div>
                </div>
              </article>
            ))}
            {order?.upsell_item && (
              <article className="rounded-2xl border border-gold/30 bg-[#F6E3B0]/10 p-3">
                <div className="flex items-center gap-3">
                  <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-white/10">
                    {order.upsell_item.image && (
                      <Image src={order.upsell_item.image} alt="" fill sizes="64px" className="object-cover" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-extrabold text-[#F6E3B0]">إضافة مع الطلب</p>
                    <p className="text-sm font-extrabold leading-snug">
                      {itemTitle(order.upsell_item.slug, order.upsell_item.name_ar)}
                    </p>
                    <p className="mt-1 text-base font-extrabold text-[#F6E3B0]">
                      {formatSar(order.upsell_item.price)} <span className="text-[12px] text-white/70">ر.س</span>
                    </p>
                  </div>
                </div>
              </article>
            )}
          </div>

          <div className="mt-3 rounded-2xl border border-gold/25 bg-white/[0.04] p-4">
            <SummaryRow label="المجموع" value={`${formatSar(subtotal)} ر.س`} />
            {upsellTotal > 0 && <SummaryRow label="الإضافة" value={`${formatSar(upsellTotal)} ر.س`} />}
            <SummaryRow label="الشحن" value="مجاني" highlight />
            <div className="my-3 h-px bg-white/10" />
            <p className="text-[12px] font-bold text-white/60">تدفعه للمندوب بعد ما تستلم</p>
            <div className="mt-1 flex items-end justify-between gap-3">
              <p className="text-3xl font-extrabold text-[#F6E3B0]">
                {formatSar(orderTotal)} <span className="text-sm text-white/70">ر.س</span>
              </p>
              <div className="rounded-2xl bg-teal px-3 py-2 text-center">
                <Banknote className="mx-auto h-4 w-4 text-[#F6E3B0]" />
                <p className="mt-1 text-[10px] font-extrabold leading-tight">عند الاستلام</p>
              </div>
            </div>
          </div>
        </section>

        {suggestions.length > 0 && (
          <section className="mt-8">
            <p className="text-[11px] font-extrabold tracking-[0.16em] text-[#F6E3B0]">قبل ما يطلع الشحن</p>
            <h2 className="mt-1 text-xl font-extrabold">ضيفه لنفس الطلب</h2>
            <p className="mt-1 text-[13px] font-bold leading-relaxed text-white/70">
              ينحط مع طلبك وتدفعه مع المندوب. بدون شحن زيادة.
            </p>
            <div className="mt-4 space-y-2.5">
              {suggestions.map((product) => {
                const ws = buildWhatsAppUrl(
                  `السلام عليكم، رقم طلبي ${orderNumber}. أبي أضيف ${product.cardTitleAr} لنفس الطلب.`,
                )
                return (
                  <article key={product.slug} className="rounded-2xl border border-gold/25 bg-white/[0.04] p-3">
                    <div className="flex gap-3">
                      <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-white/10">
                        <Image src={product.image} alt="" fill sizes="80px" className="object-cover" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-extrabold leading-snug">{product.cardTitleAr}</p>
                        <p className="mt-1 line-clamp-2 text-[12px] font-bold leading-relaxed text-white/65">
                          {product.shortDescAr}
                        </p>
                      </div>
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/10 pt-3">
                      <span className="text-sm font-extrabold text-[#F6E3B0]">من {formatSar(fromPrice(product.slug))} ر.س</span>
                      <a
                        href={ws}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-xl bg-[#F6E3B0] px-3 py-2 text-[12px] font-extrabold text-charcoal"
                      >
                        ضيفه للطلب
                      </a>
                    </div>
                  </article>
                )
              })}
            </div>
          </section>
        )}

        <section className="mt-8">
          <p className="text-[11px] font-extrabold tracking-[0.16em] text-[#F6E3B0]">قبل المكالمة</p>
          <h2 className="mt-1 text-xl font-extrabold">أسئلة الناس تسألها</h2>
          <div className="mt-4 space-y-2">
            {FAQS.map((faq) => (
              <FaqItem key={faq.q} q={faq.q} a={faq.a} />
            ))}
          </div>
        </section>

        <section className="mt-8">
          <p className="text-[11px] font-extrabold tracking-[0.16em] text-[#F6E3B0]">ناس استلموا ودفعوا عند الباب</p>
          <h2 className="mt-1 text-xl font-extrabold">صور حقيقية بعد التوصيل</h2>
          <p className="mt-1 text-[13px] font-bold leading-relaxed text-white/70">
            ردّوا على المكالمة، استلموا الطلب، ودفعوا للمندوب.
          </p>
          <div className="mt-4 space-y-3">
            {THANK_YOU_REVIEWS.map((review) => (
              <article key={review.image} className="overflow-hidden rounded-2xl border border-gold/25 bg-white/[0.04]">
                <div className="relative aspect-[4/3] bg-white/10">
                  <Image
                    src={review.image}
                    alt={`صورة استلام من ${review.name}`}
                    fill
                    sizes="(max-width: 512px) 100vw, 480px"
                    className="object-cover"
                  />
                  <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-[#F6E3B0] px-2.5 py-1 text-[11px] font-extrabold text-charcoal">
                    استلم ودفع عند الباب
                  </span>
                </div>
                <div className="p-3.5">
                  <div className="mb-2 flex gap-0.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star key={star} className="h-3.5 w-3.5 fill-[#F6E3B0] text-[#F6E3B0]" />
                    ))}
                  </div>
                  <p className="text-[13px] font-bold leading-relaxed text-white/85">&ldquo;{review.pull}&rdquo;</p>
                  <p className="mt-2 text-[12px] font-extrabold text-[#F6E3B0]">
                    {review.name} · {review.city}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>

        <div className="mt-8 rounded-[1.4rem] border border-gold/30 bg-gradient-to-b from-white/[0.07] to-transparent p-5 text-center">
          <Headset className="mx-auto h-8 w-8 text-[#F6E3B0]" />
          <h3 className="mt-2 text-lg font-extrabold">الرقم غلط أو تبي تعدّل العنوان؟</h3>
          <p className="mt-1 text-[13px] font-bold leading-relaxed text-white/70">
            عدّله قبل المكالمة عشان الطلب يطلع صح من أول مرة.
          </p>
          <div className="mt-4 flex flex-col gap-2">
            <a
              href={whatsappCorrectLink}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-[#25D366] px-4 text-[15px] font-extrabold text-white"
            >
              <MessageCircle className="h-5 w-5" />
              واتساب نَفَس
            </a>
            <a
              href={`tel:+${WHATSAPP_PHONE_WA}`}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-[#E6C36A] px-4 text-sm font-extrabold text-[#F6E3B0]"
            >
              <Phone className="h-4 w-4" />
              اتصل بنا
            </a>
          </div>
        </div>

        <div className="mt-6 text-center">
          <Link href="/" className="text-sm font-bold text-white/50">
            العودة للرئيسية
          </Link>
        </div>
      </section>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[#E6C36A]/40 bg-teal-dark/95 px-4 py-2.5 pb-[max(0.6rem,env(safe-area-inset-bottom))] backdrop-blur-md lg:hidden">
        <p className="text-center text-[13px] font-extrabold text-[#F6E3B0]">{callCopy.sticky}</p>
      </div>
    </div>
  )
}

function isolateLtr(value: string) {
  return `\u2066${value}\u2069`
}

function getCallCopy(phase: CallPhase | null, name: string, phone: string) {
  const who = name ? `يا ${name}` : ''
  const onPhone = phone ? ` على ${isolateLtr(phone)}` : ''
  if (!phase || phase.phase === 'countdown') {
    return {
      banner: who
        ? `${who}، بنتصل${onPhone} خلال أقل من 10 دقايق. الرقم يمكن ما تعرفه، رد عشان نأكد عنوانك.`
        : `بنتصل${onPhone} خلال أقل من 10 دقايق. الرقم يمكن ما تعرفه، رد عشان نأكد عنوانك.`,
      heroKicker: 'طلبك تم',
      heroTitle: who ? `${who}، بنتصل فيك خلال أقل من 10 دقايق` : 'بنتصل فيك خلال أقل من 10 دقايق',
      heroSub: 'من رقم سعودي يمكن ما يكون محفوظ. رد، نأكد الحي، وبعدها طلبك يطلع للشحن.',
      cardLead: who ? `${who}، خلّ الجوال جنبك وارفع الصوت` : 'خلّ الجوال جنبك وارفع الصوت',
      timerNote: 'المكالمة دقيقة: اسمك، الحي، والكمية. بعدها نجهّز الطلب.',
      closedMark: '',
      sticky: who ? `${who}، رد خلال 10 دقايق حتى لو الرقم غريب` : 'رد خلال 10 دقايق حتى لو الرقم غريب',
    }
  }
  if (phase.phase === 'calling') {
    return {
      banner: who
        ? `${who}، المكالمة الحين${onPhone}. لا تسكت الرقم الغريب، هذا نحن.`
        : `المكالمة الحين${onPhone}. لا تسكت الرقم الغريب، هذا نحن.`,
      heroKicker: 'طلبك تم',
      heroTitle: who ? `${who}، بنتصل فيك الحين` : 'بنتصل فيك الحين',
      heroSub: 'الـ 10 دقايق خلّصت. ارفع الصوت ورد حتى لو الرقم مو محفوظ.',
      cardLead: 'المكالمة في أي لحظة',
      timerNote: 'خلّ الجوال مفتوح. بنأكد عنوانك ونطلع الشحن.',
      closedMark: '',
      sticky: who ? `${who}، المكالمة الحين — رد` : 'المكالمة الحين — رد حتى لو الرقم غريب',
    }
  }
  const morning = phase.when === 'early' ? 'اليوم الصبح' : 'باكر الصبح'
  return {
    banner: who
      ? `${who}، طلبك محفوظ. بتوصلك مكالمة ${morning}${onPhone} عشان نأكد عنوانك قبل الشحن.`
      : `طلبك محفوظ. بتوصلك مكالمة ${morning}${onPhone} عشان نأكد عنوانك قبل الشحن.`,
    heroKicker: 'طلبك محفوظ',
    heroTitle: who ? `${who}، بتوصلك مكالمة ${morning}` : `بتوصلك مكالمة ${morning}`,
    heroSub: 'على رقمك، من رقم يمكن ما تعرفه. رد عشان نأكد العنوان ويطلع الشحن.',
    cardLead: 'المكالمة أول ما نبدأ الصبح',
    timerNote: 'نكلّم من 9 الصبح لين 9 الليل. طلبك واقف لين نأكد معك.',
    closedMark: morning,
    sticky: who ? `${who}، مكالمة ${morning} على رقمك` : `مكالمة ${morning} على رقمك`,
  }
}

function GoldMark({ icon: Icon, size = 'md' }: { icon: LucideIcon; size?: 'sm' | 'md' }) {
  const box = size === 'sm' ? 'h-9 w-9' : 'h-12 w-12'
  const glyph = size === 'sm' ? 'h-4 w-4' : 'h-5 w-5'
  return (
    <span className={cn('relative flex shrink-0 items-center justify-center', box)}>
      <span className="absolute inset-0 rounded-2xl bg-teal-dark shadow-sm ring-1 ring-[#E6C36A]/80" />
      <span className="absolute inset-[3px] rounded-[13px] bg-gradient-to-b from-[#FFF6DE] to-[#D7A85C]" />
      <Icon className={cn('relative text-teal-dark', glyph)} strokeWidth={2.25} />
    </span>
  )
}

function SummaryRow({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 py-1">
      <span className="text-sm font-bold text-white/65">{label}</span>
      <span className={cn('text-sm font-extrabold', highlight ? 'text-[#F6E3B0]' : 'text-white')}>{value}</span>
    </div>
  )
}

function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false)
  return (
    <button
      type="button"
      onClick={() => setOpen((value) => !value)}
      className="w-full overflow-hidden rounded-2xl border border-gold/25 bg-white/[0.04] text-right"
    >
      <span className="flex items-center justify-between gap-3 px-4 py-3.5">
        <span className="text-sm font-extrabold">{q}</span>
        <ChevronDown className={cn('h-4 w-4 shrink-0 text-[#F6E3B0] transition', open && 'rotate-180')} />
      </span>
      {open && (
        <span className="block border-t border-white/10 px-4 py-3 text-[13px] font-bold leading-relaxed text-white/75">
          {a}
        </span>
      )}
    </button>
  )
}

const CONFIRM_ACTIONS: { icon: LucideIcon; title: string; body: string }[] = [
  { icon: Volume2, title: 'ارفع الصوت', body: 'خلّ الجوال جنبك' },
  { icon: Phone, title: 'رد على الغريب', body: 'هذا رقمنا' },
  { icon: MapPin, title: 'أكّد الحي', body: 'عشان يطلع الشحن' },
]

const PROCESS: { icon: LucideIcon; title: string; time: string; body: string }[] = [
  {
    icon: PhoneCall,
    title: 'نأكد عنوانك',
    time: 'أقل من 10 دقايق',
    body: 'نتصل من رقم سعودي يمكن ما تعرفه. ترد، ونأكد الاسم والحي والكمية.',
  },
  {
    icon: Package,
    title: 'نجهّز طلبك',
    time: 'بعد المكالمة',
    body: 'أول ما تأكد، نجهّز الطلب ونسلّمه لشركة الشحن.',
  },
  {
    icon: Truck,
    title: 'المندوب يتصل',
    time: '2 إلى 4 أيام',
    body: 'يتصل قبل لا يوصّل. الشحن لكل مناطق المملكة.',
  },
  {
    icon: Banknote,
    title: 'تدفع بعد ما تشوف',
    time: 'عند الباب',
    body: 'تستلم وتتأكد، بعدين تدفع كاش أو شبكة. ما تدفع شي الحين.',
  },
]

const RESULTS: { icon: LucideIcon; when: string; title: string; body: string }[] = [
  {
    icon: Sparkles,
    when: 'من أول استخدام',
    title: 'صدر أخف',
    body: 'بختين أو 3 قطرات، وتحس النفس أسهل والصدر أخف.',
  },
  {
    icon: Sun,
    when: 'خلال أيام',
    title: 'الصبح أهدى',
    body: 'البلغم يخف، والكحة اللي تفضح بالمجلس والدوام تهدى.',
  },
  {
    icon: PhoneCall,
    when: 'مع الاستمرار',
    title: 'روتينك اليومي',
    body: 'صباح ومساء. الناس اللي كمّلوا قالوا الفرق بان بعد ما استلموا واستمروا.',
  },
]

const THANK_YOU_REVIEWS = [
  { image: '/images/reviews/molien/9.png', pull: 'طلبت عرض العلبتين وما ندمت، الدفع عند الاستلام ريحني.' },
  { image: '/images/reviews/molien/7.png', pull: 'وصل سليم والتغليف محكم. الدفع عند الاستلام ريحني.' },
  { image: '/images/reviews/molien/22.jpg', pull: 'تغليف محترم وتوصيل سريع، أنصح فيه وبقوة.' },
  { image: '/images/reviews/molien/21.png', pull: 'فكيته برّه البيت، ما انكسر ولا انفتح شي. والله منتج يستاهل وما ندمت ولا ريال.' },
  { image: '/images/reviews/molien/26.jpg', pull: 'فكيت كيس الشحن وطلعت العلبة والزجاجة، نفس اللي طلبته من نَفَس. خدمة ممتازة.' },
  { image: '/images/reviews/molien/24.jpg', pull: 'صورت العلبة في يدي أول ما وصلت. الكحة اللي كانت تفضحني بالدوام خفت.' },
  { image: '/images/reviews/molien/23.jpg', pull: 'وصلني الطرد اليوم وفكيته على طول. من ثاني يوم صدري حسيته أخف.' },
  { image: '/images/reviews/molien/20.png', pull: 'وصلني الطلب وصورت العلبة في يدي. خفت الكحة كثير وصرت أتنفس براحة.' },
  { image: '/images/reviews/molien/5.png', pull: 'فتحت الطرد وصورتها. ما لها طعم مزعج ولا غثيان زي الأقراص.' },
].flatMap((pick) => {
  const review = MOLIEN_DROPS_REVIEWS.find((item) => item.image === pick.image)
  if (!review) return []
  return [{ ...review, pull: pick.pull }]
})

const FAQS = [
  {
    q: 'متى بتتصلون؟',
    a: 'من 9 الصبح لين 9 الليل، خلال أقل من 10 دقايق. لو طلبت بعد هالوقت، المكالمة باكر الصبح على نفس رقمك.',
  },
  {
    q: 'الرقم اللي بيتصل ما أعرفه؟',
    a: 'هذا نحن. رقم سعودي يمكن ما يكون محفوظ. رد، المكالمة دقيقة عشان نأكد العنوان ويطلع الشحن.',
  },
  {
    q: 'لو ما رديت؟',
    a: 'بنعيد الاتصال. خلّ الجوال مفتوح، لأن الطلب ما يطلع للشحن إلا بعد ما نأكد العنوان معك.',
  },
  {
    q: 'متى يوصل، وكيف أدفع؟',
    a: 'بعد التأكيد، من 2 إلى 4 أيام عمل. المندوب يتصل قبل لا يجي. تستلم وتتأكد، بعدين تدفع كاش أو شبكة. ما تدفع شي الحين.',
  },
  {
    q: 'أقدر أغيّر العنوان أو الرقم؟',
    a: 'إيه، قبل المكالمة. راسلنا واتساب برقم الطلب والرقم أو الحي الصحيح.',
  },
]
