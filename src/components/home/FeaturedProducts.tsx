import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, ShoppingBag } from 'lucide-react';
import type { Product } from '@/types';
import ProductCarousel from './ProductCarousel';
import { useCart } from '@/contexts/CartContext';

export function FeaturedProducts({ products }: { products: Product[] }) {
  const { t } = useTranslation();
  const { itemCount } = useCart();

  return (
    <section>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 text-start">
        <h2 className="font-serif text-3xl font-bold text-[var(--text-primary)] sm:text-4xl">
          {t('home.features.premiumProducts.title')}
        </h2>
        <div className="flex flex-wrap items-center gap-3">
          {itemCount > 0 && (
            <Link to="/cart" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[var(--bg-muted)] px-4 text-sm font-semibold text-burgundy-primary hover:bg-blush">
              <ShoppingBag className="size-4" aria-hidden="true" />
              {t('nav.cart')} ({itemCount})
            </Link>
          )}
          <Link to="/store" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-burgundy-primary/30 px-4 text-sm font-semibold text-burgundy-primary hover:border-burgundy-primary">
            {t('common.viewAll')}
            <ArrowRight className="rtl-flip size-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
      <ProductCarousel products={products} />
    </section>
  );
}

export default FeaturedProducts;
