import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Edit2, Trash2 } from 'lucide-react';
import { getBrands, createBrand, updateBrand, deleteBrand } from '@/services/admin';
import type { Brand } from '@/types';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import Input from '@/components/ui/Input';
import toast from 'react-hot-toast';

export const BrandsManagement: React.FC = () => {
  const { t } = useTranslation();
  const [brands, setBrands] = useState<Brand[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBrand, setEditingBrand] = useState<Brand | null>(null);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [name, setName] = useState('');
  const [nameAr, setNameAr] = useState('');
  const [logo, setLogo] = useState('');

  const loadData = () => {
    getBrands().then(setBrands);
  };

  useEffect(() => {
    loadData();
  }, []);

  const openCreateModal = () => {
    setEditingBrand(null);
    setName('');
    setNameAr('');
    setLogo('https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?w=200');
    setModalOpen(true);
  };

  const openEditModal = (b: Brand) => {
    setEditingBrand(b);
    setName(b.name);
    setNameAr(b.nameAr);
    setLogo(b.logo);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingBrand) {
        await updateBrand(editingBrand.id, { name, nameAr, logo });
        toast.success(t('toast.brandUpdated'));
      } else {
        await createBrand({ name, nameAr, logo, active: true });
        toast.success(t('toast.brandCreated'));
      }
      setModalOpen(false);
      loadData();
    } catch {
      toast.error(t('common.errorMessage'));
    }
  };

  const handleDelete = (id: string) => {
    setDeleteTargetId(id);
  };

  const confirmDelete = async () => {
    if (!deleteTargetId) return;
    setDeleting(true);
    try {
      await deleteBrand(deleteTargetId);
      toast.success(t('toast.brandDeleted'));
      setDeleteTargetId(null);
      loadData();
    } catch {
      toast.error(t('common.errorMessage'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="flex flex-col gap-8 text-start max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[var(--border-subtle)]">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
            {t('admin.brands.title')}
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            Manage partner cosmetic laboratories and brand registries
          </p>
        </div>
        <Button onClick={openCreateModal} icon={Plus}>
          {t('admin.brands.add')}
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
        {brands.map((b) => (
          <div
            key={b.id}
            className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-sm flex flex-col justify-between gap-4"
          >
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl overflow-hidden bg-stone-100 border border-[var(--border-subtle)] shrink-0">
                <img src={b.logo} alt="" className="w-full h-full object-cover" />
              </div>
              <div>
                <h4 className="font-serif font-bold text-sm text-[var(--text-primary)]">
                  {b.name}
                </h4>
                <span className="text-xs text-[var(--text-muted)]">{b.nameAr}</span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--border-subtle)]">
              <button
                onClick={() => openEditModal(b)}
                className="p-1.5 rounded-lg text-stone-500 hover:text-burgundy-primary hover:bg-stone-100 dark:hover:bg-stone-800"
              >
                <Edit2 className="w-4 h-4" />
              </button>
              <button
                onClick={() => handleDelete(b.id)}
                className="p-1.5 rounded-lg text-stone-500 hover:text-rose-600 hover:bg-stone-100 dark:hover:bg-stone-800"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingBrand ? t('admin.brands.edit') : t('admin.brands.add')}
      >
        <form onSubmit={handleSave} className="flex flex-col gap-4 text-start">
          <Input
            label={t('admin.brands.name')}
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Input
            label={t('admin.brands.nameAr')}
            required
            value={nameAr}
            onChange={(e) => setNameAr(e.target.value)}
          />
          <Input
            label={t('admin.brands.logo')}
            required
            value={logo}
            onChange={(e) => setLogo(e.target.value)}
          />
          <div className="pt-4 border-t border-[var(--border-subtle)] flex items-center justify-end gap-3">
            <Button variant="ghost" type="button" onClick={() => setModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit">{t('common.save')}</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTargetId)}
        onClose={() => setDeleteTargetId(null)}
        onConfirm={confirmDelete}
        title={t('common.delete')}
        message={t('admin.brands.confirmDelete')}
        confirmLabel={t('common.delete')}
        loading={deleting}
      />
    </div>
  );
};

export default BrandsManagement;
