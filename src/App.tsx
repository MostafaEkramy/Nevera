import React, { Suspense, lazy } from 'react';
import { Routes, Route } from 'react-router-dom';
import MainLayout from '@/layouts/MainLayout';
import DashboardLayout from '@/layouts/DashboardLayout';
import ProtectedRoute from '@/components/auth/ProtectedRoute';
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import PharmacistIncomingCallListener from '@/components/consultation/PharmacistIncomingCallListener';
import PharmacistPresenceTracker from '@/components/consultation/PharmacistPresenceTracker';

// Core Pages (Eagerly loaded for instant responsiveness)
import HomePage from '@/pages/HomePage';
import StorePage from '@/pages/StorePage';
import ProductPage from '@/pages/ProductPage';
import CartPage from '@/pages/CartPage';
import ContactPage from '@/pages/ContactPage';
import LoginPage from '@/pages/LoginPage';
import RegisterPage from '@/pages/RegisterPage';
import ForgotPasswordPage from '@/pages/ForgotPasswordPage';
import UnauthorizedPage from '@/pages/UnauthorizedPage';
import NotFoundPage from '@/pages/NotFoundPage';

// Customer Protected Pages
import CheckoutPage from '@/pages/CheckoutPage';
import OrdersPage from '@/pages/OrdersPage';
import OrderDetailPage from '@/pages/OrderDetailPage';
import ProfilePage from '@/pages/ProfilePage';

// Pharmacist Portal (Lazy loaded)
const PharmacistDashboard = lazy(() => import('@/pages/pharmacist/PharmacistDashboard'));
const ConsultationRoom = lazy(() => import('@/pages/pharmacist/ConsultationRoom'));
const PharmacistConsultationHistory = lazy(() => import('@/pages/pharmacist/ConsultationHistory'));
const SkincareRoutineBuilder = lazy(() => import('@/pages/pharmacist/SkincareRoutineBuilder'));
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
  return (
    <Suspense fallback={<LoadingSpinner fullScreen message="Loading NEVERA..." />}>
      <PharmacistIncomingCallListener />
      <PharmacistPresenceTracker />
      <Routes>
        {/* Public Main Website with Exactly 4 Main Primary Sections */}
        <Route element={<MainLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/store" element={<StorePage />} />
          <Route path="/store/:id" element={<ProductPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/consultation" element={<ConsultationPage />} />
          <Route path="/contact" element={<ContactPage />} />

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
          <Route path="routines" element={<SkincareRoutineBuilder />} />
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
          <Route path="doctors" element={<DoctorsManagement />} />
        </Route>

        {/* 404 Catch-All */}
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
};

export default App;
