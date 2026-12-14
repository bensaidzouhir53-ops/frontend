'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Award,
  BadgeCheck,
  Bell,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  Download,
  Headset,
  MapPin,
  MessageCircle,
  Moon,
  Package,
  PackageCheck,
  PhoneCall,
  PhoneIncoming,
  ShieldCheck,
  Sparkles,
  Star,
  Sun,
  Timer,
  Trophy,
  Truck,
  Volume2,
  Zap,
} from 'lucide-react'
import { PRODUCTS, getOffersForProduct, isMolienDropsProduct } from '@/lib/products'
import { MOLIEN_DROPS_REVIEWS } from '@/lib/productReviews'
import {
  WHATSAPP_PHONE_WA,
  buildGeneralWhatsAppUrl,
  buildWhatsAppUrl,
} from '@/lib/contact'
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
}

/** Show first 4 + *** + last 4 digits so customer recognises their number */
function maskPhone(phone: string): string {
  const digits = phone.replace(/[^\d]/g, '')
  if (digits.length < 8) return phone
  const head = digits.slice(0, 4)
  const tail = digits.slice(-4)
  return `${head} *** ${tail}`
}

function formatSar(value: number): string {
  return new Intl.NumberFormat('ar-SA', {
    style: 'decimal',
    maximumFractionDigits: 0,
  }).format(Math.round(value || 0))
}

function getRiyadhParts(): { hour: number; minute: number } {
  const now = new Date()
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Riyadh',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
    .formatToParts(now)
    .reduce<Record<string, string>>((acc, part) => {
      if (part.type !== 'literal') acc[part.type] = part.value
      return acc
    }, {})
  return { hour: Number(parts.hour), minute: Number(parts.minute) }
}

const CALL_START_HOUR = 9
const CALL_END_HOUR = 21
const MULLEIN_EBOOK_PATH = '/guides/breathdetox-30-day-guide.pdf'
const MULLEIN_EBOOK_FILENAME = 'دليل-نفس-30-يوم-قطرات-المولين.pdf'

