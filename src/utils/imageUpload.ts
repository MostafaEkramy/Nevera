/**
 * Compresses an image file selected from Desktop or Mobile Gallery into a compact
 * Base64 Data URL (WebP, with a JPEG fallback) so it can be safely stored as text inside Firestore
 * well within the 1 MB document size limit.
 */
export function compressImageToBase64(
  file: File,
  maxDimension = 800,
  initialQuality = 0.72
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Please select a valid image file'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Failed to decode image'));
      img.onload = () => {
        let { width, height } = img;

        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable'));
          return;
        }

        // Fill white background in case PNG/WebP has transparency before JPEG compression
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        let quality = initialQuality;
        const encode = (q: number) => {
          const webp = canvas.toDataURL('image/webp', q);
          return webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/jpeg', q);
        };
        let dataUrl = encode(quality);

        // Step down quality if payload is still large (>220 KB text)
        while (dataUrl.length > 220_000 && quality > 0.35) {
          quality = Math.max(0.35, quality - 0.12);
          dataUrl = encode(quality);
        }

        while (dataUrl.length > 220_000 && Math.max(canvas.width, canvas.height) > 320) {
          canvas.width = Math.max(1, Math.round(canvas.width * 0.8));
          canvas.height = Math.max(1, Math.round(canvas.height * 0.8));
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          dataUrl = encode(quality);
        }
        if (!dataUrl.startsWith('data:image/') || dataUrl.length > 220_000) {
          reject(new Error('Image is too large after compression'));
          return;
        }
        resolve(dataUrl);
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

// Create the preview only when an admin saves a gallery. Do not rewrite existing products.
export async function productThumbnail(source?: string): Promise<string> {
  if (!source?.startsWith('data:image/') || typeof Image === 'undefined') return '';
  const image = new Image();
  image.src = source;
  await image.decode();
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  for (const dimension of [360, 280, 200, 128]) {
    const ratio = Math.min(1, dimension / Math.max(image.naturalWidth, image.naturalHeight));
    canvas.width = Math.max(1, Math.round(ratio * image.naturalWidth));
    canvas.height = Math.max(1, Math.round(ratio * image.naturalHeight));
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    let preview = canvas.toDataURL('image/webp', 0.76);
    if (!preview.startsWith('data:image/webp')) preview = canvas.toDataURL('image/jpeg', 0.76);
    if (preview.length <= 32_000) return preview;
  }
  return '';
}
