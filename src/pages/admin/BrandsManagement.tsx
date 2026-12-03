import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Edit2, Trash2, Upload, X, Loader2 } from 'lucide-react';
import { getBrands, createBrand, updateBrand, deleteBrand } from '@/services/admin';
import type { Brand } from '@/types';
import { compressImageToBase64 } from '@/utils/imageUpload';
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
  const [uploadingLogo, setUploadingLogo] = useState(false);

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
    setLogo('');
    setModalOpen(true);
  };

  const openEditModal = (b: Brand) => {
    setEditingBrand(b);
    setName(b.name);
    setNameAr(b.nameAr);
    setLogo(b.logo);
    setModalOpen(true);
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    try {
      const compressed = await compressImageToBase64(file, 320, 0.75);
      setLogo(compressed);
      toast.success('تم ضغط ورفع الشعار بنجاح / Logo compressed & ready');
    } catch {
      toast.error('تعذر قراءة أو ضغط الصورة');
    } finally {
      setUploadingLogo(false);
      e.target.value = '';
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!logo) {
      toast.error('يرجى اختيار شعار الماركة من الجهاز / Please upload a brand logo');
      return;
    }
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

          <div className="flex flex-col gap-2">
            <label className="text-xs font-semibold uppercase text-[var(--text-secondary)]">
              {t('admin.brands.logo')}
            </label>
            <label className="flex items-center justify-center gap-2 p-4 rounded-xl border-2 border-dashed border-[var(--border-color)] hover:border-burgundy-primary cursor-pointer bg-[var(--bg-muted)]/30 transition-colors">
              {uploadingLogo ? (
                <Loader2 className="w-4 h-4 animate-spin text-burgundy-primary" />
              ) : (
                <Upload className="w-4 h-4 text-burgundy-primary" />
              )}
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                {uploadingLogo
                  ? 'جاري ضغط الصورة...'
                  : 'اختيار صورة الشعار من الجهاز أو المعرض'}
              </span>
              <input
                type="file"
                accept="image/*"
                onChange={handleLogoUpload}
                className="hidden"
              />
            </label>

            {logo && (
              <div className="relative w-20 h-20 rounded-xl overflow-hidden border border-[var(--border-subtle)]">
                <img src={logo} alt="Brand logo preview" className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={() => setLogo('')}
                  className="absolute top-1 end-1 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            )}
          </div>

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
