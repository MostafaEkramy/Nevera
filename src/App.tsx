import { useTranslation } from 'react-i18next';
import React, { Suspense, lazy } from 'react';
import { Navigate, Routes, Route } from 'react-router-dom';
import MainLayout from '@/layouts/MainLayout';
import ProtectedRoute from '@/components/auth/ProtectedRoute';
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import PharmacistIncomingCallListener from '@/components/consultation/PharmacistIncomingCallListener';
import PharmacistPresenceTracker from '@/components/consultation/PharmacistPresenceTracker';

// Load the storefront first. Other screens are requested on navigation.
import HomePage from '@/pages/HomePage';
const DashboardLayout = lazy(() => import('@/layouts/DashboardLayout'));
const StorePage = lazy(() => import('@/pages/StorePage'));
const ProductPage = lazy(() => import('@/pages/ProductPage'));
const CartPage = lazy(() => import('@/pages/CartPage'));
const ContactPage = lazy(() => import('@/pages/ContactPage'));
const LoginPage = lazy(() => import('@/pages/LoginPage'));
const RegisterPage = lazy(() => import('@/pages/RegisterPage'));
const ForgotPasswordPage = lazy(() => import('@/pages/ForgotPasswordPage'));
const UnauthorizedPage = lazy(() => import('@/pages/UnauthorizedPage'));
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage'));

const LegalPage = lazy(() => import('@/pages/LegalPage'));

// Customer Protected Pages
const CheckoutPage = lazy(() => import('@/pages/CheckoutPage'));
const OrdersPage = lazy(() => import('@/pages/OrdersPage'));
const OrderDetailPage = lazy(() => import('@/pages/OrderDetailPage'));
const ProfilePage = lazy(() => import('@/pages/ProfilePage'));

const DoctorPortal = lazy(() => import('@/pages/DoctorPortal'));

// Pharmacist Portal (Lazy loaded)
const PharmacistDashboard = lazy(() => import('@/pages/pharmacist/PharmacistDashboard'));
const ConsultationRoom = lazy(() => import('@/pages/pharmacist/ConsultationRoom'));
const PharmacistConsultationHistory = lazy(() => import('@/pages/pharmacist/ConsultationHistory'));
const PharmacistProfile = lazy(() => import('@/pages/pharmacist/PharmacistProfile'));
const ConsultationPage = lazy(() => import('@/pages/ConsultationPage'));

// Admin Portal (Lazy loaded)
const AdminDashboard = lazy(() => import('@/pages/admin/AdminDashboard'));
const UsersManagement = lazy(() => import('@/pages/admin/UsersManagement'));
const PharmacistsManagement = lazy(() => import('@/pages/admin/PharmacistsManagement'));
const ProductsManagement = lazy(() => import('@/pages/admin/ProductsManagement'));
const BrandsManagement = lazy(() => import('@/pages/admin/BrandsManagement'));
const CategoriesManagement = lazy(() => import('@/pages/admin/CategoriesManagement'));
const OrdersManagement = lazy(() => import('@/pages/admin/OrdersManagement'));
const InventoryManagement = lazy(() => import('@/pages/admin/InventoryManagement'));
const ConsultationsManagement = lazy(() => import('@/pages/admin/ConsultationsManagement'));
const DoctorsManagement = lazy(() => import('@/pages/admin/DoctorsManagement'));

export const App: React.FC = () => {
  const { t } = useTranslation();
  return (
    <>
      <PharmacistIncomingCallListener />
      <PharmacistPresenceTracker />
      <Suspense fallback={<LoadingSpinner fullScreen message={t('shopUI.loading')} />}>
      <Routes>
        {/* Public Main Website with Exactly 4 Main Primary Sections */}
        <Route element={<MainLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/store" element={<StorePage />} />
          <Route path="/store/:id" element={<ProductPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/consultation" element={<ConsultationPage />} />
          <Route path="/contact" element={<ContactPage />} />

          <Route path="/privacy" element={<LegalPage page="privacy" />} />
          <Route path="/terms" element={<LegalPage page="terms" />} />
          <Route path="*" element={<NotFoundPage />} />

          {/* Customer Authenticated Protected Routes */}
          <Route
            path="/checkout"
            element={
              <ProtectedRoute>
                <CheckoutPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/orders"
            element={
              <ProtectedRoute>
                <OrdersPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/orders/:id"
            element={
              <ProtectedRoute>
                <OrderDetailPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <ProfilePage />
              </ProtectedRoute>
            }
          />
        </Route>

        {/* Authentication Routes */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/unauthorized" element={<UnauthorizedPage />} />

        <Route path="/doctor" element={<ProtectedRoute allowedRoles={['doctor']}><DashboardLayout /></ProtectedRoute>}>
          <Route index element={<DoctorPortal view="referrals" />} />
          <Route path="prescriptions" element={<DoctorPortal view="sent" />} />
        </Route>

        {/* Pharmacist Clinical Protected Portal */}
        <Route
          path="/pharmacist"
          element={
            <ProtectedRoute allowedRoles={['pharmacist']}>
              <DashboardLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<PharmacistDashboard />} />
          <Route path="consultation" element={<ConsultationRoom />} />
          <Route path="history" element={<PharmacistConsultationHistory />} />
          <Route path="reports" element={<Navigate to="/pharmacist/history?status=pending" replace />} />
          <Route path="routines" element={<Navigate to="/pharmacist/history" replace />} />
          <Route path="profile" element={<PharmacistProfile />} />
        </Route>

        {/* Admin Operational Protected Portal */}
        <Route
          path="/admin"
          element={
            <ProtectedRoute allowedRoles={['admin']}>
              <DashboardLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<AdminDashboard />} />
          <Route path="users" element={<UsersManagement />} />
          <Route path="pharmacists" element={<PharmacistsManagement />} />
          <Route path="products" element={<ProductsManagement />} />
          <Route path="brands" element={<BrandsManagement />} />
          <Route path="categories" element={<CategoriesManagement />} />
          <Route path="orders" element={<OrdersManagement />} />
          <Route path="inventory" element={<InventoryManagement />} />
          <Route path="consultations" element={<ConsultationsManagement />} />
          <Route path="prescriptions" element={<DoctorPortal view="inbox" />} />
          <Route path="doctors" element={<DoctorsManagement />} />
        </Route>
      </Routes>
      </Suspense>
    </>
  );
};

export default App;
