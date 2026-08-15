import { useAuth } from '../../context/AuthContext';

export default function NotAuthorized() {
  const { logout } = useAuth();

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
      <h1 className="font-display text-2xl text-ink-900">Admin access required</h1>
      <p className="mt-3 max-w-sm text-sm text-ink-500">
        This account does not have administrator access to the StayLoktak Admin Panel.
      </p>
      <button onClick={logout} className="btn-primary mt-6">
        Log out
      </button>
    </div>
  );
}
