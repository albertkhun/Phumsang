import { Routes, Route, Navigate } from 'react-router-dom';
import AppLayout from '../components/layout/AppLayout';
import ProtectedRoute from './ProtectedRoute';

import Login from '../pages/auth';
import NotAuthorized from '../pages/auth/NotAuthorized';
import Dashboard from '../pages/dashboard';
import Applications from '../pages/applications';
import Homestays from '../pages/homestays';
import Bookings from '../pages/bookings';
import Users from '../pages/users';
import Notifications from '../pages/notifications';
import BookingDetails from '../pages/bookingDetails';

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/not-authorized" element={<NotAuthorized />} />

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
        <Route path="/bookings" element={<Bookings />} />
        <Route path="/bookings/:bookingId" element={<BookingDetails />} />
        <Route path="/notifications" element={<Notifications />} />
        <Route path="/users" element={<Users />} />
      </Route>
    </Routes>
  );
}