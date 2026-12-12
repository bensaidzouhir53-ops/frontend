import type { UpsellData } from '@/types'

export const UPSELL_PRICE = 99
export const UPSELL_OFFER_COUNTDOWN_SECONDS = 25
/** Milliseconds to wait after order success before showing the upsell popup. */
export const UPSELL_DELAY_MS = 0

/** The fixed upsell product shown after every order. */
export const CIGARETTE_FILTER_UPSELL: UpsellData = {
  product_slug: 'cigarette-filter',
  name_ar: 'منفضة سجائر للسيارة تجمع الرماد وتخلي سيارتك أرتب',
  price: 99,
  regular_price: 149,
  offer_text: 'رماد السجائر في سيارتك؟ هذي المنفضة تجمعه تلقائياً وما تحتاج تدور على مكان ترمي فيه — سيارتك تبقى نظيفة وانت مرتاح البال 🚗✨',
  image: '/images/cigarette-filter-upsell.jpg',
}

export const UPSELL_OFFER_TEXT =
  'يُقلّل الضرر ويُنقّي الدخان من الشوائب والقطران — استمتع بتجربة تدخين أنظف وأخف على رئتيك مع كل سيجارة 🚬✨'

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
