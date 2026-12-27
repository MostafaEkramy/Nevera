import { westernDigits } from '@/utils/digits';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ShoppingCart, Search, Filter, Eye, CheckCircle, Package } from 'lucide-react';
import { getAllOrders, updateOrderStatus } from '@/services/orders';
import type { Order, OrderStatus } from '@/types';
import { ORDER_STATUSES } from '@/utils/constants';
import { formatPrice, formatDate } from '@/utils/helpers';
import { useLanguage } from '@/contexts/LanguageContext';
import StatusBadge from '@/components/ui/StatusBadge';
import SearchInput from '@/components/ui/SearchInput';
import Modal from '@/components/ui/Modal';
import Button from '@/components/ui/Button';
import toast from 'react-hot-toast';

export const OrdersManagement: React.FC = () => {
  const { t } = useTranslation();
  const { language } = useLanguage();

  const [orders, setOrders] = useState<Order[]>([]);
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [loading, setLoading] = useState(true);

  // Detail Modal
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [newStatus, setNewStatus] = useState<OrderStatus>('pending');

  const loadData = () => {
    setLoading(true);
    getAllOrders(selectedStatus === 'all' ? undefined : (selectedStatus as OrderStatus))
      .then(setOrders)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, [selectedStatus]);

  const handleUpdateStatus = async () => {
    if (!selectedOrder) return;
    try {
      await updateOrderStatus(selectedOrder.id, newStatus);
      toast.success(t('toast.orderStatusUpdated'));
      setSelectedOrder({ ...selectedOrder, status: newStatus });
      loadData();
    } catch {
      toast.error(t('common.errorMessage'));
    }
  };

  const filteredOrders = orders.filter((o) => {
    const term = searchTerm.toLowerCase();
    return (
      o.id.toLowerCase().includes(term) ||
      o.customerInfo?.fullName?.toLowerCase().includes(term) ||
      westernDigits(o.customerInfo?.phone || '').includes(term) ||
      o.customerInfo?.city?.toLowerCase().includes(term)
    );
  });

  return (
    <div className="flex flex-col gap-8 text-start">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[var(--border-subtle)]">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
            {t('admin.orders.title')}
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            Fulfillment lifecycle management from batch intake to dispatch
          </p>
        </div>

        {/* Status Filter Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar p-1 rounded-2xl bg-stone-100 dark:bg-stone-900 border border-[var(--border-color)]">
          <button
            onClick={() => setSelectedStatus('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold capitalize transition-all whitespace-nowrap ${
              selectedStatus === 'all'
                ? 'bg-[var(--bg-surface)] text-burgundy-primary dark:text-cream shadow-sm'
                : 'text-[var(--text-muted)]'
            }`}
          >
            {t('admin.orders.allStatuses')}
          </button>
          {ORDER_STATUSES.map((st) => (
            <button
              key={st}
              onClick={() => setSelectedStatus(st)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold capitalize transition-all whitespace-nowrap ${
                selectedStatus === st
                  ? 'bg-burgundy-primary text-white shadow-sm'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              {t(`orderStatuses.${st}`)}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-sm flex flex-col gap-6">
        <SearchInput
          value={searchTerm}
          onChange={setSearchTerm}
          placeholder={t('admin.orders.search')}
        />

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-start">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)] font-bold uppercase tracking-wider">
                <th className="py-3 px-3">Order #</th>
                <th className="py-3 px-3">Customer</th>
                <th className="py-3 px-3">City / Phone</th>
                <th className="py-3 px-3">Items</th>
                <th className="py-3 px-3">Total</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3 text-end">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {filteredOrders.map((o) => (
                <tr key={o.id} className="hover:bg-stone-50 dark:hover:bg-stone-900/40">
                  <td className="py-3.5 px-3 font-mono font-bold text-burgundy-primary dark:text-cream">
                    {o.id.slice(0, 8).toUpperCase()}
                  </td>
                  <td className="py-3.5 px-3 font-semibold text-[var(--text-primary)]">
                    {o.customerInfo?.fullName || 'Client'}
                  </td>
                  <td className="py-3.5 px-3 text-[var(--text-muted)]">
                    {o.customerInfo?.city} • <bdi dir="ltr">{westernDigits(o.customerInfo?.phone || '')}</bdi>
                  </td>
                  <td className="py-3.5 px-3 font-medium">
                    {o.items?.length || 0} items
                  </td>
                  <td className="py-3.5 px-3 font-bold text-burgundy-primary dark:text-cream">
                    {formatPrice(o.total, language)}
                  </td>
                  <td className="py-3.5 px-3">
                    <StatusBadge status={o.status} size="sm" />
                  </td>
                  <td className="py-3.5 px-3 text-end">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setSelectedOrder(o);
                        setNewStatus(o.status);
                      }}
                      icon={Eye}
                    >
                      Manage
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Order Fulfillment & Status Update Modal */}
      {selectedOrder && (
        <Modal
          isOpen={!!selectedOrder}
          onClose={() => setSelectedOrder(null)}
          title={`Order Management: ${selectedOrder.id.slice(0, 8).toUpperCase()}`}
          size="lg"
        >
          <div className="flex flex-col gap-6 text-start">
            {/* Status Update Strip */}
            <div className="p-4 rounded-2xl bg-burgundy-primary/5 border border-burgundy-primary/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="text-xs font-bold text-[var(--text-secondary)] block">
                  Current Status:
                </span>
                <StatusBadge status={selectedOrder.status} size="md" />
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value as OrderStatus)}
                  className="h-10 px-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] text-xs font-semibold"
                >
                  {ORDER_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {t(`orderStatuses.${st}`)}
                    </option>
                  ))}
                </select>
                <Button size="sm" onClick={handleUpdateStatus}>
                  {t('admin.orders.updateStatus')}
                </Button>
              </div>
            </div>

            {/* Customer Details */}
            <div className="grid grid-cols-2 gap-4 text-xs">
              <div>
                <span className="text-[var(--text-muted)] block">Customer Name:</span>
                <span className="font-semibold text-sm">{selectedOrder.customerInfo?.fullName}</span>
              </div>
              <div>
                <span className="text-[var(--text-muted)] block">Contact Phone:</span>
                <span className="font-semibold text-sm"><bdi dir="ltr">{westernDigits(selectedOrder.customerInfo?.phone || '')}</bdi></span>
              </div>
              <div className="col-span-2">
                <span className="text-[var(--text-muted)] block">Delivery Address:</span>
                <span className="font-medium text-[var(--text-secondary)]">
                  {selectedOrder.customerInfo?.address}, {selectedOrder.customerInfo?.city}
                </span>
              </div>
              {selectedOrder.customerInfo?.notes && (
                <div className="col-span-2 p-3 rounded-xl bg-stone-100 dark:bg-stone-900 italic">
                  Notes: "{selectedOrder.customerInfo?.notes}"
                </div>
              )}
            </div>

            {/* Order Items */}
            <div className="border-t border-[var(--border-subtle)] pt-4">
              <h4 className="font-serif font-bold text-sm mb-3">Order Items:</h4>
              <div className="divide-y divide-[var(--border-subtle)] max-h-48 overflow-y-auto">
                {selectedOrder.items?.map((item, idx) => (
                  <div key={idx} className="py-2.5 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2.5">
                      <img src={item.productImage} alt="" className="w-8 h-8 rounded object-cover" />
                      <span>{item.productName}</span>
                    </div>
                    <span className="font-semibold">
                      Qty: {item.quantity} × {formatPrice(item.price, language)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default OrdersManagement;
