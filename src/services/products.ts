import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  startAfter,
  serverTimestamp,
  type DocumentSnapshot,
} from 'firebase/firestore';
import { db } from './firebase';
import type { Product, Category, Brand } from '@/types';

// Curated initial catalog of luxury cosmetics to populate Firestore on first load
export const INITIAL_CATEGORIES: Omit<Category, 'id'>[] = [
  {
    name: 'Skincare',
    nameAr: 'العناية بالبشرة',
    description: 'Comprehensive medical and cosmetic skincare essentials',
    descriptionAr: 'منتجات العناية بالبشرة الطبية والتجميلية المتكاملة',
    icon: 'Sparkles',
    parentId: null,
    order: 1,
    active: true,
  },
  {
    name: 'Serums & Treatments',
    nameAr: 'السيروم والعلاجات',
    description: 'High-potency clinical serums and specialized skin treatments',
    descriptionAr: 'سيرومات مركزة وعلاجات تخصصية لنضارة البشرة',
    icon: 'Droplets',
    parentId: null,
    order: 2,
    active: true,
  },
  {
    name: 'Cleansers & Toners',
    nameAr: 'الغسول والتونر',
    description: 'Gentle clarifying facial cleansers and pH-balancing toners',
    descriptionAr: 'غسول لطيف ومنظفات متوازنة للبشرة',
    icon: 'Wind',
    parentId: null,
    order: 3,
    active: true,
  },
  {
    name: 'Moisturizers',
    nameAr: 'المرطبات والكريمات',
    description: 'Deep hydration creams and barrier-repairing emulsions',
    descriptionAr: 'كريمات الترطيب الفائق وترميم حاجز البشرة',
    icon: 'Heart',
    parentId: null,
    order: 4,
    active: true,
  },
  {
    name: 'Sun Protection',
    nameAr: 'واقيات الشمس',
    description: 'Broad-spectrum mineral and fluid SPF dermatological shields',
    descriptionAr: 'واقيات شمس فيزيائية وكيميائية بمعايير طبية',
    icon: 'Sun',
    parentId: null,
    order: 5,
    active: true,
  },
  {
    name: 'Haircare',
    nameAr: 'العناية بالشعر',
    description: 'Restorative peptide shampoos and scalp revitalizers',
    descriptionAr: 'شامبو وماسكات لترميم بصيلات الشعر والفروة',
    icon: 'Feather',
    parentId: null,
    order: 6,
    active: true,
  },
];

export const INITIAL_BRANDS: Omit<Brand, 'id'>[] = [
  {
    name: 'NEVERA Clinique',
    nameAr: 'نيفيرا كلينيك',
    logo: 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?w=200&auto=format&fit=crop&q=80',
    active: true,
  },
  {
    name: 'La Roche-Posay',
    nameAr: 'لاروش بوزيه',
    logo: 'https://images.unsplash.com/photo-1556228720-195a672e8a03?w=200&auto=format&fit=crop&q=80',
    active: true,
  },
  {
    name: 'CeraVe Dermatological',
    nameAr: 'سيرافي',
    logo: 'https://images.unsplash.com/photo-1598440947619-2c35fc9aa908?w=200&auto=format&fit=crop&q=80',
    active: true,
  },
  {
    name: 'Vichy Laboratories',
    nameAr: 'فيشي لابوراتوار',
    logo: 'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?w=200&auto=format&fit=crop&q=80',
    active: true,
  },
  {
    name: 'SkinCeuticals',
    nameAr: 'سكينسوتيكالز',
    logo: 'https://images.unsplash.com/photo-1608248597359-52e8d3568c07?w=200&auto=format&fit=crop&q=80',
    active: true,
  },
];

