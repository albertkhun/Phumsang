import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { PageSkeleton } from '../components/common/Skeleton';

export default function ProtectedRoute({ children }) {
  const { isAuthenticated, isApprovedOwner, loading, authError, retry, user } = useAuth();
  const location = useLocation();

  // Rare: a saved session with no saved account (most open straight away).
  if (loading) {
    return (
      <div className="page">
        <PageSkeleton />
      </div>
    );
  }

  if (authError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-sand-50 px-4">
        <div className="card w-full max-w-md p-6 text-center">
          <p className="text-base font-medium text-ink-900">Can't reach Phumsang right now</p>
          <p className="mt-1 text-sm text-ink-700">Check your internet connection and try again.</p>
          <button type="button" onClick={retry} className="btn-primary mt-5 inline-flex">
            Try again
          </button>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (!isApprovedOwner) {
    return <Navigate to="/not-approved" state={{ role: user?.role }} replace />;
  }

  return children;
}
