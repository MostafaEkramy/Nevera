import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ShoppingBag, Globe, User as UserIcon, Menu, X, LogOut, LayoutDashboard, ClipboardList } from 'lucide-react';
import toast from 'react-hot-toast';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { useCart } from '@/contexts/CartContext';
import { cn } from '@/utils/helpers';

const menuItem = 'flex items-center gap-3 rounded-xl px-3 py-2 text-start font-medium text-[var(--text-secondary)] hover:bg-burgundy-primary/5';
const primaryAction = 'inline-flex items-center justify-center gap-2 rounded-xl bg-burgundy-primary px-4 py-2 font-semibold text-white hover:bg-burgundy-wine';

export const Navbar: React.FC = () => {
  const { t } = useTranslation();
  const { toggleLanguage, isRTL } = useLanguage();
  const { user, userProfile, logout } = useAuth();
  const { itemCount } = useCart();
  const [open, setOpen] = useState(false);
  const disclosure = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: Event) => {
      if (event.target instanceof Node && !disclosure.current?.contains(event.target)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      toggle.current?.focus();
    };
    const desktop = window.matchMedia('(min-width: 64rem)');
    const close = () => setOpen(false);
    desktop.addEventListener('change', close);
    window.addEventListener('popstate', close);
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('focusin', closeOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      desktop.removeEventListener('change', close);
      window.removeEventListener('popstate', close);
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('focusin', closeOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  // AuthContext resolves admin status from trusted identity claims.
  const profile = user && userProfile?.uid === user.uid && !userProfile.disabled ? userProfile : null;
  const admin = profile?.role === 'admin';
  const portal = admin ? '/admin' : profile?.role === 'doctor' ? '/doctor' : profile?.role === 'pharmacist' ? '/pharmacist' : null;
  const displayName = profile?.displayName || user?.displayName || t('nav.profile');
  const navLinks = [
    { name: t('nav.home'), path: '/' },
    { name: t('nav.store'), path: '/store' },
    { name: t('nav.consultation'), path: '/consultation' },
    { name: t('nav.contact'), path: '/contact' },
  ];

  const authLinks = (
    <>
      <Link to="/login" className="inline-flex items-center justify-center rounded-xl px-3 py-2 font-medium text-[var(--text-secondary)] hover:bg-burgundy-primary/5">
        {t('nav.login')}
      </Link>
      <Link to="/register" className={primaryAction}>{t('nav.register')}</Link>
    </>
  );

  return (
    <header className="site-header fixed top-0 inset-x-0 z-40 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-md shadow-sm">
      <a href="#main-content" className="absolute start-4 top-2 z-10 flex -translate-y-[150%] items-center rounded-xl bg-burgundy-primary px-4 text-white focus:translate-y-0">
        {t('nav.skip')}
      </a>
      <div className="mx-auto flex h-18 max-w-7xl items-center justify-between gap-2 px-4 sm:h-20 sm:px-6 lg:px-8">
        <Link to="/" aria-label={`NEVERA · ${t('nav.home')}`} className="flex min-w-0 items-center gap-2 rounded-xl sm:gap-3">
          <img src="/nevera-icon.webp" width={44} height={44} alt="" className="size-10 shrink-0 rounded-full border border-burgundy-primary/25 object-cover shadow-sm sm:size-11" />
          <span className="flex min-w-0 flex-col">
            <span lang="en" dir="ltr" className="truncate font-serif text-lg font-bold leading-tight tracking-wider text-gradient-burgundy sm:text-2xl">
              NEVERA
            </span>
            <span className="hidden text-[10px] font-medium uppercase tracking-widest text-[var(--text-muted)] sm:block">
              {t('shopUI.tagline')}
            </span>
          </span>
        </Link>

        <nav aria-label={t('nav.main')} className="hidden items-center gap-5 lg:flex xl:gap-8">
          {navLinks.map(({ name, path }) => (
            <NavLink key={path} to={path} className={({ isActive }) => cn(
              'flex items-center justify-center border-b-2 text-sm font-medium transition-colors',
              isActive ? 'border-burgundy-primary font-semibold text-burgundy-primary dark:text-cream' :
                'border-transparent text-[var(--text-secondary)] hover:text-burgundy-primary dark:hover:text-cream'
            )}>{name}</NavLink>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-1 text-sm sm:gap-2">
          <button type="button" onClick={toggleLanguage}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] px-2 font-semibold text-[var(--text-secondary)] hover:bg-burgundy-primary/10 sm:px-3">
            <span className="sr-only">{t('common.language.toggle')} </span>
            <Globe className="hidden size-4 sm:block" aria-hidden="true" />
            <span lang={isRTL ? 'en' : 'ar'} className="text-xs">{isRTL ? t('common.language.en') : t('common.language.ar')}</span>
          </button>

          <Link to="/cart" aria-label={itemCount ? t('nav.cart') + ' (' + itemCount + ')' : t('nav.cart')}
            className="relative grid place-items-center rounded-xl text-[var(--text-secondary)] hover:bg-burgundy-primary/10">
            <ShoppingBag className="size-5" aria-hidden="true" />
            {itemCount > 0 && (
              <span dir="ltr" className="absolute top-0 end-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-burgundy-primary px-1 text-[10px] font-bold text-white">
                {itemCount > 99 ? '99+' : itemCount}
              </span>
            )}
          </Link>

          {admin && (
            <Link to="/admin" className={cn(primaryAction, 'max-lg:hidden')}>
              <LayoutDashboard className="size-4" aria-hidden="true" />
              {t('shopUI.admin')}
            </Link>
          )}
          {!user && <div className="hidden items-center gap-2 lg:flex">{authLinks}</div>}

          {/* One disclosure on small screens keeps all account actions reachable. */}
          <div ref={disclosure} className={cn('lg:relative', !user && 'lg:hidden')}>
            <button type="button" ref={toggle} onClick={() => setOpen(value => !value)} aria-expanded={open}
              aria-controls={open ? 'site-menu' : undefined} className="flex items-center justify-center gap-2 rounded-xl text-[var(--text-secondary)] hover:bg-burgundy-primary/10 lg:px-2">
              <span className="lg:hidden">
                <span className="sr-only">{t('shopUI.menu')}</span>
                {open ? <X className="size-6" aria-hidden="true" /> : <Menu className="size-6" aria-hidden="true" />}
              </span>
              {user && (
                <span className="hidden items-center gap-2 lg:flex">
                  <span aria-hidden="true" className="grid size-8 place-items-center rounded-full bg-burgundy-primary text-xs font-bold text-white">{displayName[0].toUpperCase()}</span>
                  <span className="sr-only">{t('nav.accountMenu')}</span>
                  <bdi className="hidden max-w-28 truncate font-medium xl:block">{displayName}</bdi>
                </span>
              )}
            </button>

            {open && (
              <div id="site-menu" onClick={event => { if (event.target instanceof Element && event.target.closest('a,button')) setOpen(false); }}
                className="absolute inset-x-0 top-full flex max-h-[calc(100dvh-5rem)] flex-col gap-2 overflow-y-auto border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-start shadow-xl lg:inset-x-auto lg:end-0 lg:mt-2 lg:w-64 lg:rounded-2xl lg:p-3">
                <nav aria-label={t('nav.main')} className="flex flex-col gap-1 border-b border-[var(--border-subtle)] pb-2 lg:hidden">
                  {navLinks.map(({ name, path }) => (
                    <NavLink key={path} to={path} className={({ isActive }) => cn(menuItem, isActive && 'bg-burgundy-primary/10 font-semibold')}>
                      {name}
                    </NavLink>
                  ))}
                </nav>
                {user ? (
                  <>
                    <div className="px-3 py-1">
                      <p className="truncate font-semibold text-[var(--text-primary)]"><bdi>{displayName}</bdi></p>
                      <p className="truncate text-xs text-[var(--text-muted)]"><bdi dir="ltr">{user.email}</bdi></p>
                    </div>
                    {portal && (
                      <Link to={portal} className={cn(primaryAction, admin && 'lg:hidden')}>
                        <LayoutDashboard className="size-4" aria-hidden="true" />
                        {admin ? t('shopUI.admin') : t('nav.dashboard')}
                      </Link>
                    )}
                    <Link to="/profile" className={menuItem}><UserIcon className="size-4" aria-hidden="true" />{t('nav.profile')}</Link>
                    <Link to="/orders" className={menuItem}><ClipboardList className="size-4" aria-hidden="true" />{t('nav.myOrders')}</Link>
                    <button type="button" onClick={() => void logout().catch(() => toast.error(t('common.errorMessage')))}
                      className="flex items-center gap-3 rounded-xl px-3 py-2 font-medium text-rose-800 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-950/30">
                      <LogOut className="size-4" aria-hidden="true" />{t('nav.logout')}
                    </button>
                  </>
                ) : authLinks}
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};

export default Navbar;
