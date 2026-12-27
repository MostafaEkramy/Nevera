import { collection, getCountFromServer, query, where } from 'firebase/firestore';
import type { Product } from '@/types';
import { db } from './firebase';
import { cachedCatalog, peekCatalog } from './catalogCache';

export interface GetProductsOptions {
  categoryId?: string;
  brandId?: string;
  searchTerm?: string;
  minPrice?: number;
  maxPrice?: number;
  sortBy?: 'featured' | 'priceLowHigh' | 'priceHighLow' | 'newest' | 'nameAZ';
}

const fields = [
  'name', 'nameAr', 'description', 'descriptionAr', 'price', 'originalPrice', 'stock',
  'categoryId', 'brandId', 'active', 'featured', 'createdAt', 'updatedAt', 'imageVersion',
];
type Value = { stringValue?: string; integerValue?: string; doubleValue?: number; booleanValue?: boolean; timestampValue?: string };
type Row = { document?: { name: string; fields: Record<string, Value> } };

function unpack({ name, fields: data }: NonNullable<Row['document']>): Product {
  const id = name.split('/').pop()!;
  const text = (key: string) => data[key]?.stringValue ?? data[key]?.timestampValue ?? '';
  const number = (key: string) => Number(data[key]?.integerValue ?? data[key]?.doubleValue ?? 0);
  const version = Date.parse(text('imageVersion') || text('updatedAt'));
  const params = new URLSearchParams({ id });
  if (/^\d{13}$/.test(String(version))) params.set('v', String(version));
  if (text('imageVersion')) params.set('small', '1');
  return {
    id, active: true, featured: !!data.featured?.booleanValue,
    name: text('name'), nameAr: text('nameAr'),
    description: text('description'), descriptionAr: text('descriptionAr'),
    price: number('price'), originalPrice: number('originalPrice'), stock: number('stock'),
    categoryId: text('categoryId'), brandId: text('brandId'),
    createdAt: text('createdAt'), updatedAt: text('updatedAt'),
    images: [text('thumbnail') || '/api/product-thumb?' + params],
  };
}

type Cursor = { id: string; featured: boolean };
type Batch = { limit: number; featured: boolean; after?: string; categoryId?: string };

// Public Firestore rules apply. The web SDK cannot omit the inline gallery from a query.
async function projection(batch?: Batch): Promise<Product[]> {
  const project = db.app.options.projectId!;
  const path = 'projects/' + project + '/databases/(default)/documents';
  const origin = project.startsWith('demo-') ? 'http://127.0.0.1:8380' : 'https://firestore.googleapis.com';
  const equal = (fieldPath: string, value: Value) => ({ fieldFilter: { field: { fieldPath }, op: 'EQUAL', value } });
  const filters = [equal('active', { booleanValue: true })];
  if (batch) filters.push(equal('featured', { booleanValue: batch.featured }));
  if (batch?.categoryId) filters.push(equal('categoryId', { stringValue: batch.categoryId }));
  const selected = batch ? [...fields, 'thumbnail'] : fields;
  const structuredQuery = {
    from: [{ collectionId: 'products' }],
    select: { fields: selected.map(fieldPath => ({ fieldPath })) },
    where: filters.length > 1 ? { compositeFilter: { op: 'AND', filters } } : filters[0],
    orderBy: [{ field: { fieldPath: '__name__' }, direction: 'ASCENDING' }],
    startAt: batch?.after ? { values: [{ referenceValue: path + '/products/' + batch.after }], before: false } : undefined,
    limit: batch?.limit,
  };
  const response = await fetch(origin + '/v1/' + path + ':runQuery', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ structuredQuery }), signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw new Error('Catalog unavailable');
  const rows: Row[] = await response.json();
  return rows.flatMap(row => row.document ? [unpack(row.document)] : []);
}

const pageSize = 12;
const cardKey = (size: number, cursor?: Cursor, categoryId?: string) =>
  JSON.stringify(['cards', size, cursor, categoryId]);

function completeCatalog() {
  for (const size of [pageSize, 6]) {
    const cached = peekCatalog<Product[]>(cardKey(size));
    if (cached && cached.length < size) return cached;
  }
  return peekCatalog<Product[]>('search');
}

