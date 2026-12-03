import React from 'react';
import { useTranslation } from 'react-i18next';
import { MapPin, Mail } from 'lucide-react';
import { InstagramIcon, FacebookIcon, WhatsAppIcon } from '@/components/ui/SocialIcons';
import { CONTACT_CONFIG } from '@/utils/constants';
import { useLanguage } from '@/contexts/LanguageContext';

export const ContactInfo: React.FC = () => {
  const { t } = useTranslation();
  const { isRTL } = useLanguage();

  return (
    <div className="h-full flex flex-col justify-between gap-5 text-start">
      <a
        href={CONTACT_CONFIG.socialLinks.whatsapp}
        target="_blank"
        rel="noreferrer"
        className="flex items-center gap-5 rounded-[1.75rem] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-7 transition-colors hover:border-burgundy-primary dark:hover:border-burgundy-rose"
      >
        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-burgundy-primary/10 text-burgundy-primary dark:text-cream">
          <WhatsAppIcon className="h-7 w-7" />
        </div>
        <div className="min-w-0">
          <h3 className="mb-1 text-sm font-medium text-[var(--text-muted)]">{t('contact.info.whatsapp')}</h3>
          <p className="text-base font-semibold text-[var(--text-primary)] sm:text-lg" dir="ltr">{CONTACT_CONFIG.phone}</p>
        </div>
      </a>

      <a
        href={`mailto:${CONTACT_CONFIG.email}`}
        className="flex items-center gap-5 rounded-[1.75rem] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-7 transition-colors hover:border-burgundy-primary dark:hover:border-burgundy-rose"
      >
        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-burgundy-primary/10 text-burgundy-primary dark:text-cream">
          <Mail className="h-6 w-6" />
        </div>
        <div className="min-w-0">
          <h3 className="mb-1 text-sm font-medium text-[var(--text-muted)]">{t('contact.info.email')}</h3>
          <p className="break-all text-base font-semibold text-[var(--text-primary)] sm:text-lg">{CONTACT_CONFIG.email}</p>
        </div>
      </a>

      <div className="flex items-center gap-5 rounded-[1.75rem] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-7">
        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-burgundy-primary/10 text-burgundy-primary dark:text-cream">
          <MapPin className="h-6 w-6" />
        </div>
        <div className="min-w-0">
          <h3 className="mb-1 text-sm font-medium text-[var(--text-muted)]">{t('contact.info.address')}</h3>
          <p className="text-base font-semibold text-[var(--text-primary)] sm:text-lg">
            {isRTL ? CONTACT_CONFIG.addressAr : CONTACT_CONFIG.addressEn}
          </p>
        </div>
      </div>

      <div className="rounded-[1.75rem] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8">
        <h3 className="mb-5 font-serif text-xl font-bold text-[var(--text-primary)]">
          {t('footer.followUs')}
        </h3>
        <div className="flex flex-wrap items-center gap-4">
          <a
            href={CONTACT_CONFIG.socialLinks.facebook}
            target="_blank"
            rel="noreferrer"
            aria-label="Facebook"
            className="flex h-14 w-14 items-center justify-center rounded-full bg-stone-100 text-[var(--text-secondary)] transition-colors hover:bg-burgundy-primary hover:text-white dark:bg-stone-800 dark:hover:bg-burgundy-primary"
          >
            <FacebookIcon className="w-5 h-5" />
          </a>
          <a
            href={CONTACT_CONFIG.socialLinks.instagram}
            target="_blank"
            rel="noreferrer"
            aria-label="Instagram"
            className="flex h-14 w-14 items-center justify-center rounded-full bg-stone-100 text-[var(--text-secondary)] transition-colors hover:bg-burgundy-primary hover:text-white dark:bg-stone-800 dark:hover:bg-burgundy-primary"
          >
            <InstagramIcon className="w-5 h-5" />
          </a>
          <a
            href={CONTACT_CONFIG.socialLinks.whatsapp}
            target="_blank"
            rel="noreferrer"
            aria-label="WhatsApp"
            className="flex h-14 w-14 items-center justify-center rounded-full bg-stone-100 text-[var(--text-secondary)] transition-colors hover:bg-burgundy-primary hover:text-white dark:bg-stone-800 dark:hover:bg-burgundy-primary"
          >
            <WhatsAppIcon className="w-5 h-5" />
          </a>
          <a
            href={`mailto:${CONTACT_CONFIG.email}`}
            aria-label="Email"
            className="flex h-14 w-14 items-center justify-center rounded-full bg-stone-100 text-[var(--text-secondary)] transition-colors hover:bg-burgundy-primary hover:text-white dark:bg-stone-800 dark:hover:bg-burgundy-primary"
          >
            <Mail className="w-5 h-5" />
          </a>
        </div>
      </div>
    </div>
  );
};

export default ContactInfo;
