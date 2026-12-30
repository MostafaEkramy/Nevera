import React, { useState } from 'react';
import { Link, useLocation, useNavigate, Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Menu,
  X,
  Globe,
  LogOut,
  ArrowLeft,
  LayoutDashboard,
  Users,
  UserCheck,
  Package,
  Tag,
  FolderTree,
  ShoppingCart,
  Warehouse,
  MessageSquare,
  Stethoscope,
  ClipboardList,
  PhoneCall,
  History,
  UserCircle,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { cn } from '@/utils/helpers';

export const DashboardLayout: React.FC = () => {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const { user, userProfile, logout } = useAuth();
  const { language, toggleLanguage, isRTL } = useLanguage();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const role = userProfile?.role || 'customer';

  const adminNavItems = [
    { label: t('admin.sidebar.dashboard'), path: '/admin', icon: LayoutDashboard },
    { label: t('admin.sidebar.users'), path: '/admin/users', icon: Users },
    { label: t('admin.sidebar.pharmacists'), path: '/admin/pharmacists', icon: UserCheck },
    { label: t('admin.sidebar.products'), path: '/admin/products', icon: Package },
    { label: t('admin.sidebar.brands'), path: '/admin/brands', icon: Tag },
    { label: t('admin.sidebar.categories'), path: '/admin/categories', icon: FolderTree },
    { label: t('admin.sidebar.orders'), path: '/admin/orders', icon: ShoppingCart },
    { label: t('admin.sidebar.inventory'), path: '/admin/inventory', icon: Warehouse },
    { label: t('admin.sidebar.consultations'), path: '/admin/consultations', icon: MessageSquare },
    { label: isRTL ? 'الروشتات' : 'Prescriptions', path: '/admin/prescriptions', icon: ClipboardList },
    { label: isRTL ? 'الأطباء والإحالات' : 'Doctors & referrals', path: '/admin/doctors', icon: Stethoscope },
  ];

  const doctorNavItems = [
    { label: isRTL ? 'الإحالات' : 'Referrals', path: '/doctor', icon: Stethoscope },
    { label: isRTL ? 'الروشتات المرسلة' : 'Sent prescriptions', path: '/doctor/prescriptions', icon: ClipboardList },
  ];
  const doctorTitle = isRTL ? 'لوحة الطبيب' : 'Doctor portal';

  const pharmacistNavItems = [
    { label: t('pharmacist.sidebar.dashboard'), path: '/pharmacist', icon: LayoutDashboard },
    { label: t('pharmacist.sidebar.consultationRoom'), path: '/pharmacist/consultation', icon: PhoneCall },
    { label: t('pharmacist.sidebar.history'), path: '/pharmacist/history', icon: History },
    { label: t('pharmacist.sidebar.profile'), path: '/pharmacist/profile', icon: UserCircle },
  ];

  const navItems = role === 'admin' ? adminNavItems : role === 'doctor' ? doctorNavItems : pharmacistNavItems;

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-[var(--bg-primary)] flex text-[var(--text-primary)]">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-stone-950/60 backdrop-blur-sm lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          'fixed inset-y-0 start-0 z-50 w-64 bg-[var(--bg-surface)] border-e border-[var(--border-color)] flex flex-col transition-transform duration-300 ease-in-out lg:translate-x-0',
          !sidebarOpen && 'invisible lg:visible',
          sidebarOpen
            ? 'translate-x-0'
            : isRTL
            ? 'translate-x-full lg:translate-x-0'
            : '-translate-x-full lg:translate-x-0'
        )}
      >
        {/* Sidebar Brand Header */}
        <div className="p-5 border-b border-[var(--border-subtle)] flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full overflow-hidden border border-burgundy-primary bg-cream">
              <img src="/nevera-icon.webp" width={160} height={160} alt="" className="w-full h-full object-cover" />
            </div>
            <div className="flex flex-col text-start">
              <span className="font-serif text-lg font-bold tracking-wider text-gradient-burgundy">
                NEVERA
              </span>
              <span className="text-[10px] uppercase font-sans tracking-widest text-burgundy-muted dark:text-burgundy-rose -mt-0.5">
                {role === 'admin' ? 'Admin Portal' : role === 'doctor' ? doctorTitle : 'Pharmacist Portal'}
              </span>
            </div>
          </Link>
          <button
            onClick={() => setSidebarOpen(false)}
            aria-label={t('common.close')}
            className="lg:hidden size-11 shrink-0 grid place-items-center rounded-lg text-[var(--text-muted)] hover:bg-burgundy-primary/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Items */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const isActive =
              item.path === '/admin' || item.path === '/doctor' || item.path === '/pharmacist'
                ? location.pathname === item.path
                : location.pathname.startsWith(item.path);
            const Icon = item.icon;

            return (
              <Link
                key={item.path}
                to={item.path}
                onClick={() => setSidebarOpen(false)}
                className={cn(
                  'flex min-h-11 items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all duration-200 text-start',
                  isActive
                    ? 'bg-burgundy-primary text-white shadow-sm'
                    : 'text-[var(--text-secondary)] hover:bg-burgundy-primary/10 hover:text-burgundy-primary dark:hover:text-cream'
                )}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Back to store & footer actions */}
        <div className="p-4 border-t border-[var(--border-subtle)] flex flex-col gap-2">
          <Link
            to="/"
            className="flex min-h-11 items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-[var(--text-muted)] hover:text-burgundy-primary hover:bg-burgundy-primary/10 transition-colors"
          >
            <ArrowLeft className="w-4 h-4 rtl-flip" />
            <span>{t('store.title')} / {t('nav.home')}</span>
          </Link>
          <button
            onClick={handleLogout}
            className="flex min-h-11 items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors text-start"
          >
            <LogOut className="w-4 h-4" />
            <span>{t('nav.logout')}</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 lg:ps-64">
        {/* Dashboard Topbar */}
        <header className="sticky top-0 z-30 h-16 bg-[var(--bg-surface)]/80 backdrop-blur-md border-b border-[var(--border-color)] px-4 sm:px-6 lg:px-8 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              aria-label={t('shopUI.menu')} aria-expanded={sidebarOpen}
              className="lg:hidden size-11 shrink-0 grid place-items-center rounded-xl text-[var(--text-secondary)] hover:bg-burgundy-primary/10"
            >
              <Menu className="w-5 h-5" />
            </button>
            <p className="text-sm sm:text-base font-semibold font-serif text-[var(--text-primary)]">
              {role === 'admin' ? t('admin.dashboard.title') : role === 'doctor' ? doctorTitle : t('pharmacist.dashboard.title')}
            </p>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* Language Switch */}
            <button
              onClick={toggleLanguage}
              className="flex min-h-11 min-w-11 items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] hover:bg-burgundy-primary/10 transition-colors border border-[var(--border-subtle)]"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{language === 'en' ? 'عربي' : 'EN'}</span>
            </button>

            {/* User Info */}
            <div className="hidden sm:flex items-center gap-2.5 ps-2 border-s border-[var(--border-subtle)]">
              <div className="w-8 h-8 rounded-full bg-burgundy-primary text-white flex items-center justify-center text-xs font-bold shadow-sm">
                {userProfile?.displayName ? userProfile.displayName[0].toUpperCase() : 'A'}
              </div>
              <div className="hidden sm:flex flex-col text-start">
                <span className="text-xs font-semibold text-[var(--text-primary)] leading-none">
                  {userProfile?.displayName || user?.email}
                </span>
                <span className="text-[10px] text-burgundy-muted dark:text-burgundy-rose uppercase font-medium">
                  {role}
                </span>
              </div>
            </div>
          </div>
        </header>

        {/* Dashboard Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default DashboardLayout;
