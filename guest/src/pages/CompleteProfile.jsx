import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AuthLayout, Field, TextInput, PhoneInput, SubmitButton, destinationFrom } from '../components/auth/AuthUI';
import { updateProfile } from '../api/authApi';
import { useAuth } from '../context/AuthContext';
import { isValidLocalPhone, toApiPhone } from '../utils/phone';

// Shown right after a first Google sign-in: every account needs a phone
// number (not verified) before it can book.
export default function CompleteProfile() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, isAuthenticated, loading: authLoading, updateUser, logout } = useAuth();

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  if (authLoading) return null;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (user.phone) return <Navigate to={destinationFrom(location)} replace />;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!fullName.trim()) return setError('Please enter your full name.');
    if (!isValidLocalPhone(phone)) return setError('Enter a valid 10-digit mobile number.');

    setError('');
    setSaving(true);
    try {
      const res = await updateProfile({ fullName: fullName.trim(), phone: toApiPhone(phone) });
      updateUser({ ...user, ...res.data });
      navigate(destinationFrom(location), { replace: true });
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  };

  return (
    <AuthLayout>
      <p className="eyebrow mb-4">Almost done</p>
      <h1 className="mb-2 font-display-lg-mobile text-[36px] font-bold leading-[1.08] tracking-[-0.02em] text-on-surface md:text-[40px]">One last step</h1>
      <p className="mb-8 font-body-md text-[15px] text-on-surface-variant">
        Add your phone number so hosts can reach you about your bookings.
      </p>

      {user.email && (
        <div className="mb-6 flex items-center gap-3 rounded-md border border-outline-variant/70 bg-surface-bright px-4 py-3">
          {user.avatarUrl ? (
            <img src={user.avatarUrl} alt="" className="h-9 w-9 rounded-full" referrerPolicy="no-referrer" />
          ) : (
            <span className="material-symbols-outlined text-outline">account_circle</span>
          )}
          <div className="min-w-0">
            <p className="font-label-sm text-[10px] uppercase tracking-[0.14em] text-on-surface-variant">Signed in as</p>
            <p className="font-body-md text-body-md text-on-surface truncate">{user.email}</p>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate>
        <Field label="Full name" icon="person">
          <TextInput type="text" autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
        </Field>
        <Field label="Phone number" icon="call">
          <PhoneInput value={phone} onChange={setPhone} autoFocus />
        </Field>

        {error && <p className="mb-3 rounded-md bg-error-container px-3 py-2 font-body-md text-[13px] text-on-error-container">{error}</p>}

        <SubmitButton loading={saving} loadingText="Saving…">
          Save &amp; continue
        </SubmitButton>
      </form>

      <button
        type="button"
        onClick={() => {
          logout();
          navigate('/login', { replace: true });
        }}
        className="mt-4 w-full font-body-md text-[14px] text-on-surface-variant underline-offset-4 hover:text-on-surface hover:underline"
      >
        Use a different account
      </button>
    </AuthLayout>
  );
}
