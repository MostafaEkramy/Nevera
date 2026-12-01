import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Package, ShoppingBag } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { getUserOrders } from '@/services/orders';
import type { Order } from '@/types';
import OrderCard from '@/components/order/OrderCard';
import EmptyState from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { useNavigate } from 'react-router-dom';

export const OrdersPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    if (!user) return;
    getUserOrders(user.uid)
      .then(setOrders)
      .finally(() => setLoading(false));
  }, [user]);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 text-start">
      <div className="pb-6 mb-8 border-b border-[var(--border-subtle)]">
        <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[var(--text-primary)]">
          {t('orders.title')}
        </h1>
        <p className="text-xs text-[var(--text-muted)] mt-1">
          Review fulfillment status and previous purchase history
        </p>
      </div>

      {loading ? (
        <div className="flex flex-col gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-28 w-full rounded-2xl" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <EmptyState
          icon={Package}
          title={t('orders.noOrders')}
          description={t('orders.noOrdersMessage')}
          action={{
            label: t('cart.continueShopping'),
            onClick: () => navigate('/store'),
            variant: 'primary',
          }}
        />
      ) : (
        <div className="flex flex-col gap-4">
          {orders.map((order) => (
            <OrderCard key={order.id} order={order} />
          ))}
        </div>
      )}
    </div>
  );
};

export default OrdersPage;
