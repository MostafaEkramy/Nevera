import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Sparkles } from 'lucide-react';
import type { Product } from '@/types';
import { getFeaturedProducts } from '@/services/products';
import ProductGrid from '@/components/store/ProductGrid';
import Button from '@/components/ui/Button';

export const FeaturedProducts: React.FC = () => {
  const { t } = useTranslation();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getFeaturedProducts(4)
      .then((res) => {
        setProducts(res);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <section className="py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12 text-start">
        <div>
          <div className="flex items-center gap-2 text-burgundy-primary dark:text-cream text-xs font-bold uppercase tracking-widest mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Curated Haute Line</span>
          </div>
          <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[var(--text-primary)]">
            {t('home.hero.title')}
          </h2>
        </div>

        <Link to="/store">
          <Button variant="ghost" icon={ArrowRight} iconPosition="end">
            {t('store.viewProduct')} {t('common.viewAll')}
          </Button>
        </Link>
      </div>

      <ProductGrid products={products} loading={loading} />
    </section>
  );
};

export default FeaturedProducts;
