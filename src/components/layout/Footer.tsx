import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { MapPin, Phone, Mail } from 'lucide-react';
import { CONTACT_CONFIG } from '@/utils/constants';
import { useLanguage } from '@/contexts/LanguageContext';
import SocialLinks from './SocialLinks';

const heading = 'mb-2 font-serif text-base font-semibold text-cream';
const link = 'inline-flex items-center gap-2 rounded hover:text-white hover:underline underline-offset-4';

export const Footer: React.FC = () => {
  const { t } = useTranslation();
  const { isRTL } = useLanguage();
  const [year] = React.useState(() => new Date().getFullYear());
  const { phone, email, addressAr, addressEn } = CONTACT_CONFIG;

  return (
    <footer className="site-footer mt-auto bg-burgundy-deep pt-10 pb-6 text-start text-sm text-cream/90 sm:pt-12">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8 grid grid-cols-2 gap-x-4 gap-y-7 sm:gap-8 lg:grid-cols-[1.2fr_0.75fr_0.8fr_1.25fr]">
          <div className="col-span-2 flex min-w-0 flex-col items-start gap-4 sm:col-span-1">
            <Link to="/" className="inline-flex items-center gap-3 rounded-lg">
              <img src="/nevera-icon.webp" width={40} height={40} alt="" loading="lazy" decoding="async"
                className="size-10 rounded-full border border-burgundy-rose object-cover" />
              <span lang="en" className="font-serif text-2xl font-bold tracking-wider text-cream">NEVERA</span>
            </Link>
            <p className="max-w-sm leading-relaxed">{t('footer.aboutText')}</p>
            <SocialLinks inFooter />
          </div>

          <div>
            <h2 className={heading}>{t('footer.quickLinks')}</h2>
            <ul>
              <li><Link to="/" className={link}>{t('nav.home')}</Link></li>
              <li><Link to="/store" className={link}>{t('nav.store')}</Link></li>
              <li><Link to="/consultation" className={link}>{t('nav.consultation')}</Link></li>
              <li><Link to="/contact" className={link}>{t('nav.contact')}</Link></li>
            </ul>
          </div>

          <div>
            <h2 className={heading}>{t('footer.support')}</h2>
            <ul>
              <li><Link to="/orders" className={link}>{t('nav.myOrders')}</Link></li>
              <li><Link to="/profile" className={link}>{t('nav.profile')}</Link></li>
            </ul>
          </div>

          <div className="col-span-2 min-w-0 sm:col-span-1">
            <h2 className={heading}>{t('contact.info.title')}</h2>
            <address className="flex flex-col items-start not-italic">
              <span className="flex min-h-11 items-center gap-2">
                <MapPin className="size-4 shrink-0 text-blush" aria-hidden="true" />
                {isRTL ? addressAr : addressEn}
              </span>
              <a href={`tel:${phone.replace(/\s/g, '')}`} className={link}>
                <Phone className="size-4 shrink-0 text-blush" aria-hidden="true" />
                <bdi dir="ltr">{phone}</bdi>
              </a>
              <a href={`mailto:${email}`} className={`${link} max-w-full`}>
                <Mail className="size-4 shrink-0 text-blush" aria-hidden="true" />
                <bdi dir="ltr" className="[overflow-wrap:anywhere]">{email}</bdi>
              </a>
            </address>
          </div>
        </div>

        <p className="mb-6 leading-relaxed">{t('legal.disclaimer')}</p>
        <div className="flex flex-col items-center justify-between gap-2 border-t border-cream/30 pt-4 text-center sm:flex-row sm:gap-4 sm:text-start">
          <p>{t('footer.copyright', { year })}</p>
          <div className="flex flex-wrap items-center justify-center gap-x-5">
            <Link to="/privacy" className={link}>{t('footer.privacyPolicy')}</Link>
            <Link to="/terms" className={link}>{t('footer.termsOfService')}</Link>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
