import React from 'react';
import { useTranslation } from 'react-i18next';
import ContactForm from '@/components/contact/ContactForm';
import ContactInfo from '@/components/contact/ContactInfo';
import { HelpCircle } from 'lucide-react';

export const ContactPage: React.FC = () => {
  const { t } = useTranslation();

  const faqs = [
    {
      q: t('contact.faq.items.0.q'),
      a: t('contact.faq.items.0.a'),
    },
    {
      q: t('contact.faq.items.1.q'),
      a: t('contact.faq.items.1.a'),
    },
    {
      q: t('contact.faq.items.2.q'),
      a: t('contact.faq.items.2.a'),
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 text-start">
      <div className="text-center max-w-2xl mx-auto mb-16">
        <h1 className="font-serif text-3xl sm:text-5xl font-bold text-[var(--text-primary)] mb-3">
          {t('contact.title')}
        </h1>
        <p className="text-sm sm:text-base text-[var(--text-secondary)]">
          {t('contact.subtitle')}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-start mb-20">
        <ContactForm />
        <ContactInfo />
      </div>

      {/* FAQ Accordion Section */}
      <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 sm:p-12 shadow-sm">
        <div className="flex items-center gap-3 mb-8">
          <div className="w-10 h-10 rounded-xl bg-burgundy-primary/10 text-burgundy-primary dark:text-cream flex items-center justify-center">
            <HelpCircle className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-serif text-2xl font-bold text-[var(--text-primary)]">
              {t('contact.faq.title')}
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Common questions regarding our products, consultations, and delivery
            </p>
          </div>
        </div>

        <div className="divide-y divide-[var(--border-subtle)]">
          {faqs.map((faq, idx) => (
            <details key={idx} className="group py-5 text-start cursor-pointer">
              <summary className="font-serif font-semibold text-base text-[var(--text-primary)] list-none flex items-center justify-between">
                <span>{faq.q}</span>
                <span className="text-burgundy-primary font-bold text-xl transition-transform group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="mt-3 text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed pe-8">
                {faq.a}
              </p>
            </details>
          ))}
        </div>
      </div>
    </div>
  );
};

export default ContactPage;
