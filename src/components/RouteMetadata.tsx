import { useLayoutEffect } from 'react';
import { setPageMetadata } from '@/utils/pageMetadata';
import { matchPath, useLocation } from 'react-router-dom';
import { useLanguage } from '@/contexts/LanguageContext';
import { routeCopy } from '@/i18n/routes';

const patterns = Object.keys(routeCopy) as (keyof typeof routeCopy)[];
const publicPages = new Set(['/', '/store', '/store/:id', '/consultation', '/contact', '/terms', '/privacy']);

export default function RouteMetadata() {
  const { pathname } = useLocation();
  const { language } = useLanguage();
  const pattern = patterns.find(path => matchPath(path, pathname)) ?? '*';
  const [title, description] = routeCopy[pattern][language];
  const indexable = publicPages.has(pattern);
  const languageUrl = (lang: string) => window.location.origin + pathname + '?lang=' + lang;

  useLayoutEffect(() => {
    // Use route defaults while the product page resolves the requested item.
    setPageMetadata(title, description, indexable);
  }, [pathname, title, description, indexable]);

  return (
    <>
      <link rel="alternate" hrefLang="en" href={languageUrl('en')} />
      <link rel="alternate" hrefLang="ar" href={languageUrl('ar')} />
      {indexable && <link rel="canonical" href={languageUrl(language)} />}
    </>
  );
}
