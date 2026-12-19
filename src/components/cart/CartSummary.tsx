import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, ShieldCheck, Sparkles } from 'lucide-react';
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
    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 flex flex-col gap-5 text-start shadow-sm">
      <h3 className="font-serif text-lg font-semibold text-[var(--text-primary)] pb-3 border-b border-[var(--border-subtle)]">
        {t('cart.orderSummary')}
      </h3>

      <div className="flex flex-col gap-3 text-sm">
        <div className="flex items-center justify-between text-[var(--text-secondary)]">
          <span>{t('cart.subtotal')} ({itemCount} {t('cart.items')})</span>
          <span className="font-semibold text-[var(--text-primary)]">
            {formatPrice(subtotal, language)}
          </span>
        </div>

        <div className="flex items-center justify-between text-[var(--text-secondary)]">
          <span>{t('home.features.secureShipping.title')}</span>
          <span className="text-emerald-600 dark:text-emerald-400 font-semibold text-xs uppercase tracking-wider">
            {language === 'ar' ? 'مجاني' : 'Free'}
          </span>
        </div>

        <div aria-live="polite" aria-atomic="true" className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between text-base font-bold text-[var(--text-primary)]">
          <span>{t('cart.total')}</span>
          <span className="text-xl text-burgundy-primary dark:text-cream">
            {formatPrice(subtotal, language)}
          </span>
        </div>
      </div>

      {showCheckoutButton && (
        <Link to="/checkout" className="inline-flex w-full min-h-12 items-center justify-center gap-2 rounded-xl bg-burgundy-primary px-4 py-3 font-semibold text-white hover:bg-burgundy-wine">
          {t('cart.proceedToCheckout')}
          <ArrowRight className="size-5 rtl-flip" aria-hidden="true" />
        </Link>
      )}

      {/* Trust Badges */}
      <div className="pt-4 border-t border-[var(--border-subtle)] flex flex-col gap-2 text-xs text-[var(--text-muted)]">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>{t('home.features.trustedPlatform.desc')}</span>
        </div>
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-burgundy-rose shrink-0" />
          <span>{t('home.features.premiumProducts.desc')}</span>
        </div>
      </div>
    </div>
  );
};

export default CartSummary;