export const INITIAL_PRODUCTS: Omit<Product, 'id'>[] = [
  {
    name: 'Royal Cleopatra Renewal Serum 30ml',
    nameAr: 'سيروم رويال كليوباترا لتجديد البشرة 30 مل',
    description:
      'Signature NEVERA formulation with concentrated hyaluronic acid, Egyptian blue lotus extract, and copper peptides for radiant, lifted skin.',
    descriptionAr:
      'تركيبة نيفيرا الفاخرة بحمض الهيالورونيك المركز وخلاصة اللوتس الأزرق المصري وببتيدات النحاس لنضارة مشدودة ومشرقة.',
    price: 850,
    originalPrice: 1050,
    images: [
      'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1608248597359-52e8d3568c07?w=800&auto=format&fit=crop&q=80',
    ],
    categoryId: 'cat_serums',
    brandId: 'brand_nevera',
    stock: 45,
    featured: true,
    active: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    name: 'Velvet Burgundy Barrier Cream 50ml',
    nameAr: 'كريم نيفيرا المخملي لترميم حاجز البشرة 50 مل',
    description:
      'Enriched with 5 essential ceramides, squalane, and soothing damask rose water. Deeply repairs moisture barrier while leaving a silky satin finish.',
    descriptionAr:
      'غني بـ 5 سيراميدات أساسية، والسكوالين، وماء الورد الجوري. يرمم حاجز الرطوبة ويمنح لمسة مخملية ناعمة.',
    price: 620,
    originalPrice: 750,
    images: [
      'https://images.unsplash.com/photo-1598440947619-2c35fc9aa908?w=800&auto=format&fit=crop&q=80',
    ],
    categoryId: 'cat_moisturizers',
    brandId: 'brand_nevera',
    stock: 60,
    featured: true,
    active: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    name: 'Pure Radiance Gentle Foaming Cleanser 200ml',
    nameAr: 'غسول بيور راديانس الرغوي اللطيف 200 مل',
    description:
      'pH 5.5 balanced clinical cleanser with niacinamide and chamomile. Dissolves impurities without stripping natural hydration.',
    descriptionAr:
      'غسول طبي متوازن الحموضة برغوة غنية مع النياسيناميد والبابونج. يزيل الشوائب بلطف دون تجفيف البشرة.',
    price: 390,
    originalPrice: 480,
    images: [
      'https://images.unsplash.com/photo-1556228720-195a672e8a03?w=800&auto=format&fit=crop&q=80',
    ],
    categoryId: 'cat_cleansers',
    brandId: 'brand_laroche',
    stock: 35,
    featured: true,
    active: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    name: 'Mineral Silk Fluid Sunscreen SPF 50+ 50ml',
    nameAr: 'واقي شمس فلود حريري معدني SPF 50+ 50 مل',
    description:
      'Ultra-lightweight invisible mineral SPF providing 100% zinc protection against UVA/UVB rays and digital blue light.',
    descriptionAr:
      'واقي شمس معدني خفيف وشفاف بنسبة 100% زنك للحماية الفائقة من الأشعة فوق البنفسجية والضوء الأزرق.',
    price: 520,
    originalPrice: 590,
    images: [
      'https://images.unsplash.com/photo-1598440947619-2c35fc9aa908?w=800&auto=format&fit=crop&q=80',
    ],
    categoryId: 'cat_sun',
    brandId: 'brand_laroche',
    stock: 80,
    featured: true,
    active: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    name: 'Advanced B5 Hyaluronic Recovery Booster 30ml',
    nameAr: 'معزز النضارة والترطيب المكثف B5 30 مل',
    description:
      'Pure pro-vitamin B5 and multi-molecular weight hyaluronic acid to immediately plump and soothe dehydrated skin.',
    descriptionAr:
      'برو فيتامين B5 النقي مع حمض الهيالورونيك متعدد الأوزان الجزيئية لامتلاء فوري وترطيب عميق للبشرة المرهقة.',
    price: 780,
    originalPrice: 920,
    images: [
      'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?w=800&auto=format&fit=crop&q=80',
    ],
    categoryId: 'cat_serums',
    brandId: 'brand_skinceuticals',
    stock: 22,
    featured: false,
    active: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    name: 'Ceramide Peptide Restorative Night Elixir 50ml',
    nameAr: 'إكسير الترميم الليلي بالسيراميد والببتيدات 50 مل',
    description:
      'Overnight cellular renewal treatment that targets fine lines and loss of firmness during the skin peak recovery cycle.',
    descriptionAr:
      'علاج ليلي مكثف لتحفيز تجدد خلايا البشرة ومحاربة علامات التقدم بالسن أثناء دورة النوم.',
    price: 940,
    originalPrice: 1100,
    images: [
      'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?w=800&auto=format&fit=crop&q=80',
    ],
    categoryId: 'cat_moisturizers',
    brandId: 'brand_nevera',
    stock: 18,
    featured: true,
    active: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    name: 'Exfoliating Clarifying BHA Toner 150ml',
    nameAr: 'تونر التقشير الطبي اللطيف بأحماض BHA 150 مل',
    description:
      '2% Salicylic Acid and green tea leaf extract toner to refine pores, prevent blemishes, and smooth texture.',
    descriptionAr:
      'تونر علاجي بـ 2% حمض الساليسيليك والشاي الأخضر لتنقية المسام وتنعيم ملمس البشرة والحد من الحبوب.',
    price: 430,
    originalPrice: 510,
    images: [
      'https://images.unsplash.com/photo-1608248597359-52e8d3568c07?w=800&auto=format&fit=crop&q=80',
    ],
    categoryId: 'cat_cleansers',
    brandId: 'brand_cerave',
    stock: 50,
    featured: false,
    active: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    name: 'Peptide Dense Fortifying Hair Serum 60ml',
    nameAr: 'سيروم الببتيد المكثف لتقوية بصيلات الشعر 60 مل',
    description:
      'Clinical scalp treatment infused with Redensyl and biotin peptides to visibly increase hair density and reduce fallout.',
    descriptionAr:
      'علاج طبي للفروة معزز بريدينسيل وببتيدات البيوتين لزيادة كثافة الشعر والحد من التساقط بفاعلية.',
    price: 680,
    originalPrice: 820,
    images: [
      'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?w=800&auto=format&fit=crop&q=80',
    ],
    categoryId: 'cat_haircare',
    brandId: 'brand_vichy',
    stock: 30,
    featured: true,
    active: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

// Helper to seed initial store items if Firestore is completely empty
export async function seedInitialStoreIfEmpty(): Promise<void> {
  try {
    const productsSnap = await getDocs(query(collection(db, 'products'), limit(1)));
    if (productsSnap.empty) {
      console.log('Seeding initial NEVERA luxury products to Firestore...');
      // Seed Categories
      for (let i = 0; i < INITIAL_CATEGORIES.length; i++) {
        const cat = INITIAL_CATEGORIES[i];
        const catId = `cat_${i + 1}`;
        await setDoc(doc(db, 'categories', catId), {
          ...cat,
          id: catId,
        });
      }

      // Seed Brands
      for (let i = 0; i < INITIAL_BRANDS.length; i++) {
        const br = INITIAL_BRANDS[i];
        const brandId = `brand_${i + 1}`;
        await setDoc(doc(db, 'brands', brandId), {
          ...br,
          id: brandId,
        });
      }

      // Seed Products
      for (let i = 0; i < INITIAL_PRODUCTS.length; i++) {
        const p = INITIAL_PRODUCTS[i];
        const pId = `prod_${i + 1}`;
        await setDoc(doc(db, 'products', pId), {
          ...p,
          id: pId,
        });
      }
    }
  } catch (err) {
    console.warn('Seeding check encountered error (rules or offline):', err);
  }
}

export interface GetProductsOptions {
  categoryId?: string;
  brandId?: string;
  searchTerm?: string;
  minPrice?: number;
  maxPrice?: number;
  sortBy?: 'featured' | 'priceLowHigh' | 'priceHighLow' | 'newest' | 'nameAZ';
  lastDoc?: DocumentSnapshot;
  pageSize?: number;
}

export async function getProducts(options: GetProductsOptions = {}): Promise<{
  products: Product[];
  lastDoc?: DocumentSnapshot;
  hasMore: boolean;
}> {
  try {
    const constraints = [where('active', '==', true)];

    if (options.categoryId) {
      constraints.push(where('categoryId', '==', options.categoryId));
    }
    if (options.brandId) {
      constraints.push(where('brandId', '==', options.brandId));
    }

    const q = query(collection(db, 'products'), ...constraints);
    const snap = await getDocs(q);

    let list: Product[] = [];
    if (!snap.empty) {
      list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) }));
    } else {
      // Fallback in case firestore hasn't been seeded yet or rules are restricted
      list = INITIAL_PRODUCTS.map((p, idx) => ({ id: `prod_${idx + 1}`, ...p }));
      if (options.categoryId) {
        list = list.filter((p) => p.categoryId === options.categoryId);
      }
      if (options.brandId) {
        list = list.filter((p) => p.brandId === options.brandId);
      }
    }

    // Client-side search & filtering for smooth search experiences
    if (options.searchTerm && options.searchTerm.trim()) {
      const term = options.searchTerm.toLowerCase().trim();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(term) ||
          p.nameAr.toLowerCase().includes(term) ||
          p.description.toLowerCase().includes(term) ||
          p.descriptionAr.toLowerCase().includes(term)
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

    return {
      products: list,
      hasMore: false,
    };
  } catch (err) {
    console.error('Error fetching products:', err);
    // Graceful fallback to initial products
    return {
      products: INITIAL_PRODUCTS.map((p, idx) => ({ id: `prod_${idx + 1}`, ...p })),
      hasMore: false,
    };
  }
}

