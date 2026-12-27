import React from 'react';
import { useTranslation } from 'react-i18next';
import { Trash2 } from 'lucide-react';
import type { CartItem as CartItemType } from '@/types';
import { useLanguage } from '@/contexts/LanguageContext';
import { useCart } from '@/contexts/CartContext';
import { formatPrice } from '@/utils/helpers';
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
  const image = product.images?.[0] || 'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?w=400';

  return (
    <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 sm:gap-4 py-4 border-b border-[var(--border-subtle)] last:border-0 text-start">
      {/* Product Thumbnail + Info */}
      <div className="flex items-center gap-3 sm:gap-4 flex-1 min-w-[200px]">
        <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden bg-stone-100 dark:bg-stone-900 border border-[var(--border-subtle)] shrink-0">
          <img width={80} height={80} decoding="async" src={image} alt={displayName} className="w-full h-full object-cover"
            onError={event => void recoverProductImage(event.currentTarget, product.id)} />
        </div>

        {/* Product Info */}
        <div className="flex-1 min-w-0 flex flex-col gap-1">
          <h4 className="text-sm font-semibold text-[var(--text-primary)] truncate font-serif">
            {displayName}
          </h4>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold text-burgundy-primary dark:text-cream">
              {formatPrice(product.price, language)}
            </span>
            {product.stock <= 5 && (
              <span className="text-[10px] text-amber-600 dark:text-amber-400 font-medium">
                {t('storefront.stock', { count: product.stock })}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Quantity & Item Subtotal */}
      <div className="flex items-center justify-between sm:justify-end gap-3 sm:gap-4 shrink-0 w-full sm:w-auto ps-[76px] sm:ps-0">
        <QuantitySelector
          value={quantity}
          onChange={(newQty) => updateQuantity(product.id, newQty)}
          min={1}
          max={product.stock}
          size="sm"
        />

        <span className="text-sm font-bold text-[var(--text-primary)] min-w-[70px] text-end hidden sm:inline">
          {formatPrice(product.price * quantity, language)}
        </span>

        {/* Remove Button */}
        <button
          onClick={() => removeItem(product.id)}
          className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
          aria-label={t('storefront.remove')}
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

export default CartItem;
