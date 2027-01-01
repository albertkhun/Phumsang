import { Suspense, useLayoutEffect } from 'react';
import { Routes, Route, Navigate, useLocation, useNavigationType } from 'react-router-dom';
import { CardSkeleton, CARD_GRID } from '../components/common/PageBits';
import ProtectedRoute from './ProtectedRoute';
import lazyPage from '../utils/lazyPage';
import { useAuth } from '../context/AuthContext';
import useSeo from '../hooks/useSeo';
import { PAGES } from '../../seo/pages.js';

import Home from '../pages/Home';
const Explore = lazyPage(() => import('../pages/Explore'));
const ExploreMap = lazyPage(() => import('../pages/ExploreMap'));
const SearchHomestays = lazyPage(() => import('../pages/SearchHomestays'));
const SearchResults = lazyPage(() => import('../pages/SearchResults'));
const HomestayDetail = lazyPage(() => import('../pages/HomestayDetail'));
const BookingDetails = lazyPage(() => import('../pages/BookingDetails'));
const BookingConfirmation = lazyPage(() => import('../pages/BookingConfirmation'));
const BookingSuccess = lazyPage(() => import('../pages/BookingSuccess'));
const BookingFailure = lazyPage(() => import('../pages/BookingFailure'));
const Favorites = lazyPage(() => import('../pages/Favorites'));
const MyBookings = lazyPage(() => import('../pages/MyBookings'));
const Profile = lazyPage(() => import('../pages/Profile'));
const BecomePartnerForm = lazyPage(() => import('../pages/BecomePartnerForm'));
const ApplicationSubmitted = lazyPage(() => import('../pages/ApplicationSubmitted'));
const PartnerStatus = lazyPage(() => import('../pages/PartnerStatus'));
const Login = lazyPage(() => import('../pages/Login'));
const CreateAccount = lazyPage(() => import('../pages/CreateAccount'));
const CompleteProfile = lazyPage(() => import('../pages/CompleteProfile'));
const Terms = lazyPage(() => import('../pages/Terms'));
const Privacy = lazyPage(() => import('../pages/Privacy'));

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

// Links open the next page at its top. Back / forward keep the browser's own
// scroll position, and #section links are left to the page (LegalPage).
function ScrollToTop() {
  const { pathname, hash } = useLocation();
  const navigationType = useNavigationType();
  useLayoutEffect(() => {
    if (navigationType !== 'POP' && !hash) window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    // Only a new path moves the page: not a changed query, hash or history entry.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);
  return null;
}

// Shown for the moment a page's code is loading.
function PageFallback() {
  return (
    <div className="mx-auto min-h-dvh w-full max-w-7xl px-4 pt-24 md:px-8" role="status" aria-label="Loading">
      <div className={CARD_GRID}>
        <CardSkeleton />
        <CardSkeleton />
        <CardSkeleton />
      </div>
    </div>
  );
}

export default function AppRoutes() {
  // The public pages' titles; a homestay's page sets its own.
  const { pathname } = useLocation();
  useSeo(PAGES[pathname]);

  return (
    <ProfileGate>
      <ScrollToTop />
      <Suspense fallback={<PageFallback />}>
      <Routes>
        {/* Public */}
        <Route path="/" element={<Home />} />
        <Route path="/explore" element={<Explore />} />
        <Route path="/map" element={<ExploreMap />} />
        <Route path="/search" element={<SearchHomestays />} />
        <Route path="/search/results" element={<SearchResults />} />
        <Route path="/login" element={<Login />} />
        <Route path="/create-account" element={<CreateAccount />} />
        <Route path="/signup" element={<Navigate to="/create-account" replace />} />
        <Route path="/complete-profile" element={<CompleteProfile />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/privacy" element={<Privacy />} />

        {/* A homestay: /salam-cottage. The pages here win over a homestay name,
            so a new top-level page also needs the steps in seo/pages.js. Old id links
            (/homestays/:id) still open and move to the name. */}
        <Route path="/:slug" element={<HomestayDetail />} />
        <Route path="/homestays/:slug" element={<HomestayDetail />} />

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
      </Suspense>
    </ProfileGate>
  );
}
