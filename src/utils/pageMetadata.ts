function setMeta(selector: string, value: string) {
  const tag = document.head.querySelector<HTMLMetaElement>(selector);
  if (tag) tag.content = value;
}

export function setPageMetadata(title: string, description: string, indexable: boolean) {
  document.title = title + ' | NEVERA';
  setMeta('meta[name="description"]', description);
  setMeta('meta[property="og:title"]', document.title);
  setMeta('meta[property="og:description"]', description);
  setMeta('meta[name="robots"]', indexable ? 'index,follow' : 'noindex,follow');
}