export async function getProduct(id: string): Promise<Product | null> {
  try {
    const docRef = doc(db, 'products', id);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      return { id: snap.id, ...(snap.data() as Omit<Product, 'id'>) };
    }
  } catch (err) {
    console.error('Error getting product from Firestore:', err);
  }
  const fallback = INITIAL_PRODUCTS.find((_, idx) => `prod_${idx + 1}` === id);
  if (fallback) {
    return { id, ...fallback };
  }
  return null;
}

export async function getFeaturedProducts(max = 6): Promise<Product[]> {
  const res = await getProducts({ sortBy: 'featured' });
  return res.products.filter((p) => p.featured).slice(0, max);
}

export async function getCategories(): Promise<Category[]> {
  try {
    const snap = await getDocs(query(collection(db, 'categories'), where('active', '==', true)));
    if (!snap.empty) {
      return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Category, 'id'>) }));
    }
  } catch (err) {
    console.error('Error getting categories:', err);
  }
  return INITIAL_CATEGORIES.map((c, idx) => ({ id: `cat_${idx + 1}`, ...c }));
}

export async function getBrands(): Promise<Brand[]> {
  try {
    const snap = await getDocs(query(collection(db, 'brands'), where('active', '==', true)));
    if (!snap.empty) {
      return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Brand, 'id'>) }));
    }
  } catch (err) {
    console.error('Error getting brands:', err);
  }
  return INITIAL_BRANDS.map((b, idx) => ({ id: `brand_${idx + 1}`, ...b }));
}

export async function createProduct(data: Omit<Product, 'id'>): Promise<string> {
  const colRef = collection(db, 'products');
  const newDoc = doc(colRef);
  await setDoc(newDoc, {
    ...data,
    id: newDoc.id,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return newDoc.id;
}

export async function updateProduct(id: string, data: Partial<Product>): Promise<void> {
  const docRef = doc(db, 'products', id);
  await updateDoc(docRef, {
    ...data,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteProduct(id: string): Promise<void> {
  await deleteDoc(doc(db, 'products', id));
}

export async function updateStock(productId: string, newStock: number): Promise<void> {
  const docRef = doc(db, 'products', productId);
  await updateDoc(docRef, {
    stock: Math.max(0, newStock),
    updatedAt: serverTimestamp(),
  });
}
