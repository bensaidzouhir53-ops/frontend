import type { Metadata } from 'next'
import ThankYouView from './ThankYouView'

export const metadata: Metadata = {
  title: 'تم استلام طلبك بنجاح | نفس',
  description: 'شكراً لطلبك من نفس. سيتم التواصل معك خلال 10 دقائق لتأكيد التوصيل.',
  robots: { index: false, follow: false },
}

interface ThankYouPageProps {
  searchParams: Promise<{ order?: string; total?: string; products?: string }>
}

export default async function ThankYouPage({ searchParams }: ThankYouPageProps) {
  const params = await searchParams
  const productSlugsFromQuery = (params.products ?? '')
    .split(',')
    .map((slug) => slug.trim())
    .filter(Boolean)

  return (
    <ThankYouView
      fallbackOrderNumber={params.order ?? ''}
      fallbackTotal={params.total ? Number(params.total) : null}
      productSlugsFromQuery={productSlugsFromQuery}
    />
  )
}
