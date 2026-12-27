import sharp from 'sharp';

// Legacy product documents store data URLs, sometimes alongside several gallery images.
const MAX_DATA_URL = 1024 * 1024;
const MAX_DIMENSION = 4096;

function matchesSignature(bytes, format) {
  if (format === 'png') return bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a';
  if (format === 'webp') return bytes.toString('latin1', 0, 4) === 'RIFF' && bytes.toString('latin1', 8, 12) === 'WEBP';
  return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}

export default async function productThumb(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).end();
  }

  const query = req.query ?? {};
  const { id, v, small } = query;
  if (Object.keys(query).some(key => !['id', 'v', 'small'].includes(key)) ||
      (small !== undefined && small !== '1') ||
      typeof id !== 'string' || !/^[A-Za-z0-9]{20}$/.test(id) ||
      (v !== undefined && (typeof v !== 'string' || !/^\d{13}$/.test(v)))) {
    return res.status(400).end();
  }

  const project = (process.env.VITE_FIREBASE_PROJECT_ID || '').trim().replace(/^(['"])(.*)\1$/, '$2');
  if (!/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(project)) return res.status(503).end();

  let fields;
  try {
    const path = `https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents/products/${id}`;
    const field = small === '1' ? 'thumbnail' : 'images';
    const response = await fetch(`${path}?mask.fieldPaths=${field}&mask.fieldPaths=active`, {
      signal: AbortSignal.timeout(4000),
      redirect: 'error',
      credentials: 'omit',
    });
    if (response.status === 404) return res.status(404).end();
    if (response.status === 429) return res.status(503).end();
    if (!response.ok) return res.status(502).end();
    fields = (await response.json()).fields;
  } catch (error) {
    return res.status(error?.name === 'TimeoutError' ? 504 : 502).end();
  }

  const source = small === '1'
    ? fields?.thumbnail?.stringValue
    : fields?.images?.arrayValue?.values?.[0]?.stringValue;
  if (fields?.active?.booleanValue !== true || typeof source !== 'string' || !source) return res.status(404).end();
  if (source.length > MAX_DATA_URL) return res.status(413).end();
  // Never fetch a product-supplied URL or pass arbitrary formats (e.g. SVG) to the decoder.
  const match = /^data:image\/(jpe?g|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/i.exec(source);
  if (!match || match[2].length % 4) return res.status(415).end();
  const bytes = Buffer.from(match[2], 'base64');
  if (!matchesSignature(bytes, match[1].toLowerCase())) return res.status(415).end();

  let thumbnail;
  try {
    const image = sharp(bytes, { limitInputPixels: MAX_DIMENSION ** 2 });
    const { width, height, pages } = await image.metadata();
    if (width > MAX_DIMENSION || height > MAX_DIMENSION) return res.status(413).end();
    if (pages > 1) return res.status(415).end();
    thumbnail = await image.rotate()
      .resize(360, 360, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 76 }).toBuffer();
  } catch {
    return res.status(422).end();
  }

  // A new product version changes the URL. Keep unversioned images short-lived.
  res.setHeader('Cache-Control', v ? 'public, max-age=3600' : 'public, max-age=300');
  res.setHeader('Vercel-CDN-Cache-Control', v ? 'public, s-maxage=86400, stale-while-revalidate=3600' : 'public, s-maxage=600');
  res.setHeader('Content-Type', 'image/webp');
  return res.status(200).end(thumbnail);
}