// ─────────────────────────────────────────────────────────────────────────────
export default function ThankYouView({
  fallbackOrderNumber,
  fallbackTotal,
}: ThankYouViewProps) {
  const [order, setOrder] = useState<StoredOrder | null>(null)
  const [copiedField, setCopiedField] = useState<string | null>(null)
  const [tick, setTick] = useState(0)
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
        // Use the event_id that was sent to the backend (stored in nasama_order by order forms).
        // This matches the CAPI event_id so Meta can deduplicate browser + server events.
        event_id: parsed.event_id ?? parsed.order_id,
        order_id: parsed.order_id,
        phone: parsed.phone,
      })
      if (fired) tiktokPurchaseFired.current = true
    } catch {
      // Purchase may already have fired from checkout/upsell flow.
    }
  }, [fallbackTotal])

  // Refresh call-status every 30 s
  useEffect(() => {
    const id = setInterval(() => setTick((v) => v + 1), 30_000)
    return () => clearInterval(id)
  }, [])

  const orderNumber = order?.order_number || fallbackOrderNumber
  const orderTotal = order?.total ?? fallbackTotal ?? 0
  const subtotal = order?.subtotal ?? orderTotal
  const upsellTotal = order?.upsell_total ?? 0

  const customerFirstName = useMemo(() => {
    const name = (order?.customer_name || '').trim()
    if (!name) return ''
    return name.split(/\s+/)[0]
  }, [order?.customer_name])

  const phone = order?.phone || ''

  const callStatus = useMemo(() => {
    void tick
    const { hour, minute } = getRiyadhParts()
    const now = hour * 60 + minute
    const start = CALL_START_HOUR * 60
    const end = CALL_END_HOUR * 60
    const inside = now >= start && now < end

    if (inside) {
      return {
        mode: 'inside' as const,
        pill: 'دوامنا مفتوح ✅',
        headline: 'جهّز نفسك — المكالمة قادمة خلال أقل من 10 دقائق',
        sub: 'بنتصل من رقم سعودي 🇸🇦 — المكالمة أقل من دقيقتين، نتأكد فقط من عنوانك وعدد القطع. يرجى الرد ولو ما عرفت الرقم.',
      }
    }

    const earlyMorning = now < start
    return {
      mode: 'outside' as const,
      pill: earlyMorning ? 'صباح الخير 🌅' : 'خارج أوقات العمل 🌙',
      headline: earlyMorning
        ? 'أول ما يبدأ دوامنا الساعة 9 ص بنتصل فيك على طول'
        : 'بنتصل فيك صباحاً الساعة 9 ص بإذن الله',
      sub: 'نشتغل من 9 صباحاً إلى 9 مساءً بتوقيت الرياض. طلبك محفوظ ومُجهَّز، ما عليك إلا تخلي جوالك قريب صباحاً.',
    }
  }, [tick])

  const itemsForDisplay = useMemo<StoredOrderItem[]>(() => {
    if (order?.items && order.items.length > 0) return order.items
    return []
  }, [order?.items])

  const hasMulleinDropsOrder = useMemo(
    () =>
      itemsForDisplay.some((item) => isMolienDropsProduct(item.slug)) ||
      Boolean(order?.upsell_item?.slug && isMolienDropsProduct(order.upsell_item.slug)),
    [itemsForDisplay, order?.upsell_item?.slug],
  )

  const cartSlugs = useMemo(() => {
    const s = new Set<string>()
    itemsForDisplay.forEach((i) => s.add(i.slug))
    if (order?.upsell_item?.slug) s.add(order.upsell_item.slug)
    return s
  }, [itemsForDisplay, order?.upsell_item])

  const crossSells = useMemo(
    () => PRODUCTS.filter((p) => !cartSlugs.has(p.slug)).slice(0, 2),
    [cartSlugs],
  )

  const whatsappSupportLink = useMemo(() => buildGeneralWhatsAppUrl(), [])

  function markCopied(field: string) {
    setCopiedField(field)
    setTimeout(() => setCopiedField(null), 1800)
  }

  function copy(value: string, field: string) {
    if (!value || typeof document === 'undefined') return
    const fallbackCopy = () => {
      const input = document.createElement('textarea')
      input.value = value
      input.setAttribute('readonly', '')
      input.style.position = 'fixed'
      input.style.opacity = '0'
      document.body.appendChild(input)
      input.select()
      document.execCommand('copy')
      document.body.removeChild(input)
      markCopied(field)
    }
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(value).then(() => markCopied(field)).catch(fallbackCopy)
      return
    }
    fallbackCopy()
  }

  const greetingName = customerFirstName ? `، ${customerFirstName}` : ''

  return (
    <div className="min-h-screen bg-gradient-to-b from-teal/5 via-ivory to-mist/30 pb-24" dir="rtl">

      {/* ══════════════ HERO ══════════════ */}
      <section className="relative overflow-hidden bg-gradient-to-br from-teal-dark via-teal to-teal-light pb-36 pt-12 text-white md:pt-16">
        {/* decorative blobs */}
        <div className="pointer-events-none absolute -right-24 -top-16 h-96 w-96 rounded-full bg-gold/10" />
        <div className="pointer-events-none absolute -left-24 bottom-0 h-72 w-72 rounded-full bg-white/8" />
        <div className="pointer-events-none absolute left-1/2 top-1/3 h-48 w-48 -translate-x-1/2 rounded-full bg-white/5" />

        <div className="relative mx-auto max-w-3xl px-4 text-center">
          {/* Success badge */}
          <div className="relative mx-auto mb-6 w-fit">
            <div className="flex h-24 w-24 items-center justify-center rounded-full bg-white/15 ring-8 ring-white/10">
              <CheckCircle2 className="h-14 w-14 drop-shadow" strokeWidth={2.5} />
            </div>
            <span className="absolute -bottom-1 -left-1 flex h-9 w-9 items-center justify-center rounded-full bg-gold ring-2 ring-teal-dark shadow-lg">
              <Star className="h-5 w-5 fill-white text-white" />
            </span>
          </div>

          <p className="text-sm font-extrabold uppercase tracking-[0.3em] text-gold">
            طلبك تم بنجاح ✓
          </p>
          <h1 className="mt-3 text-3xl font-extrabold leading-tight md:text-5xl">
            ألف مبروك{greetingName} 🎉
            <br />
            <span className="text-gold">نفسك الجديد بدأ من هنا.</span>
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-base text-white/85 md:text-lg">
            انضممت لأكثر من <strong className="text-gold">12,000</strong> سعودي اختار نفس لرئة
            أنظف وتنفس أخف.{' '}
            <span className="underline decoration-gold decoration-2 underline-offset-2">
              خليك جنب جوالك.
            </span>
          </p>

          {orderNumber && (
            <div className="mx-auto mt-7 flex w-fit items-center gap-3 rounded-2xl border border-white/20 bg-white/10 px-5 py-3 backdrop-blur-sm">
              <div className="text-right">
                <p className="text-xs font-bold text-white/70">رقم الطلب</p>
                <p className="ltr text-lg font-extrabold tracking-wide text-gold">
                  {orderNumber}
                </p>
              </div>
              <button
                onClick={() => copy(orderNumber, 'order')}
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 transition hover:bg-white/25"
                aria-label="نسخ رقم الطلب"
              >
                <Copy className="h-4 w-4" />
              </button>
              {copiedField === 'order' && (
                <span className="text-xs font-bold text-gold">تم النسخ ✓</span>
              )}
            </div>
          )}
        </div>
      </section>

      {/* ══════════════ MAIN ══════════════ */}
      <div className="relative -mt-28 mx-auto max-w-3xl px-4">

        {/* ── CALL BANNER ── */}
        <div className="overflow-hidden rounded-[2rem] border border-teal/20 bg-white shadow-2xl shadow-teal/10">
          {/* top gradient stripe */}
          <div
            className={cn(
              'h-1.5 w-full',
              callStatus.mode === 'inside'
                ? 'bg-gradient-to-r from-teal-dark via-teal to-gold'
                : 'bg-gradient-to-r from-charcoal/70 via-charcoal/50 to-charcoal/30',
            )}
          />

          <div className="p-6 md:p-8">
            {/* headline row */}
            <div className="flex flex-col gap-5 md:flex-row md:items-start">
              {/* animated phone icon */}
              <div className="shrink-0">
                {callStatus.mode === 'inside' ? (
                  <div className="relative">
                    <div className="absolute inset-0 animate-ping rounded-2xl bg-teal/20" />
                    <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-teal to-teal-dark text-white shadow-lg shadow-teal/40">
                      <PhoneCall className="h-7 w-7" />
                    </div>
                  </div>
                ) : (
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-charcoal/8 text-charcoal/50">
                    <Sun className="h-7 w-7" />
                  </div>
                )}
              </div>

              <div className="flex-1">
                <div className="mb-3 flex flex-wrap gap-2">
                  <span
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-extrabold ring-1',
                      callStatus.mode === 'inside'
                        ? 'bg-teal/10 text-teal-dark ring-teal/20'
                        : 'bg-charcoal/8 text-charcoal/60 ring-charcoal/10',
                    )}
                  >
                    <Clock className="h-3 w-3" />
                    {callStatus.pill}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-charcoal/6 px-3 py-1.5 text-xs font-bold text-charcoal/55">
                    <Volume2 className="h-3 w-3" />
                    رقم سعودي 🇸🇦
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-charcoal/6 px-3 py-1.5 text-xs font-bold text-charcoal/55">
                    <Timer className="h-3 w-3" />
                    دوامنا 9 ص – 9 م
                  </span>
                </div>

                <h2 className="text-xl font-extrabold text-charcoal md:text-2xl">
                  {callStatus.mode === 'inside' && '📞 '}
                  {callStatus.headline}
                </h2>
                <p className="mt-2 text-sm font-bold leading-relaxed text-charcoal/60">
                  {callStatus.sub}
                </p>
              </div>
            </div>

            {/* ── customer phone ── */}
            {phone && (
              <div className="mt-5 flex flex-col gap-3 overflow-hidden rounded-2xl bg-gradient-to-r from-teal/8 to-teal/4 p-4 ring-1 ring-teal/15 md:flex-row md:items-center md:justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal/15 text-teal">
                    <PhoneIncoming className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-teal-dark/80">
                      المكالمة بتوصل على هذا الرقم
                    </p>
                    <p className="ltr mt-0.5 text-xl font-extrabold tracking-widest text-charcoal">
                      {maskPhone(phone)}
                    </p>
                  </div>
                </div>
                <a
                  href={whatsappSupportLink}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-charcoal px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-charcoal/85"
                >
                  <MessageCircle className="h-4 w-4" />
                  الرقم خطأ؟ صحّحه
                </a>
              </div>
            )}

            {/* ── 4-point call prep checklist ── */}
            <div className="mt-5 grid grid-cols-2 gap-2 md:grid-cols-4">
              {(
                [
                  { icon: Volume2, text: 'رقم سعودي 🇸🇦', sub: 'من +966' },
                  { icon: Timer, text: 'أقل من دقيقتين', sub: 'مكالمة سريعة' },
                  { icon: MapPin, text: 'نتأكد عنوانك فقط', sub: 'ثوانٍ وخلصنا' },
                  { icon: Zap, text: 'يدخل الشحن فوراً', sub: 'بعد التأكيد ⚡' },
                ] as const
              ).map((item, i) => (
                <div
                  key={i}
                  className="flex flex-col items-center rounded-xl bg-mist/60 px-3 py-3 text-center"
                >
                  <item.icon className="mb-1.5 h-5 w-5 text-teal" />
                  <p className="text-xs font-extrabold leading-tight text-charcoal">
                    {item.text}
                  </p>
                  <p className="mt-0.5 text-[10px] font-bold text-charcoal/50">{item.sub}</p>
                </div>
              ))}
            </div>

            {/* ── "What if I don't answer?" accordion ── */}
            <CallWarning whatsappLink={whatsappSupportLink} />

            {/* ── trust mini-row ── */}
            <div className="mt-5 grid grid-cols-3 gap-2">
              {(
                [
                  { icon: ShieldCheck, text: 'ما تدفع شي الحين' },
                  { icon: Truck, text: 'شحن مجاني' },
                  { icon: BadgeCheck, text: 'ضمان 30 يوم' },
                ] as const
              ).map((item, i) => (
                <div
                  key={i}
                  className="flex flex-col items-center rounded-xl bg-white px-2 py-3 text-center text-[11px] font-extrabold text-charcoal/70 shadow-sm md:text-xs"
                >
                  <item.icon className="mx-auto mb-1.5 h-5 w-5 text-teal" />
                  {item.text}
                </div>
              ))}
            </div>
          </div>
        </div>

        {hasMulleinDropsOrder && (
          <section
            id="mullein-ebook"
            className="mt-5 overflow-hidden rounded-[2rem] border border-gold/30 bg-white shadow-xl shadow-teal/10"
          >
            <div className="h-1.5 w-full bg-gradient-to-r from-gold via-teal to-teal-dark" />
            <div className="p-5 md:p-7">
              <p className="text-xs font-extrabold uppercase tracking-[0.22em] text-gold-dark">
                دليلك مع قطرات المولين
              </p>
              <div className="mt-3 flex items-start gap-3">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-teal text-white">
                  <BookOpen className="h-6 w-6" />
                </span>
                <div className="min-w-0">
                  <h2 className="text-xl font-extrabold leading-snug text-charcoal md:text-2xl">
                    دليل نَفَس لـ 30 يوم
                  </h2>
                  <p className="mt-1 text-sm font-bold leading-relaxed text-charcoal/70">
                    هذا دليلك عشان تحصل أفضل نتيجة. يرجى اتباع الدليل.
                  </p>
                </div>
              </div>

              <div className="mt-4 rounded-2xl bg-mist px-4 py-3 text-sm font-bold leading-relaxed text-teal-dark">
                ابدأ من اليوم الأول، وخلّ الدليل معك في كل خطوة من الروتين.
              </div>

              <div className="mt-4">
                <a
                  href={MULLEIN_EBOOK_PATH}
                  download={MULLEIN_EBOOK_FILENAME}
                  className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-teal px-4 text-sm font-extrabold text-white shadow-[0_8px_20px_rgba(15,118,110,0.28)] hover:bg-teal-dark"
                >
                  <Download className="h-5 w-5" />
                  حمّل الدليل
                </a>
              </div>
            </div>
          </section>
        )}

        {/* ── WHAT HAPPENS NEXT timeline ── */}
        <Section title="وش يصير الحين؟" eyebrow="خطواتك القادمة">
          <ol className="relative space-y-5 border-r-2 border-dashed border-teal/30 pr-6">
            <TimelineStep
              icon={PhoneCall}
              title="مكالمة التأكيد"
              tone="active"
              time={callStatus.mode === 'inside' ? 'خلال 10 دقائق' : 'صباحاً 9 ص'}
              body="نتأكد من الاسم والعنوان وعدد القطع. المكالمة أقل من دقيقتين من رقم سعودي 🇸🇦 — يرجى الرد ولو ما تعرف الرقم."
            />
            <TimelineStep
              icon={Package}
              title="تجهيز الطلب وتغليفه"
              time="خلال 24 ساعة"
              body="ننسّق طلبك بعناية ونرسله لشركة الشحن مع رقم تتبع تشوفه على الواتساب."
            />
            <TimelineStep
              icon={Truck}
              title="التوصيل لباب البيت"
              time="2–5 أيام عمل"
              body="المندوب بيتصل قبل لا يوصل. تستلم وتتأكد من حالة الطلب، وبعدها تدفع كاش أو شبكة."
            />
            <TimelineStep
              icon={PackageCheck}
              title="استلام وتجربة فورية"
              time="اليوم الأول"
              body="من أول بختين راح تحس بانتعاش وخفة بصدرك. واستمر يومياً لنتيجة أعمق."
            />
          </ol>
        </Section>

        {/* ── RESULTS PREVIEW ── */}
        <Section title="وش بتحس فيه بالضبط؟" eyebrow="رحلتك مع نفس">
          <div className="grid gap-3 md:grid-cols-3">
            <ResultCard
              day="من أول استخدام"
              title="انتعاش وخفة فورية"
              body="من أول بختين، الصدر يفتح والنفس يصير أعمق. 95% من العملاء حسوا بفرق في أول يوم."
              icon={Sparkles}
              accentBg="bg-teal/10"
              accentText="text-teal"
            />
            <ResultCard
              day="خلال 7 أيام"
              title="نوم أهدى، كحة أقل"
              body="الكحة الصباحية تقل، البلغم يخف، والجسم يبدأ ينظّف نفسه. النوم أهدى وطاقتك أعلى."
              icon={Moon}
              accentBg="bg-indigo-100"
              accentText="text-indigo-600"
            />
            <ResultCard
              day="خلال 30 يوم"
              title="رئة أنظف، نَفَس أطول"
              body="9 من كل 10 عملاء يقولون: رئة مرتاحة، نفس أعمق، وطاقة أعلى بيومهم."
              icon={Trophy}
              accentBg="bg-gold/15"
              accentText="text-gold-dark"
            />
          </div>
          <p className="mt-4 rounded-2xl bg-teal/8 px-5 py-4 text-sm font-bold leading-relaxed text-teal-dark">
            💡 <strong>نصيحة من فريقنا:</strong> استخدمه بختين صباحاً وبختين قبل النوم لمدة 30
            يوم — هذي المدة اللي 9 من كل 10 عملاء حسوا فيها بفرق واضح.
          </p>
        </Section>

        {/* ── ORDER SUMMARY ── */}
        <Section title="ملخص طلبك" eyebrow="تفاصيل الطلب">
          <div className="overflow-hidden rounded-2xl border border-sage/20 bg-white shadow-sm">
            {itemsForDisplay.length === 0 && (
              <div className="px-5 py-10 text-center text-sm font-bold text-charcoal/40">
                تفاصيل المنتجات بتظهر في رسالة الواتساب.
              </div>
            )}

            {itemsForDisplay.map((item) => (
              <div
                key={item.slug}
                className="border-b border-sage/15 px-5 py-5 last:border-b-0"
              >
                <div className="flex items-start gap-4">
                  {/* image — taller for less cropping */}
                  <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-mist">
                    {item.image && (
                      <Image
                        src={item.image}
                        alt={item.name_ar}
                        fill
                        sizes="80px"
                        className="object-cover"
                      />
                    )}
                  </div>

                  <div className="flex-1 min-w-0 pt-0.5">
                    {/* name on its own line */}
                    <p className="text-sm font-extrabold leading-snug text-charcoal">
                      {item.name_ar}
                    </p>
                    {/* qty + price on a separate row — no stuffing */}
                    <div className="mt-2.5 flex items-center justify-between gap-2">
                      <span className="inline-flex items-center rounded-lg bg-mist px-2.5 py-1 text-xs font-extrabold text-charcoal/60">
                        الكمية: {item.qty}
                      </span>
                      <p className="text-left">
                        <span className="text-lg font-extrabold text-charcoal">
                          {formatSar(item.price)}
                        </span>
                        <span className="ms-1 text-xs font-bold text-charcoal/50">ر.س</span>
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            ))}

            {/* upsell item */}
            {order?.upsell_item && (
              <div className="border-t-2 border-gold/25 bg-gradient-to-r from-gold/6 to-gold/3 px-5 py-5">
                <div className="flex items-start gap-4">
                  <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-mist">
                    {order.upsell_item.image && (
                      <Image
                        src={order.upsell_item.image}
                        alt={order.upsell_item.name_ar}
                        fill
                        sizes="80px"
                        className="object-cover"
                      />
                    )}
                  </div>
                  <div className="flex-1 min-w-0 pt-0.5">
                    <span className="mb-1.5 inline-flex items-center gap-1 rounded-full bg-gold/15 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-gold-dark">
                      <Sparkles className="h-3 w-3" />
                      إضافة العرض الخاص
                    </span>
                    <p className="text-sm font-extrabold leading-snug text-charcoal">
                      {order.upsell_item.name_ar}
                    </p>
                    <div className="mt-2.5 flex justify-end">
                      <span className="text-lg font-extrabold text-gold-dark">
                        {formatSar(order.upsell_item.price)}
                        <span className="ms-1 text-xs font-bold text-gold-dark/70">ر.س</span>
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* totals card */}
          <div className="mt-3 space-y-2.5 rounded-2xl bg-white p-5 shadow-sm">
            <SummaryRow label="المجموع الفرعي" value={`${formatSar(subtotal)} ر.س`} />
            {upsellTotal > 0 && (
              <SummaryRow label="إضافات العرض" value={`+ ${formatSar(upsellTotal)} ر.س`} />
            )}
            <SummaryRow label="الشحن" value="مجاني 🎁" highlight />
            <div className="my-3 h-px bg-sage/20" />
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="text-xs font-bold text-charcoal/50">تدفعه للمندوب عند الاستلام</p>
                <p className="mt-1 flex items-baseline gap-1.5">
                  <span className="text-4xl font-extrabold text-teal-dark">
                    {formatSar(orderTotal)}
                  </span>
                  <span className="text-sm font-bold text-charcoal/60">ر.س</span>
                </p>
              </div>
              <div className="rounded-2xl bg-teal/8 px-4 py-3 text-center ring-1 ring-teal/15">
                <ShieldCheck className="mx-auto mb-1 h-5 w-5 text-teal" />
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-teal-dark">
                  الدفع عند الاستلام
                </p>
              </div>
            </div>
          </div>
        </Section>

        {/* ── CROSS-SELLS ── */}
        {crossSells.length > 0 && (
          <Section
            title="أضف للطلب قبل الشحن"
            eyebrow="لا تفوّت الفرصة 🚀"
            description="منتجاتنا اللي يطلبها عملاؤنا مع هذا المنتج. كلّم فريقنا على واتساب لإضافتها بنفس الطلب بدون رسوم شحن إضافية."
          >
            {/* urgency strip */}
            <div className="mb-4 flex items-center gap-2 rounded-2xl bg-gradient-to-r from-gold/15 to-gold/5 px-4 py-3 ring-1 ring-gold/20">
              <Zap className="h-4 w-4 shrink-0 text-gold-dark" />
              <p className="text-sm font-extrabold text-gold-dark">
                الإضافة مجانية الشحن — طالما طلبك لسه ما اشتُغل فيه
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {crossSells.map((product) => {
                const ws = buildWhatsAppUrl(
                  `السلام عليكم، رقم طلبي ${orderNumber}. أبي أضيف ${product.nameAr} لنفس الطلب 🙌`,
                )
                return (
                  <div
                    key={product.slug}
                    className="group flex gap-4 overflow-hidden rounded-2xl border border-sage/20 bg-white p-4 transition hover:border-teal/25 hover:shadow-lg"
                  >
                    <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-mist">
                      <Image
                        src={product.image}
                        alt={product.nameAr}
                        fill
                        sizes="96px"
                        className="object-cover transition group-hover:scale-105"
                      />
                    </div>
                    <div className="flex flex-1 flex-col min-w-0">
                      <p className="line-clamp-2 text-sm font-extrabold leading-snug text-charcoal">
                        {product.nameAr}
                      </p>
                      <p className="mt-1 line-clamp-2 text-xs font-bold leading-relaxed text-charcoal/55">
                        {product.shortDescAr}
                      </p>
                      <div className="mt-auto flex items-center justify-between pt-2">
                        <span className="text-sm font-extrabold text-teal-dark">
                          من {getOffersForProduct(product.slug)[0].price} ر.س
                        </span>
                        <a
                          href={ws}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-1.5 rounded-xl bg-teal px-3.5 py-2 text-xs font-extrabold text-white shadow-md shadow-teal/30 transition hover:bg-teal-dark"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          أضفه لطلبي
                        </a>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </Section>
        )}

        {/* ── SOCIAL PROOF ── */}
        <Section title="رأي عملاء نفس" eyebrow="مجرب من السعوديين">
          {/* rating header */}
          <div className="mb-5 overflow-hidden rounded-2xl bg-gradient-to-br from-charcoal to-charcoal/90 px-5 py-5 text-white shadow-lg">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-white/60">تقييم العملاء</p>
                <div className="mt-1.5 flex items-center gap-2">
                  <div className="flex">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star key={i} className="h-5 w-5 fill-gold text-gold" />
                    ))}
                  </div>
                  <span className="text-xl font-extrabold">4.9</span>
                  <span className="text-sm text-white/60">/ 2,184 تقييم</span>
                </div>
              </div>
              <div className="text-left">
                <p className="text-xs font-bold text-white/60">عميل سعودي</p>
                <p className="mt-1 text-3xl font-extrabold text-gold">+12,000</p>
              </div>
            </div>
            {/* trust tags */}
            <div className="mt-4 flex flex-wrap gap-2">
              {['توصيل سريع', 'نتيجة فعلية', 'خدمة ممتازة', 'سهل الاستخدام'].map((tag) => (
                <span
                  key={tag}
                  className="rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-white/80"
                >
                  ✓ {tag}
                </span>
              ))}
            </div>
          </div>

          {/* text testimonials */}
          <div className="grid gap-3 md:grid-cols-3">
            {TESTIMONIALS.map((item) => (
              <div
                key={item.name}
                className="rounded-2xl border border-sage/20 bg-white p-5 shadow-sm transition hover:shadow-md"
              >
                <div className="mb-2.5 flex gap-0.5">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star key={i} className="h-3.5 w-3.5 fill-gold text-gold" />
                  ))}
                </div>
                <p className="text-sm font-bold leading-relaxed text-charcoal/85">
                  «{item.quote}»
                </p>
                <div className="mt-4 flex items-center gap-2 border-t border-sage/20 pt-3 text-xs">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-teal/15 text-xs font-extrabold text-teal">
                    {item.name.charAt(0)}
                  </span>
                  <span className="font-extrabold text-charcoal">{item.name}</span>
                  <span className="flex items-center gap-0.5 text-charcoal/50">
                    <MapPin className="h-3 w-3" />
                    {item.city}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* photo reviews */}
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {THANK_YOU_PHOTO_REVIEWS.map((review) => (
              <article
                key={review.image}
                className="overflow-hidden rounded-2xl border border-sage/20 bg-white shadow-sm"
              >
                <div className="relative aspect-[4/5] bg-mist">
                  <Image
                    src={review.image}
                    alt={`صورة تقييم من ${review.name}`}
                    fill
                    sizes="(max-width: 768px) 100vw, 360px"
                    className="object-cover"
                  />
                  <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-teal px-3 py-1 text-xs font-bold text-white shadow-sm">
                    <BadgeCheck className="h-3 w-3" />
                    مشتري مؤكد
                  </span>
                </div>
                <div className="p-4">
                  <div className="mb-2 flex gap-0.5">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star key={i} className="h-3.5 w-3.5 fill-gold text-gold" />
                    ))}
                  </div>
                  <p className="text-sm font-bold leading-relaxed text-charcoal/85">
                    &ldquo;{review.text}&rdquo;
                  </p>
                  <div className="mt-3 flex items-center gap-3 border-t border-sage/20 pt-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-teal text-xs font-bold text-white">
                      {review.name.charAt(0)}
                    </span>
                    <div>
                      <p className="text-sm font-extrabold text-charcoal">{review.name}</p>
                      <p className="text-xs font-bold text-charcoal/50">{review.city}</p>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </Section>

        {/* ── FAQ ── */}
        <Section title="أسئلة سريعة قبل المكالمة" eyebrow="جاوبنا عليها لراحتك">
          <div className="space-y-2">
            {FAQS.map((faq, i) => (
              <FaqItem key={i} q={faq.q} a={faq.a} />
            ))}
          </div>
        </Section>

        {/* ── SUPPORT CTA ── */}
        <div className="mt-8 overflow-hidden rounded-[2rem] bg-gradient-to-br from-charcoal to-charcoal/90 p-6 text-center text-white shadow-xl md:p-10">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-white/10 ring-4 ring-white/5">
            <Headset className="h-7 w-7 text-gold" />
          </div>
          <h3 className="text-2xl font-extrabold">عندك سؤال أو تبي تعدّل الطلب؟</h3>
          <p className="mx-auto mt-2 max-w-md text-sm font-bold text-white/70">
            فريق نفس جاهز يخدمك خلال 5 دقائق على الواتساب. عدّل العنوان، الكمية، أو
            استفسر بدون أي تردد.
          </p>
          <div className="mt-6 flex flex-col items-center justify-center gap-3 md:flex-row">
            <a
              href={whatsappSupportLink}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#25D366] px-7 py-4 text-base font-extrabold text-white shadow-lg shadow-[#25D366]/30 transition hover:scale-[1.02] hover:bg-[#20b358]"
            >
              <MessageCircle className="h-5 w-5 fill-white" />
              راسل فريق نَفَس على واتساب
            </a>
            <a
              href={`tel:+${WHATSAPP_PHONE_WA}`}
              className="inline-flex items-center justify-center gap-2 rounded-2xl border border-white/20 bg-white/5 px-6 py-4 text-sm font-extrabold text-white transition hover:bg-white/10"
            >
              <PhoneCall className="h-4 w-4" />
              اتصل بنا مباشرة
            </a>
          </div>
        </div>

        <div className="mt-8 text-center">
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 text-sm font-bold text-charcoal/40 transition hover:text-teal"
          >
            العودة للصفحة الرئيسية
          </Link>
        </div>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// SUB-COMPONENTS
// ─────────────────────────────────────────────────────────────────────────────

function CallWarning({ whatsappLink }: { whatsappLink: string }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="mt-4">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between rounded-xl border border-orange-200/60 bg-orange-50/60 px-4 py-3 text-right transition hover:bg-orange-50"
      >
        <div className="flex items-center gap-2">
          <Bell className="h-4 w-4 shrink-0 text-orange-500" />
          <span className="text-sm font-extrabold text-orange-700">
            ماذا يصير لو ما رديت على المكالمة؟
          </span>
        </div>
        <ChevronDown
          className={cn(
            'h-4 w-4 shrink-0 text-orange-400 transition-transform duration-200',
            open && 'rotate-180',
          )}
        />
      </button>
      {open && (
        <div className="rounded-b-xl border border-t-0 border-orange-200/60 bg-orange-50/40 px-4 pb-4 pt-3 text-sm font-bold leading-relaxed text-orange-800">
          بنحاول نتصل فيك{' '}
          <strong className="font-extrabold">3 مرات خلال أوقات العمل</strong>. لو ما وصلنا — الطلب
          يتأجل أو يتلغى تلقائياً. عشان ما تفوّتك الفرصة،{' '}
          <a
            href={whatsappLink}
            target="_blank"
            rel="noreferrer"
            className="font-extrabold text-orange-900 underline underline-offset-2"
          >
            راسلنا على واتساب
          </a>{' '}
          لو تعذّر الرد، ونتفق على موعد مناسب.
        </div>
      )}
    </div>
  )
}

