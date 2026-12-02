import Image from 'next/image'
import { Clock } from 'lucide-react'
import type { DayProcessContent } from '@/lib/productPageSections'
import PremiumBullet, { iconForPoint } from '@/components/shared/PremiumBullet'

interface ProductDayProcessSectionProps {
  content: DayProcessContent
  white?: boolean
  textFirst?: boolean
  flush?: boolean
}

export default function ProductDayProcessSection({
  content,
  white = false,
  textFirst = false,
  flush = false,
}: ProductDayProcessSectionProps) {
  return (
    <section
      className={`perf-section relative overflow-hidden py-16 md:py-24 ${
        flush
          ? 'bg-transparent'
          : white
            ? 'bg-white'
            : 'bg-gradient-to-br from-teal-dark via-apothecary-dark to-charcoal'
      }`}
    >
      {!white && (
        <>
          <div
            className="pointer-events-none absolute right-0 top-0 h-80 w-80 rounded-full bg-teal/20 opacity-40"
            aria-hidden
          />
          <div
            className="pointer-events-none absolute bottom-0 left-0 h-64 w-64 rounded-full bg-gold/10 opacity-30"
            aria-hidden
          />
        </>
      )}

      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-12 text-center md:mb-16">
          <div
            className={`mb-4 inline-flex items-center gap-2 rounded-full border px-5 py-2 text-sm font-bold ${
              white
                ? 'border-teal/20 bg-teal/10 text-teal'
                : 'border-white/20 bg-white/10 text-gold'
            }`}
          >
            <Clock className="h-4 w-4" />
            رحلة الـ 28 يوم
          </div>
          <h2 className={`text-3xl font-extrabold tracking-tight md:text-4xl ${white ? 'text-charcoal' : 'text-white'}`}>
            كيف يتغير تنفسك خلال 28 يوم؟
          </h2>
          <p
            className={`mx-auto mt-4 max-w-2xl text-base font-medium leading-relaxed md:text-lg ${
              white ? 'text-charcoal/70' : 'text-white/75'
            }`}
          >
            روتين يومي بسيط — كل أسبوع تحس بفرق أوضح لين ترجع تتنفس براحة كاملة.
          </p>
        </div>

        <div className="flex flex-col items-stretch gap-12 lg:flex-row lg:gap-16">
          {/* Timeline — left visually in RTL */}
          <div className={`w-full space-y-8 lg:order-1 lg:w-1/2 ${textFirst ? 'order-1' : 'order-2'}`}>
            {content.phases.map((phase) => (
              <div key={phase.period} className="text-right">
                <div
                  className={`mb-4 inline-flex items-center gap-2 rounded-full px-5 py-2.5 shadow-md ${
                    white ? 'border border-teal/20 bg-teal/5' : 'bg-white'
                  }`}
                >
                  <Clock className="h-4 w-4 shrink-0 text-teal" />
                  <span className="text-sm font-extrabold text-teal-dark md:text-base">
                    {phase.period} : {phase.title}
                  </span>
                </div>

                <ul className="mb-4 space-y-2.5">
                  {phase.benefits.map((benefit) => (
                    <li
                      key={benefit}
                      className={`flex items-center gap-3 rounded-2xl px-3 py-2.5 ${
                        white
                          ? 'bg-[#FFF9EE] shadow-sm ring-1 ring-[#E6C36A]/70'
                          : 'bg-white/10 ring-1 ring-[#E6C36A]/40'
                      }`}
                    >
                      <PremiumBullet icon={iconForPoint(benefit)} />
                      <span
                        className={`min-w-0 flex-1 text-right text-base font-bold leading-relaxed md:text-lg ${
                          white ? 'text-charcoal' : 'text-white'
                        }`}
                      >
                        {benefit}
                      </span>
                    </li>
                  ))}
                </ul>

                <div
                  className={`rounded-2xl border px-5 py-4 text-sm font-bold leading-relaxed md:text-base ${
                    white
                      ? 'border-teal/15 bg-teal/5 text-teal-dark'
                      : 'border-teal-light/40 bg-white/5 text-white/85'
                  }`}
                >
                  {phase.stat}
                </div>
              </div>
            ))}
          </div>

          {/* Image card — right visually in RTL */}
          <div className={`w-full lg:order-2 lg:w-1/2 ${textFirst ? 'order-2' : 'order-1'}`}>
            <div
              className={`relative mx-auto aspect-[3/4] max-w-md overflow-hidden rounded-[2rem] lg:aspect-[4/5] lg:max-w-none ${
                white ? 'shadow-xl' : 'border border-gold/25 shadow-2xl shadow-black/30'
              }`}
            >
              <Image
                src={content.image}
                alt={content.imageAlt}
                fill
                sizes="(max-width: 1024px) 100vw, 480px"
                loading="lazy"
                className="object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-charcoal via-charcoal/40 to-transparent" />
              <div className="absolute bottom-0 right-0 left-0 p-6 text-right md:p-8">
                <p className="mb-3 text-xl font-extrabold leading-snug text-white md:text-2xl">
                  {content.overlayTitle}
                </p>
                <p className="text-sm font-medium leading-relaxed text-white/85 md:text-base">
                  {content.overlayDesc}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
