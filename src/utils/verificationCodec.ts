export const VERIFICATION_MAX_BYTES = 10 * 1024 * 1024;
export const VERIFICATION_PART_CHARS = 524288;
export const VERIFICATION_MAX_PARTS = 27;
export const VERIFICATION_CONTENT_TYPES: readonly string[] = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

type Encoding = 'base64' | 'gzip-base64';

interface FileMetadata {
  contentType: string;
  encoding: string;
  originalBytes: number;
  partCount?: number;
}

export function validateVerificationSignature(bytes: Uint8Array, type: string) {
  const startsWith = (...prefix: number[]) => prefix.every((value, i) => bytes[i] === value);
  switch (type) {
    case 'image/jpeg':
      if (startsWith(0xff, 0xd8, 0xff)) return;
      break;
    case 'image/png':
      if (startsWith(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return;
      break;
    case 'image/webp':
      if (startsWith(0x52, 0x49, 0x46, 0x46) &&
          String.fromCharCode(...bytes.subarray(8, 12)) === 'WEBP') return;
      break;
    case 'application/pdf':
      if (startsWith(0x25, 0x50, 0x44, 0x46, 0x2d)) return;
      break;
  }
  throw new Error('The verification file does not match its document type.');
}

async function optimizeImage(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  const canvas = document.createElement('canvas');
  try {
    const image = new Image();
    const loaded = new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error('Unable to read the verification image.'));
    });
    image.src = url;
    await loaded;
    const {naturalWidth: width, naturalHeight: height} = image;
    if (!width || !height) throw new Error('The verification image has no dimensions.');
    // Keep fine print on ID cards legible while reducing large camera photos.
    const scale = Math.min(1, 2400 / Math.max(width, height));
    canvas.width = Math.max(1, Math.round(scale * width));
    canvas.height = Math.max(1, Math.round(scale * height));
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const jpeg = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.88));
    return jpeg?.type === 'image/jpeg' && jpeg.size > 0 && jpeg.size < file.size ? jpeg : file;
  } finally {
    URL.revokeObjectURL(url);
    canvas.width = canvas.height = 0;
  }
}

function toBase64Parts(bytes: Uint8Array): string[] {
  const parts: string[] = [];
  const bytesPerPart = VERIFICATION_PART_CHARS / 4 * 3;
  for (let start = 0; start < bytes.length; start += bytesPerPart) {
    const end = Math.min(start + bytesPerPart, bytes.length);
    let part = '';
    // A multiple of three keeps each block independently encodable without interior padding.
    for (let offset = start; offset < end; offset += 24576) {
      const block = bytes.subarray(offset, Math.min(end, offset + 24576));
      part += btoa(String.fromCharCode(...block));
    }
    parts.push(part);
  }
  return parts;
}

export async function encodeVerificationFile(file: File): Promise<{
  contentType: string; encoding: Encoding; originalBytes: number; parts: string[];
}> {
  if (file.size <= 0 || file.size > VERIFICATION_MAX_BYTES) {
    throw new Error('Choose a nonempty verification file of up to 10 MiB.');
  }
  validateVerificationSignature(new Uint8Array(await file.slice(0, 12).arrayBuffer()), file.type);
  let payload: Blob = file;
  let encoding: Encoding = 'base64';
  if (file.type !== 'application/pdf') {
    payload = await optimizeImage(file);
  } else if (typeof CompressionStream !== 'undefined') {
    const gzip = await new Response(file.stream().pipeThrough(new CompressionStream('gzip'))).blob();
    if (gzip.size < file.size) {
      encoding = 'gzip-base64';
      payload = gzip;
    }
  }
  const contentType = encoding === 'gzip-base64' ? file.type : payload.type;
  const bytes = new Uint8Array(await payload.arrayBuffer());
  if (encoding === 'base64') validateVerificationSignature(bytes, contentType);
  return {contentType, encoding, originalBytes: file.size, parts: toBase64Parts(bytes)};
}

async function inflatePdf(gzip: Blob, expectedSize: number): Promise<Blob> {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('Use a browser that supports gzip to open this document.');
  }
  const reader = gzip.stream().pipeThrough(new DecompressionStream('gzip')).getReader();
  const output = new Uint8Array(expectedSize);
  let used = 0;
  try {
    while (true) {
      const {value, done} = await reader.read();
      if (done) break;
      if (value.length > output.length - used) {
        await reader.cancel();
        throw new Error('The PDF exceeds its recorded size.');
      }
      output.set(value, used);
      used += value.length;
    }
  } finally {
    reader.releaseLock();
  }
  if (used !== expectedSize) throw new Error('The PDF is incomplete.');
  return new Blob([output], {type: 'application/pdf'});
}

export async function decodeVerificationFile(metadata: FileMetadata, parts: string[]): Promise<Blob> {
  const {contentType, encoding, originalBytes, partCount} = metadata;
  if (!VERIFICATION_CONTENT_TYPES.includes(contentType) ||
      !Number.isSafeInteger(originalBytes) || originalBytes <= 0 || originalBytes > VERIFICATION_MAX_BYTES ||
      !(encoding === 'base64' || (encoding === 'gzip-base64' && contentType === 'application/pdf')) ||
      !Array.isArray(parts) || parts.length === 0 || parts.length > VERIFICATION_MAX_PARTS ||
      (partCount !== undefined && parts.length !== partCount)) {
    throw new Error('Invalid verification file metadata.');
  }
  const buffers: Uint8Array<ArrayBuffer>[] = [];
  let size = 0;
  for (const [index, part] of parts.entries()) {
    if (typeof part !== 'string' || part.length === 0 || part.length > VERIFICATION_PART_CHARS ||
        part.length % 4 !== 0 || (index < parts.length - 1 &&
          (part.length !== VERIFICATION_PART_CHARS || part.endsWith('=')))) {
      throw new Error('Invalid verification file part.');
    }
    const binary = atob(part);
    if (btoa(binary) !== part || binary.length > originalBytes - size) {
      throw new Error('Invalid verification file data.');
    }
    const buffer = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) buffer[i] = binary.charCodeAt(i);
    buffers.push(buffer);
    size += buffer.length;
  }
  let file = new Blob(buffers, {type: contentType});
  if (encoding === 'gzip-base64') file = await inflatePdf(file, originalBytes);
  if (contentType === 'application/pdf' && file.size !== originalBytes) {
    throw new Error('The PDF is incomplete.');
  }
  validateVerificationSignature(new Uint8Array(await file.slice(0, 12).arrayBuffer()), contentType);
  return file;
}
