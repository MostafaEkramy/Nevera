import React, { useEffect } from 'react';
import HeroSection from '@/components/home/HeroSection';
import FeaturedProducts from '@/components/home/FeaturedProducts';
import PopularBrands from '@/components/home/PopularBrands';
import WhyChooseUs from '@/components/home/WhyChooseUs';
import ConsultationIntro from '@/components/home/ConsultationIntro';
import HowItWorks from '@/components/home/HowItWorks';
import SkincareContent from '@/components/home/SkincareContent';
import CTASection from '@/components/home/CTASection';
import { seedInitialStoreIfEmpty } from '@/services/products';

export const HomePage: React.FC = () => {
  useEffect(() => {
    // Seed database if clean on first load
    seedInitialStoreIfEmpty().catch(() => {});
  }, []);

  return (
    <div className="flex flex-col overflow-hidden">
      <HeroSection />
      <PopularBrands />
      <FeaturedProducts />
      <ConsultationIntro />
      <WhyChooseUs />
      <HowItWorks />
      <SkincareContent />
      <CTASection />
    </div>
  );
};

export default HomePage;
