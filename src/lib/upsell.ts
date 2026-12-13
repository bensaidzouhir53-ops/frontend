import type { UpsellData } from '@/types'

export const UPSELL_PRICE = 99
export const UPSELL_OFFER_COUNTDOWN_SECONDS = 25
/** Milliseconds to wait after order success before showing the upsell popup. */
export const UPSELL_DELAY_MS = 0

/** The fixed upsell product shown after every order. */
export const DEOS_UPSELL: UpsellData = {
  product_slug: 'deos-supplement',
  name_ar: 'ودّع ريحة الفم والجسم المزعجة — وخلّك منعش من الداخل',
  price: 99,
  regular_price: 149,
  offer_text:
    'مو مزيل عرق من برّا وبس. هالمكمّل يشتغل من جوّا عشان ريحة الفم والجسم تخف، وتطلع من البيت وانت واثق ومرتاح. كبسولات سهلة، وتقدر تضيفها لطلبك الحين بـ 99 ريال.',
  image: '/images/deos-upsell.jpg',
}

/** @deprecated Use DEOS_UPSELL */
export const CIGARETTE_FILTER_UPSELL: UpsellData = DEOS_UPSELL

export const UPSELL_OFFER_TEXT = DEOS_UPSELL.offer_text

export const PENDING_UPSELL_STORAGE_KEY = 'nasama_pending_upsell'

export function storePendingUpsell(upsell: UpsellData): void {
  try {
    sessionStorage.setItem(PENDING_UPSELL_STORAGE_KEY, JSON.stringify(upsell))
  } catch {
    // sessionStorage unavailable (SSR / private mode)
  }
}

export function clearPendingUpsell(): void {
  try {
    sessionStorage.removeItem(PENDING_UPSELL_STORAGE_KEY)
  } catch {
    // ignore
  }
}

export function readPendingUpsell(): UpsellData | null {
  try {
    const raw = sessionStorage.getItem(PENDING_UPSELL_STORAGE_KEY)
    if (!raw) return null
    return JSON.parse(raw) as UpsellData
  } catch {
    return null
  }
}
