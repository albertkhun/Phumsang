import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { exchangeHandoff } from '../../api/authApi';
import { useAuth } from '../../context/AuthContext';
import Loader from '../../components/common/Loader';

// Landing page for admins who signed in on the guest website: redeems the
// one-time code from the URL fragment for a session here.
// The code works once, so the request is shared across StrictMode's double effect.
const pending = new Map();
const redeem = (code) => {
  if (!pending.has(code)) pending.set(code, exchangeHandoff(code));
  return pending.get(code);
};

export default function Handoff() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');

  useEffect(() => {
    const code = new URLSearchParams(window.location.hash.slice(1)).get('code');
    // Drop the code from the address bar and history.
    window.history.replaceState(null, '', window.location.pathname);
    if (!code) {
      setError('This sign-in link is missing its code.');
      return;
    }
    redeem(code)
      .then(({ data: { token, user } }) => {
        login(token, user);
        navigate(user.role === 'admin' ? '/dashboard' : '/not-authorized', { replace: true });
      })
      .catch((err) => setError(err.message));
  }, [login, navigate]);

  if (!error) return <Loader label="Signing you in…" />;
  return (
    <div className="flex min-h-screen items-center justify-center bg-sand-50 px-4">
      <div className="card w-full max-w-md p-6 text-center">
        <p className="text-sm text-red-600">{error}</p>
        <Link to="/login" className="btn-primary mt-5 inline-flex">Go to sign in</Link>
      </div>
    </div>
  );
}
