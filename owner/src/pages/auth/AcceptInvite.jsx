import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { getInvite, acceptInvite, login as loginRequest } from '../../api/authApi';
import { useAuth } from '../../context/AuthContext';
import GoogleSignInButton from '../../components/auth/GoogleSignInButton';
import PhoneInput from '../../components/common/PhoneInput';
import PasswordInput from '../../components/common/PasswordInput';
import Logo from '../../components/common/Logo';
import { OrDivider } from './LoginForm';
import { isValidLocalPhone, toApiPhone } from '../../utils/phone';

const toLocal = (p) => String(p || '').replace(/\D/g, '').slice(-10);

// Owner account creation from the link emailed after partner approval.
// When the account already exists (invite.managed), the owner only chooses how
// to sign in. They land on their dashboard if Phumsang has added their
// homestay (homestayReady), otherwise on "Add homestay".
export default function AcceptInvite() {
  const [params] = useSearchParams();
  const token = params.get('token');
  const navigate = useNavigate();
  const { login } = useAuth();

  const [invite, setInvite] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [mode, setMode] = useState('create'); // create | link
  const [form, setForm] = useState({ fullName: '', email: '', phone: '', password: '', confirmPassword: '' });
  const [linkForm, setLinkForm] = useState({ email: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // The account already exists; the owner only picks a sign-in.
  const managed = !!invite?.managed;

  useEffect(() => {
    if (!token) {
      setLoadError('This link is missing its invite code. Please use the link from your email.');
      return;
    }
    getInvite(token)
      .then((res) => {
        setInvite(res.data);
        setForm((f) => ({ ...f, fullName: res.data.fullName || '', email: res.data.email || '', phone: toLocal(res.data.contactNumber) }));
        setLinkForm((f) => ({ ...f, email: res.data.email || '' }));
      })
      .catch((err) => setLoadError(err.message));
  }, [token]);

  const finish = (data) => {
    login(data.token, data.user);
    if (data.homestayReady) navigate('/dashboard', { replace: true });
    else navigate('/homestays/new', { replace: true, state: { welcome: true } });
  };

  const run = async (fn) => {
    setBusy(true);
    setError('');
    try {
      finish((await fn()).data);
    } catch (err) {
      setError(err.message);
      if (err.statusCode === 409 && /already exists/.test(err.message)) {
        setMode('link');
        setLinkForm((f) => ({ ...f, email: f.email || form.email }));
      }
      setBusy(false);
    }
  };

  const createWithPassword = (e) => {
    e.preventDefault();
    if (!form.fullName.trim()) return setError('Enter your full name.');
    if (managed && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) return setError('Enter a valid email address.');
    if (!managed && !isValidLocalPhone(form.phone)) return setError('Enter a valid 10-digit mobile number.');
    if (form.password.length < 8) return setError('Password must be at least 8 characters.');
    if (form.password !== form.confirmPassword) return setError('Passwords do not match.');
    const body = { token, fullName: form.fullName.trim(), password: form.password, confirmPassword: form.confirmPassword };
    if (managed) body.email = form.email.trim();
    else body.phone = toApiPhone(form.phone);
    return run(() => acceptInvite(body));
  };

  const linkExisting = (e) => {
    e.preventDefault();
    return run(async () => {
      const session = await loginRequest(linkForm.email.trim(), linkForm.password);
      return acceptInvite({ token }, session.data.token);
    });
  };

  const label = 'field-label';

  return (
    <div className="flex min-h-screen flex-col items-center bg-sand-50 px-4 py-10">
      <Logo suffix="Owner" />
      <div className="card mt-8 w-full max-w-md p-6 md:p-8">
        {!invite && !loadError && <p className="text-sm text-ink-500">Checking your invite</p>}
        {loadError && (
          <div>
            <h1 className="text-xl font-medium text-ink-900">Link not valid</h1>
            <p className="mt-2 text-sm text-ink-700">{loadError}</p>
            <Link to="/login" className="btn-primary mt-5">Go to sign in</Link>
          </div>
        )}
        {invite && (
          <>
            {invite.homestayReady ? (
              <>
                <h1 className="text-xl font-medium text-ink-900">Your homestay is ready on Phumsang</h1>
                <p className="mt-2 text-sm leading-6 text-ink-700">
                  We have set up <span className="font-medium text-ink-900">{invite.homestayName}</span> for you. Choose how you&apos;ll
                  sign in to manage it and see your bookings.
                </p>
              </>
            ) : (
              <>
                <h1 className="text-xl font-medium text-ink-900">Create your owner account</h1>
                <p className="mt-2 text-sm leading-6 text-ink-700">
                  <span className="font-medium text-ink-900">{invite.homestayName}</span> is approved. Create your account to list it and
                  manage bookings.
                </p>
              </>
            )}

            <div className="mt-6">
              <GoogleSignInButton text="continue_with" onCredential={(credential) => run(() => acceptInvite({ token, credential, phone: toApiPhone(form.phone) }))} disabled={busy} />
            </div>
            <div className="my-5">
              <OrDivider />
            </div>

            {mode === 'create' ? (
              <form onSubmit={createWithPassword} className="space-y-4" noValidate>
                {managed ? (
                  <div>
                    <label className={label} htmlFor="ai-email">Email</label>
                    <input id="ai-email" type="email" autoComplete="email" className="input" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} />
                    <p className="mt-1 text-xs text-ink-500">You&apos;ll sign in with this email.</p>
                  </div>
                ) : (
                  <div>
                    <span className={label}>Email</span>
                    <p className="flex h-10 items-center rounded-lg bg-sand-100 px-3 text-sm text-ink-900">{invite.email}</p>
                  </div>
                )}
                <div>
                  <label className={label} htmlFor="ai-name">Full name</label>
                  <input id="ai-name" className="input" value={form.fullName} onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))} />
                </div>
                {!managed && (
                  <div>
                    <label className={label} htmlFor="ai-phone">Phone number</label>
                    <PhoneInput id="ai-phone" value={form.phone} onChange={(v) => setForm((f) => ({ ...f, phone: v }))} />
                  </div>
                )}
                <div>
                  <label className={label} htmlFor="ai-pass">Password</label>
                  <PasswordInput id="ai-pass" autoComplete="new-password" value={form.password} onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} />
                </div>
                <div>
                  <label className={label} htmlFor="ai-confirm">Confirm password</label>
                  <PasswordInput id="ai-confirm" autoComplete="new-password" value={form.confirmPassword} onChange={(e) => setForm((f) => ({ ...f, confirmPassword: e.target.value }))} />
                </div>
                {error && <p className="text-sm text-red-600">{error}</p>}
                <button type="submit" disabled={busy} className="btn-primary w-full">{busy ? 'Creating account' : managed ? 'Set up my sign-in' : 'Create owner account'}</button>
                <button type="button" onClick={() => { setMode('link'); setError(''); }} className="btn-ghost w-full text-lake-800">
                  Already have a Phumsang account? Sign in to link it
                </button>
              </form>
            ) : (
              <form onSubmit={linkExisting} className="space-y-4" noValidate>
                <p className="text-sm text-ink-700">
                  Sign in with your existing Phumsang account (or use Google above) to turn it into your owner account
                  {managed ? ` — ${invite.homestayName} moves into it.` : '.'}
                </p>
                <div>
                  <label className={label} htmlFor="ai-lemail">Email</label>
                  <input id="ai-lemail" type="email" className="input" value={linkForm.email} onChange={(e) => setLinkForm((f) => ({ ...f, email: e.target.value }))} />
                </div>
                <div>
                  <label className={label} htmlFor="ai-lpass">Password</label>
                  <PasswordInput id="ai-lpass" autoComplete="current-password" value={linkForm.password} onChange={(e) => setLinkForm((f) => ({ ...f, password: e.target.value }))} />
                </div>
                {error && <p className="text-sm text-red-600">{error}</p>}
                <button type="submit" disabled={busy} className="btn-primary w-full">{busy ? 'Linking' : 'Sign in and link account'}</button>
                <button type="button" onClick={() => { setMode('create'); setError(''); }} className="btn-ghost w-full text-lake-800">
                  Create a new account instead
                </button>
              </form>
            )}
          </>
        )}
      </div>
    </div>
  );
}
