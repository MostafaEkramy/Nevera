import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { MapPin, Phone, Mail } from 'lucide-react';
import { InstagramIcon, FacebookIcon, TikTokIcon, WhatsAppIcon } from '@/components/ui/SocialIcons';
import { CONTACT_CONFIG } from '@/utils/constants';
import { useLanguage } from '@/contexts/LanguageContext';

export const Footer: React.FC = () => {
  const { t } = useTranslation();
  const { isRTL } = useLanguage();
  const [currentYear] = React.useState(() => new Date().getFullYear());

  return (
    <footer className="bg-burgundy-deep text-cream border-t border-burgundy-primary/40 pt-16 pb-12 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 lg:gap-8 mb-12 text-start">
          {/* Brand Col */}
          <div className="flex flex-col gap-4">
            <Link to="/" className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full overflow-hidden border-2 border-burgundy-rose bg-cream shrink-0">
                <img
                  src="/nevera-icon.webp" width={160} height={160} alt=""
                  className="w-full h-full object-cover object-center"
                />
              </div>
              <span className="font-serif text-2xl font-bold tracking-wider text-cream">
                NEVERA
              </span>
            </Link>
            <p className="text-xs text-cream/70 leading-relaxed max-w-sm">
              {t('footer.aboutText')}
            </p>
            <div className="flex items-center gap-3 text-cream/70 mt-2">
              <a
                href={CONTACT_CONFIG.socialLinks.facebook}
                target="_blank"
                rel="noreferrer"
                aria-label="Facebook"
                className="w-8 h-8 rounded-full bg-burgundy-primary/40 flex items-center justify-center hover:bg-burgundy-rose hover:text-burgundy-deep transition-colors"
              >
                <FacebookIcon className="w-4 h-4" />
              </a>
              <a
                href={CONTACT_CONFIG.socialLinks.instagram}
                target="_blank"
                rel="noreferrer"
                aria-label="Instagram"
                className="w-8 h-8 rounded-full bg-burgundy-primary/40 flex items-center justify-center hover:bg-burgundy-rose hover:text-burgundy-deep transition-colors"
              >
                <InstagramIcon className="w-4 h-4" />
              </a>
              <a
                href={CONTACT_CONFIG.socialLinks.tiktok}
                target="_blank"
                rel="noreferrer"
                aria-label="TikTok"
                className="w-8 h-8 rounded-full bg-burgundy-primary/40 flex items-center justify-center hover:bg-burgundy-rose hover:text-burgundy-deep transition-colors"
              >
                <TikTokIcon className="w-4 h-4" />
              </a>
              <a
                href={CONTACT_CONFIG.socialLinks.whatsapp}
                target="_blank"
                rel="noreferrer"
                aria-label="WhatsApp"
                className="w-8 h-8 rounded-full bg-burgundy-primary/40 flex items-center justify-center hover:bg-burgundy-rose hover:text-burgundy-deep transition-colors"
              >
                <WhatsAppIcon className="w-4 h-4" />
              </a>
              <a
                href={`mailto:${CONTACT_CONFIG.email}`}
                aria-label="Email"
                className="w-8 h-8 rounded-full bg-burgundy-primary/40 flex items-center justify-center hover:bg-burgundy-rose hover:text-burgundy-deep transition-colors"
              >
                <Mail className="w-4 h-4" />
              </a>
            </div>
          </div>

          {/* Quick Links (Exact four main sections) */}
          <div className="flex flex-col gap-3">
            <h4 className="text-sm font-semibold uppercase tracking-wider text-cream font-serif">
              {t('footer.quickLinks')}
            </h4>
            <ul className="flex flex-col gap-2.5 text-xs text-cream/70">
              <li>
                <Link to="/" className="hover:text-cream transition-colors">
                  {t('nav.home')}
                </Link>
              </li>
              <li>
                <Link to="/store" className="hover:text-cream transition-colors">
                  {t('nav.store')}
                </Link>
              </li>
              <li>
                <Link to="/consultation" className="hover:text-cream transition-colors">
                  {t('nav.consultation')}
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-cream transition-colors">
                  {t('nav.contact')}
                </Link>
              </li>
            </ul>
          </div>

          {/* Customer Support */}
          <div className="flex flex-col gap-3">
            <h4 className="text-sm font-semibold uppercase tracking-wider text-cream font-serif">
              {t('footer.support')}
            </h4>
            <ul className="flex flex-col gap-2.5 text-xs text-cream/70">
              <li>
                <Link to="/orders" className="hover:text-cream transition-colors">
                  {t('nav.myOrders')}
                </Link>
              </li>
              <li>
                <Link to="/profile" className="hover:text-cream transition-colors">
                  {t('nav.profile')}
                </Link>
              </li>
              <li>
                <Link to="/consultation" className="hover:text-cream transition-colors">
                  {t('home.features.expertConsultations.title')}
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact Details */}
          <div className="flex flex-col gap-3">
            <h4 className="text-sm font-semibold uppercase tracking-wider text-cream font-serif">
              {t('contact.info.title')}
            </h4>
            <div className="flex flex-col gap-2.5 text-xs text-cream/70">
              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-burgundy-rose shrink-0 mt-0.5" />
                <span>{isRTL ? CONTACT_CONFIG.addressAr : CONTACT_CONFIG.addressEn}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-burgundy-rose shrink-0" />
                <span dir="ltr">{CONTACT_CONFIG.phone}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-burgundy-rose shrink-0" />
                <span>{CONTACT_CONFIG.email}</span>
              </div>
            </div>
          </div>
        </div>

        <p className="mb-6 text-sm leading-relaxed text-cream/85">{t('legal.disclaimer')}</p>

        {/* Bottom Bar */}
        <div className="pt-8 border-t border-burgundy-primary/40 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-cream/60">
          <p>{t('footer.copyright', { year: currentYear })}</p>
          <div className="flex items-center gap-6">
            <Link to="/privacy" className="hover:text-cream hover:underline">{t('footer.privacyPolicy')}</Link>
            <Link to="/terms" className="hover:text-cream hover:underline">{t('footer.termsOfService')}</Link>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
