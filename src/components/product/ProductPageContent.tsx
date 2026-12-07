/* eslint-disable @next/next/no-img-element */
import Image from 'next/image'
import Link from 'next/link'
import { 
  ShieldCheck, Star, CheckCircle2, ChevronLeft, ArrowLeft, 
  Leaf, Zap, Wind, HeartPulse,
  BellRing, Truck, HeartHandshake, CircleCheckBig
} from 'lucide-react'
import type { Product } from '@/types'
import { getDefaultOffer, getMaxOfferSavings, isMolienDropsProduct } from '@/lib/products'
import OfferSelector from '@/components/product/OfferSelector'
import StickyOrderBar from '@/components/product/StickyOrderBar'
import ProductDayProcessSection from '@/components/product/ProductDayProcessSection'
import ProductResultsSection from '@/components/product/ProductResultsSection'
import ProductBeforeAfterSection from '@/components/product/ProductBeforeAfterSection'
import ProductStatsSection from '@/components/product/ProductStatsSection'
import ProductTrustOriginSection from '@/components/product/ProductTrustOriginSection'
import ProductFacebookSocialProofSection from '@/components/product/ProductFacebookSocialProofSection'
import ProductAgitationSection from '@/components/product/ProductAgitationSection'
import ProductImageReviewsSection from '@/components/product/ProductImageReviewsSection'
import ProductComparisonSection from '@/components/product/ProductComparisonSection'
import HowToUseStep from '@/components/product/HowToUseStep'
import ProductReviewsGrid from '@/components/product/ProductReviewsGrid'
import TrustBadges from '@/components/shared/TrustBadges'
import FAQAccordion from '@/components/shared/FAQAccordion'
import ProductViewTracker from '@/components/shared/ProductViewTracker'
import PremiumBullet, { iconForPoint } from '@/components/shared/PremiumBullet'
import { DEFAULT_PRODUCT_REVIEWS, HERBAL_LUNG_SPRAY_REVIEWS, MOLIEN_DROPS_REVIEWS } from '@/lib/productReviews'
import { getProductPageSections, hasFullProductPage } from '@/lib/productPageSections'

interface ProductPageContentProps {
  product: Product
  crossSellProducts: Product[]
}

function isGifPath(path: string): boolean {
  return path.trim().toLowerCase().endsWith('.gif')
}