function Section({
  title,
  eyebrow,
  description,
  children,
}: {
  title: string
  eyebrow?: string
  description?: string
  children: React.ReactNode
}) {
  return (
    <section className="mt-10">
      {eyebrow && (
        <p className="mb-1 text-xs font-extrabold uppercase tracking-[0.25em] text-teal">
          {eyebrow}
        </p>
      )}
      <h2 className="text-2xl font-extrabold text-charcoal md:text-3xl">{title}</h2>
      {description && (
        <p className="mt-2 text-sm font-bold text-charcoal/60">{description}</p>
      )}
      <div className="mt-5">{children}</div>
    </section>
  )
}

function TimelineStep({
  icon: Icon,
  title,
  time,
  body,
  tone,
}: {
  icon: typeof PhoneCall
  title: string
  time: string
  body: string
  tone?: 'active'
}) {
  const active = tone === 'active'
  return (
    <li className="relative">
      <span
        className={cn(
          'absolute -right-[37px] top-2 flex h-10 w-10 items-center justify-center rounded-full border-4 border-ivory',
          active
            ? 'bg-teal text-white shadow-lg shadow-teal/30 ring-4 ring-teal/15'
            : 'bg-mist text-teal',
        )}
      >
        <Icon className="h-4 w-4" />
      </span>
      <div
        className={cn(
          'ms-2 rounded-2xl bg-white p-4 shadow-sm',
          active && 'ring-2 ring-teal/20',
        )}
      >
        <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-extrabold text-charcoal">{title}</h3>
          <span
            className={cn(
              'rounded-full px-3 py-1 text-[11px] font-extrabold',
              active ? 'bg-teal/10 text-teal-dark' : 'bg-mist text-charcoal/70',
            )}
          >
            {time}
          </span>
        </div>
        <p className="text-sm font-bold text-charcoal/60">{body}</p>
      </div>
    </li>
  )
}

