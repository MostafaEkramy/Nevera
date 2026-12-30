import { safeImageSrc } from '@/utils/safeImage';
import { westernDigits } from '@/utils/digits';
import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, MapPin, Phone, Calendar } from 'lucide-react';
import type { Order } from '@/types';
import { useAuth } from '@/contexts/AuthContext';
import { getOrder } from '@/services/orders';
import { useLanguage } from '@/contexts/LanguageContext';
import { formatPrice, formatDate } from '@/utils/helpers';
import StatusBadge from '@/components/ui/StatusBadge';
import OrderTimeline from '@/components/order/OrderTimeline';
import { Skeleton } from '@/components/ui/Skeleton';

export const OrderDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { t } = useTranslation();
  const { language, isRTL } = useLanguage();
  const uid = useAuth().user?.uid;
  const [result, setResult] = useState<{ id: string; uid: string; row: Order | null }>();
  const loading = !!id && !!uid && (result?.id !== id || result.uid !== uid);
  const order = uid && result?.uid === uid && result.id === id ? result.row : null;

  useEffect(() => {
    if (!id || !uid) return;
    let active = true;
    getOrder(id)
      .then(row => { if (active) setResult({ id, uid, row }); })
      .catch(() => { if (active) setResult({ id, uid, row: null }); });
    return () => { active = false; };
  }, [id, uid]);

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <Skeleton className="h-64 w-full rounded-3xl" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="max-w-lg mx-auto py-20 px-4 text-center">
        <h2 className="font-serif text-2xl font-bold mb-4">{t('orders.noOrders')}</h2>
        <Link to="/orders" className="text-burgundy-primary font-semibold">
          {t('orders.title')}
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 text-start">
      {/* Back button */}
      <Link
        to="/orders"
        className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--text-muted)] hover:text-burgundy-primary mb-6"
      >
        <ArrowLeft className="w-4 h-4 rtl-flip" />
        <span>{t('orders.title')}</span>
      </Link>

      {/* Header Card */}
      <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8 shadow-sm flex flex-col gap-6 mb-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[var(--border-subtle)]">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-burgundy-muted dark:text-burgundy-rose block mb-1">
              Order Confirmation
            </span>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
              {t('orders.orderNumber')}{order.id.slice(0, 8).toUpperCase()}
            </h1>
            <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] mt-1">
              <Calendar className="w-3.5 h-3.5" />
              <span>{formatDate(order.createdAt, language)}</span>
            </div>
          </div>

          <StatusBadge status={order.status} size="md" />
        </div>

        {/* Visual Timeline Tracker */}
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-2">
            {t('orders.orderTimeline')}
          </h3>
          <OrderTimeline currentStatus={order.status} />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-start">
        {/* Ordered Products List */}
        <div className="md:col-span-2 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-sm">
          <h3 className="font-serif text-lg font-bold text-[var(--text-primary)] pb-4 border-b border-[var(--border-subtle)] mb-4">
            {t('orders.items')} ({order.items.length})
          </h3>

          <div className="divide-y divide-[var(--border-subtle)]">
            {order.items.map((item, idx) => (
              <div key={idx} className="py-4 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-14 h-14 rounded-xl overflow-hidden bg-stone-100 shrink-0 border border-[var(--border-subtle)]">
                    <img src={safeImageSrc(item.productImage)} onError={e => { e.currentTarget.hidden = true; }} referrerPolicy="no-referrer" alt="" className="w-full h-full object-cover" />
                  </div>
                  <div>
                    <h4 className="font-serif text-sm font-semibold text-[var(--text-primary)]">
                      {isRTL && item.productNameAr ? item.productNameAr : item.productName}
                    </h4>
                    <span className="text-xs text-[var(--text-muted)]">
                      Qty: {item.quantity} × {formatPrice(item.price, language)}
                    </span>
                  </div>
                </div>

                <span className="text-sm font-bold text-[var(--text-primary)]">
                  {formatPrice(item.price * item.quantity, language)}
                </span>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-[var(--border-subtle)] flex items-center justify-between text-base font-bold text-[var(--text-primary)]">
            <span>{t('cart.total')}</span>
            <span className="text-xl text-burgundy-primary dark:text-cream">
              {formatPrice(order.total, language)}
            </span>
          </div>
        </div>

        {/* Delivery Details */}
        <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-sm flex flex-col gap-4 text-xs">
          <h3 className="font-serif text-base font-bold text-[var(--text-primary)] pb-2 border-b border-[var(--border-subtle)]">
            {t('orders.deliveryAddress')}
          </h3>

          <div className="flex flex-col gap-2.5 text-[var(--text-secondary)]">
            <span className="font-semibold text-sm text-[var(--text-primary)]">
              {order.customerInfo.fullName}
            </span>
            <div className="flex items-center gap-2">
              <Phone className="w-4 h-4 text-burgundy-rose shrink-0" />
              <span dir="ltr">{westernDigits(order.customerInfo.phone || '')}</span>
            </div>
            <div className="flex items-start gap-2">
              <MapPin className="w-4 h-4 text-burgundy-rose shrink-0 mt-0.5" />
              <span>
                {order.customerInfo.address}, {order.customerInfo.city}
              </span>
            </div>
          </div>

          {order.customerInfo.notes && (
            <div className="pt-3 border-t border-[var(--border-subtle)]">
              <span className="font-semibold text-[var(--text-muted)] block mb-1">
                {t('checkout.notes')}:
              </span>
              <p className="text-[var(--text-secondary)] italic">
                "{order.customerInfo.notes}"
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default OrderDetailPage;
