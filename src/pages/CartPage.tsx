import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ShoppingBag, ArrowLeft, Trash2 } from 'lucide-react';
import { useCart } from '@/contexts/CartContext';
import CartItem from '@/components/cart/CartItem';
import CartSummary from '@/components/cart/CartSummary';
import EmptyState from '@/components/ui/EmptyState';

export const CartPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { items, clearCart } = useCart();

  if (items.length === 0) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <EmptyState
          icon={ShoppingBag}
          title={t('cart.empty')}
          description={t('cart.emptyMessage')}
          action={{
            label: t('cart.continueShopping'),
            onClick: () => navigate('/store'),
            variant: 'primary',
          }}
        />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 text-start">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-6 border-b border-[var(--border-subtle)] mb-8">
        <div>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[var(--text-primary)]">
            {t('cart.title')}
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            {t('shopUI.cartReview')}
          </p>
        </div>

        <button
          onClick={clearCart}
          className="text-xs text-burgundy-primary hover:text-rose-600 flex items-center gap-1.5 transition-colors"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>{t('shopUI.clear')}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-10 items-start">
        {/* Cart Items List */}
        <div className="lg:col-span-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-sm">
          <div className="divide-y divide-[var(--border-subtle)]">
            {items.map((item) => (
              <CartItem key={item.product.id} item={item} />
            ))}
          </div>

          <div className="pt-6 mt-6 border-t border-[var(--border-subtle)] flex items-center justify-between">
            <Link
              to="/store"
              className="inline-flex items-center gap-2 text-xs font-semibold text-burgundy-primary hover:underline"
            >
              <ArrowLeft className="w-4 h-4 rtl-flip" />
              <span>{t('cart.continueShopping')}</span>
            </Link>
          </div>
        </div>

        {/* Order Summary Card */}
        <div className="lg:col-span-1 sticky top-28">
          <CartSummary />
        </div>
      </div>
    </div>
  );
};

export default CartPage;
