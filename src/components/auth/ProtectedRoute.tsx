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

  // A Firebase Auth session without an active application profile must not be
  // treated as a customer by default. This also makes account disablement fail closed.
  if (!userProfile || userProfile.disabled) {
    return <Navigate to="/unauthorized" replace />;
  }

  // If specific roles are required
  if (allowedRoles && allowedRoles.length > 0) {
    const currentRole = userProfile.role;

    if (!allowedRoles.includes(currentRole)) {
      return <Navigate to="/unauthorized" replace />;
    }

    // If pharmacist account is not yet approved, restrict access to pharmacist dashboard
    if (currentRole === 'pharmacist' && pharmacistProfile?.status !== 'approved') {
      const status = pharmacistProfile?.status || 'pending';
      return (
        <div className="min-h-[60vh] flex items-center justify-center p-6 text-center">
          <div className="max-w-md p-8 rounded-3xl bg-[var(--bg-surface)] border border-amber-200 shadow-xl flex flex-col items-center gap-4">
            <div className="w-16 h-16 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center font-bold text-xl">
              {status === 'rejected' || status === 'suspended' ? '⚠️' : '⏳'}
            </div>
            <h3 className="font-serif text-xl font-bold text-[var(--text-primary)]">
              {status === 'rejected'
                ? 'Application Rejected'
                : status === 'suspended'
                ? 'Account Suspended'
                : 'Application Under Review'}
            </h3>
            <p className="text-sm text-[var(--text-muted)] leading-relaxed">
              {status === 'rejected'
                ? pharmacistProfile?.rejectedReason ||
                  'Your pharmacist application was not approved by administration.'
                : status === 'suspended'
                ? 'Your clinical pharmacist account is currently suspended. Please contact administration.'
                : 'Your pharmacist registration has been received. Our clinical administration team is verifying your license credentials. You will be notified once approved.'}
            </p>
          </div>
        </div>
      );
    }
  }

  return <>{children}</>;
};

export default ProtectedRoute;
