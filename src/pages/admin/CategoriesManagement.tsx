import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Edit2, Trash2, FolderTree } from 'lucide-react';
import { getCategories, createCategory, updateCategory, deleteCategory } from '@/services/admin';
import type { Category } from '@/types';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import Input from '@/components/ui/Input';
import toast from 'react-hot-toast';

export const CategoriesManagement: React.FC = () => {
  const { t } = useTranslation();
  const [categories, setCategories] = useState<Category[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [name, setName] = useState('');
  const [nameAr, setNameAr] = useState('');
  const [description, setDescription] = useState('');
  const [descriptionAr, setDescriptionAr] = useState('');

  const loadData = () => {
    getCategories().then(setCategories);
  };

  useEffect(() => {
    loadData();
  }, []);

  const openCreateModal = () => {
    setEditingCategory(null);
    setName('');
    setNameAr('');
    setDescription('');
    setDescriptionAr('');
    setModalOpen(true);
  };

  const openEditModal = (c: Category) => {
    setEditingCategory(c);
    setName(c.name);
    setNameAr(c.nameAr);
    setDescription(c.description);
    setDescriptionAr(c.descriptionAr);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingCategory) {
        await updateCategory(editingCategory.id, { name, nameAr, description, descriptionAr });
        toast.success(t('toast.categoryUpdated'));
      } else {
        await createCategory({
          name,
          nameAr,
          description,
          descriptionAr,
          icon: 'Sparkles',
          parentId: null,
          order: categories.length + 1,
          active: true,
        });
        toast.success(t('toast.categoryCreated'));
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
      await deleteCategory(deleteTargetId);
      toast.success(t('toast.categoryDeleted'));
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
            {t('admin.categories.title')}
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            Dynamic taxonomies for store navigation and routine categorization
          </p>
        </div>
        <Button onClick={openCreateModal} icon={Plus}>
          {t('admin.categories.add')}
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
        {categories.map((c) => (
          <div
            key={c.id}
            className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-sm flex flex-col justify-between gap-4"
          >
            <div>
              <div className="w-10 h-10 rounded-xl bg-burgundy-primary/10 text-burgundy-primary dark:text-cream flex items-center justify-center mb-3">
                <FolderTree className="w-5 h-5" />
              </div>
              <h4 className="font-serif font-bold text-base text-[var(--text-primary)]">
                {c.name}
              </h4>
              <span className="text-xs text-burgundy-muted dark:text-burgundy-rose font-medium block mb-1">
                {c.nameAr}
              </span>
              <p className="text-xs text-[var(--text-muted)] line-clamp-2">
                {c.description}
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--border-subtle)]">
              <button
                onClick={() => openEditModal(c)}
                className="p-1.5 rounded-lg text-stone-500 hover:text-burgundy-primary hover:bg-stone-100 dark:hover:bg-stone-800"
              >
                <Edit2 className="w-4 h-4" />
              </button>
              <button
                onClick={() => handleDelete(c.id)}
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
        title={editingCategory ? t('admin.categories.edit') : t('admin.categories.add')}
      >
        <form onSubmit={handleSave} className="flex flex-col gap-4 text-start">
          <Input
            label={t('admin.categories.name')}
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Input
            label={t('admin.categories.nameAr')}
            required
            value={nameAr}
            onChange={(e) => setNameAr(e.target.value)}
          />
          <Input
            label={t('admin.categories.description')}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <Input
            label="Description (Arabic)"
            value={descriptionAr}
            onChange={(e) => setDescriptionAr(e.target.value)}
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
        message={t('admin.categories.confirmDelete')}
        confirmLabel={t('common.delete')}
        loading={deleting}
      />
    </div>
  );
};

export default CategoriesManagement;
