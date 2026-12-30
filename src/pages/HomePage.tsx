import React, { useEffect, useState } from 'react';
import type { Product } from '@/types';
import { homeProducts } from '@/services/catalog';
import HeroSection from '@/components/home/HeroSection';
import FeaturedProducts from '@/components/home/FeaturedProducts';
import PopularBrands from '@/components/home/PopularBrands';
import HowItWorks from '@/components/home/HowItWorks';
import { CatalogComingSoon, CatalogError, CatalogLoading } from '@/components/store/CatalogState';

export const HomePage: React.FC = () => {
  const [products, setProducts] = useState<Product[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    homeProducts()
      .then(items => { if (active) setProducts(items); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [attempt]);

  return (
    <div>
      <HeroSection product={products?.[0]} />
      <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
        {failed ? <CatalogError retry={() => { setFailed(false); setAttempt(n => n + 1); }} />
          : !products ? <CatalogLoading />
          : products.length ? <FeaturedProducts products={products} />
          : <CatalogComingSoon />}
      </div>
      {!!products?.length && <PopularBrands products={products} />}
      <HowItWorks />
    </div>
  );
};

export default HomePage;
