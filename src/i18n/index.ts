import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import en from '@/i18n/locales/en';
import ar from '@/i18n/locales/ar';

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: en },
      ar: { translation: ar },
    },
    supportedLngs: ['en', 'ar'],
    fallbackLng: 'en',
    returnEmptyString: false,
    parseMissingKeyHandler: (_key, fallback) => fallback || (i18n.resolvedLanguage === 'ar' ? 'غير متاح' : 'Unavailable'),
    interpolation: {
      escapeValue: false,
    },
    detection: {
      order: ['querystring', 'localStorage', 'navigator'],
      lookupQuerystring: 'lang',
      lookupLocalStorage: 'nevera-lang',
    },
  });

export default i18n;
