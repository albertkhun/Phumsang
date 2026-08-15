import { Routes, Route, Navigate } from 'react-router-dom';
import AppLayout from '../components/layout/AppLayout';
import ProtectedRoute from './ProtectedRoute';

import Login from '../pages/auth';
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

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/not-approved" element={<NotApproved />} />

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
        <Route path="/homestays/new" element={<HomestayWizard />} />
        <Route path="/homestays/:id" element={<HomestayDetailPage />} />
        <Route path="/homestays/:id/edit" element={<HomestayWizard />} />
        {/* Back-compat redirect for the old single-homestay route */}
        <Route path="/homestay" element={<Navigate to="/homestays" replace />} />

        <Route path="/calendar" element={<Calendar />} />
        <Route path="/bookings" element={<Bookings />} />
        <Route path="/bookings/:id" element={<BookingDetailPage />} />
        <Route path="/history" element={<History />} />
        <Route path="/customers" element={<Customers />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/support" element={<Support />} />
      </Route>
    </Routes>
  );
}
