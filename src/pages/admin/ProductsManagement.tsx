import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Edit2, Trash2, Package, Sparkles } from 'lucide-react';
import {
  getProducts,
  createProduct,
  updateProduct,
  deleteProduct,
  getCategories,
  getBrands,
} from '@/services/products';
import type { Product, Category, Brand } from '@/types';
import { formatPrice } from '@/utils/helpers';
import { useLanguage } from '@/contexts/LanguageContext';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import Input from '@/components/ui/Input';
import toast from 'react-hot-toast';

export const ProductsManagement: React.FC = () => {
  const { t } = useTranslation();
  const { language } = useLanguage();

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [loading, setLoading] = useState(true);

  // Create/Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  // Form State
  const [name, setName] = useState('');
  const [nameAr, setNameAr] = useState('');
  const [description, setDescription] = useState('');
  const [descriptionAr, setDescriptionAr] = useState('');
  const [price, setPrice] = useState<number>(0);
  const [originalPrice, setOriginalPrice] = useState<number>(0);
  const [stock, setStock] = useState<number>(10);
  const [categoryId, setCategoryId] = useState('');
  const [brandId, setBrandId] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [featured, setFeatured] = useState(false);

  const loadData = () => {
    setLoading(true);
    Promise.all([getProducts({ pageSize: 100 }), getCategories(), getBrands()])
      .then(([prodRes, cats, brs]) => {
        setProducts(prodRes.products);
        setCategories(cats);
        setBrands(brs);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, []);

  const openCreateModal = () => {
    setEditingProduct(null);
    setName('');
    setNameAr('');
    setDescription('');
    setDescriptionAr('');
    setPrice(500);
    setOriginalPrice(650);
    setStock(25);
    setCategoryId(categories[0]?.id || '');
    setBrandId(brands[0]?.id || '');
    setImageUrl('https://images.unsplash.com/photo-1620916566398-39f1143ab7be?w=800');
    setFeatured(false);
    setModalOpen(true);
  };

  const openEditModal = (p: Product) => {
    setEditingProduct(p);
    setName(p.name);
    setNameAr(p.nameAr || '');
    setDescription(p.description);
    setDescriptionAr(p.descriptionAr || '');
    setPrice(p.price);
    setOriginalPrice(p.originalPrice || 0);
    setStock(p.stock);
    setCategoryId(p.categoryId);
    setBrandId(p.brandId);
    setImageUrl(p.images?.[0] || '');
    setFeatured(p.featured);
    setModalOpen(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        name,
        nameAr,
        description,
        descriptionAr,
        price: Number(price),
        originalPrice: Number(originalPrice) || 0,
        stock: Number(stock),
        categoryId,
        brandId,
        images: [imageUrl],
        featured,
        active: true,
        updatedAt: new Date().toISOString(),
      };

      if (editingProduct) {
        await updateProduct(editingProduct.id, payload);
        toast.success(t('toast.productUpdated'));
      } else {
        await createProduct({
          ...payload,
          createdAt: new Date().toISOString(),
        });
        toast.success(t('toast.productCreated'));
      }

      setModalOpen(false);
      loadData();
    } catch {
      toast.error(t('common.errorMessage'));
    }
  };

  const handleDeleteProduct = (id: string) => {
    setDeleteTargetId(id);
  };

  const confirmDeleteProduct = async () => {
    if (!deleteTargetId) return;
    setDeleting(true);
    try {
      await deleteProduct(deleteTargetId);
      toast.success(t('toast.productDeleted'));
      setDeleteTargetId(null);
      loadData();
    } catch {
      toast.error(t('common.errorMessage'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="flex flex-col gap-8 text-start">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[var(--border-subtle)]">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
            {t('admin.products.title')}
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            Manage cosmetic catalogs, pricing, stock levels, and clinical descriptions
          </p>
        </div>

        <Button onClick={openCreateModal} icon={Plus}>
          {t('admin.products.add')}
        </Button>
      </div>

      {/* Table */}
      <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-sm overflow-x-auto">
        <table className="w-full text-xs text-start">
          <thead>
            <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)] font-bold uppercase tracking-wider">
              <th className="py-3 px-3">Product</th>
              <th className="py-3 px-3">Price</th>
              <th className="py-3 px-3">Stock</th>
              <th className="py-3 px-3">Featured</th>
              <th className="py-3 px-3 text-end">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {products.map((p) => (
              <tr key={p.id} className="hover:bg-stone-50 dark:hover:bg-stone-900/40">
                <td className="py-3.5 px-3">
                  <div className="flex items-center gap-3">
                    <img
                      src={p.images?.[0]}
                      alt=""
                      className="w-10 h-10 rounded-lg object-cover shrink-0 bg-stone-100"
                    />
                    <div>
                      <span className="font-serif font-bold text-sm block text-[var(--text-primary)]">
                        {p.name}
                      </span>
                      <span className="text-[11px] text-[var(--text-muted)]">
                        {p.nameAr}
                      </span>
                    </div>
                  </div>
                </td>
                <td className="py-3.5 px-3 font-bold text-burgundy-primary dark:text-cream">
                  {formatPrice(p.price, language)}
                </td>
                <td className="py-3.5 px-3">
                  <span
                    className={`font-semibold px-2 py-0.5 rounded-full ${
                      p.stock > 10
                        ? 'bg-emerald-50 text-emerald-700'
                        : p.stock > 0
                        ? 'bg-amber-50 text-amber-700'
                        : 'bg-rose-50 text-rose-700'
                    }`}
                  >
                    {p.stock} units
                  </span>
                </td>
                <td className="py-3.5 px-3">
                  {p.featured && (
                    <span className="text-amber-500 font-bold">★ Featured</span>
                  )}
                </td>
                <td className="py-3.5 px-3 text-end">
                  <div className="flex items-center justify-end gap-2">
                    <button
                      onClick={() => openEditModal(p)}
                      className="p-1.5 rounded-lg text-stone-500 hover:text-burgundy-primary hover:bg-stone-100 dark:hover:bg-stone-800"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDeleteProduct(p.id)}
                      className="p-1.5 rounded-lg text-stone-500 hover:text-rose-600 hover:bg-stone-100 dark:hover:bg-stone-800"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Product Form Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingProduct ? t('admin.products.edit') : t('admin.products.add')}
        size="lg"
      >
        <form onSubmit={handleSaveProduct} className="flex flex-col gap-4 text-start">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label={t('admin.products.name')}
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <Input
              label={t('admin.products.nameAr')}
              required
              value={nameAr}
              onChange={(e) => setNameAr(e.target.value)}
            />
          </div>

          <Input
            label={t('admin.products.description')}
            required
            multiline
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />

          <Input
            label={t('admin.products.descriptionAr')}
            required
            multiline
            rows={2}
            value={descriptionAr}
            onChange={(e) => setDescriptionAr(e.target.value)}
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label={t('admin.products.price')}
              type="number"
              required
              value={price}
              onChange={(e) => setPrice(Number(e.target.value))}
            />
            <Input
              label={t('admin.products.originalPrice')}
              type="number"
              value={originalPrice}
              onChange={(e) => setOriginalPrice(Number(e.target.value))}
            />
            <Input
              label={t('admin.products.stock')}
              type="number"
              required
              value={stock}
              onChange={(e) => setStock(Number(e.target.value))}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold uppercase text-[var(--text-secondary)]">
                {t('admin.products.category')}
              </label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] text-xs"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold uppercase text-[var(--text-secondary)]">
                {t('admin.products.brand')}
              </label>
              <select
                value={brandId}
                onChange={(e) => setBrandId(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] text-xs"
              >
                {brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <Input
            label="External Image URL"
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            placeholder="https://images.unsplash.com/..."
            required
          />

          <label className="flex items-center gap-2 cursor-pointer pt-2">
            <input
              type="checkbox"
              checked={featured}
              onChange={(e) => setFeatured(e.target.checked)}
              className="rounded text-burgundy-primary"
            />
            <span className="text-xs font-semibold text-[var(--text-primary)]">
              {t('admin.products.featured')}
            </span>
          </label>

          <div className="pt-4 border-t border-[var(--border-subtle)] flex items-center justify-end gap-3">
            <Button variant="ghost" type="button" onClick={() => setModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit">
              {t('common.save')}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTargetId)}
        onClose={() => setDeleteTargetId(null)}
        onConfirm={confirmDeleteProduct}
        title={t('common.delete')}
        message={t('admin.products.confirmDelete')}
        confirmLabel={t('common.delete')}
        loading={deleting}
      />
    </div>
  );
};

export default ProductsManagement;
