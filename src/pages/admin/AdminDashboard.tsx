import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import {
  Users,
  UserCheck,
  Package,
  ShoppingCart,
  Clock,
  ArrowRight,
  TrendingUp,
} from 'lucide-react';
import { getAdminDashboardStats, type AdminDashboardStats } from '@/services/admin';
import StatsCard from '@/components/admin/StatsCard';
import StatusBadge from '@/components/ui/StatusBadge';
import { formatPrice, formatDate } from '@/utils/helpers';
import { useLanguage } from '@/contexts/LanguageContext';

export const AdminDashboard: React.FC = () => {
  const { t } = useTranslation();
  const { language } = useLanguage();

  const [stats, setStats] = useState<AdminDashboardStats>({
    totalCustomers: 0,
    totalPharmacists: 0,
    pendingApplications: 0,
    totalProducts: 0,
    totalOrders: 0,
    pendingOrders: 0,
    recentOrders: [],
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getAdminDashboardStats()
      .then(setStats)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <p role="status">{t('common.loading')}</p>;

  return (
    <div className="flex flex-col gap-8 text-start">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[var(--border-subtle)]">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-burgundy-muted dark:text-burgundy-rose block mb-1">
            NEVERA Operational Center
          </span>
          <h1 className="font-serif text-2xl sm:text-4xl font-bold text-[var(--text-primary)]">
            {t('admin.dashboard.title')}
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to="/admin/orders"
            className="text-xs font-bold px-4 py-2 rounded-xl bg-burgundy-primary text-white hover:bg-burgundy-wine transition-colors"
          >
            Manage Fulfillment ({stats.pendingOrders})
          </Link>
        </div>
      </div>

      {/* Grid of Key Admin Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        <StatsCard
          label={t('admin.dashboard.totalCustomers')}
          value={stats.totalCustomers}
          icon={Users}
          color="burgundy"
        />
        <StatsCard
          label={t('admin.dashboard.totalPharmacists')}
          value={stats.totalPharmacists}
          sublabel={`${stats.pendingApplications} ${t('admin.dashboard.pendingApplications')}`}
          icon={UserCheck}
          color="emerald"
        />
        <StatsCard
          label={t('admin.dashboard.totalProducts')}
          value={stats.totalProducts}
          icon={Package}
          color="blue"
        />
        <StatsCard
          label={t('admin.dashboard.totalOrders')}
          value={stats.totalOrders}
          sublabel={`${stats.pendingOrders} ${t('admin.dashboard.pendingOrders')}`}
          icon={ShoppingCart}
          color="amber"
        />
        <StatsCard
          label="Pending Pharmacist Apps"
          value={stats.pendingApplications}
          icon={Clock}
          color={stats.pendingApplications > 0 ? 'amber' : 'burgundy'}
        />
        <StatsCard
          label="Fulfillment Success Rate"
          value="98.5%"
          icon={TrendingUp}
          color="emerald"
        />
      </div>

      {/* Recent Orders Overview */}
      <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8 shadow-sm">
        <div className="flex items-center justify-between pb-4 border-b border-[var(--border-subtle)] mb-4">
          <h3 className="font-serif text-lg font-bold text-[var(--text-primary)]">
            {t('admin.dashboard.recentOrders')}
          </h3>
          <Link
            to="/admin/orders"
            className="text-xs font-semibold text-burgundy-primary hover:underline flex items-center gap-1"
          >
            <span>{t('common.viewAll')}</span>
            <ArrowRight className="w-3.5 h-3.5 rtl-flip" />
          </Link>
        </div>

        {stats.recentOrders.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)] py-6 text-center">
            No orders registered yet. New customer orders will appear here automatically.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-start">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)] font-bold uppercase tracking-wider">
                  <th className="py-3 px-2">Order ID</th>
                  <th className="py-3 px-2">Customer</th>
                  <th className="py-3 px-2">Date</th>
                  <th className="py-3 px-2">Total</th>
                  <th className="py-3 px-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {stats.recentOrders.map((o) => (
                  <tr key={o.id} className="hover:bg-stone-50 dark:hover:bg-stone-900/40">
                    <td className="py-3 px-2 font-mono font-semibold">
                      {o.id.slice(0, 8).toUpperCase()}
                    </td>
                    <td className="py-3 px-2 font-medium">
                      {o.customerInfo?.fullName || 'Customer'}
                    </td>
                    <td className="py-3 px-2 text-[var(--text-muted)]">
                      {formatDate(o.createdAt, language)}
                    </td>
                    <td className="py-3 px-2 font-bold text-burgundy-primary dark:text-cream">
                      {formatPrice(o.total, language)}
                    </td>
                    <td className="py-3 px-2">
                      <StatusBadge status={o.status} size="sm" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminDashboard;
