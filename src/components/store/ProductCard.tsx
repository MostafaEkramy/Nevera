import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ShoppingBag, Eye, ImageOff } from 'lucide-react';
import type { Product } from '@/types';
import { useLanguage } from '@/contexts/LanguageContext';
import { useCart } from '@/contexts/CartContext';
import { formatPrice } from '@/utils/helpers';
import { safeImageSrc } from '@/utils/safeImage';
import { recoverProductImage } from '@/services/products';
import Button from '@/components/ui/Button';

export interface ProductCardProps {
  product: Product;
  className?: string;
  tabIndex?: number;
}

function CardPrice({ value }: { value: string }) {
  const [amount, currency] = value.split(' ');
  return <span dir="ltr" className="whitespace-nowrap tracking-normal"><bdi>{amount}</bdi> <bdi>{currency}</bdi></span>;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product, className, tabIndex }) => {
  const { t } = useTranslation();
  const { isRTL, language } = useLanguage();
  const { addItem } = useCart();

  const isOutOfStock = product.stock <= 0;
  const isLowStock = product.stock > 0 && product.stock <= 5;
  const hasDiscount = product.originalPrice > product.price;

  const displayName = isRTL && product.nameAr ? product.nameAr : product.name;
  const displayDesc = isRTL && product.descriptionAr ? product.descriptionAr : product.description;
  const mainImage = safeImageSrc(product.images?.[0]);
  const to = '/store/' + encodeURIComponent(product.id);

  return (
    <div
      className={`group/product relative flex flex-col rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden shadow-sm hover:shadow-xl hover:border-burgundy-primary/40 transition-all duration-300 text-start ${
        className || ''
      }`}
    >
      {/* Product Image Area */}
      <Link tabIndex={tabIndex} to={to} aria-label={displayName} className="group/photo relative w-full aspect-square overflow-hidden bg-stone-100 dark:bg-stone-900 grid place-items-center focus-visible:-outline-offset-4">
        {mainImage ? <img
          src={mainImage}
          onError={event => void recoverProductImage(event.currentTarget, product.id)}
          width={600} height={600} decoding="async"
          alt={displayName}
          className="w-full h-full object-cover object-center group-hover/product:scale-105 transition-transform duration-500"
          loading="lazy"
        /> : <ImageOff className="size-8 text-[var(--text-muted)]" aria-hidden="true" />}

        {/* Badges Overlay */}
        <div className="absolute top-3 start-3 flex flex-col gap-1.5 z-10">
          {hasDiscount && (
            <span className="px-2.5 py-1 rounded-full bg-burgundy-primary text-white text-[11px] font-bold shadow-sm">
              {Math.round(((product.originalPrice! - product.price) / product.originalPrice!) * 100)}% {language === 'ar' ? 'خصم' : 'OFF'}
            </span>
          )}
          {product.featured && (
            <span className="px-2.5 py-1 rounded-full bg-cream text-burgundy-deep text-[10px] font-bold uppercase tracking-wider shadow-sm border border-burgundy-rose/40">
              {t('store.featured')}
            </span>
          )}
        </div>

        {/* Stock Status Badge */}
        <div className="absolute top-3 end-3 z-10">
          {isOutOfStock ? (
            <span className="px-2 py-0.5 rounded-full bg-stone-900/80 text-rose-300 text-[10px] font-medium backdrop-blur-sm">
              {t('store.outOfStock')}
            </span>
          ) : isLowStock ? (
            <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-950 text-[10px] font-medium">
              {t('store.lowStock')}
            </span>
          ) : null}
        </div>

        {/* Quick View Hover overlay */}
        <div className="absolute inset-0 bg-stone-950/20 opacity-0 group-hover/product:opacity-100 group-focus-visible/photo:opacity-100 transition-opacity duration-300 flex items-center justify-center">
          <span className="px-3 py-1.5 rounded-xl bg-white/90 dark:bg-stone-900/90 text-xs font-semibold text-[var(--text-primary)] shadow-md flex items-center gap-1.5 transform translate-y-2 group-hover/product:translate-y-0 group-focus-visible/photo:translate-y-0 transition-transform">
            <Eye className="w-3.5 h-3.5" />
            {t('store.viewProduct')}
          </span>
        </div>
      </Link>

      {/* Details Area */}
      <div className="flex-1 p-5 flex flex-col justify-between">
        <div className="flex flex-col gap-1.5">
          <Link
            tabIndex={tabIndex}
            to={to}
            className="font-serif text-base font-semibold text-[var(--text-primary)] hover:text-burgundy-primary transition-colors line-clamp-1"
          >
            {displayName}
          </Link>
          <p className="text-xs text-[var(--text-muted)] line-clamp-2 leading-relaxed">
            {displayDesc}
          </p>
        </div>

        {/* Pricing & Add to Cart Action */}
        <div className="pt-4 mt-3 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-x-2 gap-y-3 px-1">
          <div className="flex min-w-min flex-1 flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="text-base sm:text-lg font-bold text-burgundy-primary dark:text-cream whitespace-nowrap">
              <CardPrice value={formatPrice(product.price, language)} />
            </span>
            {hasDiscount && (
              <span className="text-xs text-[var(--text-muted)] line-through whitespace-nowrap">
                <CardPrice value={formatPrice(product.originalPrice!, language)} />
              </span>
            )}
          </div>

          <Button
            tabIndex={tabIndex}
            size="sm"
            variant={isOutOfStock ? 'secondary' : 'primary'}
            disabled={isOutOfStock}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              addItem(product, 1);
            }}
            icon={ShoppingBag}
            className="min-h-11 shrink-0 whitespace-nowrap px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-medium"
          >
            {isOutOfStock ? t('store.outOfStock') : t('store.addToCart')}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default ProductCard;
