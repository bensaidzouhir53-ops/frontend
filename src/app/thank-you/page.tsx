import type { Metadata } from 'next'
import ThankYouView from './ThankYouView'

export const metadata: Metadata = {
  title: 'تم طلبك — بنتصل خلال 10 دقايق | نَفَس',
  description: 'طلبك وصل. بنتصل خلال أقل من 10 دقايق من رقم يمكن ما تعرفه عشان نأكد العنوان، ولو الطلب بعد الدوام فالمكالمة باكر الصبح.',
  robots: { index: false, follow: false },
}

interface ThankYouPageProps {
  searchParams: Promise<{ order?: string; total?: string; name?: string; phone?: string }>
}

export default async function ThankYouPage({ searchParams }: ThankYouPageProps) {
  const params = await searchParams
  return (
    <ThankYouView
      fallbackOrderNumber={params.order ?? ''}
      fallbackTotal={params.total ? Number(params.total) : null}
      fallbackName={params.name ?? ''}
      fallbackPhone={params.phone ?? ''}
    />
  )
}
