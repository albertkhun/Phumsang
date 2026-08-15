import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Loader from '../components/common/Loader';

export default function ProtectedRoute({ children }) {
  const { isAuthenticated, isApprovedOwner, loading, user } = useAuth();
  const location = useLocation();

  if (loading) return <Loader label="Checking your account..." />;

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (!isApprovedOwner) {
    return <Navigate to="/not-approved" state={{ role: user?.role }} replace />;
  }

  return children;
}
