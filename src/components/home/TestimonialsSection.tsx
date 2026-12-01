import React from 'react';
import { useTranslation } from 'react-i18next';
import { Star, Quote } from 'lucide-react';

export const TestimonialsSection: React.FC = () => {
  const { t } = useTranslation();

  const testimonials = [
    {
      name: t('home.testimonials.items.0.name'),
      text: t('home.testimonials.items.0.text'),
      rating: 5,
    },
    {
      name: t('home.testimonials.items.1.name'),
      text: t('home.testimonials.items.1.text'),
      rating: 5,
    },
    {
      name: t('home.testimonials.items.2.name'),
      text: t('home.testimonials.items.2.text'),
      rating: 5,
    },
  ];

  return (
    <section className="py-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-t border-[var(--border-subtle)]">
      <div className="text-center max-w-2xl mx-auto mb-16">
        <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[var(--text-primary)] mb-3">
          {t('home.testimonials.title')}
        </h2>
        <p className="text-sm text-[var(--text-muted)]">
          Real customer experiences with NEVERA products and consultations
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 text-start">
        {testimonials.map((item, idx) => (
          <div
            key={idx}
            className="p-8 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-sm hover:shadow-lg transition-all flex flex-col justify-between"
          >
            <div>
              <Quote className="w-8 h-8 text-burgundy-rose/40 mb-4" />
              <div className="flex items-center gap-1 mb-4 text-amber-400">
                {Array.from({ length: item.rating }).map((_, r) => (
                  <Star key={r} className="w-4 h-4 fill-current" />
                ))}
              </div>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed italic mb-6">
                "{item.text}"
              </p>
            </div>
            <span className="font-serif font-semibold text-sm text-[var(--text-primary)]">
              {item.name}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
};

export default TestimonialsSection;
