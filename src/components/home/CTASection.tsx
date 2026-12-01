import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight } from 'lucide-react';
import Button from '@/components/ui/Button';

export const CTASection: React.FC = () => {
  const { t } = useTranslation();

  return (
    <section className="py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto mb-12">
      <div className="relative rounded-3xl overflow-hidden bg-gradient-to-r from-burgundy-deep via-burgundy-primary to-burgundy-wine text-white p-10 sm:p-16 text-center shadow-2xl">
        <div className="max-w-2xl mx-auto flex flex-col items-center gap-6">
          <h2 className="font-serif text-3xl sm:text-5xl font-bold tracking-tight text-cream">
            {t('home.cta.title')}
          </h2>
          <p className="text-sm sm:text-base text-stone-200 leading-relaxed max-w-xl">
            {t('home.cta.subtitle')}
          </p>
          <div className="pt-2">
            <Link to="/store">
              <Button
                size="lg"
                variant="cream"
                icon={ArrowRight}
                iconPosition="end"
                style={{ color: '#4A002D', backgroundColor: '#FFF9F0' }}
                className="btn-cream !bg-[#FFF9F0] !text-[#4A002D] hover:!bg-white font-bold px-8 shadow-xl"
              >
                {t('home.cta.button')}
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
};

export default CTASection;
