import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { PageSkeleton } from '../components/common/Skeleton';

export default function ProtectedRoute({ children }) {
  const { isAuthenticated, isAdmin, loading, authError, retry } = useAuth();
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
      <div className="mx-auto min-h-dvh max-w-sm px-5 pt-[14vh]">
        <h1 className="text-xl font-bold text-ink-900">Can&apos;t reach Phumsang right now</h1>
        <p className="mt-2 text-ink-700">Check your internet connection and try again.</p>
        <button type="button" onClick={retry} className="btn-primary mt-5">
          Try again
        </button>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (!isAdmin) {
    return <Navigate to="/not-authorized" replace />;
  }

  return children;
}
