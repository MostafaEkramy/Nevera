import React, { createContext, useContext, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

type Language = 'en' | 'ar';

interface LanguageContextType {
  language: Language;
  toggleLanguage: () => void;
  setLanguage: (lang: Language) => void;
  isRTL: boolean;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

const LANG_STORAGE_KEY = 'nevera-lang';

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { i18n } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const requested = new URLSearchParams(location.search).get('lang');
  const language: Language = requested === 'en' || requested === 'ar'
    ? requested
    : i18n.resolvedLanguage === 'ar' ? 'ar' : 'en';
  const isRTL = language === 'ar';

  useEffect(() => {
    if (i18n.resolvedLanguage !== language) void i18n.changeLanguage(language);
    document.documentElement.lang = language;
    document.documentElement.dir = isRTL ? 'rtl' : 'ltr';
    localStorage.setItem(LANG_STORAGE_KEY, language);
  }, [language, i18n, isRTL]);

  const setLanguage = (lang: Language) => {
    if (requested === null) {
      void i18n.changeLanguage(lang);
    } else {
      const params = new URLSearchParams(location.search);
      params.set('lang', lang);
      navigate({ pathname: location.pathname, search: params.toString(), hash: location.hash },
        { replace: true, state: location.state });
    }
  };

  const toggleLanguage = () => setLanguage(isRTL ? 'en' : 'ar');

  return (
    <LanguageContext.Provider value={{ language, toggleLanguage, setLanguage, isRTL }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = (): LanguageContextType => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
};

export default LanguageContext;