async function batch(size: number, cursor?: Cursor, categoryId?: string) {
  return cachedCatalog(cardKey(size, cursor, categoryId), async () => {
    const products = [];
    // Split into equality queries so featured-first pagination needs no new composite index.
    for (const featured of [true, false]) {
      if (featured && cursor?.featured === false) continue;
      const after = cursor?.featured === featured ? cursor.id : undefined;
      products.push(...await projection({ limit: size - products.length, featured, after, categoryId }));
      if (products.length === size) break;
    }
    return products;
  });
}

export async function homeProducts() {
  const store = peekCatalog<Product[]>(cardKey(pageSize));
  return store ? store.slice(0, 6) : batch(6);
}

export async function relatedProducts(categoryId: string) {
  const all = completeCatalog();
  return all ? all.filter(item => item.categoryId === categoryId).slice(0, 5) : batch(5, undefined, categoryId);
}

export function selectProducts(products: readonly Product[], options: GetProductsOptions): Product[] {
  let list = [...products];
  if (options.categoryId) {
    list = list.filter((p) => p.categoryId === options.categoryId);
  }
  if (options.brandId) {
    list = list.filter((p) => p.brandId === options.brandId);
  }

  // Client-side search & filtering for smooth search experiences
  if (options.searchTerm && options.searchTerm.trim()) {
    const term = options.searchTerm.toLowerCase().trim();
    list = list.filter(
      (p) =>
        p.name?.toLowerCase().includes(term) ||
        p.nameAr?.toLowerCase().includes(term) ||
        p.description?.toLowerCase().includes(term) ||
        p.descriptionAr?.toLowerCase().includes(term)
    );
  }

  if (options.minPrice !== undefined && !isNaN(options.minPrice)) {
    list = list.filter((p) => p.price >= (options.minPrice || 0));
  }

  if (options.maxPrice !== undefined && !isNaN(options.maxPrice) && options.maxPrice > 0) {
    list = list.filter((p) => p.price <= (options.maxPrice || Infinity));
  }

  // Sorting
  switch (options.sortBy) {
    case 'priceLowHigh':
      list.sort((a, b) => a.price - b.price);
      break;
    case 'priceHighLow':
      list.sort((a, b) => b.price - a.price);
      break;
    case 'nameAZ':
      list.sort((a, b) => a.name.localeCompare(b.name));
      break;
    case 'newest':
      list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      break;
    case 'featured':
    default:
      list.sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0));
      break;
  }
  return list;
}

// Full bilingual substring search and custom sorting need the text of all active items.
// Cache the text once, without gallery or thumbnail data. Only visible cards fetch images.
export const freshCatalogIndex = () => projection().then(items => selectProducts(items, {}));
export async function catalogIndex() {
  return completeCatalog() ?? cachedCatalog('search', freshCatalogIndex);
}

export type PageCursor = Cursor | number;
export type CatalogPage = { products: Product[]; total: number; next?: PageCursor };

export async function storePage(options: GetProductsOptions, after?: PageCursor): Promise<CatalogPage> {
  const custom = options.searchTerm?.trim() || options.categoryId || options.brandId ||
    options.minPrice !== undefined || options.maxPrice !== undefined || (options.sortBy && options.sortBy !== 'featured');
  if (custom || typeof after === 'number' || (!after && completeCatalog())) {
    const results = selectProducts(await catalogIndex(), options);
    const start = typeof after === 'number' ? after : 0;
    const end = start + pageSize;
    return { products: results.slice(start, end), total: results.length, next: end < results.length ? end : undefined };
  }

  const products = await batch(pageSize, typeof after === 'object' ? after : undefined);
  const total = !after && products.length < pageSize ? products.length : await cachedCatalog('count', async () => {
    const snap = await getCountFromServer(query(collection(db, 'products'), where('active', '==', true)));
    return snap.data().count;
  });
  const last = products.at(-1);
  return {
    products, total,
    next: last && products.length === pageSize && total > pageSize ? { id: last.id, featured: last.featured } : undefined,
  };
}
