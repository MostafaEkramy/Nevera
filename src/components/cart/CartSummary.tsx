import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { useCart } from '@/contexts/CartContext';
import { formatPrice } from '@/utils/helpers';

export interface CartSummaryProps {
  showCheckoutButton?: boolean;
}

export const CartSummary: React.FC<CartSummaryProps> = ({ showCheckoutButton = true }) => {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const { subtotal, itemCount } = useCart();

  return (
    <section className="flex flex-col gap-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-start shadow-sm sm:p-6">
      <h2 className="border-b border-[var(--border-subtle)] pb-3 font-serif text-lg font-semibold text-[var(--text-primary)]">
        {t('cart.orderSummary')}
      </h2>
      <dl className="flex flex-col gap-3 text-sm text-[var(--text-secondary)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <dt>{t('cart.itemCount')}</dt>
          <dd className="font-semibold text-[var(--text-primary)]"><bdi>{itemCount}</bdi></dd>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <dt>{t('cart.subtotal')}</dt>
          <dd className="font-semibold text-[var(--text-primary)]"><bdi dir="ltr">{formatPrice(subtotal, language)}</bdi></dd>
        </div>
        <div aria-live="polite" aria-atomic="true" className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3 text-base font-bold text-[var(--text-primary)]">
          <dt>{t('cart.total')}</dt>
          <dd className="text-xl text-burgundy-primary dark:text-cream"><bdi dir="ltr">{formatPrice(subtotal, language)}</bdi></dd>
        </div>
      </dl>
      {showCheckoutButton && (
        <Link to="/checkout" className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-burgundy-primary px-4 py-3 text-center font-semibold text-white hover:bg-burgundy-wine">
          {t('cart.proceedToCheckout')}
          <ArrowRight className="size-5 shrink-0 rtl-flip" aria-hidden="true" />
        </Link>
      )}
    </section>
  );
};

export default CartSummary;
