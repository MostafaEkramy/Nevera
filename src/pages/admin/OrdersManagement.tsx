import { westernDigits } from '@/utils/digits';
import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Eye, Trash2 } from 'lucide-react';
import { deleteOrder, getAllOrders, hasReservedStock, nextStatuses, updateOrderStatus } from '@/services/orders';
import type { Order, OrderStatus } from '@/types';
import { ORDER_STATUSES } from '@/utils/constants';
import { formatPrice } from '@/utils/helpers';
import { useLanguage } from '@/contexts/LanguageContext';
import StatusBadge from '@/components/ui/StatusBadge';
import SearchInput from '@/components/ui/SearchInput';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { safeImageSrc } from '@/utils/safeImage';
import Modal from '@/components/ui/Modal';
import Button from '@/components/ui/Button';
import toast from 'react-hot-toast';

function StockNotice({ status }: { status: OrderStatus }) {
  const { t } = useTranslation();
  return (
    <span className="mt-2 block text-sm font-semibold text-[var(--text-primary)]" role="status">
      {status === 'shipped' && <span className="block">{t('admin.orders.shippedWarning')}</span>}
      {hasReservedStock(status) ? t('admin.orders.restoreStock') : t('admin.orders.keepStock')}
    </span>
  );
}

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

  const [deleteTarget, setDeleteTarget] = useState<Order | null>(null);
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const locked = useRef(false);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(false);
    getAllOrders(selectedStatus === 'all' ? undefined : selectedStatus as OrderStatus)
      .then(data => { if (active) setOrders(data); })
      .catch(() => { if (active) setLoadError(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [selectedStatus, refresh]);

  const handleUpdateStatus = async () => {
    if (!selectedOrder || locked.current || newStatus === selectedOrder.status) return;
    locked.current = true;
    setBusy(true);
    try {
      const outcome = await updateOrderStatus(selectedOrder.id, newStatus, selectedOrder.status);
      if (outcome === 'missingProducts') toast(t('admin.orders.cancelMissing'), { duration: 6500 });
      else toast.success(outcome === 'restocked' ? t('admin.orders.cancelRestored') : t('toast.orderStatusUpdated'));
      setSelectedOrder(null);
      setRefresh(n => n + 1);
    } catch (error) {
      toast.error(error instanceof Error && error.message === 'invalid-inventory'
        ? t('admin.orders.invalidStock') : t('common.errorMessage'));
      setSelectedOrder(null);
      setRefresh(n => n + 1);
    } finally {
      locked.current = false;
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget || locked.current) return;
    locked.current = true;
    setBusy(true);
    try {
      const outcome = await deleteOrder(deleteTarget);
      if (outcome === 'changed') setRefresh(n => n + 1);
      else setOrders(rows => rows.filter(row => row.id !== deleteTarget.id));
      if (outcome === 'deleted') toast.success(hasReservedStock(deleteTarget.status)
        ? t('admin.orders.deleteRestored') : t('admin.orders.deleted'));
      else if (outcome === 'missingProducts') toast(t('admin.orders.deleteMissing'), { duration: 6500 });
      else toast(t('admin.orders.' + outcome));
    } catch (error) {
      toast.error(error instanceof Error && error.message === 'invalid-inventory'
        ? t('admin.orders.invalidStock') : t('admin.orders.failed'));
      setRefresh(n => n + 1);
    } finally {
      setDeleteTarget(null);
      locked.current = false;
      setBusy(false);
      heading.current?.focus({ preventScroll: true });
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
      <div className="flex flex-col 2xl:flex-row 2xl:items-center justify-between gap-4 pb-6 border-b border-[var(--border-subtle)]">
        <div>
          <h1 ref={heading} tabIndex={-1} className="font-serif text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
            {t('admin.orders.title')}
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            {t('admin.orders.summary')}
          </p>
        </div>

        {/* Status Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-2xl bg-stone-100 dark:bg-stone-900 border border-[var(--border-color)]">
          <button
            onClick={() => setSelectedStatus('all')}
            className={`min-h-11 px-3 py-1.5 rounded-xl text-xs font-bold capitalize transition-all whitespace-nowrap ${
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
              className={`min-h-11 px-3 py-1.5 rounded-xl text-xs font-bold capitalize transition-all whitespace-nowrap ${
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

      <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 sm:p-6 shadow-sm flex flex-col gap-6">
        <SearchInput
          value={searchTerm}
          onChange={setSearchTerm}
          placeholder={t('admin.orders.search')}
        />

        {loading ? <p role="status">{t('common.loading')}</p> : loadError ? (
          <div role="alert">
            {t('common.errorMessage')} <Button variant="outline" onClick={() => setRefresh(n => n + 1)}>{t('common.retry')}</Button>
          </div>
        ) : filteredOrders.length === 0 ? <p role="status">{t('admin.orders.noMatches')}</p> : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-start max-xl:block">
            <thead className="max-xl:sr-only">
              <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)] font-bold uppercase tracking-wider">
                <th className="py-3 px-3">{t('orders.orderNumber')}</th>
                <th className="py-3 px-3">{t('admin.orders.customer')}</th>
                <th className="py-3 px-3">{t('admin.orders.contact')}</th>
                <th className="py-3 px-3">{t('orders.items')}</th>
                <th className="py-3 px-3">{t('orders.total')}</th>
                <th className="py-3 px-3">{t('orders.status')}</th>
                <th className="py-3 px-3 text-end">{t('common.actions')}</th>
              </tr>
            </thead>
            <tbody className="max-xl:block divide-y divide-[var(--border-subtle)]">
              {filteredOrders.map((o) => (
                <tr key={o.id} className="max-xl:grid max-xl:grid-cols-2 max-xl:items-center max-xl:py-3 [&>td]:min-w-0 [&>td]:[overflow-wrap:anywhere] max-xl:[&>td]:p-1.5 hover:bg-stone-50 dark:hover:bg-stone-900/40">
                  <td className="py-3.5 px-3 font-mono font-bold text-burgundy-primary dark:text-cream">
                    {o.id.slice(0, 8).toUpperCase()}
                  </td>
                  <td className="py-3.5 px-3 font-semibold text-[var(--text-primary)]">
                    {o.customerInfo?.fullName || t('admin.orders.customer')}
                  </td>
                  <td className="py-3.5 px-3 text-[var(--text-muted)]">
                    {o.customerInfo?.city} • <bdi dir="ltr">{westernDigits(o.customerInfo?.phone || '')}</bdi>
                  </td>
                  <td className="py-3.5 px-3 font-medium">
                    {o.items?.length || 0} {t('orders.items')}
                  </td>
                  <td className="py-3.5 px-3 font-bold text-burgundy-primary dark:text-cream">
                    <bdi>{formatPrice(o.total, language)}</bdi>
                  </td>
                  <td className="py-3.5 px-3">
                    <StatusBadge status={o.status} size="sm" />
                  </td>
                  <td className="py-3.5 px-3 text-end max-xl:col-span-2">
                    <div dir="ltr" className="flex justify-end items-center gap-2">
                    <Button
                      size="sm" className="min-h-11"
                      variant="outline"
                      onClick={() => {
                        setSelectedOrder(o);
                        setNewStatus(o.status);
                      }}
                      icon={Eye}
                    >
                    {t('admin.orders.manage')}
                    </Button>
                    <button type="button"
                      aria-label={t('admin.orders.deleteLabel', { id: o.id.slice(0, 8).toUpperCase() })}
                      title={t('common.delete')}
                      onClick={event => { trigger.current = event.currentTarget; setDeleteTarget(o); }}
                      className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-800 transition-colors hover:bg-rose-100 focus-visible:outline-2 focus-visible:outline-rose-700"
                    >
                      <Trash2 aria-hidden="true" size={17} />
                    </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        )}
      </div>

      {deleteTarget && (
        <ConfirmDialog isOpen loading={busy}
          title={t('admin.orders.deleteTitle', { id: deleteTarget.id.slice(0, 8).toUpperCase() })}
          message={<>
            <span className="mb-2 block font-semibold text-[var(--text-primary)]">
              <bdi>{deleteTarget.customerInfo?.fullName}</bdi> · <bdi>{formatPrice(deleteTarget.total, language)}</bdi> · {t('orderStatuses.' + deleteTarget.status)}
            </span>
            {t('admin.orders.deleteBody')}
            <StockNotice status={deleteTarget.status} />
          </>}
          confirmLabel={t('common.delete')}
          onClose={() => { if (!locked.current) { setDeleteTarget(null); trigger.current?.focus(); } }}
          onConfirm={handleDelete}
        />
      )}

      {/* Order Fulfillment & Status Update Modal */}
      {selectedOrder && (
        <Modal
          isOpen={!!selectedOrder}
          onClose={() => setSelectedOrder(null)}
          busy={busy} title={t('admin.orders.title') + ' · ' + selectedOrder.id.slice(0, 8).toUpperCase()}
          size="lg"
        >
          <div className="flex flex-col gap-6 text-start">
            {/* Status Update Strip */}
            <div className="p-4 rounded-2xl bg-burgundy-primary/5 border border-burgundy-primary/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="text-xs font-bold text-[var(--text-secondary)] block">
                    {t('orders.status')}
                </span>
                <StatusBadge status={selectedOrder.status} size="md" />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select aria-label={t('orders.status')} disabled={busy}
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value as OrderStatus)}
                  className="h-10 px-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] text-xs font-semibold"
                >
                  {[selectedOrder.status, ...(nextStatuses[selectedOrder.status] || [])].map((st) => (
                    <option key={st} value={st}>
                      {t(`orderStatuses.${st}`)}
                    </option>
                  ))}
                </select>
                <Button size="sm" disabled={newStatus === selectedOrder.status} loading={busy} onClick={handleUpdateStatus}>
                  {t('admin.orders.updateStatus')}
                </Button>
              </div>
            </div>

            {newStatus === 'cancelled' && selectedOrder.status !== 'cancelled' && (
              <StockNotice status={selectedOrder.status} />
            )}

            {/* Customer Details */}
            <div className="grid grid-cols-2 gap-4 text-xs">
              <div>
                <span className="text-[var(--text-muted)] block">{t('checkout.fullName')}</span>
                <span className="font-semibold text-sm">{selectedOrder.customerInfo?.fullName}</span>
              </div>
              <div>
                <span className="text-[var(--text-muted)] block">{t('checkout.phone')}</span>
                <span className="font-semibold text-sm"><bdi dir="ltr">{westernDigits(selectedOrder.customerInfo?.phone || '')}</bdi></span>
              </div>
              <div className="col-span-2">
                <span className="text-[var(--text-muted)] block">{t('orders.deliveryAddress')}</span>
                <span className="font-medium text-[var(--text-secondary)]">
                  {selectedOrder.customerInfo?.address}, {selectedOrder.customerInfo?.city}
                </span>
              </div>
              {selectedOrder.customerInfo?.notes && (
                <div className="col-span-2 p-3 rounded-xl bg-stone-100 dark:bg-stone-900 italic">
                  {t('checkout.notes')} · "{selectedOrder.customerInfo?.notes}"
                </div>
              )}
            </div>

            {/* Order Items */}
            <div className="border-t border-[var(--border-subtle)] pt-4">
              <h4 className="font-serif font-bold text-sm mb-3">{t('admin.orders.orderItems')}</h4>
              <div className="divide-y divide-[var(--border-subtle)] max-h-48 overflow-y-auto">
                {selectedOrder.items?.map((item, idx) => (
                  <div key={idx} className="py-2.5 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2.5">
                      <img src={safeImageSrc(item.productImage)} onError={e => { e.currentTarget.hidden = true; }} referrerPolicy="no-referrer" alt="" className="w-8 h-8 rounded object-cover" />
                      <span>{item.productName}</span>
                    </div>
                    <span className="font-semibold">
                      {item.quantity} × {formatPrice(item.price, language)}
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
