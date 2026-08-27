import { Routes, Route } from 'react-router-dom';
import ProtectedRoute from './ProtectedRoute';

import Home from '../pages/Home';
import Explore from '../pages/Explore';
import SearchHomestays from '../pages/SearchHomestays';
import SearchResults from '../pages/SearchResults';
import HomestayDetail from '../pages/HomestayDetail';
import BookingDetails from '../pages/BookingDetails';
import BookingConfirmation from '../pages/BookingConfirmation';
import BookingSuccess from '../pages/BookingSuccess';
import BookingFailure from '../pages/BookingFailure';
import Favorites from '../pages/Favorites';
import MyBookings from '../pages/MyBookings';
import Profile from '../pages/Profile';
import BecomePartnerForm from '../pages/BecomePartnerForm';
import ApplicationSubmitted from '../pages/ApplicationSubmitted';
import PartnerStatus from '../pages/PartnerStatus';
import LoginPhone from '../pages/LoginPhone';
import OtpVerification from '../pages/OtpVerification';
import CreateAccount from '../pages/CreateAccount';

export default function AppRoutes() {
  return (
    <Routes>
      {/* Public */}
      <Route path="/" element={<Home />} />
      <Route path="/explore" element={<Explore />} />
      <Route path="/search" element={<SearchHomestays />} />
      <Route path="/search/results" element={<SearchResults />} />
      <Route path="/homestays/:id" element={<HomestayDetail />} />
      <Route path="/login" element={<LoginPhone />} />
      <Route path="/verify-otp" element={<OtpVerification />} />
      <Route path="/create-account" element={<CreateAccount />} />

      {/* Guest (authenticated) */}
      <Route
        path="/booking/confirm"
        element={
          <ProtectedRoute>
            <BookingConfirmation />
          </ProtectedRoute>
        }
      />
      <Route
        path="/bookings/:bookingId"
        element={
          <ProtectedRoute>
            <BookingDetails />
          </ProtectedRoute>
        }
      />

      {/*
        /booking/success/:bookingId — renders the Phumdhix success UI.
        The browser is redirected here by the backend after PayU callback verification.
        This is a FRONTEND route only; it fetches booking data from GET /api/bookings/:bookingId.
        It must NEVER be confused with /api/bookings/:bookingId (the API endpoint).
      */}
      <Route
        path="/booking/success/:bookingId"
        element={
          <ProtectedRoute>
            <BookingSuccess />
          </ProtectedRoute>
        }
      />

      {/*
        /booking/failure/:bookingId — rendered when PayU reports a failed/cancelled payment.
        Also accessible without a bookingId: /booking/failure
      */}
      <Route path="/booking/failure/:bookingId" element={<BookingFailure />} />
      <Route path="/booking/failure" element={<BookingFailure />} />

      <Route
        path="/favorites"
        element={
          <ProtectedRoute>
            <Favorites />
          </ProtectedRoute>
        }
      />
      <Route
        path="/bookings"
        element={
          <ProtectedRoute>
            <MyBookings />
          </ProtectedRoute>
        }
      />
      <Route
        path="/profile"
        element={
          <ProtectedRoute>
            <Profile />
          </ProtectedRoute>
        }
      />
      <Route
        path="/become-partner"
        element={
          <ProtectedRoute>
            <BecomePartnerForm />
          </ProtectedRoute>
        }
      />
      <Route
        path="/become-partner/submitted"
        element={
          <ProtectedRoute>
            <ApplicationSubmitted />
          </ProtectedRoute>
        }
      />
      <Route
        path="/become-partner/status"
        element={
          <ProtectedRoute>
            <PartnerStatus />
          </ProtectedRoute>
        }
      />
    </Routes>
  );
}
