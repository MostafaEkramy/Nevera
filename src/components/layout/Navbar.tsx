import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ShoppingBag,
  Sun,
  Moon,
  Globe,
  User as UserIcon,
  Menu,
  X,
  LogOut,
  LayoutDashboard,
  ClipboardList,
  Sparkles,
} from 'lucide-react';
import { useTheme } from '@/contexts/ThemeContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { useCart } from '@/contexts/CartContext';
import logoImg from '@/assets/logo.jpg';
import { cn } from '@/utils/helpers';

export const Navbar: React.FC = () => {
  const { t } = useTranslation();
  const location = useLocation();
  const { theme, toggleTheme } = useTheme();
  const { language, toggleLanguage } = useLanguage();
  const { user, userProfile, logout } = useAuth();
  const { itemCount } = useCart();

  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Close menus on route change
  useEffect(() => {
    setMobileMenuOpen(false);
    setUserDropdownOpen(false);
  }, [location.pathname]);

  // EXACTLY FOUR MAIN NAVIGATION SECTIONS AS REQUIRED BY SPEC
  const navLinks = [
    { name: t('nav.home'), path: '/' },
    { name: t('nav.store'), path: '/store' },
    { name: t('nav.consultation'), path: '/consultation' },
    { name: t('nav.contact'), path: '/contact' },
  ];

  const isMasterAdmin =
    user?.email?.toLowerCase().trim() === 'nevera@gmail.com' || userProfile?.role === 'admin';
  const isPharmacist = userProfile?.role === 'pharmacist';

  const getDashboardPath = () => {
    if (isMasterAdmin) return '/admin';
    if (isPharmacist) return '/pharmacist';
    return '/profile';
  };

  return (
    <header
      className={cn(
        'fixed top-0 inset-x-0 z-40 transition-all duration-300',
        isScrolled
          ? 'bg-[var(--bg-surface)]/90 backdrop-blur-md shadow-sm border-b border-[var(--border-subtle)] py-3'
          : 'bg-transparent py-4'
      )}
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-2">
          {/* Logo & Brand Identity */}
          <Link
            to="/"
            className="flex items-center gap-2 sm:gap-3 group focus:outline-none focus-visible:ring-2 focus-visible:ring-burgundy-primary rounded-xl p-1 min-w-0 shrink"
          >
            <div className="relative w-9 h-9 sm:w-11 sm:h-11 rounded-full overflow-hidden border-2 border-burgundy-primary/30 group-hover:border-burgundy-primary transition-colors shadow-sm bg-cream shrink-0">
              <img
                src={logoImg}
                alt="NEVERA Ancient Egyptian Queen Logo"
                className="w-full h-full object-cover object-center"
              />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="font-serif text-lg sm:text-2xl font-bold tracking-wider text-gradient-burgundy leading-tight truncate">
                NEVERA
              </span>
              <span className="hidden min-[380px]:block text-[8px] sm:text-[9px] uppercase tracking-widest text-burgundy-muted dark:text-burgundy-rose -mt-0.5 font-sans whitespace-nowrap">
                Haute Cosmetics
              </span>
            </div>
          </Link>

          {/* EXACTLY FOUR MAIN SECTIONS: Desktop Nav */}
          <nav className="hidden md:flex items-center gap-8">
            {navLinks.map((link) => {
              const isActive =
                link.path === '/'
                  ? location.pathname === '/'
                  : location.pathname.startsWith(link.path);
              return (
                <Link
                  key={link.path}
                  to={link.path}
                  className={cn(
                    'relative text-sm font-medium tracking-wide transition-colors py-1',
                    isActive
                      ? 'text-burgundy-primary dark:text-cream font-semibold'
                      : 'text-[var(--text-secondary)] hover:text-burgundy-primary dark:hover:text-cream'
                  )}
                >
                  {link.name}
                  {isActive && (
                    <span className="absolute bottom-0 inset-x-0 h-0.5 bg-burgundy-primary dark:bg-burgundy-rose rounded-full animate-scale-in" />
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Utility Actions (Theme, Language, Cart, User) */}
          <div className="flex items-center gap-1 sm:gap-2.5 shrink-0">
            {/* Theme Toggle */}
            <button
              onClick={toggleTheme}
              aria-label={t('common.theme.toggle')}
              className="p-1.5 sm:p-2 rounded-xl text-[var(--text-secondary)] hover:text-burgundy-primary hover:bg-burgundy-primary/10 transition-colors"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 sm:w-5 sm:h-5 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 sm:w-5 sm:h-5" />
              )}
            </button>

            {/* Language Switcher */}
            <button
              onClick={toggleLanguage}
              aria-label={t('common.language.toggle')}
              className="flex items-center gap-1 sm:gap-1.5 px-2 py-1 sm:px-2.5 sm:py-1.5 rounded-xl text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] hover:text-burgundy-primary hover:bg-burgundy-primary/10 transition-colors border border-[var(--border-subtle)]"
            >
              <Globe className="w-3.5 h-3.5 hidden sm:inline" />
              <span>{language === 'en' ? 'عربي' : 'EN'}</span>
            </button>

            {/* Shopping Cart */}
            <Link
              to="/cart"
              aria-label={t('nav.cart')}
              className="relative p-1.5 sm:p-2 rounded-xl text-[var(--text-secondary)] hover:text-burgundy-primary hover:bg-burgundy-primary/10 transition-colors"
            >
              <ShoppingBag className="w-4 h-4 sm:w-5 sm:h-5" />
              {itemCount > 0 && (
                <span className="absolute top-0.5 end-0.5 w-4 h-4 rounded-full bg-burgundy-primary text-white text-[10px] font-bold flex items-center justify-center animate-scale-in shadow-sm">
                  {itemCount > 99 ? '99+' : itemCount}
                </span>
              )}
            </Link>

            {/* Quick Admin Portal Button for Master Admin */}
            {isMasterAdmin && (
              <Link
                to="/admin"
                className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-burgundy-primary text-white hover:bg-burgundy-wine text-xs font-bold transition-all shadow-md active:scale-95 border border-burgundy-rose/30"
              >
                <LayoutDashboard className="w-3.5 h-3.5 text-cream" />
                <span>Admin Panel</span>
              </Link>
            )}

            {/* User Menu / Authentication */}
            {user ? (
              <div className="relative">
                <button
                  onClick={() => setUserDropdownOpen((prev) => !prev)}
                  className="flex items-center gap-1.5 sm:gap-2 p-1 sm:p-1.5 rounded-xl border border-[var(--border-subtle)] hover:border-burgundy-primary/40 bg-[var(--bg-surface)] transition-all shadow-sm"
                >
                  <div className="w-7 h-7 rounded-full bg-burgundy-primary text-white flex items-center justify-center text-xs font-bold">
                    {userProfile?.displayName ? userProfile.displayName[0].toUpperCase() : 'U'}
                  </div>
                  <span className="text-xs font-medium max-w-[90px] truncate hidden sm:inline text-[var(--text-primary)]">
                    {userProfile?.displayName || user.email?.split('@')[0]}
                  </span>
                </button>

                {/* Dropdown Menu */}
                {userDropdownOpen && (
                  <div
                    className="absolute end-0 mt-2 w-56 max-w-[calc(100vw-1.5rem)] rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-color)] shadow-xl py-2 z-50 animate-scale-in text-start"
                    onClick={() => setUserDropdownOpen(false)}
                  >
                    <div className="px-4 py-2 border-b border-[var(--border-subtle)]">
                      <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                        {userProfile?.displayName || user.displayName || 'User'}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)] truncate">
                        {user.email}
                      </p>
                      {isMasterAdmin ? (
                        <span className="inline-block mt-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-burgundy-primary text-white uppercase tracking-wider shadow-sm">
                          Administrator
                        </span>
                      ) : userProfile?.role && userProfile.role !== 'customer' ? (
                        <span className="inline-block mt-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-burgundy-primary/10 text-burgundy-primary dark:text-burgundy-rose uppercase">
                          {userProfile.role}
                        </span>
                      ) : null}
                    </div>

                    <div className="py-1">
                      {isMasterAdmin && (
                        <Link
                          to="/admin"
                          className="flex items-center gap-2 px-3 py-2 text-xs font-bold text-white bg-burgundy-primary hover:bg-burgundy-wine rounded-xl mx-2 my-1.5 transition-all shadow-sm"
                        >
                          <LayoutDashboard className="w-4 h-4" />
                          <span>Admin Control Center</span>
                        </Link>
                      )}

                      <Link
                        to="/profile"
                        className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-[var(--text-secondary)] hover:text-burgundy-primary hover:bg-burgundy-primary/5 transition-colors"
                      >
                        <UserIcon className="w-4 h-4" />
                        {t('nav.profile')}
                      </Link>

                      <Link
                        to="/orders"
                        className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-[var(--text-secondary)] hover:text-burgundy-primary hover:bg-burgundy-primary/5 transition-colors"
                      >
                        <ClipboardList className="w-4 h-4" />
                        {t('nav.myOrders')}
                      </Link>

                      {isPharmacist && !isMasterAdmin && (
                        <Link
                          to="/pharmacist"
                          className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-burgundy-primary dark:text-burgundy-rose hover:bg-burgundy-primary/10 transition-colors font-semibold"
                        >
                          <LayoutDashboard className="w-4 h-4" />
                          {t('nav.dashboard')}
                        </Link>
                      )}
                    </div>

                    <div className="border-t border-[var(--border-subtle)] pt-1">
                      <button
                        onClick={logout}
                        className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                      >
                        <LogOut className="w-4 h-4" />
                        {t('nav.logout')}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-1.5 sm:gap-2">
                <Link
                  to="/login"
                  className="text-xs font-medium px-3 py-2 rounded-xl text-[var(--text-secondary)] hover:text-burgundy-primary transition-colors hidden sm:inline"
                >
                  {t('nav.login')}
                </Link>
                <Link
                  to="/register"
                  className="text-[11px] sm:text-xs font-semibold px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-xl bg-burgundy-primary text-white hover:bg-burgundy-wine transition-all shadow-sm whitespace-nowrap"
                >
                  {t('nav.register')}
                </Link>
              </div>
            )}

            {/* Mobile Hamburger Button */}
            <button
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              className="md:hidden shrink-0 p-1.5 sm:p-2 rounded-xl text-[var(--text-secondary)] hover:text-burgundy-primary hover:bg-burgundy-primary/10 transition-colors"
            >
              {mobileMenuOpen ? <X className="w-5 h-5 sm:w-6 sm:h-6" /> : <Menu className="w-5 h-5 sm:w-6 sm:h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer (FOUR MAIN SECTIONS ONLY + Account Quick Links) */}
      {mobileMenuOpen && (
        <div className="md:hidden fixed inset-x-0 top-full max-h-[calc(100vh-4.5rem)] overflow-y-auto bg-[var(--bg-surface)] border-b border-[var(--border-color)] shadow-xl animate-slide-down">
          <div className="px-5 py-5 flex flex-col gap-3">
            {navLinks.map((link) => {
              const isActive =
                link.path === '/'
                  ? location.pathname === '/'
                  : location.pathname.startsWith(link.path);
              return (
                <Link
                  key={link.path}
                  to={link.path}
                  className={cn(
                    'text-base font-medium py-2.5 px-3 rounded-xl transition-colors',
                    isActive
                      ? 'bg-burgundy-primary/10 text-burgundy-primary font-semibold'
                      : 'text-[var(--text-primary)] hover:bg-stone-100 dark:hover:bg-stone-800'
                  )}
                >
                  {link.name}
                </Link>
              );
            })}

            {user ? (
              <div className="pt-3 border-t border-[var(--border-subtle)] flex flex-col gap-2">
                {isMasterAdmin && (
                  <Link
                    to="/admin"
                    className="flex items-center gap-2 py-2.5 px-3 rounded-xl bg-burgundy-primary text-white font-semibold text-sm shadow-sm"
                  >
                    <LayoutDashboard className="w-4 h-4" />
                    <span>Admin Panel</span>
                  </Link>
                )}
                {isPharmacist && !isMasterAdmin && (
                  <Link
                    to="/pharmacist"
                    className="flex items-center gap-2 py-2.5 px-3 rounded-xl bg-burgundy-primary/10 text-burgundy-primary font-semibold text-sm"
                  >
                    <LayoutDashboard className="w-4 h-4" />
                    <span>{t('nav.dashboard')}</span>
                  </Link>
                )}
                <Link
                  to="/profile"
                  className="flex items-center gap-2 py-2 px-3 rounded-xl text-sm text-[var(--text-secondary)] hover:bg-stone-100 dark:hover:bg-stone-800"
                >
                  <UserIcon className="w-4 h-4" />
                  <span>{t('nav.profile')}</span>
                </Link>
                <Link
                  to="/orders"
                  className="flex items-center gap-2 py-2 px-3 rounded-xl text-sm text-[var(--text-secondary)] hover:bg-stone-100 dark:hover:bg-stone-800"
                >
                  <ClipboardList className="w-4 h-4" />
                  <span>{t('nav.myOrders')}</span>
                </Link>
                <button
                  onClick={logout}
                  className="flex items-center gap-2 py-2 px-3 rounded-xl text-sm text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-start"
                >
                  <LogOut className="w-4 h-4" />
                  <span>{t('nav.logout')}</span>
                </button>
              </div>
            ) : (
              <div className="pt-4 border-t border-[var(--border-subtle)] flex flex-col gap-2">
                <Link
                  to="/login"
                  className="w-full text-center py-2.5 rounded-xl border border-burgundy-primary text-burgundy-primary font-medium text-sm"
                >
                  {t('nav.login')}
                </Link>
                <Link
                  to="/register"
                  className="w-full text-center py-2.5 rounded-xl bg-burgundy-primary text-white font-medium text-sm shadow-sm"
                >
                  {t('nav.register')}
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
};

export default Navbar;