function ResultCard({
  day,
  title,
  body,
  icon: Icon,
  accentBg,
  accentText,
}: {
  day: string
  title: string
  body: string
  icon: typeof Sparkles
  accentBg: string
  accentText: string
}) {
  return (
    <div className="rounded-2xl border border-sage/20 bg-white p-5 shadow-sm transition hover:shadow-md">
      <div
        className={cn(
          'mb-3 flex h-10 w-10 items-center justify-center rounded-xl',
          accentBg,
        )}
      >
        <Icon className={cn('h-5 w-5', accentText)} />
      </div>
      <p className="text-[11px] font-extrabold uppercase tracking-wider text-teal-dark">
        {day}
      </p>
      <h4 className="mt-1 text-lg font-extrabold text-charcoal">{title}</h4>
      <p className="mt-2 text-sm font-bold leading-relaxed text-charcoal/60">{body}</p>
    </div>
  )
}

function SummaryRow({
  label,
  value,
  highlight,
}: {
  label: string
  value: string
  highlight?: boolean
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-sm font-bold text-charcoal/65">{label}</span>
      <span
        className={cn(
          'text-sm font-extrabold',
          highlight ? 'text-teal' : 'text-charcoal',
        )}
      >
        {value}
      </span>
    </div>
  )
}

function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false)
  return (
    <button
      onClick={() => setOpen((v) => !v)}
      className="w-full overflow-hidden rounded-2xl border border-sage/20 bg-white text-right transition hover:border-teal/20"
    >
      <div className="flex items-center justify-between px-5 py-4">
        <span className="text-sm font-extrabold text-charcoal">{q}</span>
        <ChevronDown
          className={cn(
            'h-4 w-4 shrink-0 text-charcoal/40 transition-transform duration-200',
            open && 'rotate-180',
          )}
        />
      </div>
      {open && (
        <div className="border-t border-sage/15 bg-mist/30 px-5 py-4 text-sm font-bold leading-relaxed text-charcoal/70">
          {a}
        </div>
      )}
    </button>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// STATIC DATA
// ─────────────────────────────────────────────────────────────────────────────

const THANK_YOU_PHOTO_REVIEWS = [
  '/images/reviews/molien/18.png',
  '/images/reviews/molien/8.png',
  '/images/reviews/molien/9.png',
  '/images/reviews/molien/14.png',
  '/images/reviews/molien/11.png',
  '/images/reviews/molien/12.png',
  '/images/reviews/molien/13.png',
].flatMap((image) => {
  const review = MOLIEN_DROPS_REVIEWS.find((r) => r.image === image)
  return review ? [review] : []
})

const TESTIMONIALS = [
  {
    name: 'أحمد',
    city: 'الرياض',
    quote:
      'أنا كان عندي كحة ناشفة من الدخان من 4 سنين، أول أسبوع حسيت فرق كبير. الحين ما أبدأ يومي إلا فيه.',
  },
  {
    name: 'سارة',
    city: 'جدة',
    quote:
      'موسم الغبار يقتلني. مع بخاخ الجيوب صار نومي أهدى وما عاد أصحى مكتومة. شكراً نفس 💚',
  },
  {
    name: 'فهد',
    city: 'الدمام',
    quote:
      'طلبت وتواصلوا معاي خلال 5 دقائق. التوصيل وصل بسرعة والمنتج فعلاً ينعش الصدر من أول استخدام.',
  },
]

const FAQS = [
  {
    q: 'متى راح يتم التوصيل؟',
    a: 'بنشحن الطلب بنفس اليوم بعد تأكيد المكالمة. التوصيل عادة من 2 إلى 5 أيام عمل لجميع مناطق المملكة، وأحياناً أسرع داخل المدن الرئيسية.',
  },
  {
    q: 'هل أدفع الحين أو عند الاستلام؟',
    a: 'الدفع عند الاستلام كاش أو شبكة. ما تدفع ولا ريال الآن. تستلم وتتأكد من الطلب ثم تسلّم المبلغ للمندوب.',
  },
  {
    q: 'لو ما رد المندوب أو ما وصلت المكالمة؟',
    a: 'إذا ما توصلك مكالمة خلال 30 دقيقة بأوقات العمل (9 ص - 9 م)، تواصل معنا على واتساب وبنرد عليك مباشرة ونتابع طلبك.',
  },
  {
    q: 'هل المنتج طبيعي ومصرّح؟',
    a: 'نعم — تركيبة عشبية 100% مصرّحة من هيئة الغذاء والدواء السعودية (SFDA)، آمنة للاستخدام اليومي ولا تسبب الإدمان أو الجفاف.',
  },
  {
    q: 'هل يمكنني تعديل العنوان بعد الطلب؟',
    a: 'أكيد. قبل ما يخرج الطلب من المستودع نقدر نعدل العنوان أو الكمية. راسلنا على الواتساب برقم طلبك.',
  },
]
