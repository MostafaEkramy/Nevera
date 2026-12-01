import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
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
  const location = useLocation();

  if (loading) {
    return <LoadingSpinner fullScreen message="Authenticating..." />;
  }

  // Not logged in -> Redirect to login
  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // If specific roles are required
  if (allowedRoles && allowedRoles.length > 0) {
    const isMasterAdmin = user?.email?.toLowerCase().trim() === 'nevera@gmail.com';
    const currentRole = isMasterAdmin ? 'admin' : (userProfile?.role || 'customer');

    if (!allowedRoles.includes(currentRole)) {
      return <Navigate to="/unauthorized" replace />;
    }

    // If pharmacist account is pending approval, restrict access to pharmacist dashboard
    if (currentRole === 'pharmacist' && pharmacistProfile?.status === 'pending') {
      return (
        <div className="min-h-[60vh] flex items-center justify-center p-6 text-center">
          <div className="max-w-md p-8 rounded-3xl bg-[var(--bg-surface)] border border-amber-200 shadow-xl flex flex-col items-center gap-4">
            <div className="w-16 h-16 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center font-bold text-xl">
              ⏳
            </div>
            <h3 className="font-serif text-xl font-bold text-[var(--text-primary)]">
              Application Under Review
            </h3>
            <p className="text-sm text-[var(--text-muted)] leading-relaxed">
              Your pharmacist registration has been received. Our clinical administration team is verifying your license credentials. You will be notified once approved.
            </p>
          </div>
        </div>
      );
    }
  }

  return <>{children}</>;
};

export default ProtectedRoute;
