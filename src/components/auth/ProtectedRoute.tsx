import React from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/AuthContext';
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import type { UserRole } from '@/types';

export interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: UserRole[];
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  allowedRoles,
}) => {
  const { user, userProfile, pharmacistProfile, loading } = useAuth();
  const { t } = useTranslation();
  const location = useLocation();

  if (loading) {
    return <LoadingSpinner fullScreen message={t('common.loading')} />;
  }

  // Not logged in -> Redirect to login
  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // A Firebase Auth session without an active application profile must not be
  // treated as a customer by default. This also makes account disablement fail closed.
  if (!userProfile || userProfile.uid !== user.uid || userProfile.disabled) {
    return <Navigate to="/unauthorized" replace />;
  }

  // If specific roles are required
  if (allowedRoles && allowedRoles.length > 0) {
    const currentRole = userProfile.role;

    if (!allowedRoles.includes(currentRole)) {
      return <Navigate to="/unauthorized" replace />;
    }

    // If pharmacist account is not yet approved, restrict access to pharmacist dashboard
    if (currentRole === 'pharmacist' &&
        (pharmacistProfile?.userId !== user.uid || pharmacistProfile?.status !== 'approved')) {
      const current = pharmacistProfile?.userId === user.uid ? pharmacistProfile : null;
      const status = current?.status === 'rejected' || current?.status === 'suspended' ? current.status : 'pending';
      return (
        <div className="min-h-[60vh] flex items-center justify-center p-6 text-center">
          <div className="max-w-md p-8 rounded-3xl bg-[var(--bg-surface)] border border-amber-200 shadow-xl flex flex-col items-center gap-4">
            <div className="w-16 h-16 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center font-bold text-xl">
              {status === 'rejected' || status === 'suspended' ? '⚠️' : '⏳'}
            </div>
            <h1 className="font-serif text-xl font-bold text-[var(--text-primary)]">
              {t('account.pharmacist.' + status)}
            </h1>
            <p className="text-sm text-[var(--text-muted)] leading-relaxed">
              {status === 'rejected' && current?.rejectedReason || t('account.pharmacist.' + status + 'Text')}
            </p>
            <nav className="flex gap-5 font-semibold text-burgundy-primary">
              <Link to="/" className="inline-flex min-h-11 items-center underline">{t('nav.home')}</Link>
              <Link to="/contact" className="inline-flex min-h-11 items-center underline">{t('nav.contact')}</Link>
            </nav>
          </div>
        </div>
      );
    }
  }

  return <>{children}</>;
};

export default ProtectedRoute;
