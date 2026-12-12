import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, ChevronLeft, ChevronRight, ShoppingBag, Sparkles } from 'lucide-react';
import type { Product } from '@/types';
import { getProducts } from '@/services/products';
import ProductCard from '@/components/store/ProductCard';
import Button from '@/components/ui/Button';
import { useCart } from '@/contexts/CartContext';
import { useLanguage } from '@/contexts/LanguageContext';

export const FeaturedProducts: React.FC = () => {
  const { t } = useTranslation();
  const { isRTL } = useLanguage();
  const { itemCount } = useCart();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const trackRef = useRef<HTMLDivElement>(null);
  const pausedRef = useRef(false);

  useEffect(() => {
    getProducts({ sortBy: 'featured' })
      .then((res) => {
        setProducts(res.products);
      })
      .finally(() => setLoading(false));
  }, []);

  const shouldLoop = products.length > 1;
  const displayProducts = shouldLoop ? [...products, ...products] : products;

  useEffect(() => {
    if (loading || !shouldLoop) return;
    const el = trackRef.current;
    if (!el) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    let frameId = 0;
    let lastTime = performance.now();
    const pxPerSecond = 34;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (!pausedRef.current && el.scrollWidth > el.clientWidth + 4) {
        const halfWidth = el.scrollWidth / 2;
        el.scrollLeft += pxPerSecond * dt;
        if (el.scrollLeft >= halfWidth) {
          el.scrollLeft -= halfWidth;
        }
      }

      frameId = window.requestAnimationFrame(tick);
    };

    frameId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frameId);
  }, [loading, shouldLoop, products.length]);

  const scrollTrack = (direction: 'prev' | 'next') => {
    const el = trackRef.current;
    if (!el) return;
    const step = Math.max(280, Math.round(el.clientWidth * 0.75));
    const sign = direction === 'next' ? 1 : -1;
    el.scrollBy({
      left: sign * step,
      behavior: 'smooth',
    });
  };

  return (
    <section className="py-20 sm:py-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 mb-10 text-start">
        <div className="space-y-2.5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-burgundy-primary/10 dark:bg-burgundy-rose/15 text-burgundy-primary dark:text-burgundy-rose text-[11px] font-bold uppercase tracking-[0.18em]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Curated Haute Line</span>
          </div>
          <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-bold text-[var(--text-primary)] tracking-tight">
            {t('home.features.premiumProducts.title')}
          </h2>
          <p className="text-sm text-[var(--text-muted)] max-w-xl">
            {t('home.features.premiumProducts.desc')}
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0 flex-wrap">
          {products.length > 1 && (
            <div className="hidden sm:flex items-center gap-2">
              <button
                type="button"
                onClick={() => scrollTrack(isRTL ? 'next' : 'prev')}
                aria-label="Scroll previous"
                className="w-10 h-10 rounded-full border border-[var(--border-color)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-burgundy-primary hover:text-burgundy-primary transition-colors flex items-center justify-center shadow-sm"
              >
                <ChevronLeft className="w-4 h-4 rtl-flip" />
              </button>
              <button
                type="button"
                onClick={() => scrollTrack(isRTL ? 'prev' : 'next')}
                aria-label="Scroll next"
                className="w-10 h-10 rounded-full border border-[var(--border-color)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-burgundy-primary hover:text-burgundy-primary transition-colors flex items-center justify-center shadow-sm"
              >
                <ChevronRight className="w-4 h-4 rtl-flip" />
              </button>
            </div>
          )}

          {itemCount > 0 && (
            <Link to="/cart">
              <Button
                variant="secondary"
                icon={ShoppingBag}
                className="rounded-full px-5"
              >
                {t('nav.cart')} ({itemCount})
              </Button>
            </Link>
          )}

          <Link to="/store">
            <Button
              variant="outline"
              icon={ArrowRight}
              iconPosition="end"
              className="rounded-full px-6 border-burgundy-primary/30 hover:border-burgundy-primary"
            >
              {t('common.viewAll')}
            </Button>
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="flex gap-6 overflow-hidden">
          {[...Array(4)].map((_, idx) => (
            <div
              key={idx}
              className="min-w-[265px] sm:min-w-[285px] flex-1 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 flex flex-col gap-4"
            >
              <div className="w-full aspect-square rounded-xl skeleton" />
              <div className="h-5 w-3/4 rounded skeleton" />
              <div className="h-3 w-full rounded skeleton" />
              <div className="h-10 w-full rounded-xl skeleton mt-2" />
            </div>
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="py-14 text-center rounded-3xl border border-dashed border-[var(--border-color)] bg-[var(--bg-surface)]/50">
          <p className="text-sm text-[var(--text-muted)]">{t('store.noProducts')}</p>
        </div>
      ) : (
        <div
          className="relative rounded-3xl border border-[var(--border-subtle)] bg-gradient-to-b from-[var(--bg-muted)]/35 via-[var(--bg-surface)]/60 to-burgundy-primary/[0.04] dark:to-burgundy-deep/30 p-4 sm:p-6 shadow-sm"
          onMouseEnter={() => {
            pausedRef.current = true;
          }}
          onMouseLeave={() => {
            pausedRef.current = false;
          }}
          onTouchStart={() => {
            pausedRef.current = true;
          }}
          onTouchEnd={() => {
            pausedRef.current = false;
          }}
        >
          <div
            ref={trackRef}
            dir="ltr"
            className="flex gap-5 sm:gap-6 overflow-x-auto pb-3 [scrollbar-width:thin] [scrollbar-color:var(--color-burgundy-rose)_transparent]"
          >
            {displayProducts.map((product, index) => (
              <div
                key={`${product.id}-${index}`}
                dir={isRTL ? 'rtl' : 'ltr'}
                className="shrink-0"
              >
                <ProductCard
                  product={product}
                  className="w-[260px] sm:w-[285px] h-full"
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};

export default FeaturedProducts;
