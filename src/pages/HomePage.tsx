import React, { useEffect, useState } from 'react';
import type { Product } from '@/types';
import { homeProducts } from '@/services/catalog';
import HeroSection from '@/components/home/HeroSection';
import FeaturedProducts from '@/components/home/FeaturedProducts';
import PopularBrands from '@/components/home/PopularBrands';
import WhyChooseUs from '@/components/home/WhyChooseUs';
import SkincareContent from '@/components/home/SkincareContent';
import CTASection from '@/components/home/CTASection';
import { CatalogError } from '@/components/store/CatalogState';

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
    <div className="flex flex-col overflow-hidden">
      <HeroSection />
      {!!products?.length && <PopularBrands products={products} />}
      {failed ? (
        <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <CatalogError retry={() => { setFailed(false); setAttempt(n => n + 1); }} />
        </div>
      ) : <FeaturedProducts products={products} />}
      <WhyChooseUs />
      <SkincareContent />
      <CTASection />
    </div>
  );
};

export default HomePage;
