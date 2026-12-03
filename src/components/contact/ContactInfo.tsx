import React from 'react';
import { useTranslation } from 'react-i18next';
import { MapPin, Phone, Mail, Clock } from 'lucide-react';
import { InstagramIcon, FacebookIcon, WhatsAppIcon } from '@/components/ui/SocialIcons';
import { CONTACT_CONFIG } from '@/utils/constants';
import { useLanguage } from '@/contexts/LanguageContext';

export const ContactInfo: React.FC = () => {
  const { t } = useTranslation();
  const { isRTL } = useLanguage();

  return (
    <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-10 flex flex-col gap-8 text-start shadow-sm">
      <div>
        <h3 className="font-serif text-xl font-bold text-[var(--text-primary)] mb-2">
          {t('contact.info.title')}
        </h3>
        <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed">
          {t('contact.subtitle')}
        </p>
      </div>

      <div className="flex flex-col gap-6 text-sm">
        <div className="flex items-start gap-4">
          <div className="p-2.5 rounded-xl bg-burgundy-primary/10 text-burgundy-primary dark:text-cream shrink-0">
            <MapPin className="w-5 h-5" />
          </div>
          <div>
            <h4 className="font-semibold text-[var(--text-primary)] text-xs uppercase tracking-wider mb-0.5">
              {t('contact.info.address')}
            </h4>
            <p className="text-[var(--text-secondary)] text-xs sm:text-sm">
              {isRTL ? CONTACT_CONFIG.addressAr : CONTACT_CONFIG.addressEn}
            </p>
          </div>
        </div>

        <div className="flex items-start gap-4">
          <div className="p-2.5 rounded-xl bg-burgundy-primary/10 text-burgundy-primary dark:text-cream shrink-0">
            <Phone className="w-5 h-5" />
          </div>
          <div>
            <h4 className="font-semibold text-[var(--text-primary)] text-xs uppercase tracking-wider mb-0.5">
              {t('contact.info.phone')}
            </h4>
            <p className="text-[var(--text-secondary)] text-xs sm:text-sm" dir="ltr">
              {CONTACT_CONFIG.phone}
            </p>
          </div>
        </div>

        <div className="flex items-start gap-4">
          <div className="p-2.5 rounded-xl bg-burgundy-primary/10 text-burgundy-primary dark:text-cream shrink-0">
            <Mail className="w-5 h-5" />
          </div>
          <div>
            <h4 className="font-semibold text-[var(--text-primary)] text-xs uppercase tracking-wider mb-0.5">
              {t('contact.info.email')}
            </h4>
            <p className="text-[var(--text-secondary)] text-xs sm:text-sm">
              {CONTACT_CONFIG.email}
            </p>
          </div>
        </div>

        <div className="flex items-start gap-4">
          <div className="p-2.5 rounded-xl bg-burgundy-primary/10 text-burgundy-primary dark:text-cream shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <h4 className="font-semibold text-[var(--text-primary)] text-xs uppercase tracking-wider mb-0.5">
              {t('contact.info.hours')}
            </h4>
            <p className="text-[var(--text-secondary)] text-xs sm:text-sm">
              {isRTL ? CONTACT_CONFIG.workingHoursAr : CONTACT_CONFIG.workingHoursEn}
            </p>
          </div>
        </div>
      </div>

      <div className="pt-6 border-t border-[var(--border-subtle)]">
        <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-3">
          {t('footer.followUs')}
        </h4>
        <div className="flex items-center gap-3">
          <a
            href={CONTACT_CONFIG.socialLinks.instagram}
            target="_blank"
            rel="noreferrer"
            aria-label="Instagram"
            className="w-10 h-10 rounded-xl bg-stone-100 dark:bg-stone-800 flex items-center justify-center text-[var(--text-secondary)] hover:bg-burgundy-primary hover:text-white transition-colors"
          >
            <InstagramIcon className="w-5 h-5" />
          </a>
          <a
            href={CONTACT_CONFIG.socialLinks.facebook}
            target="_blank"
            rel="noreferrer"
            aria-label="Facebook"
            className="w-10 h-10 rounded-xl bg-stone-100 dark:bg-stone-800 flex items-center justify-center text-[var(--text-secondary)] hover:bg-burgundy-primary hover:text-white transition-colors"
          >
            <FacebookIcon className="w-5 h-5" />
          </a>
          <a
            href={CONTACT_CONFIG.socialLinks.whatsapp}
            target="_blank"
            rel="noreferrer"
            aria-label="WhatsApp"
            className="w-10 h-10 rounded-xl bg-stone-100 dark:bg-stone-800 flex items-center justify-center text-[var(--text-secondary)] hover:bg-burgundy-primary hover:text-white transition-colors"
          >
            <WhatsAppIcon className="w-5 h-5" />
          </a>
          <a
            href={`mailto:${CONTACT_CONFIG.email}`}
            aria-label="Email"
            className="w-10 h-10 rounded-xl bg-stone-100 dark:bg-stone-800 flex items-center justify-center text-[var(--text-secondary)] hover:bg-burgundy-primary hover:text-white transition-colors"
          >
            <Mail className="w-5 h-5" />
          </a>
        </div>
      </div>
    </div>
  );
};

export default ContactInfo;
