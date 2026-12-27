import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ShoppingBag, ArrowLeft, ShieldCheck, Sparkles, Check, Share2 } from 'lucide-react';
import type { Product } from '@/types';
import { relatedProducts as readRelated } from '@/services/catalog';
import { readStoreProduct } from '@/services/products';
import { useLanguage } from '@/contexts/LanguageContext';
import { useCart } from '@/contexts/CartContext';
import { setPageMetadata } from '@/utils/pageMetadata';
import { routeCopy } from '@/i18n/routes';
import { formatPrice } from '@/utils/helpers';
import Button from '@/components/ui/Button';
import QuantitySelector from '@/components/ui/QuantitySelector';
import ProductGrid from '@/components/store/ProductGrid';
import { Skeleton } from '@/components/ui/Skeleton';
import toast from 'react-hot-toast';

export const ProductPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  return <ProductDetails key={id} id={id!} />;
};

function ProductDetails({ id }: { id: string }) {
  const { t } = useTranslation();
  const { isRTL, language } = useLanguage();
  const { addItem } = useCart();

  const [product, setProduct] = useState<Product | null>(null);
  const [relatedProducts, setRelatedProducts] = useState<Product[]>([]);
  const [selectedImage, setSelectedImage] = useState<string>('');
  const [quantity, setQuantity] = useState<number>(1);
  const [loading, setLoading] = useState<boolean>(true);

  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    readStoreProduct(id)
      .then(p => {
        if (!active) return;
        setProduct(p);
        if (p?.images?.length) setSelectedImage(p.images[0]);
        if (p?.categoryId) {
          readRelated(p.categoryId).then(items => {
            if (active) setRelatedProducts(items.filter(item => item.id !== id).slice(0, 4));
          }).catch(() => { if (active) setRelatedProducts([]); });
        }
      })
      .catch(() => { if (active) setFailed(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id, attempt]);

  useEffect(() => {
    if (loading) return;
    if (!product) {
      const title = t(failed ? 'catalog.unavailable' : 'storefront.missingProduct');
      setPageMetadata(title, t('storefront.back'), false);
      return;
    }
    const [fallback, summary] = routeCopy['/store/:id'][language];
    const title = (isRTL && product.nameAr) || product.name || fallback;
    const description = (isRTL && product.descriptionAr) || product.description || summary;
    setPageMetadata(title, description.slice(0, 160), true);
  }, [loading, product, language, isRTL, failed, t]);

  if (failed) {
    return (
      <div role="alert" className="py-16 text-center">
        <p className="mb-4">{t('catalog.unavailable')}</p>
        <Button onClick={() => { setLoading(true); setFailed(false); setAttempt(n => n + 1); }}>
          {t('common.retry')}
        </Button>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
          <Skeleton className="w-full aspect-square rounded-3xl" />
          <div className="flex flex-col gap-4">
            <Skeleton className="h-4 w-1/4" />
            <Skeleton className="h-10 w-3/4" />
            <Skeleton className="h-6 w-1/3" />
            <Skeleton className="h-28 w-full mt-4" />
          </div>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-lg mx-auto py-20 px-4 text-center">
        <h1 className="font-serif text-2xl font-bold mb-5">{t('storefront.missingProduct')}</h1>
        <Link to="/store" className="inline-flex items-center gap-2 rounded-xl bg-burgundy-primary px-5 py-3 font-semibold text-white">
          <ArrowLeft className="size-4 rtl-flip" />{t('storefront.back')}
        </Link>
      </div>
    );
  }

  const displayName = isRTL && product.nameAr ? product.nameAr : product.name;
  const displayDesc = isRTL && product.descriptionAr ? product.descriptionAr : product.description;
  const isOutOfStock = product.stock <= 0;
  const hasDiscount = product.originalPrice && product.originalPrice > product.price;

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({ title: displayName, url: window.location.href });
    } else {
      navigator.clipboard.writeText(window.location.href);
      toast.success(t('storefront.copied'));
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 text-start">
      {/* Back button & Breadcrumb */}
      <div className="flex items-center justify-between mb-8">
        <Link
          to="/store"
          className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--text-muted)] hover:text-burgundy-primary transition-colors"
        >
          <ArrowLeft className="w-4 h-4 rtl-flip" />
          <span>{t('store.title')}</span>
        </Link>

        <button
          onClick={handleShare}
          className="p-2 rounded-xl text-[var(--text-muted)] hover:text-burgundy-primary hover:bg-burgundy-primary/10 transition-colors"
          aria-label={t('shopDetail.share')}
        >
          <Share2 className="w-4 h-4" />
        </button>
      </div>

      {/* Main Product Showcase */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-start pb-16 border-b border-[var(--border-subtle)]">
        {/* Images Gallery */}
        <div className="flex flex-col gap-4">
          <div className="w-full aspect-square rounded-3xl overflow-hidden bg-stone-100 dark:bg-stone-900 border border-[var(--border-subtle)] shadow-sm">
            <img
              src={selectedImage || product.images?.[0]}
              width={600} height={600} decoding="async"
              alt={displayName}
              className="w-full h-full object-cover"
            />
          </div>

          {product.images && product.images.length > 1 && (
            <div className="flex items-center gap-3 overflow-x-auto py-1">
              {product.images.map((img, i) => (
                <button
                  key={i}
                  onClick={() => setSelectedImage(img)}
                  className={`w-20 h-20 rounded-2xl overflow-hidden border-2 transition-all shrink-0 ${
                    selectedImage === img
                      ? 'border-burgundy-primary shadow'
                      : 'border-transparent opacity-70 hover:opacity-100'
                  }`}
                >
                  <img src={img} width={80} height={80} loading="lazy" decoding="async" alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Product Details & Purchase Form */}
        <div className="flex flex-col gap-6">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-burgundy-muted dark:text-burgundy-rose block mb-2">
              {t('shopDetail.formula')}
            </span>
            <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[var(--text-primary)] leading-tight mb-4">
              {displayName}
            </h1>

            {/* Price section */}
            <div className="flex items-baseline gap-3">
              <span className="font-serif text-3xl font-extrabold text-burgundy-primary dark:text-cream">
                {formatPrice(product.price, language)}
              </span>
              {hasDiscount && (
                <span className="text-base text-[var(--text-muted)] line-through">
                  {formatPrice(product.originalPrice!, language)}
                </span>
              )}
            </div>
          </div>

          {/* Stock availability */}
          <div className="flex items-center gap-2 text-xs font-medium">
            {isOutOfStock ? (
              <span className="px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
                {t('store.outOfStock')}
              </span>
            ) : (
              <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5" />
                {t('store.inStock')} ({t('shopDetail.available', { count: product.stock })})
              </span>
            )}
          </div>

          {/* Description */}
          <div className="py-4 border-y border-[var(--border-subtle)] text-sm text-[var(--text-secondary)] leading-relaxed">
            <h3 className="font-serif font-semibold text-[var(--text-primary)] mb-2">
              {t('store.description')}
            </h3>
            <p>{displayDesc}</p>
          </div>

          {/* Quantity & Cart Action */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 pt-2">
            <QuantitySelector
              value={quantity}
              onChange={setQuantity}
              min={1}
              max={product.stock}
              size="md"
            />

            <Button
              size="lg"
              variant="primary"
              disabled={isOutOfStock}
              onClick={() => addItem(product, quantity)}
              icon={ShoppingBag}
              className="flex-1 shadow-lg font-bold"
            >
              {isOutOfStock ? t('store.outOfStock') : t('store.addToCart')}
            </Button>
          </div>

          {/* Guarantees */}
          <div className="grid grid-cols-2 gap-4 pt-6 text-xs text-[var(--text-muted)]">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-4 h-4 text-burgundy-rose shrink-0" />
              <span>{t('storefront.approved')}</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-4 h-4 text-burgundy-rose shrink-0" />
              <span>{t('storefront.genuine')}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <div className="pt-16">
          <h2 className="font-serif text-2xl font-bold text-[var(--text-primary)] mb-8">
            {t('store.relatedProducts')}
          </h2>
          <ProductGrid products={relatedProducts} />
        </div>
      )}
    </div>
  );
}

export default ProductPage;
