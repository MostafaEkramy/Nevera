import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Edit2, LockKeyhole, Trash2 } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { protectedAccount } from '@/utils/adminAccounts';
import { westernDigits } from '@/utils/digits';
import {
  getAdminUsers,
  updateUserDisabledStatus,
  updateAdminUser,
  deleteAdminUser,
} from '@/services/admin';
import type { User, UserRole } from '@/types';
import SearchInput from '@/components/ui/SearchInput';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import Input from '@/components/ui/Input';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import toast from 'react-hot-toast';

export const UsersManagement: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { user: actor } = useAuth();
  const locked = (account: User) => protectedAccount(account, actor?.uid);
  const [users, setUsers] = useState<User[]>([]);
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [loading, setLoading] = useState(true);

  // Edit User Modal State
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editRole, setEditRole] = useState<UserRole>('customer');
  const [editDisabled, setEditDisabled] = useState(false);
  const [saving, setSaving] = useState(false);

  // Delete User Confirm State
  const [deleteTargetUser, setDeleteTargetUser] = useState<User | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchUsers = useCallback(() => {
    getAdminUsers(roleFilter)
      .then(setUsers)
      .finally(() => setLoading(false));
  }, [roleFilter]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleToggleDisabled = async (user: User) => {
    if (locked(user)) return;
    const nextStatus = !user.disabled;
    try {
      await updateUserDisabledStatus(user.uid, nextStatus);
      setUsers((prev) =>
        prev.map((u) => (u.uid === user.uid ? { ...u, disabled: nextStatus } : u))
      );
      toast.success(`User ${nextStatus ? 'disabled' : 'enabled'} successfully`);
    } catch {
      toast.error(t('common.errorMessage'));
    }
  };

  const openEditModal = (user: User) => {
    if (locked(user)) return;
    setEditingUser(user);
    setEditName(user.displayName || '');
    setEditPhone(westernDigits(user.phone || ''));
    setEditRole(user.role || 'customer');
    setEditDisabled(Boolean(user.disabled));
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser || locked(editingUser) || saving) return;
    setSaving(true);
    try {
      await updateAdminUser(editingUser.uid, {
        displayName: editName,
        phone: editPhone,
        role: editRole,
        disabled: editDisabled,
      });
      toast.success('تم تحديث بيانات الحساب بنجاح / Account updated');
      setEditingUser(null);
      fetchUsers();
    } catch {
      toast.error(t('common.errorMessage'));
    } finally {
      setSaving(false);
    }
  };

  const confirmDeleteUser = async () => {
    if (!deleteTargetUser || locked(deleteTargetUser) || deleting) return;
    setDeleting(true);
    try {
      await deleteAdminUser(deleteTargetUser.uid);
      setUsers((prev) => prev.filter((u) => u.uid !== deleteTargetUser.uid));
      toast.success(t('admin.users.deleted'));
      setDeleteTargetUser(null);
    } catch {
      toast.error(t('common.errorMessage'));
    } finally {
      setDeleting(false);
    }
  };

  const filteredUsers = users.filter((u) => {
    const term = searchTerm.toLowerCase();
    return (
      u.displayName?.toLowerCase().includes(term) ||
      u.email?.toLowerCase().includes(term) ||
      westernDigits(u.phone || '').includes(term)
    );
  });

  return (
    <div className="flex flex-col gap-8 text-start">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[var(--border-subtle)]">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
            {t('admin.users.title')}
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            {t('admin.users.description')}
          </p>
        </div>

        {/* Role Tabs */}
        <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-stone-100 dark:bg-stone-900 border border-[var(--border-color)] w-full sm:w-auto overflow-x-auto no-scrollbar">
          {['all', 'customer', 'pharmacist', 'doctor', 'admin'].map((r) => (
            <button
              key={r}
              onClick={() => { if (r !== roleFilter) { setLoading(true); setRoleFilter(r); } }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold capitalize transition-all whitespace-nowrap ${
                roleFilter === r
                  ? 'bg-[var(--bg-surface)] text-burgundy-primary dark:text-cream shadow-sm'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-6 shadow-sm flex flex-col gap-6">
        <SearchInput
          value={searchTerm}
          onChange={setSearchTerm}
          placeholder={t('admin.users.search')}
        />

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-start min-w-[640px]">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)] font-bold uppercase tracking-wider">
                <th className="py-3 px-3">{t('admin.users.name')}</th>
                <th className="py-3 px-3">{t('admin.users.email')}</th>
                <th className="py-3 px-3">{t('admin.users.role')}</th>
                <th className="py-3 px-3">{t('admin.users.status')}</th>
                <th className="py-3 px-3 text-end">{t('admin.users.actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-[var(--text-muted)]">
                    {t('common.loading')}
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-[var(--text-muted)]">
                    No users found.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => (
                  <tr key={u.uid} className="hover:bg-stone-50 dark:hover:bg-stone-900/40">
                    <td className="py-3.5 px-3 font-semibold text-[var(--text-primary)]">
                      {u.displayName || 'No Name'}
                    </td>
                    <td className="py-3.5 px-3 text-[var(--text-secondary)]">{u.email}</td>
                    <td className="py-3.5 px-3">
                      <span className="px-2 py-0.5 rounded-full font-bold uppercase tracking-wider text-[10px] bg-burgundy-primary/10 text-burgundy-primary dark:text-cream">
                        {u.role}
                      </span>
                    </td>
                    <td className="py-3.5 px-3">
                      {u.disabled ? (
                        <span className="text-rose-600 dark:text-rose-400 font-semibold">
                          {t('admin.users.disabled')}
                        </span>
                      ) : (
                        <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                          {t('admin.users.active')}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-3 text-end">
                      {locked(u) ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-muted)] px-3 py-1.5 font-semibold text-[var(--text-secondary)]">
                          <LockKeyhole className="size-3.5" aria-hidden="true" />
                          {t('admin.users.protected')}
                        </span>
                      ) : (
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => openEditModal(u)}
                          title={t('common.edit')}
                          className="p-1.5 rounded-lg text-stone-500 hover:text-burgundy-primary hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <Button
                          size="sm"
                          variant={u.disabled ? 'primary' : 'outline'}
                          onClick={() => handleToggleDisabled(u)}
                        >
                          {u.disabled ? t('admin.users.enable') : t('admin.users.disable')}
                        </Button>
                        <button
                          onClick={() => setDeleteTargetUser(u)}
                          title={t('common.delete')}
                          className="p-1.5 rounded-lg text-stone-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit User Modal */}
      <Modal
        isOpen={Boolean(editingUser)}
        onClose={() => setEditingUser(null)}
        title={`تعديل الحساب / Edit Account: ${editingUser?.email || ''}`}
      >
        <form onSubmit={handleSaveUser} className="flex flex-col gap-4 text-start">
          <Input
            label={t('admin.users.name')}
            value={editName}
            onChange={(e) => setEditName(e.target.value)}
            required
          />

          <Input
            label={t('checkout.phone')}
            type="tel"
            value={editPhone}
            onChange={(e) => setEditPhone(e.target.value)}
            placeholder="+20 10..."
          />

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold uppercase text-[var(--text-secondary)]">
              {t('admin.users.role')}
            </label>
            <select
              value={editRole}
              disabled={editingUser?.role === 'doctor'}
              onChange={(e) => setEditRole(e.target.value as UserRole)}
              className="w-full h-11 px-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)]"
            >
              <option value="customer">Customer (عميل)</option>
              <option value="pharmacist">Pharmacist (صيدلي)</option>
              {editingUser?.role === 'doctor' && <option value="doctor">Doctor (طبيب)</option>}
            </select>
          </div>

          <label className="flex items-center gap-2 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={editDisabled}
              onChange={(e) => setEditDisabled(e.target.checked)}
              className="rounded text-burgundy-primary"
            />
            <span className="text-xs font-semibold text-[var(--text-primary)]">
              {t('admin.users.disabled')} (تعطيل الحساب)
            </span>
          </label>

          <div className="pt-4 border-t border-[var(--border-subtle)] flex items-center justify-end gap-3">
            <Button variant="ghost" type="button" onClick={() => setEditingUser(null)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" loading={saving}>
              {t('common.save')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete User Confirm Dialog */}
      <ConfirmDialog
        isOpen={Boolean(deleteTargetUser)}
        onClose={() => setDeleteTargetUser(null)}
        onConfirm={confirmDeleteUser}
        title={t('admin.users.deleteTitle')}
        message={t('admin.users.deleteWarning', { name: deleteTargetUser?.displayName || deleteTargetUser?.email }) + (deleteTargetUser?.doctorId ? (i18n.language === 'ar'
          ? ' سيُحذف الطبيب من الدليل مع الاحتفاظ بالحجوزات والروشتات.'
          : ' This also removes the directory listing. Bookings and prescriptions are retained.') : '')}
        confirmLabel={t('common.delete')}
        loading={deleting}
      />
    </div>
  );
};

export default UsersManagement;
