import { Routes, Route, Navigate } from 'react-router-dom';
import AppLayout from '../components/layout/AppLayout';
import ProtectedRoute from './ProtectedRoute';

import Login from '../pages/auth';
import Handoff from '../pages/auth/Handoff';
import NotAuthorized from '../pages/auth/NotAuthorized';
import Dashboard from '../pages/dashboard';
import Applications from '../pages/applications';
import Homestays from '../pages/homestays';
import HomestayDetails from '../pages/homestayDetails';
import Bookings from '../pages/bookings';
import BookingDetails from '../pages/bookingDetails';
import Payments from '../pages/payments';
import Coupons from '../pages/coupons';
import Banners from '../pages/banners';
import Customers from '../pages/customers';
import CustomerDetails from '../pages/customers/Details';
import Owners from '../pages/owners';
import OwnerDetails from '../pages/owners/Details';
import Notifications from '../pages/notifications';
import Reports from '../pages/reports';
import Subscriptions from '../pages/subscriptions';
import Settings from '../pages/settings';

export default function AppRoutes() {
  return (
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
  );
}
