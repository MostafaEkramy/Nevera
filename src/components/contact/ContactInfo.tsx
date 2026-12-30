import React from 'react';
import { useTranslation } from 'react-i18next';
import { MapPin, Mail } from 'lucide-react';
import { WhatsAppIcon } from '@/components/ui/SocialIcons';
import SocialLinks from '@/components/layout/SocialLinks';
import { CONTACT_CONFIG } from '@/utils/constants';
import { useLanguage } from '@/contexts/LanguageContext';

export const ContactInfo: React.FC = () => {
  const { t } = useTranslation();
  const { isRTL } = useLanguage();

  return (
    <div className="h-full flex flex-col justify-between gap-4 text-start">
      <a
        href={CONTACT_CONFIG.socialLinks.whatsapp}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center gap-4 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6 transition-colors hover:border-burgundy-primary dark:hover:border-burgundy-rose"
      >
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-burgundy-primary/10 text-burgundy-primary dark:text-cream">
          <WhatsAppIcon className="h-6 w-6" />
        </div>
        <div className="min-w-0">
          <h2 className="mb-1 text-sm font-medium text-[var(--text-muted)]">{t('contact.info.whatsapp')}</h2>
          <p className="text-base font-semibold text-[var(--text-primary)]" dir="ltr">{CONTACT_CONFIG.phone}</p>
        </div>
      </a>

      <a
        href={`mailto:${CONTACT_CONFIG.email}`}
        className="flex items-center gap-4 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6 transition-colors hover:border-burgundy-primary dark:hover:border-burgundy-rose"
      >
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-burgundy-primary/10 text-burgundy-primary dark:text-cream">
          <Mail className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <h2 className="mb-1 text-sm font-medium text-[var(--text-muted)]">{t('contact.info.email')}</h2>
          <p className="[overflow-wrap:anywhere] text-base font-semibold text-[var(--text-primary)]"><bdi dir="ltr">{CONTACT_CONFIG.email}</bdi></p>
        </div>
      </a>

      <div className="flex items-center gap-4 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-burgundy-primary/10 text-burgundy-primary dark:text-cream">
          <MapPin className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <h2 className="mb-1 text-sm font-medium text-[var(--text-muted)]">{t('contact.info.address')}</h2>
          <p className="text-base font-semibold text-[var(--text-primary)]">
            {isRTL ? CONTACT_CONFIG.addressAr : CONTACT_CONFIG.addressEn}
          </p>
        </div>
      </div>

      <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6">
        <h2 className="mb-4 font-serif text-lg font-bold text-[var(--text-primary)]">
          {t('footer.followUs')}
        </h2>
        <SocialLinks />
      </div>
    </div>
  );
};

export default ContactInfo;
