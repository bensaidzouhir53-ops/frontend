import {
  AudioLines,
  CalendarClock,
  Check,
  Cigarette,
  CloudFog,
  Droplets,
  HeartPulse,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  Wind,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import { cn } from '@/lib/utils'

const POINT_ICONS: { test: RegExp; icon: LucideIcon }[] = [
  { test: /مستشفى|أكسجين|طوارئ|أجهزة/, icon: HeartPulse },
  { test: /نوم|نومة|تنام|مخنوق/, icon: Moon },
  { test: /بلغم/, icon: Droplets },
  { test: /كحة|كحتك|الكح|صفير/, icon: AudioLines },
  { test: /طاقة|نشاط|لياقة|درج|تمشي/, icon: Zap },
  { test: /مناعة|SFDA|آمن|معتمد/, icon: ShieldCheck },
  { test: /دخان|شيش|تدخن|قطران|نيكوتين/, icon: Cigarette },
  { test: /غبار|مكيف|سموم/, icon: CloudFog },
  { test: /شهر|سنة|سنتين/, icon: CalendarClock },
  { test: /ينظّف|تنظيف|غسيل|تطهير/, icon: Sparkles },
  { test: /كتمة|نفس|تنفس|صدر|رئة|شعب|ثقل|مجاري|يفتح/, icon: Wind },
]

export function iconForPoint(text: string): LucideIcon {
  return POINT_ICONS.find((rule) => rule.test.test(text))?.icon ?? Sun
}

export default function PremiumBullet({
  icon: Icon = Check,
  tone = 'gold',
  size = 'md',
}: {
  icon?: LucideIcon
  tone?: 'gold' | 'teal' | 'danger'
  size?: 'sm' | 'md' | 'lg'
}) {
  return (
    <span
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center',
        size === 'sm' && 'h-7 w-7',
        size === 'md' && 'h-9 w-9',
        size === 'lg' && 'h-11 w-11',
      )}
      aria-hidden
    >
      <span
        className={cn(
          'absolute inset-0 rounded-full shadow-sm',
          tone === 'danger' ? 'bg-red-800' : 'bg-teal-dark',
        )}
      />
      <span
        className={cn(
          'absolute rounded-full',
          size === 'sm' ? 'inset-[1.5px]' : 'inset-[2.5px]',
          tone === 'gold' && 'bg-gradient-to-b from-[#FFF6DE] to-[#D7A85C]',
          tone === 'teal' && 'bg-gradient-to-b from-white to-[#C9E6E1]',
          tone === 'danger' && 'bg-gradient-to-b from-[#FFF5F5] to-[#F3B4B4]',
        )}
      />
      <Icon
        className={cn(
          'relative',
          size === 'sm' && 'h-3.5 w-3.5',
          size === 'md' && 'h-[18px] w-[18px]',
          size === 'lg' && 'h-5 w-5',
          tone === 'danger' ? 'text-red-700' : 'text-teal-dark',
        )}
        strokeWidth={2.75}
      />
    </span>
  )
}
