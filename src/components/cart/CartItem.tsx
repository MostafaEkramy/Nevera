import React from 'react';
import { useTranslation } from 'react-i18next';
import { ShoppingBag, Trash2 } from 'lucide-react';
import type { CartItem as CartItemType } from '@/types';
import { useLanguage } from '@/contexts/LanguageContext';
import { useCart } from '@/contexts/CartContext';
import { formatPrice } from '@/utils/helpers';
import { safeImageSrc } from '@/utils/safeImage';
import { recoverProductImage } from '@/services/products';
import QuantitySelector from '@/components/ui/QuantitySelector';

export interface CartItemProps {
  item: CartItemType;
}

export const CartItem: React.FC<CartItemProps> = ({ item }) => {
  const { t } = useTranslation();
  const { isRTL, language } = useLanguage();
  const { updateQuantity, removeItem } = useCart();

  const { product, quantity } = item;
  const displayName = isRTL && product.nameAr ? product.nameAr : product.name;
  const image = safeImageSrc(product.thumbnail) ?? safeImageSrc(product.images?.[0]);

  return (
    <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 sm:gap-4 py-4 border-b border-[var(--border-subtle)] last:border-0 text-start">
      {/* Product Thumbnail + Info */}
      <div className="flex items-center gap-3 sm:gap-4 flex-1 min-w-0">
        <div className="grid place-items-center w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden bg-[var(--bg-muted)] border border-[var(--border-subtle)] shrink-0">
          {image ? (
            <img width={80} height={80} loading="lazy" decoding="async" src={image} alt="" className="w-full h-full object-cover"
              onError={event => void recoverProductImage(event.currentTarget, product.id)} />
          ) : <ShoppingBag className="size-6 text-[var(--text-muted)]" aria-hidden="true" />}
        </div>

        {/* Product Info */}
        <div className="flex-1 min-w-0 flex flex-col gap-1">
          <h2 className="text-sm font-semibold text-[var(--text-primary)] [overflow-wrap:anywhere] font-serif">
            <bdi>{displayName}</bdi>
          </h2>
          <div className="flex items-center gap-2 flex-wrap">
            <bdi dir="ltr" className="text-xs font-bold text-burgundy-primary dark:text-cream">
              {formatPrice(product.price, language)}
            </bdi>
            {product.stock <= 5 && (
              <span className="text-xs text-amber-800 dark:text-amber-400 font-medium">
                {t('storefront.stock', { count: product.stock })}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Quantity & Item Subtotal */}
      <div role="group" aria-label={displayName} className="flex items-center justify-between sm:justify-end gap-3 sm:gap-4 shrink-0 w-full sm:w-auto min-[380px]:ps-[76px] sm:ps-0">
        <QuantitySelector
          value={quantity}
          onChange={(newQty) => updateQuantity(product.id, newQty)}
          min={1}
          max={product.stock}
          size="sm"
        />

        <bdi dir="ltr" className="text-sm font-bold text-[var(--text-primary)] min-w-[70px] text-end hidden sm:inline">
          {formatPrice(product.price * quantity, language)}
        </bdi>

        {/* Remove Button */}
        <button
          onClick={() => removeItem(product.id)}
          type="button"
          className="grid size-11 shrink-0 place-items-center rounded-lg text-[var(--text-muted)] hover:text-rose-800 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
          aria-label={t('storefront.remove') + ' · ' + displayName}
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

export default CartItem;
