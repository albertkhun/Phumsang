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

  return (
    <div className="mx-auto min-h-dvh max-w-sm px-5 pt-[14vh]">
      {error ? (
        <>
          <h1 className="text-xl font-bold text-ink-900">Couldn&apos;t sign you in</h1>
          <p className="mt-2 text-ink-700">{error}</p>
          <Link to="/login" className="btn-primary mt-5">Go to sign in</Link>
        </>
      ) : (
        <Loader label="Signing you in…" />
      )}
    </div>
  );
}
