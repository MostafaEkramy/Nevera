import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Save } from 'lucide-react';
import { freshCatalogIndex } from '@/services/catalog';
import { recoverProductImage, updateStock } from '@/services/products';
import type { Product } from '@/types';
import SearchInput from '@/components/ui/SearchInput';
import NumericInput from '@/components/ui/NumericInput';
import Button from '@/components/ui/Button';
import toast from 'react-hot-toast';

export const InventoryManagement: React.FC = () => {
  const { t } = useTranslation();
  const [products, setProducts] = useState<Product[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [stockEdits, setStockEdits] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  const loadData = () => {
    setLoading(true);
    freshCatalogIndex()
      .then((res) => {
        setProducts(res);
        const map: Record<string, string> = {};
        res.forEach((p) => {
          map[p.id] = String(p.stock);
        });
        setStockEdits(map);
      })
      .catch(() => toast.error(t('catalog.unavailable')))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleStockSave = async (id: string) => {
    const qty = Number(stockEdits[id]);
    if (!stockEdits[id] || !Number.isSafeInteger(qty) || qty < 0) {
      toast.error(t('validation.positiveNumber'));
      return;
    }
    try {
      const previous = products.find(item => item.id === id);
      if (!previous) return;
      await updateStock(id, qty, previous.stock);
      toast.success(t('admin.inventory.updated'));
      setProducts((prev) => prev.map((p) => (p.id === id ? { ...p, stock: qty } : p)));
    } catch (error) {
      toast.error(t(error instanceof Error && error.message === 'changed' ? 'admin.products.stale' : 'common.errorMessage'));
    }
  };

  const filtered = products.filter((p) =>
    p.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading) return <p role="status">{t('common.loading')}</p>;

  return (
    <div className="flex flex-col gap-8 text-start">
      <div className="pb-6 border-b border-[var(--border-subtle)]">
        <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
          {t('admin.inventory.title')}
        </h1>
        <p className="text-xs text-[var(--text-muted)] mt-1">
          Monitor batch allocations, warehouse intake, and live product stock levels
        </p>
      </div>

      <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-sm flex flex-col gap-6">
        <SearchInput
          value={searchTerm}
          onChange={setSearchTerm}
          placeholder={t('admin.inventory.search')}
        />

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-start">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)] font-bold uppercase tracking-wider">
                <th className="py-3 px-3">Product Name</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3">Current Stock</th>
                <th className="py-3 px-3">Update Stock Level</th>
                <th className="py-3 px-3 text-end">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {filtered.map((p) => {
                const currentStock = p.stock;
                const edited = stockEdits[p.id];
                const isOutOfStock = currentStock <= 0;
                const isLowStock = currentStock > 0 && currentStock <= 10;

                return (
                  <tr key={p.id} className="hover:bg-stone-50 dark:hover:bg-stone-900/40">
                    <td className="py-3.5 px-3">
                      <div className="flex items-center gap-3">
                        <img
                          src={p.images?.[0]}
                          loading="lazy"
                          onError={event => void recoverProductImage(event.currentTarget, p.id)}
                          alt=""
                          className="w-9 h-9 rounded-lg object-cover shrink-0 bg-stone-100"
                        />
                        <span className="font-serif font-semibold text-sm text-[var(--text-primary)]">
                          {p.name}
                        </span>
                      </div>
                    </td>

                    <td className="py-3.5 px-3">
                      {isOutOfStock ? (
                        <span className="px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400 font-bold">
                          {t('admin.inventory.outOfStock')}
                        </span>
                      ) : isLowStock ? (
                        <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400 font-bold">
                          {t('admin.inventory.lowStock')}
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 font-bold">
                          Optimal Stock
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-3 font-bold text-sm">
                      {currentStock} units
                    </td>

                    <td className="py-3.5 px-3">
                      <div className="w-28">
                        <NumericInput
                          label={`${t('admin.inventory.stockLevel')} · ${p.name}`}
                          hideLabel
                          integer
                          required
                          value={edited ?? String(currentStock)}
                          onChange={value => setStockEdits(previous => ({ ...previous, [p.id]: value }))}
                        />
                      </div>
                    </td>

                    <td className="py-3.5 px-3 text-end">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={!edited}
                        onClick={() => handleStockSave(p.id)}
                        icon={Save}
                      >
                        {t('admin.inventory.save')}
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default InventoryManagement;
