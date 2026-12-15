export function buildThankYouPath(input: {
  orderNumber: string
  total: number
  name?: string
  phone?: string
  /** Product slugs from the order — used so the mullein ebook still shows if storage is cleared on mobile. */
  products?: string[]
}): string {
  const params = new URLSearchParams()
  if (input.orderNumber) params.set('order', input.orderNumber)
  if (Number.isFinite(input.total)) params.set('total', String(input.total))
  const firstName = (input.name || '').trim().split(/\s+/)[0]
  if (firstName) params.set('name', firstName)
  const phone = (input.phone || '').trim()
  if (phone) params.set('phone', phone)
  const products = (input.products ?? [])
    .map((slug) => slug.trim())
    .filter(Boolean)
  if (products.length > 0) {
    params.set('products', Array.from(new Set(products)).join(','))
  }
  const query = params.toString()
  return query ? `/thank-you?${query}` : '/thank-you'
}
