'use client'

import { useEffect, useState } from 'react'
import { ShieldCheck } from 'lucide-react'

export default function StickyOrderBar({ dark: _dark = false }: { dark?: boolean }) {
  const [ctaVisible, setCtaVisible] = useState(false)

  // Hide sticky bar when the offer CTA button is scrolled into view
  useEffect(() => {
    const cta = document.querySelector('[data-offers-cta]')
    if (!cta) return

    const observer = new IntersectionObserver(
      ([entry]) => setCtaVisible(entry.isIntersecting),
      { threshold: 0.5 },
    )
    observer.observe(cta)
    return () => observer.disconnect()
  }, [])

  if (ctaVisible) return null

  function scrollToOffer() {
    const offer = document.getElementById('offer')
    if (!offer) return
    offer.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 bg-transparent px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 lg:hidden"
      dir="rtl"
    >
      <button
        type="button"
        onClick={scrollToOffer}
        className="pointer-events-auto mx-auto flex min-h-[54px] w-full max-w-md items-center justify-center gap-2 rounded-2xl bg-teal px-4 text-[15px] font-extrabold text-white shadow-[0_10px_28px_rgba(15,118,110,0.45)] transition-colors hover:bg-teal-dark active:scale-[0.98]"
      >
        <ShieldCheck className="h-5 w-5 shrink-0" />
        <span>اطلب الآن — الدفع عند الاستلام</span>
      </button>
    </div>
  )
}
