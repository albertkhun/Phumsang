import { Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { PageSkeleton } from '../components/common/Skeleton';
import AppLayout from '../components/layout/AppLayout';
import ProtectedRoute from './ProtectedRoute';
import lazyPage from '../utils/lazyPage';

import Login from '../pages/auth';
import Handoff from '../pages/auth/Handoff';
const NotApproved = lazyPage(() => import('../pages/auth/NotApproved'));
import Dashboard from '../pages/dashboard/Dashboard';
const HomestaysList = lazyPage(() => import('../pages/homestays/HomestaysList'));
const HomestayDetailPage = lazyPage(() => import('../pages/homestays/HomestayDetailPage'));
const HomestayWizard = lazyPage(() => import('../pages/homestays/HomestayWizard'));
const Calendar = lazyPage(() => import('../pages/calendar/Calendar'));
const Bookings = lazyPage(() => import('../pages/bookings/Bookings'));
const BookingDetailPage = lazyPage(() => import('../pages/bookings/BookingDetailPage'));
const History = lazyPage(() => import('../pages/history/History'));
const Customers = lazyPage(() => import('../pages/customers/Customers'));
const Settings = lazyPage(() => import('../pages/settings/Settings'));
const Support = lazyPage(() => import('../pages/settings/Support'));
const AcceptInvite = lazyPage(() => import('../pages/auth/AcceptInvite'));
const NewBooking = lazyPage(() => import('../pages/bookings/NewBooking'));
const CustomerDetails = lazyPage(() => import('../pages/customers/CustomerDetails'));
const Pricing = lazyPage(() => import('../pages/pricing/Pricing'));
const Discounts = lazyPage(() => import('../pages/discounts/Discounts'));
const Share = lazyPage(() => import('../pages/share/Share'));
const CheckIn = lazyPage(() => import('../pages/checkin/CheckIn'));
const Reports = lazyPage(() => import('../pages/reports/Reports'));
const Notifications = lazyPage(() => import('../pages/notifications/Notifications'));
const Plan = lazyPage(() => import('../pages/plan/Plan'));
import ProGate, { AddHomestayGate } from '../components/common/ProGate';

const CUSTOMERS_PITCH =
  'See every guest who has stayed with you, how often they come back and what they spent.';
const REPORTS_PITCH = 'Monthly bookings, revenue, payouts and offline bookings — with Excel and PDF export.';

export default function AppRoutes() {
  return (
    <Suspense fallback={<div className="page"><PageSkeleton /></div>}>
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/not-approved" element={<NotApproved />} />
      <Route path="/auth/handoff" element={<Handoff />} />
      {/* Owner account creation from the partner-approval email */}
      <Route path="/accept-invite" element={<AcceptInvite />} />

      <Route
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<Dashboard />} />

        {/* My Homestays -> Homestay Detail -> Edit Homestay flow */}
        <Route path="/homestays" element={<HomestaysList />} />
        <Route
          path="/homestays/new"
          element={
            <AddHomestayGate>
              <HomestayWizard />
            </AddHomestayGate>
          }
        />
        <Route path="/homestays/:id" element={<HomestayDetailPage />} />
        <Route path="/homestays/:id/edit" element={<HomestayWizard />} />
        {/* Back-compat redirect for the old single-homestay route */}
        <Route path="/homestay" element={<Navigate to="/homestays" replace />} />

        <Route path="/calendar" element={<Calendar />} />
        <Route path="/bookings" element={<Bookings />} />
        <Route path="/bookings/new" element={<NewBooking />} />
        <Route path="/bookings/:id" element={<BookingDetailPage />} />
        <Route path="/history" element={<History />} />
        {/* Pro features (view-only after Pro ends) */}
        <Route
          path="/customers"
          element={
            <ProGate feature="Customers" description={CUSTOMERS_PITCH}>
              <Customers />
            </ProGate>
          }
        />
        <Route
          path="/customers/:key"
          element={
            <ProGate feature="Customers" description={CUSTOMERS_PITCH}>
              <CustomerDetails />
            </ProGate>
          }
        />
        <Route path="/pricing" element={<Pricing />} />
        <Route path="/discounts" element={<Discounts />} />
        <Route path="/share" element={<Share />} />
        <Route path="/check-in" element={<CheckIn />} />
        <Route
          path="/reports"
          element={
            <ProGate feature="Reports" description={REPORTS_PITCH}>
              <Reports />
            </ProGate>
          }
        />
        <Route path="/plan" element={<Plan />} />
        <Route path="/notifications" element={<Notifications />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/support" element={<Support />} />
      </Route>
    </Routes>
    </Suspense>
  );
}