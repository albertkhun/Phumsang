import { useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export default function NotApproved() {
  const location = useLocation();
  const { logout } = useAuth();
  const role = location.state?.role;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
      <h1 className="font-display text-2xl text-ink-900">Owner Portal access required</h1>
      <p className="mt-3 max-w-sm text-sm text-ink-500">
        {role === 'owner'
          ? 'Your partner application is still pending review.'
          : "This account isn't registered as a PhumdhiX Owner Partner yet. Apply from the Guest Website to get started."}
      </p>
      <a
        href={import.meta.env.VITE_GUEST_SITE_URL || 'http://localhost:5173'}
        className="btn-primary mt-6"
      >
        Back to PhumdhiX
      </a>
      <button onClick={logout} className="mt-4 text-sm text-ink-500 underline">
        Log out
      </button>
    </div>
  );
}
