import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Users, Search, Ban, CheckCircle, Shield } from 'lucide-react';
import { getAdminUsers, updateUserDisabledStatus } from '@/services/admin';
import type { User, UserRole } from '@/types';
import SearchInput from '@/components/ui/SearchInput';
import Button from '@/components/ui/Button';
import toast from 'react-hot-toast';

export const UsersManagement: React.FC = () => {
  const { t } = useTranslation();
  const [users, setUsers] = useState<User[]>([]);
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [loading, setLoading] = useState(true);

  const fetchUsers = () => {
    setLoading(true);
    getAdminUsers(roleFilter)
      .then(setUsers)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchUsers();
  }, [roleFilter]);

  const handleToggleDisabled = async (user: User) => {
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

  const filteredUsers = users.filter((u) => {
    const term = searchTerm.toLowerCase();
    return (
      u.displayName?.toLowerCase().includes(term) ||
      u.email?.toLowerCase().includes(term) ||
      u.phone?.includes(term)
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
            Browse registered clients, pharmacists, and administrators
          </p>
        </div>

        {/* Role Tabs */}
        <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-stone-100 dark:bg-stone-900 border border-[var(--border-color)] w-full sm:w-auto overflow-x-auto no-scrollbar">
          {['all', 'customer', 'pharmacist', 'admin'].map((r) => (
            <button
              key={r}
              onClick={() => setRoleFilter(r)}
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

      <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-sm flex flex-col gap-6">
        <SearchInput
          value={searchTerm}
          onChange={setSearchTerm}
          placeholder={t('admin.users.search')}
        />

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-start">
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
              {filteredUsers.map((u) => (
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
                    <Button
                      size="sm"
                      variant={u.disabled ? 'primary' : 'danger'}
                      onClick={() => handleToggleDisabled(u)}
                    >
                      {u.disabled ? t('admin.users.enable') : t('admin.users.disable')}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default UsersManagement;
