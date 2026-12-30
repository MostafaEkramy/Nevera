import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, PhoneCall, Sparkles } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { safeImageSrc } from '@/utils/safeImage';
import type { Product } from '@/types';

export function HeroSection({ product }: { product?: Product }) {
  const { t } = useTranslation();
  const { isRTL } = useLanguage();
  const [failedImage, setFailedImage] = useState<string>();
  const image = safeImageSrc(product?.images?.[0]);
  const productName = (isRTL && product?.nameAr) || product?.name;

  return (
    <section className="overflow-hidden border-b border-[var(--border-subtle)] bg-gradient-to-br from-white via-cream to-blush/70 px-4 py-8 sm:px-6 sm:py-14 lg:px-8 lg:py-16">
      <div className="mx-auto grid w-full max-w-6xl items-center gap-6 md:grid-cols-[3fr_2fr] md:gap-10">
        <div className="order-2 text-center md:order-1 md:text-start">
          <div className="mb-4 flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-[0.17em] text-burgundy-primary md:justify-start">
            <Sparkles className="size-4" aria-hidden="true" />
            {t('shopUI.hero')}
          </div>
          <h1 className="text-balance font-serif text-4xl font-bold leading-[1.12] tracking-tight text-burgundy-deep sm:text-5xl lg:text-6xl">
            {t('home.hero.title')}
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-[var(--text-secondary)] md:mx-0 lg:text-lg">
            {t('home.hero.subtitle')}
          </p>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row sm:flex-wrap md:justify-start">
            <Link to="/consultation" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-burgundy-primary px-5 py-3 font-semibold text-white shadow-sm hover:bg-burgundy-wine">
              <PhoneCall className="size-4" aria-hidden="true" />
              {t('home.hero.consultCta')}
            </Link>
            <Link to="/store" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-burgundy-primary/40 bg-white/70 px-5 py-3 font-semibold text-burgundy-primary hover:border-burgundy-primary">
              {t('home.hero.cta')}
              <ArrowRight className="rtl-flip size-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
        <div className="relative order-1 mx-auto w-32 max-w-full sm:w-44 md:order-2 md:w-56 lg:w-64">
          <div aria-hidden="true" className="absolute -inset-2 rotate-6 rounded-[2.25rem] border border-gold-accent/65" />
          <div className="relative aspect-square overflow-hidden rounded-[2rem] border border-burgundy-primary/20 bg-[#FDEAF4] shadow-lg">
            {image && image !== failedImage && product && productName ? (
              <Link to={'/store/' + encodeURIComponent(product.id)} className="block h-full focus-visible:-outline-offset-4">
                <img src={image} width={512} height={512} alt={productName} decoding="async"
                  onError={() => setFailedImage(image)} className="size-full object-cover" />
              </Link>
            ) : (
              <img src="/nevera.webp" width={800} height={800} fetchPriority="high" alt="NEVERA" className="size-full object-cover" />
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

export default HeroSection;
