import {
  collection,
  doc,
  getDocFromServer,
  getDocsFromServer,
  query,
  where,
  runTransaction,
  serverTimestamp,
} from 'firebase/firestore';
import { cachedCatalog, invalidateCatalog } from './catalogCache';
import { productThumbnail } from '@/utils/imageUpload';
import { safeImageSrc } from '@/utils/safeImage';
import { db } from './firebase';
import { auditedWrite, logAdminAction } from './audit';
import type { Product, Category, Brand } from '@/types';

export { freshCatalogIndex as readActiveProducts } from './catalog';

const reading = new Map<string, Promise<Product | null>>();

export function readStoreProduct(id: string): Promise<Product | null> {
  if (!id || id.includes('/') || id === '.' || id === '..') return Promise.resolve(null);
  const existing = reading.get(id);
  if (existing) return existing;
  const request = getDocFromServer(doc(db, 'products', id))
    .then(snap => {
      const product = snap.data() as Product | undefined;
      return product?.active === true ? { ...product, id: snap.id } : null;
    })
    .catch((error: unknown) => {
      // Public rules deliberately make hidden and missing products indistinguishable.
      if ((error as { code?: string })?.code === 'permission-denied') return null;
      throw error;
    })
    .finally(() => reading.delete(id));
  reading.set(id, request);
  return request;
}

// Static Vite previews and temporary thumbnail outages have no image function.
// Fall back once per visible item, sharing the read across carousel duplicates.
export async function recoverProductImage(image: HTMLImageElement, id: string) {
  const src = image.getAttribute('src');
  if (!src?.startsWith('/api/product-thumb?') || image.dataset.failedPreview === src) return;
  image.dataset.failedPreview = src;
  const product = await readStoreProduct(id).catch(() => null);
  const original = safeImageSrc(product?.thumbnail) || safeImageSrc(product?.images?.[0]);
  if (image.isConnected && image.getAttribute('src') === src && product?.active && original) {
    image.src = original;
  }
}

export async function getProduct(id: string): Promise<Product | null> {
  try {
    return await readStoreProduct(id);
  } catch {
    return null;
  }
}

export const publicCategories = () => cachedCatalog('categories', getCategories);
export const publicBrands = () => cachedCatalog('brands', getBrands);

export async function getCategories(): Promise<Category[]> {
  const snap = await getDocsFromServer(query(collection(db, 'categories'), where('active', '==', true)));
  return snap.docs.map((d) => ({ ...d.data(), id: d.id }) as Category);
}

export async function getBrands(): Promise<Brand[]> {
  const snap = await getDocsFromServer(query(collection(db, 'brands'), where('active', '==', true)));
  return snap.docs.map((d) => ({ ...d.data(), id: d.id }) as Brand);
}

async function withThumbnail(images?: string[]) {
  if (!images) return {};
  const thumbnail = await productThumbnail(images[0]);
  return { thumbnail, imageVersion: thumbnail ? serverTimestamp() : null };
}

export async function createProduct(data: Omit<Product, 'id'>): Promise<string> {
  const colRef = collection(db, 'products');
  const newDoc = doc(colRef);
  const thumbnail = await withThumbnail(data.images);
  await auditedWrite('product.create', newDoc.id, batch => batch.set(newDoc, {
    ...data,
    ...thumbnail,
    id: newDoc.id,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  }));
  invalidateCatalog();
  return newDoc.id;
}

export async function updateProduct(id: string, data: Partial<Product>, previous: Pick<Product, 'price' | 'stock'>): Promise<void> {
  const docRef = doc(db, 'products', id);
  const thumbnail = await withThumbnail(data.images);
  await runTransaction(db, async tx => {
    const current = (await tx.get(docRef)).data();
    if (current?.stock !== previous.stock || current?.price !== previous.price) throw new Error('changed');
    tx.update(docRef, { ...data, ...thumbnail, id, updatedAt: serverTimestamp() });
    logAdminAction(tx, 'product.update', id);
  });
  invalidateCatalog();
}

export async function deleteProduct(id: string): Promise<void> {
  await auditedWrite('product.delete', id, batch => batch.delete(doc(db, 'products', id)));
  invalidateCatalog();
}

export async function updateStock(productId: string, newStock: number, previous: number): Promise<void> {
  if (!Number.isSafeInteger(newStock) || newStock < 0) throw new Error('Invalid stock quantity');
  const docRef = doc(db, 'products', productId);
  await runTransaction(db, async tx => {
    if ((await tx.get(docRef)).data()?.stock !== previous) throw new Error('changed');
    tx.update(docRef, { stock: newStock, updatedAt: serverTimestamp() });
    logAdminAction(tx, 'stock.update', productId);
  });
  invalidateCatalog();
}
