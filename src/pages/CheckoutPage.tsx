import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/AuthContext';
import { useCart } from '@/contexts/CartContext';
import { createOrder } from '@/services/orders';
import CheckoutForm from '@/components/checkout/CheckoutForm';
import CartSummary from '@/components/cart/CartSummary';
import type { DeliveryInfo } from '@/types';
import toast from 'react-hot-toast';

export const CheckoutPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { items, clearCart } = useCart();
  const [loading, setLoading] = useState(false);
  const submittingRef = React.useRef(false);

  const handleOrderSubmit = async (deliveryInfo: DeliveryInfo) => {
    if (submittingRef.current || loading) return;
    submittingRef.current = true;
    setLoading(true);

    if (!user) {
      submittingRef.current = false;
      setLoading(false);
      toast.error('Please sign in to place your order', { id: 'signin-order-error' });
      navigate('/login');
      return;
    }

    if (items.length === 0) {
      submittingRef.current = false;
      setLoading(false);
      toast.error(t('cart.empty'), { id: 'empty-cart-error' });
      navigate('/store');
      return;
    }

    try {
      const orderId = await createOrder(user.uid, items, deliveryInfo);
      clearCart();
      toast.success(t('toast.orderPlaced'), { id: 'order-placed-success' });
      navigate(`/orders/${orderId}`);
    } catch (err: unknown) {
      console.error('Error placing order:', err);
      const msg = err instanceof Error ? err.message : t('common.errorMessage');
      toast.error(msg, { id: 'order-placed-error' });
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 text-start">
      <div className="pb-8 mb-8 border-b border-[var(--border-subtle)]">
        <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[var(--text-primary)]">
          {t('checkout.title')}
        </h1>
        <p className="text-xs text-[var(--text-muted)] mt-1">
          Complete your delivery details to dispatch your order
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-10 items-start">
        <div className="lg:col-span-2">
          <CheckoutForm onSubmit={handleOrderSubmit} loading={loading} />
        </div>

        <div className="lg:col-span-1 sticky top-28">
          <CartSummary showCheckoutButton={false} />
        </div>
      </div>
    </div>
  );
};

export default CheckoutPage;
