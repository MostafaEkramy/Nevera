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
    <section className="py-20 sm:py-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 mb-12 text-start">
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

        <Link to="/store" className="shrink-0">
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

      <ProductGrid products={products} loading={loading} />
    </section>
  );
};

export default FeaturedProducts;
