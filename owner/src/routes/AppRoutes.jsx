import { Routes, Route, Navigate } from 'react-router-dom';
import AppLayout from '../components/layout/AppLayout';
import ProtectedRoute from './ProtectedRoute';

import Login from '../pages/auth';
import Handoff from '../pages/auth/Handoff';
import NotApproved from '../pages/auth/NotApproved';
import Dashboard from '../pages/dashboard/Dashboard';
import HomestaysList from '../pages/homestays/HomestaysList';
import HomestayDetailPage from '../pages/homestays/HomestayDetailPage';
import HomestayWizard from '../pages/homestays/HomestayWizard';
import Calendar from '../pages/calendar/Calendar';
import Bookings from '../pages/bookings/Bookings';
import BookingDetailPage from '../pages/bookings/BookingDetailPage';
import History from '../pages/history/History';
import Customers from '../pages/customers/Customers';
import Settings from '../pages/settings/Settings';
import Support from '../pages/settings/Support';
import AcceptInvite from '../pages/auth/AcceptInvite';
import NewBooking from '../pages/bookings/NewBooking';
import CustomerDetails from '../pages/customers/CustomerDetails';
import Pricing from '../pages/pricing/Pricing';
import Discounts from '../pages/discounts/Discounts';
import Share from '../pages/share/Share';
import Reports from '../pages/reports/Reports';
import Notifications from '../pages/notifications/Notifications';
import Plan from '../pages/plan/Plan';
import ProGate, { AddHomestayGate } from '../components/common/ProGate';

const CUSTOMERS_PITCH =
  'See every guest who has stayed with you, how often they come back and what they spent.';
const REPORTS_PITCH = 'Monthly bookings, revenue, payouts and offline bookings — with Excel and PDF export.';

export default function AppRoutes() {
  return (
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
  );
}