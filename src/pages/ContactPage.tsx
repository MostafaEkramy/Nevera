import React from 'react';
import { useTranslation } from 'react-i18next';
import ContactForm from '@/components/contact/ContactForm';
import ContactInfo from '@/components/contact/ContactInfo';

export const ContactPage: React.FC = () => {
  const { t } = useTranslation();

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
    </div>
  );
};

export default ContactPage;
