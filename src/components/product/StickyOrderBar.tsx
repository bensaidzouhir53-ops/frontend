'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ShieldCheck } from 'lucide-react'

export default function StickyOrderBar({ dark: _dark = false }: { dark?: boolean }) {
  const [formVisible, setFormVisible] = useState(false)

  useEffect(() => {
    const form = document.getElementById('quick-order')
    if (!form) return

    const observer = new IntersectionObserver(
      ([entry]) => setFormVisible(entry.isIntersecting),
      { threshold: 0.25 },
    )
    observer.observe(form)
    return () => observer.disconnect()
  }, [])

  if (formVisible) return null

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 bg-transparent px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 lg:hidden"
      dir="rtl"
    >
      <Link
        href="#quick-order"
        className="pointer-events-auto mx-auto flex min-h-[52px] w-full max-w-md items-center justify-center gap-2 rounded-2xl bg-teal px-4 text-[15px] font-extrabold text-white shadow-[0_10px_24px_rgba(15,118,110,0.4)] transition-colors hover:bg-teal-dark active:scale-[0.98]"
      >
        <ShieldCheck className="h-5 w-5 shrink-0" />
        <span>أكمل طلبك — الدفع عند الاستلام</span>
      </Link>
    </div>
  )
}
