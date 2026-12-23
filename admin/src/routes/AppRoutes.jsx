import { Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { PageSkeleton } from '../components/common/Skeleton';
import AppLayout from '../components/layout/AppLayout';
import ProtectedRoute from './ProtectedRoute';
import lazyPage from '../utils/lazyPage';

import Login from '../pages/auth';
import Handoff from '../pages/auth/Handoff';
const NotAuthorized = lazyPage(() => import('../pages/auth/NotAuthorized'));
import Dashboard from '../pages/dashboard';
const Applications = lazyPage(() => import('../pages/applications'));
const Homestays = lazyPage(() => import('../pages/homestays'));
const HomestayDetails = lazyPage(() => import('../pages/homestayDetails'));
const Bookings = lazyPage(() => import('../pages/bookings'));
const BookingDetails = lazyPage(() => import('../pages/bookingDetails'));
const Payments = lazyPage(() => import('../pages/payments'));
const Coupons = lazyPage(() => import('../pages/coupons'));
const Discounts = lazyPage(() => import('../pages/discounts'));
const Banners = lazyPage(() => import('../pages/banners'));
const Customers = lazyPage(() => import('../pages/customers'));
const CustomerDetails = lazyPage(() => import('../pages/customers/Details'));
const Owners = lazyPage(() => import('../pages/owners'));
const OwnerDetails = lazyPage(() => import('../pages/owners/Details'));
const Notifications = lazyPage(() => import('../pages/notifications'));
const Reports = lazyPage(() => import('../pages/reports'));
const Subscriptions = lazyPage(() => import('../pages/subscriptions'));
const Settings = lazyPage(() => import('../pages/settings'));

export default function AppRoutes() {
  return (
    <Suspense fallback={<div className="page"><PageSkeleton /></div>}>
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/not-authorized" element={<NotAuthorized />} />
      <Route path="/auth/handoff" element={<Handoff />} />

      <Route
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/applications" element={<Applications />} />
        <Route path="/homestays" element={<Homestays />} />
        <Route path="/homestays/:id" element={<HomestayDetails />} />
        <Route path="/bookings" element={<Bookings />} />
        <Route path="/bookings/:bookingId" element={<BookingDetails />} />
        <Route path="/payments" element={<Payments />} />
        <Route path="/coupons" element={<Coupons />} />
        <Route path="/discounts" element={<Discounts />} />
        <Route path="/banners" element={<Banners />} />
        <Route path="/customers" element={<Customers />} />
        <Route path="/customers/:id" element={<CustomerDetails />} />
        <Route path="/owners" element={<Owners />} />
        <Route path="/owners/:id" element={<OwnerDetails />} />
        <Route path="/notifications" element={<Notifications />} />
        <Route path="/reports" element={<Reports />} />
        <Route path="/subscriptions" element={<Subscriptions />} />
        <Route path="/settings" element={<Settings />} />
        {/* Old URL */}
        <Route path="/users" element={<Navigate to="/customers" replace />} />
      </Route>
    </Routes>
    </Suspense>
  );
}
