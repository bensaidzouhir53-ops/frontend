export const NASAMA_ORDER_STORAGE_KEY = 'nasama_order'

export type StoredOrderItem = {
  slug: string
  name_ar: string
  qty: number
  price: number
  image: string
}

export type StoredUpsellItem = {
  slug: string
  name_ar: string
  price: number
  image?: string
}

export type StoredOrder = {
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

function parseOrder(raw: string | null): StoredOrder | null {
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as StoredOrder
    if (!parsed || typeof parsed !== 'object') return null
    return parsed
  } catch {
    return null
  }
}

/** Write order to sessionStorage + localStorage so thank-you still works on mobile. */
export function saveStoredOrder(order: StoredOrder): void {
  if (typeof window === 'undefined') return
  const raw = JSON.stringify(order)
  try {
    sessionStorage.setItem(NASAMA_ORDER_STORAGE_KEY, raw)
  } catch {
    // sessionStorage unavailable
  }
  try {
    localStorage.setItem(NASAMA_ORDER_STORAGE_KEY, raw)
  } catch {
    // localStorage unavailable
  }
}

/** Prefer sessionStorage, then fall back to localStorage (common on mobile browsers). */
export function readStoredOrder(): StoredOrder | null {
  if (typeof window === 'undefined') return null
  try {
    const fromSession = parseOrder(sessionStorage.getItem(NASAMA_ORDER_STORAGE_KEY))
    if (fromSession) return fromSession
  } catch {
    // sessionStorage unavailable
  }
  try {
    return parseOrder(localStorage.getItem(NASAMA_ORDER_STORAGE_KEY))
  } catch {
    return null
  }
}

export function getStoredOrderProductSlugs(order: StoredOrder | null | undefined): string[] {
  if (!order) return []
  const slugs: string[] = []
  for (const item of order.items ?? []) {
    if (item?.slug) slugs.push(item.slug)
  }
  if (order.upsell_item?.slug) slugs.push(order.upsell_item.slug)
  return slugs
}
