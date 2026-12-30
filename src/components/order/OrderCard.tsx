import { safeImageSrc } from '@/utils/safeImage';
import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ChevronRight, Calendar, Package } from 'lucide-react';
import type { Order } from '@/types';
import { useLanguage } from '@/contexts/LanguageContext';
import { formatPrice, formatDate } from '@/utils/helpers';
import StatusBadge from '@/components/ui/StatusBadge';

export interface OrderCardProps {
  order: Order;
}

export const OrderCard: React.FC<OrderCardProps> = ({ order }) => {
  const { t } = useTranslation();
  const { language } = useLanguage();

  return (
    <Link
      to={`/orders/${order.id}`}
      className="block rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6 shadow-sm hover:shadow-md hover:border-burgundy-primary/40 transition-all text-start"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[var(--border-subtle)]">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-burgundy-primary/10 text-burgundy-primary dark:text-cream">
            <Package className="w-5 h-5" />
          </div>
          <div>
            <h4 className="font-serif text-base font-semibold text-[var(--text-primary)]">
              {t('orders.orderNumber')}{order.id.slice(0, 8).toUpperCase()}
            </h4>
            <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] mt-0.5">
              <Calendar className="w-3.5 h-3.5" />
              <span>{formatDate(order.createdAt, language)}</span>
            </div>
          </div>
        </div>

        <StatusBadge status={order.status} />
      </div>

      <div className="pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {/* Thumbnails of items */}
        <div className="flex items-center gap-2 overflow-x-auto py-1">
          {order.items.slice(0, 4).map((item, idx) => (
            <div
              key={idx}
              className="w-10 h-10 rounded-lg overflow-hidden border border-stone-200 dark:border-stone-800 shrink-0 bg-stone-100"
            >
              <img
                src={safeImageSrc(item.productImage)} onError={e => { e.currentTarget.hidden = true; }} referrerPolicy="no-referrer"
                alt={item.productName}
                className="w-full h-full object-cover"
              />
            </div>
          ))}
          {order.items.length > 4 && (
            <span className="text-xs font-semibold text-[var(--text-muted)] px-2">
              +{order.items.length - 4}
            </span>
          )}
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-4">
          <div className="text-end">
            <span className="text-xs text-[var(--text-muted)] block">
              {order.items.reduce((s, i) => s + i.quantity, 0)} {t('orders.items')}
            </span>
            <span className="text-sm font-bold text-burgundy-primary dark:text-cream">
              {formatPrice(order.total, language)}
            </span>
          </div>

          <div className="w-8 h-8 rounded-full bg-stone-100 dark:bg-stone-800 flex items-center justify-center text-[var(--text-muted)]">
            <ChevronRight className="w-4 h-4 rtl-flip" />
          </div>
        </div>
      </div>
    </Link>
  );
};

export default OrderCard;
