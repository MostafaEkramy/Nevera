// Raster data from the existing catalog is allowed. HTML, SVG data, credentials,
// protocol-relative URLs and non-HTTPS remote images are not.
export function safeImageSrc(value: unknown): string | undefined {
  if (typeof value !== 'string' || !value || value.length > 1_048_576) return;
  if (/^data:image\/(?:jpe?g|png|webp);base64,[a-z0-9+/]+={0,2}$/i.test(value)) return value;
  if (value.length > 4096 || /[\s\\]/.test(value)) return;
  if (/^\/(?!\/)/.test(value)) return value;
  if (!/^https:\/\//i.test(value)) return;
  try {
    const url = new URL(value);
    if (!url.username && !url.password && url.protocol === 'https:') return url.href;
  } catch {
    return;
  }
}
