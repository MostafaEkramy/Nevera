import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, ShoppingBag, Sparkles } from 'lucide-react';
import type { Product } from '@/types';
import ProductCarousel from './ProductCarousel';
import { useCart } from '@/contexts/CartContext';

export function FeaturedProducts({ products }: { products: Product[] | null }) {
  const { t } = useTranslation();
  const { itemCount } = useCart();

  return (
    <section className="py-20 sm:py-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 mb-10 text-start">
        <div className="space-y-2.5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-burgundy-primary/10 dark:bg-burgundy-rose/15 text-burgundy-primary dark:text-burgundy-rose text-[11px] font-bold uppercase tracking-[0.18em]">
            <Sparkles className="size-3.5" aria-hidden="true" />
            <span>{t('storefront.collection')}</span>
          </div>
          <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-bold text-[var(--text-primary)] tracking-tight">
            {t('home.features.premiumProducts.title')}
          </h2>
          <p className="text-sm text-[var(--text-muted)] max-w-xl">
            {t('home.features.premiumProducts.desc')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0 sm:max-w-[50%]">
          {itemCount > 0 && (
            <Link to="/cart" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-blush/60 px-5 text-sm font-medium text-burgundy-deep hover:bg-blush dark:text-cream dark:bg-burgundy-deep">
              <ShoppingBag className="size-4" aria-hidden="true" />
              {t('nav.cart')} ({itemCount})
            </Link>
          )}
          <Link to="/store" className="inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-burgundy-primary/30 px-6 text-sm font-medium text-burgundy-primary hover:border-burgundy-primary hover:bg-burgundy-primary hover:text-white dark:text-cream transition-colors">
            {t('common.viewAll')}
            <ArrowRight className="rtl-flip size-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
      {products === null ? (
        <div role="status" className="flex gap-6 overflow-hidden">
          <span className="sr-only">{t('common.loading')}</span>
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} aria-hidden="true" className="min-w-[265px] sm:min-w-[285px] flex-1 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 flex flex-col gap-4">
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
      ) : <ProductCarousel products={products} />}
    </section>
  );
}

export default FeaturedProducts;