export default function ProductPageContent({
  product,
  crossSellProducts,
}: ProductPageContentProps) {
  const sections = getProductPageSections(product.slug)
  const isMolien = isMolienDropsProduct(product.slug)
  const greenPage = product.slug === 'breathdetox-mullein'
  const darkSectionBg = 'bg-gradient-to-br from-teal-dark via-apothecary-dark to-charcoal'
  const sectionBg = (lightBg: string) =>
    greenPage ? 'bg-transparent' : isMolien ? darkSectionBg : lightBg
  const leadBg = (lightBg: string) => (greenPage ? 'bg-transparent' : isMolien ? 'bg-white' : lightBg)
  const leadFrame = isMolien ? 'shadow-xl' : 'border-8 border-white shadow-2xl'
  const headingText = greenPage || isMolien ? 'text-white' : 'text-charcoal'
  const bodyText = greenPage || isMolien ? 'text-white/75' : 'text-charcoal/70'
  const sectionBadge = greenPage || isMolien
    ? 'border-white/20 bg-white/10 text-gold'
    : 'border-teal/20 bg-teal/10 text-teal'
  const molienWhiteSections = isMolien && !greenPage
  const cardSurface = greenPage
    ? 'border border-white/10 bg-white/5 shadow-sm backdrop-blur-sm'
    : 'border border-warm-border bg-white shadow-sm'
  const softBadge = greenPage
    ? 'border border-white/20 bg-white/10 text-gold'
    : 'border border-teal/20 bg-teal/10 text-teal shadow-sm'
  const solutionIcons = [
    { icon: ShieldCheck, color: 'text-teal' },
    { icon: Zap, color: 'text-gold' },
    { icon: Wind, color: 'text-blue-500' },
    { icon: HeartPulse, color: 'text-red-400' },
  ]
  const heroStats = isMolien
    ? [
        { value: '60', label: 'مل في العبوة' },
        { value: '2-3', label: 'قطرات بالجرعة' },
        { value: '100%', label: 'طبيعي' },
        { value: 'SFDA', label: 'مرخّص رسمياً' },
      ]
    : [
        { value: '30', label: 'مل في العبوة' },
        { value: '2-3', label: 'بخات بالجرعة' },
        { value: '100%', label: 'طبيعي' },
        { value: 'SFDA', label: 'مرخّص رسمياً' },
      ]
  const howToUseStats = isMolien
    ? [
        { value: '60', label: 'مل في العبوة' },
        { value: '2-3', label: 'قطرات بالجرعة' },
        { value: '2×', label: 'يومياً' },
        { value: '<60', label: 'ثانية باليوم' },
      ]
    : [
        { value: '30', label: 'مل في العبوة' },
        { value: '2-3', label: 'بخات بالجرعة' },
        { value: '2×', label: 'يومياً' },
        { value: '<10', label: 'ثوانٍ باليوم' },
      ]
  const premiumTrustBar = [
    { icon: CircleCheckBig, title: 'الدفع عند الاستلام', sub: 'بدون دفع أونلاين' },
    { icon: Truck, title: 'توصيل 2-4 أيام', sub: 'كل مدن المملكة' },
    { icon: HeartHandshake, title: 'ضمان 30 يوم', sub: 'استرجاع كامل' },
    { icon: ShieldCheck, title: 'مرخّص SFDA', sub: 'حلال · طبيعي' },
  ]
  const productReviews =
    sections.showImageReviews
      ? sections.reviewsKey === 'herbal-lung-spray'
        ? HERBAL_LUNG_SPRAY_REVIEWS
        : sections.reviewsKey === 'molien-drops'
          ? MOLIEN_DROPS_REVIEWS
          : DEFAULT_PRODUCT_REVIEWS
      : []

  const imageReviewsAfterTrust =
    sections.imageReviewsSection && sections.reviewsKey === 'molien-drops'
      ? MOLIEN_DROPS_REVIEWS
      : sections.imageReviewsSection && sections.reviewsKey === 'herbal-lung-spray'
        ? HERBAL_LUNG_SPRAY_REVIEWS
        : []

  return (
    <main
      dir="rtl"
      className={`min-h-screen pb-24 lg:pb-0 ${
        greenPage ? darkSectionBg : isMolien ? 'bg-white' : 'bg-ivory'
      }`}
    >
      <ProductViewTracker
        slug={product.slug}
        value={getDefaultOffer(product.slug).price}
      />
      {/* ── Breadcrumb ── */}
      <div
        className={`sticky top-[60px] z-40 border-b py-3 lg:top-[72px] ${
          greenPage
            ? 'border-white/10 bg-teal-dark/90 backdrop-blur-md'
            : 'border-sage/20 bg-white'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <nav
            className={`flex items-center gap-2 text-xs font-medium md:text-sm ${
              greenPage ? 'text-white/60' : 'text-charcoal/60'
            }`}
          >
            <Link href="/" className={`transition-colors ${greenPage ? 'hover:text-gold' : 'hover:text-teal'}`}>
              الرئيسية
            </Link>
            <ChevronLeft className="w-3.5 h-3.5" />
            <Link href="/products" className={`transition-colors ${greenPage ? 'hover:text-gold' : 'hover:text-teal'}`}>
              المنتجات
            </Link>
            <ChevronLeft className="w-3.5 h-3.5" />
            <span className={`max-w-[200px] line-clamp-1 font-bold ${greenPage ? 'text-gold' : 'text-teal'}`}>
              {product.nameAr}
            </span>
          </nav>
        </div>
      </div>

      {/* ── 1. Hero Section (The Buy Box) ── */}
      <section
        className={`relative overflow-hidden py-8 sm:py-12 lg:py-16 ${
          greenPage ? 'bg-transparent' : 'bg-white'
        }`}
      >
        <div className="relative z-10 mx-auto max-w-container px-4 sm:px-6 lg:px-8">
          <div
            className={`grid items-start gap-8 sm:gap-10 ${
              isMolien
                ? 'md:grid-cols-2 md:gap-10 lg:gap-14'
                : 'lg:grid-cols-2 lg:items-center lg:gap-16'
            }`}
          >
            {/* Image */}
            <div
              className={`w-full ${
                isMolien ? 'order-1 md:order-2' : 'order-1 lg:order-1'
              }`}
            >
              <div
                className={`relative mx-auto w-full ${
                  isMolien ? 'max-w-lg md:max-w-none' : 'max-w-md lg:max-w-xl'
                }`}
              >
                <div
                  className={`absolute inset-0 scale-150 rounded-full blur-3xl ${
                    greenPage ? 'bg-gold/10' : 'bg-teal/10'
                  }`}
                  aria-hidden="true"
                />
                <div
                  className={`relative aspect-[2/3] overflow-hidden rounded-3xl ${
                    greenPage
                      ? 'border-2 border-gold/30 bg-white/5 shadow-2xl shadow-black/30'
                      : isMolien
                        ? 'bg-white shadow-xl'
                        : 'border border-white/40 bg-surface-rose shadow-2xl'
                  }`}
                >
                  <Image
                    src={product.image}
                    alt={product.nameAr}
                    fill
                    priority
                    sizes={
                      isMolien
                        ? '(max-width: 768px) 100vw, 50vw'
                        : '(max-width: 640px) 100vw, (max-width: 1024px) 448px, 576px'
                    }
                    className="object-contain object-center"
                  />
                </div>

                <div className="mt-3 grid grid-cols-4 gap-2">
                  {heroStats.map((stat) => (
                    <div
                      key={stat.label}
                      className={`rounded-xl p-2.5 text-center backdrop-blur sm:p-3 ${
                        greenPage
                          ? 'border border-white/15 bg-white/10 shadow-black/20'
                          : 'border border-warm-border/70 bg-white/95 shadow-sm'
                      }`}
                    >
                      <p className={`text-base font-extrabold ${greenPage ? 'text-gold' : 'text-teal'}`}>
                        {stat.value}
                      </p>
                      <p
                        className={`line-clamp-1 text-[10px] font-medium ${
                          greenPage ? 'text-white/60' : 'text-charcoal/55'
                        }`}
                      >
                        {stat.label}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Content */}
            <div
              className={`w-full text-right ${
                isMolien ? 'order-2 md:order-1' : 'order-2 lg:order-2'
              }`}
            >
              <p className={`mb-3 text-sm font-bold ${greenPage ? 'text-gold' : 'text-teal'}`}>
                {isMolien
                  ? 'قطرات مرخّصة من هيئة الغذاء والدواء (SFDA)'
                  : 'بخاخ مرخّص من هيئة الغذاء والدواء (SFDA)'}
              </p>

              <h1
                className={`mb-4 text-[28px] font-extrabold leading-[1.15] tracking-tight text-balance sm:text-4xl lg:text-5xl ${
                  greenPage ? 'text-white' : 'text-charcoal'
                }`}
              >
                {product.nameAr}
              </h1>

              <p
                className={`mb-5 border-r-2 border-gold pr-4 text-base font-medium leading-relaxed sm:text-lg lg:text-xl ${
                  greenPage ? 'text-white/80' : 'text-charcoal/85'
                }`}
              >
                {product.descAr}
              </p>

              <div className="mb-5 flex flex-wrap items-center gap-2">
                <div className="flex gap-0.5">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className="h-4 w-4 fill-yellow-500 text-yellow-500 sm:h-5 sm:w-5" />
                  ))}
                </div>
                <span className={`text-sm font-extrabold sm:text-base ${greenPage ? 'text-gold' : 'text-teal'}`}>
                  4.9
                </span>
                <span className={`text-sm font-bold ${greenPage ? 'text-white/60' : 'text-charcoal/60'}`}>
                  (أكثر من 2,700 تقييم · مؤكدة)
                </span>
                {getMaxOfferSavings(product.slug) > 0 && (
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-extrabold ${
                      greenPage
                        ? 'border border-gold/30 bg-gold/10 text-gold'
                        : 'bg-teal/10 text-teal-dark'
                    }`}
                  >
                    وفّر حتى {getMaxOfferSavings(product.slug)} ريال سعودي
                  </span>
                )}
              </div>

              <div className="min-w-0">
                <OfferSelector product={product} dark={greenPage} />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Dark trust bar ── */}
      <section
        className={
          greenPage
            ? 'border-y border-white/10 bg-white/[0.04] text-white'
            : isMolien
              ? 'border-y border-sage/15 bg-white text-charcoal'
              : 'bg-charcoal text-white'
        }
      >
        <div className="mx-auto grid max-w-container grid-cols-2 gap-3 px-4 py-5 sm:gap-5 sm:px-6 sm:py-6 lg:grid-cols-4 lg:px-8">
          {premiumTrustBar.map((item) => {
            const Icon = item.icon
            return (
              <div key={item.title} className="flex items-center gap-3">
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl sm:h-12 sm:w-12 ${
                    greenPage || !isMolien
                      ? 'bg-gold/15 ring-1 ring-gold/40'
                      : 'bg-teal/10 ring-1 ring-teal/20'
                  }`}
                >
                  <Icon
                    className={`h-5 w-5 sm:h-6 sm:w-6 ${
                      greenPage || !isMolien ? 'text-gold' : 'text-teal'
                    }`}
                  />
                </div>
                <div className="min-w-0 text-right">
                  <p className="text-xs font-extrabold sm:text-sm">{item.title}</p>
                  <p
                    className={`text-[10px] sm:text-xs ${
                      greenPage || !isMolien ? 'text-white/60' : 'text-charcoal/55'
                    }`}
                  >
                    {item.sub}
                  </p>
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {/* ── 2. Pain Agitation Section (Text Right, Image Left) ── */}
      <section className={`overflow-hidden py-14 md:py-24 ${leadBg('bg-white')}`}>
        <div className="mx-auto max-w-container px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-center gap-12 lg:flex-row">
            <div className={`w-full text-right lg:order-1 lg:w-1/2 ${isMolien ? 'order-1' : 'order-2'}`}>
              <div
                className={`mb-5 inline-flex items-center gap-3 rounded-full px-5 py-2.5 text-sm font-extrabold text-white ${
                  greenPage
                    ? 'border border-gold/30 bg-gold/10 text-gold shadow-[0_4px_20px_rgba(0,0,0,0.25)]'
                    : 'bg-gradient-to-r from-teal-dark to-teal shadow-[0_4px_20px_rgba(15,118,110,0.35)]'
                }`}
              >
                <BellRing className="h-5 w-5" />
                {sections.painAlert}
              </div>
              <h2
                className={`mb-6 text-3xl font-extrabold leading-tight tracking-tight md:text-4xl ${
                  greenPage ? 'text-white' : 'text-charcoal'
                }`}
              >
                {sections.painTitle}
              </h2>
              <p
                className={`mb-8 text-lg font-medium leading-relaxed ${
                  greenPage ? 'text-white/75' : 'text-charcoal/70'
                }`}
              >
                {sections.painBody}
              </p>

              <div className="space-y-4">
                {sections.painPoints.map((item, i) => {
                  const solution = sections.solutionFeatures[i]
                  return (
                    <div
                      key={i}
                      className={`overflow-hidden rounded-2xl ${
                        greenPage ? 'border border-white/10' : 'border border-warm-border'
                      }`}
                    >
                      <div
                        className={`flex items-start gap-3 p-4 ${
                          greenPage ? 'bg-white/5' : 'bg-white'
                        }`}
                      >
                        <PremiumBullet icon={iconForPoint(item.text)} tone="danger" size="lg" />
                        <p
                          className={`text-[15px] font-bold leading-relaxed ${
                            greenPage ? 'text-white/85' : 'text-charcoal/80'
                          }`}
                        >
                          {item.text}
                        </p>
                      </div>
                      {solution && (
                        <div
                          className={`flex items-start gap-3 border-t p-4 ${
                            greenPage
                              ? 'border-white/10 bg-gold/10'
                              : 'border-teal/10 bg-teal/5'
                          }`}
                        >
                          <PremiumBullet icon={iconForPoint(solution.title)} size="lg" />
                          <p
                            className={`text-[15px] font-bold leading-relaxed ${
                              greenPage ? 'text-gold' : 'text-teal-dark'
                            }`}
                          >
                            {solution.title}
                          </p>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>

            <div className={`relative w-full lg:order-2 lg:w-1/2 ${isMolien ? 'order-2' : 'order-1'}`}>
              <div
                className={`relative aspect-[4/5] overflow-hidden rounded-[2rem] bg-gray-100 lg:min-h-[420px] ${leadFrame}`}
              >
                {sections.painGif && isGifPath(sections.painGif) ? (
                  <img
                    key={sections.painGif}
                    src={sections.painGif}
                    alt={sections.painImageAlt}
                    className="h-full w-full object-cover grayscale-[30%] contrast-125"
                    loading="lazy"
                    decoding="async"
                  />
                ) : sections.painVideo ? (
                  <video
                    src={`${sections.painVideo}#t=0.001`}
                    autoPlay
                    playsInline
                    muted
                    loop
                    preload="metadata"
                    poster={sections.painImage}
                    className="h-full w-full object-cover grayscale-[30%] contrast-125"
                    aria-label={sections.painImageAlt}
                  />
                ) : (
                  <img
                    src={sections.painImage}
                    alt={sections.painImageAlt}
                    className="h-full w-full object-cover grayscale-[30%] contrast-125"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-charcoal/80 via-transparent to-transparent" />
                <div className="absolute bottom-6 left-6 right-6 text-right">
                  <p className="mb-1 text-xl font-extrabold text-white drop-shadow-md shadow-black">
                    {sections.painOverlay}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {sections.agitation && (
        <ProductAgitationSection
          content={sections.agitation}
          dark={greenPage}
          white={molienWhiteSections}
          textFirst={isMolien}
          flush={greenPage}
        />
      )}

      {/* ── 3. Solution / Epiphany (Image Right, Text Left) ── */}
      <section className={`py-14 md:py-24 ${leadBg('bg-surface-rose')}`}>
        <div className="mx-auto max-w-container px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-center gap-12 lg:flex-row">
            <div className={`w-full lg:w-1/2 ${isMolien ? 'order-2 lg:order-2' : 'order-1'}`}>
              <div className={`relative aspect-[4/5] overflow-hidden rounded-[2rem] bg-gray-100 lg:min-h-[420px] ${leadFrame}`}>
                <Image
                  src={sections.solutionImage}
                  alt={sections.solutionImageAlt}
                  fill
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  className="object-cover"
                />
              </div>
            </div>

            <div className={`w-full text-right lg:w-1/2 ${isMolien ? 'order-1 lg:order-1' : 'order-2 lg:text-left'}`}>
              <div
                className={`mb-4 inline-flex items-center gap-2 rounded-full px-5 py-2 text-sm font-bold lg:flex-row-reverse ${softBadge}`}
              >
                <Leaf className="h-4 w-4" />
                {sections.solutionBadge}
              </div>
              <h2
                className={`mb-6 text-3xl font-extrabold leading-tight tracking-tight md:text-4xl ${
                  greenPage ? 'text-white' : 'text-charcoal'
                }`}
              >
                {sections.solutionTitle}
              </h2>
              <p
                className={`mb-8 text-lg font-medium leading-relaxed ${
                  greenPage ? 'text-white/75' : 'text-charcoal/70'
                }`}
              >
                {sections.solutionBody}
              </p>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {sections.solutionFeatures.map((feature, i) => {
                  const { icon: FeatureIcon } = solutionIcons[i] ?? solutionIcons[0]
                  return (
                    <div
                      key={i}
                      className={`group flex items-center justify-between gap-3 rounded-2xl p-4 transition-all lg:flex-row-reverse ${cardSurface} ${
                        greenPage ? 'hover:border-gold/40 hover:bg-white/10' : 'hover:border-teal/30 hover:shadow-md'
                      }`}
                    >
                      <span
                        className={`w-full text-right text-sm font-bold transition-colors lg:text-left ${
                          greenPage
                            ? 'text-white group-hover:text-gold'
                            : 'text-charcoal group-hover:text-teal'
                        }`}
                      >
                        {feature.title}
                      </span>
                      <PremiumBullet icon={FeatureIcon} size="lg" />
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── 4. Mechanism / How it works (Text Right, Image Left) ── */}
      <section className={`relative overflow-hidden py-16 md:py-24 ${leadBg('bg-white')}`}>
        <div
          className={`absolute left-0 top-1/4 h-96 w-96 -translate-x-1/2 rounded-full opacity-50 ${
            greenPage ? 'bg-gold/10' : 'bg-teal-light/10'
          }`}
        />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="flex flex-col lg:flex-row gap-12 lg:gap-20 items-center">
            
            <div className={`w-full text-right lg:order-1 lg:w-1/2 ${isMolien ? 'order-1' : 'order-2'}`}>
              <div
                className={`mb-4 inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-bold uppercase tracking-widest ${
                  greenPage
                    ? 'border border-white/15 bg-white/10 text-gold'
                    : 'bg-gray-100 text-charcoal/50'
                }`}
              >
                آلية العمل
              </div>
              <h2
                className={`mb-10 text-3xl font-extrabold leading-tight md:text-4xl ${
                  greenPage ? 'text-white' : 'text-charcoal'
                }`}
              >
                {sections.mechanismTitle}
              </h2>
              
              <div className="relative space-y-8">
                {sections.mechanismSteps.map((item) => (
                  <div key={item.step} className="relative flex gap-6 justify-start group">
                    {/* Glowing Step Number */}
                    <div className="relative flex-shrink-0 z-10">
                      <div
                        className={`absolute inset-0 rounded-full blur-md opacity-0 transition-opacity duration-500 group-hover:opacity-60 ${
                          greenPage ? 'bg-gold' : 'bg-teal'
                        }`}
                      />
                      <div
                        className={`relative flex h-12 w-12 items-center justify-center rounded-full text-xl font-extrabold text-white shadow-lg transition-transform duration-300 group-hover:scale-110 ${
                          greenPage
                            ? 'border-2 border-gold/40 bg-gradient-to-br from-gold to-gold-dark text-charcoal'
                            : 'border-2 border-white bg-gradient-to-br from-teal-dark to-teal'
                        }`}
                      >
                        {item.step}
                      </div>
                    </div>
                    <div className="text-right pt-2">
                      <h4
                        className={`mb-2 text-xl font-extrabold transition-colors ${
                          greenPage
                            ? 'text-white group-hover:text-gold'
                            : 'text-charcoal group-hover:text-teal'
                        }`}
                      >
                        {item.title}
                      </h4>
                      <p className={`font-medium leading-relaxed ${greenPage ? 'text-white/70' : 'text-charcoal/70'}`}>
                        {item.desc}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className={`w-full lg:order-2 lg:w-1/2 ${isMolien ? 'order-2' : 'order-1'}`}>
              <div
                className={`relative aspect-[4/5] overflow-hidden rounded-[2rem] bg-gradient-to-b from-slate-100 to-slate-200 lg:min-h-[420px] ${leadFrame}`}
              >
                {sections.mechanismVideo ? (
                  <video
                    src={`${sections.mechanismVideo}#t=0.001`}
                    autoPlay
                    playsInline
                    muted
                    loop
                    preload="metadata"
                    poster={sections.mechanismImage}
                    className="h-full w-full object-cover"
                    aria-label={sections.mechanismImageAlt}
                  />
                ) : (
                  <img
                    src={sections.mechanismImage}
                    alt={sections.mechanismImageAlt}
                    className="h-full w-full object-cover"
                    loading="lazy"
                    decoding="async"
                  />
                )}
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* ── 4.1 Results / Stats (molien) ── */}
      {sections.statsSection && (
        <ProductStatsSection
          content={sections.statsSection}
          dark={greenPage}
          white={molienWhiteSections}
          textFirst={isMolien}
          flush={greenPage}
        />
      )}

      {/* ── 4.5 Ingredients Section ── */}
      {product.detailedIngredients && product.detailedIngredients.length > 0 && (
        <section className={`relative overflow-hidden py-14 md:py-24 ${leadBg('bg-surface-rose')}`}>
          <div className="relative z-10 mx-auto max-w-container px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col items-center gap-12 lg:flex-row lg:gap-16">
              <div className={`w-full lg:order-2 lg:w-5/12 ${isMolien ? 'order-2' : 'order-1'}`}>
                <div
                  className={`group relative overflow-hidden rounded-[2rem] ${
                    greenPage ? 'bg-white/5' : 'bg-white'
                  } ${isMolien ? 'aspect-[819/1024]' : 'aspect-[4/5]'} ${leadFrame}`}
                >
                  <Image
                    src={sections.ingredientsMainImage}
                    alt={sections.ingredientsMainImageAlt}
                    fill
                    sizes="(max-width: 1024px) 100vw, 40vw"
                    className={`object-cover ${isMolien ? '' : 'transition-transform duration-700 group-hover:scale-105'}`}
                  />
                  {!isMolien && (
                    <div className="absolute inset-0 bg-gradient-to-t from-charcoal/50 to-transparent opacity-60" />
                  )}
                </div>
              </div>

              <div className={`w-full text-right lg:order-1 lg:w-7/12 ${isMolien ? 'order-1' : 'order-2'}`}>
                <div className={`mb-4 inline-flex items-center gap-2 rounded-full px-5 py-2 text-sm font-bold ${softBadge}`}>
                  <Leaf className="h-4 w-4" />
                  مكونات طبيعية 100%
                </div>
                <h2
                  className={`mb-4 text-3xl font-extrabold tracking-tight md:text-4xl ${
                    greenPage ? 'text-white' : 'text-charcoal'
                  }`}
                >
                  سر التركيبة العشبية الفعالة
                </h2>
                <p
                  className={`mb-10 text-lg font-medium leading-relaxed ${
                    greenPage ? 'text-white/75' : 'text-charcoal/70'
                  }`}
                >
                  جمعنا لك أقوى الأعشاب الطبيعية اللي تشتغل مع بعض عشان تنظف صدرك وترجع لك تنفسك الطبيعي والمريح.
                </p>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {product.detailedIngredients.map((ingredient, idx) => (
                    <div
                      key={idx}
                      className={`group flex gap-4 rounded-2xl p-4 transition-all ${cardSurface}`}
                    >
                      <div
                        className={`relative h-14 w-14 flex-shrink-0 overflow-hidden rounded-xl ${
                          greenPage
                            ? 'border border-white/15 bg-white/10'
                            : 'border border-warm-border bg-surface-rose'
                        } ${isMolien ? 'order-2' : ''}`}
                      >
                        <Image
                          src={ingredient.image}
                          alt={ingredient.name}
                          fill
                          sizes="56px"
                          className="object-cover"
                        />
                      </div>
                      <div className={isMolien ? 'order-1 min-w-0 flex-1 text-right' : ''}>
                        <h3
                          className={`mb-1.5 text-lg font-extrabold transition-colors ${
                            greenPage
                              ? 'text-white group-hover:text-gold'
                              : 'text-charcoal group-hover:text-teal'
                          }`}
                        >
                          {ingredient.name}
                        </h3>
                        <p
                          className={`text-sm font-medium leading-relaxed ${
                            greenPage ? 'text-white/70' : 'text-charcoal/70'
                          }`}
                        >
                          {ingredient.desc}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {isMolien && sections.comparisonRows.length > 0 && (
        <ProductComparisonSection
          rows={sections.comparisonRows}
          content={sections.comparisonSection}
          productTitle={product.cardTitleAr ?? product.nameAr}
          variant="after-ingredients"
          dark={greenPage}
          flush={greenPage}
        />
      )}

      {/* ── 4.55 Before / After Comparison ── */}
      {sections.beforeAfterComparison && (
        <ProductBeforeAfterSection
          content={sections.beforeAfterComparison}
          dark={greenPage}
          white={molienWhiteSections}
          flush={greenPage}
        />
      )}

      {sections.facebookSocialProof && (
        <ProductFacebookSocialProofSection
          content={sections.facebookSocialProof}
          dark={greenPage}
          white={molienWhiteSections}
          flush={greenPage}
        />
      )}

      {/* ── 4.6 Twenty-Eight Day Process ── */}
      {hasFullProductPage(product.slug) && (
        <ProductDayProcessSection
          content={sections.dayProcess}
          white={molienWhiteSections}
          textFirst={isMolien}
          flush={greenPage}
        />
      )}

      {sections.results && (
        <ProductResultsSection content={sections.results} textFirst={isMolien} flush={greenPage} />
      )}

      {/* ── 4.75 How to Use Section ── */}
      {hasFullProductPage(product.slug) && (
        <section className={`relative overflow-hidden py-14 md:py-24 ${leadBg('bg-surface-rose')}`}>
          <div className="relative z-10 mx-auto max-w-container px-4 sm:px-6 lg:px-8">
            <div className="mb-12 text-center">
              <div className={`mb-4 inline-flex items-center gap-2 rounded-full px-5 py-2 text-sm font-bold ${softBadge}`}>
                <CheckCircle2 className="h-4 w-4" />
                طريقة الاستخدام
              </div>
              <h2
                className={`mb-4 text-3xl font-extrabold tracking-tight md:text-4xl ${
                  greenPage ? 'text-white' : 'text-charcoal'
                }`}
              >
                {sections.howToUseTitle}
              </h2>
              <p
                className={`mx-auto max-w-2xl text-lg font-medium ${
                  greenPage ? 'text-white/75' : 'text-charcoal/70'
                }`}
              >
                {sections.howToUseSubtitle}
              </p>
            </div>

            <div
              className={`grid grid-cols-1 gap-6 md:gap-8 ${
                sections.howToUseSteps.length === 2 ? 'mx-auto max-w-4xl md:grid-cols-2' : 'md:grid-cols-3'
              }`}
            >
              {sections.howToUseSteps.map((item) => (
                <HowToUseStep
                  key={item.step}
                  {...item}
                  variant="nama"
                  dark={greenPage}
                  textFirst={isMolien}
                />
              ))}
            </div>

            <div className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {howToUseStats.map((stat) => (
                <div key={stat.label} className={`rounded-2xl p-4 text-center ${cardSurface}`}>
                  <p className={`text-2xl font-extrabold ${greenPage ? 'text-gold' : 'text-teal'}`}>
                    {stat.value}
                  </p>
                  <p className={`text-xs font-medium ${greenPage ? 'text-white/60' : 'text-charcoal/55'}`}>
                    {stat.label}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ── 4.8 Trust & Country of Origin ── */}
      {sections.trustOrigin && (
        <ProductTrustOriginSection
          content={sections.trustOrigin}
          textFirst={isMolien}
          flush={greenPage}
        />
      )}

      {/* ── 4.85 Customer image reviews (molien) ── */}
      {sections.imageReviewsSection && imageReviewsAfterTrust.length > 0 && (
        <ProductImageReviewsSection
          content={sections.imageReviewsSection}
          reviews={imageReviewsAfterTrust}
          dark={greenPage || isMolien}
          flush={greenPage}
        />
      )}

      {/* ── 5. Comparison Table (Us vs. Them) — herbal spray only; molien shows after ingredients ── */}
      {!isMolien && sections.comparisonRows.length > 0 && (
        <ProductComparisonSection
          rows={sections.comparisonRows}
          content={sections.comparisonSection}
          productTitle={product.cardTitleAr ?? product.nameAr}
        />
      )}

      {/* ── 6. SFDA & Quality Guarantee ── */}
      <section
        className={`py-16 overflow-hidden relative ${
          greenPage ? 'bg-transparent' : isMolien ? darkSectionBg : 'bg-white border-y border-sage/20'
        }`}
      >
        <div className="absolute right-0 top-0 w-64 h-64 bg-gold/10 rounded-full opacity-40 -translate-y-1/2 translate-x-1/2" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div
            className={`flex flex-col md:flex-row gap-8 items-center bg-gradient-to-r from-teal-dark to-charcoal rounded-[2.5rem] p-8 md:p-12 shadow-2xl text-white relative z-10 ${
              isMolien ? 'border border-gold/30' : ''
            }`}
          >
            <div className={`w-full text-right md:order-1 md:w-2/3 ${isMolien ? 'order-1' : 'order-2'}`}>
              <h2 className="text-3xl font-extrabold mb-4 text-gold">
                أمانك خط أحمر: مطابق لمواصفات هيئة الغذاء والدواء (SFDA)
              </h2>
              <p className="text-white/80 text-lg leading-relaxed mb-6">
                صحتك ما فيها مجازفة. جميع منتجات نفس تمر باختبارات جودة صارمة لتكون مطابقة تماماً للمواصفات والمقاييس السعودية (SFDA). نحن نضمن لك منتجاً نقيّاً، فعّالاً، وخالياً من أي إضافات ضارة.
              </p>
              <div className="flex flex-wrap gap-4 justify-end">
                <div className="flex items-center gap-2 bg-white/10 px-4 py-2 rounded-full border border-white/20">
                  <ShieldCheck className="w-5 h-5 text-gold" />
                  <span className="font-bold text-sm">مكونات معتمدة</span>
                </div>
                <div className="flex items-center gap-2 bg-white/10 px-4 py-2 rounded-full border border-white/20">
                  <CheckCircle2 className="w-5 h-5 text-green-400" />
                  <span className="font-bold text-sm">تغليف طبي آمن</span>
                </div>
              </div>
            </div>
            <div className={`flex w-full justify-center md:order-2 md:w-1/3 ${isMolien ? 'order-2' : 'order-1'}`}>
              <div className="relative w-44 md:w-56 lg:w-64">
                <div className="absolute inset-0 bg-gold/20 blur-2xl rounded-full scale-110" aria-hidden="true" />
                <Image
                  src="/images/sfda-approved.png"
                  alt="معتمد من الهيئة العامة للغذاء والدواء SFDA"
                  width={512}
                  height={640}
                  className="relative w-full h-auto object-contain drop-shadow-2xl"
                  priority={false}
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── 6.1 SFDA Establishment Certificate ── */}
      {sections.sfdaCertificateSection && (
        <section className={`py-14 md:py-16 ${sectionBg('bg-surface-rose')}`}>
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
            <div className="mb-8 text-center">
              <div className={`mb-4 inline-flex items-center gap-2 rounded-full border px-5 py-2 text-sm font-bold shadow-sm ${sectionBadge}`}>
                <ShieldCheck className="h-4 w-4" />
                شهادة تسجيل SFDA
              </div>
              <h2 className={`mb-3 text-3xl font-extrabold md:text-4xl ${headingText}`}>
                {sections.sfdaCertificateSection.title}
              </h2>
              <p className={`mx-auto max-w-2xl text-lg font-medium leading-relaxed ${bodyText}`}>
                {sections.sfdaCertificateSection.subtitle}
              </p>
            </div>
            <div
              className={`overflow-hidden rounded-[2rem] bg-white p-4 shadow-xl md:p-6 ${
                isMolien ? 'border-2 border-gold/40 shadow-black/30' : 'border border-warm-border'
              }`}
            >
              <img
                src={sections.sfdaCertificateSection.image}
                alt={sections.sfdaCertificateSection.imageAlt}
                className="mx-auto h-auto w-full object-contain"
              />
            </div>
          </div>
        </section>
      )}

      {/* ── 7. FAQ ── */}
      <section
        className={`py-14 md:py-16 ${
          greenPage ? 'bg-transparent' : isMolien ? darkSectionBg : 'border-y border-sage/20 bg-surface-rose'
        }`}
      >
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <div className="mb-12 text-center">
            <h2 className={`mb-4 text-3xl font-extrabold ${headingText}`}>أسئلة شائعة عن المنتج</h2>
          </div>
          <div
            className={`rounded-3xl p-4 shadow-sm sm:p-6 ${
              isMolien ? 'border border-gold/20 bg-white/[0.04]' : 'border border-warm-border bg-white'
            }`}
          >
            <FAQAccordion items={product.faqs} dark={isMolien} />
          </div>
        </div>
      </section>

      {/* ── 7. Trust Badges ── */}
      <section
        className={`border-b py-10 ${
          greenPage
            ? 'border-white/10 bg-transparent'
            : isMolien
              ? 'border-white/10 bg-teal-dark'
              : 'border-sage/20 bg-ivory'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <TrustBadges dark={isMolien} />
        </div>
      </section>

      {/* ── 8. Cross-sell ── */}
      {crossSellProducts.length > 0 && (
        <section className={`py-16 ${sectionBg('bg-mist/30')}`}>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8" dir="rtl">
            <div className="text-center mb-10">
              <h2 className={`text-3xl font-extrabold mb-3 ${headingText}`}>كمل روتينك لنتائج أفضل</h2>
              <p className={`max-w-xl mx-auto ${bodyText}`}>
                منتجات تكمّل بعضها عشان تحصل على تنفس أريح ونتيجة أوضح
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4 md:gap-6 max-w-3xl mx-auto">
              {crossSellProducts.map((p) => {
                const offer = getDefaultOffer(p.slug)
                return (
                <Link
                  key={p.slug}
                  href={`/products/${p.slug}`}
                    className={`group flex flex-col rounded-3xl overflow-hidden transition-all shadow-sm ${
                      isMolien
                        ? 'border border-gold/20 bg-white/[0.06] hover:border-gold/50 hover:shadow-xl hover:shadow-gold/10'
                        : 'bg-white border border-sage/20 hover:border-teal/30 hover:shadow-xl'
                    }`}
                  >
                    <div className={`relative aspect-square bg-mist border-b ${isMolien ? 'border-gold/20' : 'border-sage/10'}`}>
                      <Image
                        src={p.image}
                        alt={p.nameAr}
                        fill
                        sizes="(max-width: 768px) 45vw, 280px"
                        className="object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                  </div>
                    <div className="flex flex-col flex-1 p-4 md:p-5 text-center">
                      <h3
                        className={`font-extrabold text-sm md:text-base transition-colors line-clamp-3 mb-3 min-h-[3.5rem] md:min-h-[4rem] ${
                          isMolien ? 'text-white group-hover:text-gold' : 'text-charcoal group-hover:text-teal'
                        }`}
                      >
                      {p.nameAr}
                    </h3>
                      <p className={`font-extrabold text-sm md:text-base mb-4 ${isMolien ? 'text-gold' : 'text-teal'}`}>
                        من {offer.price} ريال
                      </p>
                      <span
                        className={`mt-auto inline-flex items-center justify-center gap-1 rounded-xl font-extrabold text-sm py-2.5 px-4 transition-colors ${
                          isMolien
                            ? 'bg-gold/15 text-gold group-hover:bg-gold group-hover:text-charcoal'
                            : 'bg-teal/10 text-teal group-hover:bg-teal group-hover:text-white'
                        }`}
                      >
                        عرض المنتج
                        <ArrowLeft className="w-3.5 h-3.5" />
                      </span>
                  </div>
                </Link>
                )
              })}
            </div>
          </div>
        </section>
      )}

      <StickyOrderBar dark={isMolien} />
    </main>
  )
}
