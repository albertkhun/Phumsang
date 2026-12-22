import { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import GoogleSignInButton from '../components/auth/GoogleSignInButton';
import {
  AuthLayout,
  Field,
  TextInput,
  PhoneInput,
  PasswordInput,
  OrDivider,
  SubmitButton,
  isValidEmail,
  useFinishSignIn,
  destinationFrom,
} from '../components/auth/AuthUI';
import { register, googleLogin } from '../api/authApi';
import { useAuth } from '../context/AuthContext';
import { isValidLocalPhone, toApiPhone } from '../utils/phone';

export default function CreateAccount() {
  const location = useLocation();
  const { isAuthenticated } = useAuth();
  const finishSignIn = useFinishSignIn();

  const [form, setForm] = useState({ fullName: '', email: '', phone: '', password: '', confirmPassword: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (isAuthenticated) return <Navigate to={destinationFrom(location)} replace />;

  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));

  const validate = () => {
    if (!form.fullName.trim()) return 'Please enter your full name.';
    if (!isValidEmail(form.email)) return 'Enter a valid email address.';
    if (!isValidLocalPhone(form.phone)) return 'Enter a valid 10-digit mobile number.';
    if (form.password.length < 8) return 'Password must be at least 8 characters.';
    if (form.password !== form.confirmPassword) return 'Passwords do not match.';
    return '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const problem = validate();
    setError(problem);
    if (problem) return;

    setLoading(true);
    try {
      const res = await register({
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        phone: toApiPhone(form.phone),
        password: form.password,
        confirmPassword: form.confirmPassword,
      });
      await finishSignIn(res.data);
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  // New Google accounts are sent to /complete-profile to add a phone number.
  const handleGoogle = async (credential) => {
    setError('');
    setLoading(true);
    try {
      const res = await googleLogin(credential);
      await finishSignIn(res.data);
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      headerLink={
        <Link
          to="/login"
          state={location.state}
          className="btn-ghost px-4 py-2 text-[14px]"
        >
          Log in
        </Link>
      }
    >
      <p className="eyebrow mb-4">Join phumsang.in</p>
      <h1 className="mb-2 font-display-lg-mobile text-[36px] font-bold leading-[1.08] tracking-[-0.02em] text-on-surface md:text-[40px]">
        Create your account
      </h1>
      <p className="mb-8 font-body-md text-[15px] text-on-surface-variant">
        Save favourites and keep all your floating stays in one place.
      </p>

      <GoogleSignInButton text="signup_with" onCredential={handleGoogle} disabled={loading} />
      <p className="mt-2 text-center font-body-md text-[12px] text-on-surface-variant">
        We&apos;ll ask for your phone number next.
      </p>

      <OrDivider label="or sign up with email" />

      <form onSubmit={handleSubmit} noValidate>
        <Field label="Full name" icon="person">
          <TextInput
            type="text"
            autoComplete="name"
            value={form.fullName}
            onChange={(e) => set('fullName')(e.target.value)}
            placeholder="Your full name"
          />
        </Field>
        <Field label="Email" icon="mail">
          <TextInput
            type="email"
            autoComplete="email"
            value={form.email}
            onChange={(e) => set('email')(e.target.value)}
            placeholder="you@example.com"
          />
        </Field>
        <Field label="Phone number" icon="call" hint="Hosts use this to reach you about your bookings.">
          <PhoneInput value={form.phone} onChange={set('phone')} />
        </Field>
        <Field label="Password" icon="lock" hint="At least 8 characters.">
          <PasswordInput value={form.password} onChange={set('password')} autoComplete="new-password" />
        </Field>
        <Field label="Confirm password" icon="lock">
          <PasswordInput value={form.confirmPassword} onChange={set('confirmPassword')} autoComplete="new-password" />
        </Field>

        {error && <p className="mb-3 rounded-md bg-error-container px-3 py-2 font-body-md text-[13px] text-on-error-container">{error}</p>}

        <SubmitButton loading={loading} loadingText="Creating account…">
          Create account
        </SubmitButton>
      </form>

      <p className="mt-6 text-center font-body-md text-[14px] text-on-surface-variant">
        Already have an account?{' '}
        <Link to="/login" state={location.state} className="font-semibold text-primary underline decoration-primary/30 underline-offset-4 hover:decoration-primary">
          Log in
        </Link>
      </p>
      <p className="mt-3 text-center font-body-md text-[12px] text-on-surface-variant">
        By continuing, you agree to our{' '}
        <Link to="/terms" className="underline hover:text-primary">Terms of Service</Link> and{' '}
        <Link to="/privacy" className="underline hover:text-primary">Privacy Policy</Link>.
      </p>
    </AuthLayout>
  );
}
