import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import ProtectedRoute from './ProtectedRoute';
import { useAuth } from '../context/AuthContext';

import Home from '../pages/Home';
import Explore from '../pages/Explore';
import ExploreMap from '../pages/ExploreMap';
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
import Login from '../pages/Login';
import CreateAccount from '../pages/CreateAccount';
import CompleteProfile from '../pages/CompleteProfile';
import Terms from '../pages/Terms';
import Privacy from '../pages/Privacy';

// Every account needs a phone number. Google sign-ups that haven't added one
// yet are sent to /complete-profile from any page.
function ProfileGate({ children }) {
  const { needsPhone, loading } = useAuth();
  const location = useLocation();
  if (!loading && needsPhone && location.pathname !== '/complete-profile') {
    return <Navigate to="/complete-profile" state={{ from: location }} replace />;
  }
  return children;
}

export default function AppRoutes() {
  return (
    <ProfileGate>
      <Routes>
        {/* Public */}
        <Route path="/" element={<Home />} />
        <Route path="/explore" element={<Explore />} />
        <Route path="/map" element={<ExploreMap />} />
        <Route path="/search" element={<SearchHomestays />} />
        <Route path="/search/results" element={<SearchResults />} />
        <Route path="/homestays/:id" element={<HomestayDetail />} />
        <Route path="/login" element={<Login />} />
        <Route path="/create-account" element={<CreateAccount />} />
        <Route path="/signup" element={<Navigate to="/create-account" replace />} />
        <Route path="/complete-profile" element={<CompleteProfile />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/privacy" element={<Privacy />} />

        {/* Partner applications: open to everyone (no account needed). */}

        {/* Booking checkout: open to everyone. Logged-in users book with their
            profile details; everyone else enters name + phone. */}
        <Route path="/booking/confirm" element={<BookingConfirmation />} />

        {/* Guest (authenticated) */}
        <Route
          path="/bookings/:bookingId"
          element={
            <ProtectedRoute>
              <BookingDetails />
            </ProtectedRoute>
          }
        />

        {/*
          /booking/success/:bookingId — renders the phumsang.in success UI.
          The browser is redirected here by the backend after PayU callback verification.
          This is a FRONTEND route only; it fetches booking data from GET /api/bookings/:bookingId.
          Public: the ?access= token in the redirect URL lets guests who booked
          without an account see their confirmation.
        */}
        <Route path="/booking/success/:bookingId" element={<BookingSuccess />} />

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
        <Route path="/become-partner" element={<BecomePartnerForm />} />
        <Route path="/become-partner/submitted" element={<ApplicationSubmitted />} />
        <Route
          path="/become-partner/status"
          element={
            <ProtectedRoute>
              <PartnerStatus />
            </ProtectedRoute>
          }
        />
      </Routes>
    </ProfileGate>
  );
}
