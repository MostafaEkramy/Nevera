import React from 'react';
import HeroSection from '@/components/home/HeroSection';
import FeaturedProducts from '@/components/home/FeaturedProducts';
import PopularBrands from '@/components/home/PopularBrands';
import WhyChooseUs from '@/components/home/WhyChooseUs';
import SkincareContent from '@/components/home/SkincareContent';
import CTASection from '@/components/home/CTASection';

export const HomePage: React.FC = () => {
  return (
    <div className="flex flex-col overflow-hidden">
      <HeroSection />
      <PopularBrands />
      <FeaturedProducts />
      <WhyChooseUs />
      <SkincareContent />
      <CTASection />
    </div>
  );
};

export default HomePage;
