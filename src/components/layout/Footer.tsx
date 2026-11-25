'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { FileText, Headset, MessageCircle, ShieldCheck, Truck, type LucideIcon } from 'lucide-react'
import LungLogo from '@/components/brand/LungLogo'
import { buildGeneralWhatsAppUrl } from '@/lib/contact'

const FOOTER_LINKS: { href: string; label: string; icon: LucideIcon }[] = [
  { href: '/shipping-returns', label: 'الشحن والإرجاع', icon: Truck },
  { href: '/privacy', label: 'سياسة الخصوصية', icon: ShieldCheck },
  { href: '/terms', label: 'الشروط والأحكام', icon: FileText },
  { href: '/contact', label: 'تواصل معنا', icon: Headset },
]

export default function Footer() {
  const pathname = usePathname()
  const isSafePage = pathname === '/lp'
  const year = new Date().getFullYear()

  return (
    <footer className="border-t border-[#E6C36A]/50 bg-teal-dark text-white" dir="rtl">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
        <div className="grid gap-10 md:grid-cols-[minmax(0,1.3fr)_minmax(0,0.9fr)_minmax(0,0.9fr)] md:gap-12">
          <div className="min-w-0">
            <Link href="/" className="inline-flex items-center gap-3">
              <span className="relative flex h-14 w-14 shrink-0 items-center justify-center">
                <span className="absolute inset-0 rounded-2xl bg-gradient-to-b from-[#FFF6DE] to-[#D7A85C] shadow-sm ring-1 ring-[#E6C36A]" />
                <LungLogo className="relative h-10 w-10" />
              </span>
              <span className="min-w-0">
                <span className="block text-2xl font-extrabold leading-none text-white sm:text-3xl">نَفَس</span>
                <span className="mt-1.5 block text-sm font-extrabold text-[#F6E3B0]">الكنز الأخضر</span>
              </span>
            </Link>
            <p className="mt-5 max-w-md text-sm font-bold leading-relaxed text-white/75 sm:text-[15px]">
              {isSafePage
                ? 'نَفَس متجر إلكتروني سعودي. طلب واضح، دعم سريع، وتوصيل داخل المملكة بالدفع عند الاستلام.'
                : 'نَفَس بيت الأعشاب — متجر سعودي للبخاخات والقطرات العشبية من أعشاب نقية. روتين يومي يرافقك في ظروف السعودية: غبار، مكيفات، شيشة، وغبار الدوام. توصيل لكل المناطق والدفع عند الاستلام.'}
            </p>
          </div>

          <nav aria-label="روابط التذييل" className="min-w-0">
            <p className="mb-4 text-sm font-extrabold tracking-wide text-[#F6E3B0]">روابط مفيدة</p>
            <ul className="flex flex-col gap-2">
              {FOOTER_LINKS.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="flex min-h-11 items-center gap-3 rounded-2xl border border-gold/20 bg-white/[0.04] px-3 py-2 transition-colors hover:border-[#E6C36A]/70 hover:bg-white/[0.07]"
                  >
                    <GoldMark icon={link.icon} />
                    <span className="text-sm font-extrabold text-white">{link.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="min-w-0">
            <p className="mb-4 text-sm font-extrabold tracking-wide text-[#F6E3B0]">نحن هنا لخدمتك</p>
            <a
              href={buildGeneralWhatsAppUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-14 w-full items-center justify-center gap-3 rounded-2xl border border-[#E6C36A] bg-gradient-to-b from-[#F8E7C2] to-[#C9963A] px-4 text-charcoal shadow-[0_10px_22px_rgba(184,136,56,0.28)] transition-colors hover:from-[#FFF6DE] hover:to-[#B88838]"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-teal-dark text-[#F6E3B0]">
                <MessageCircle className="h-[18px] w-[18px]" strokeWidth={2.25} />
              </span>
              <span className="text-base font-extrabold">تواصل عبر واتساب</span>
            </a>
          </div>
        </div>

        <div className="mt-10 border-t border-[#E6C36A]/25 pt-5 text-center">
          <p className="text-sm font-bold text-white/70">
            جميع الحقوق محفوظة © {year}{' '}
            <span className="font-extrabold text-[#F6E3B0]">نَفَس</span>
          </p>
        </div>
      </div>
    </footer>
  )
}

function GoldMark({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <span className="relative flex h-9 w-9 shrink-0 items-center justify-center">
      <span className="absolute inset-0 rounded-xl bg-teal-dark ring-1 ring-[#E6C36A]/80" />
      <span className="absolute inset-[2px] rounded-[10px] bg-gradient-to-b from-[#FFF6DE] to-[#D7A85C]" />
      <Icon className="relative h-4 w-4 text-teal-dark" strokeWidth={2.25} />
    </span>
  )
}
