import { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import GoogleSignInButton from '../components/auth/GoogleSignInButton';
import {
  AuthLayout,
  Field,
  TextInput,
  PasswordInput,
  OrDivider,
  SubmitButton,
  isValidEmail,
  useFinishSignIn,
  destinationFrom,
} from '../components/auth/AuthUI';
import { login, googleLogin } from '../api/authApi';
import { useAuth } from '../context/AuthContext';

export default function Login() {
  const location = useLocation();
  const { isAuthenticated } = useAuth();
  const finishSignIn = useFinishSignIn();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (isAuthenticated) return <Navigate to={destinationFrom(location)} replace />;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!isValidEmail(email)) return setError('Enter a valid email address.');
    if (!password) return setError('Enter your password.');

    setLoading(true);
    try {
      const res = await login(email.trim(), password);
      await finishSignIn(res.data);
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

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
          to="/create-account"
          state={location.state}
          className="btn-ghost px-4 py-2 text-[14px]"
        >
          Sign up
        </Link>
      }
    >
      <p className="eyebrow mb-4">Sign in</p>
      <h1 className="mb-2 font-display-lg-mobile text-[36px] font-bold leading-[1.08] tracking-[-0.02em] text-on-surface md:text-[40px]">Welcome back</h1>
      <p className="mb-8 font-body-md text-[15px] text-on-surface-variant">
        Log in to book and manage your floating homestays.
      </p>

      <GoogleSignInButton text="continue_with" onCredential={handleGoogle} disabled={loading} />

      <OrDivider label="or log in with email" />

      <form onSubmit={handleSubmit} noValidate>
        <Field label="Email" icon="mail">
          <TextInput
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
        </Field>
        <Field label="Password" icon="lock">
          <PasswordInput value={password} onChange={setPassword} />
        </Field>

        {error && <p className="mb-3 rounded-md bg-error-container px-3 py-2 font-body-md text-[13px] text-on-error-container">{error}</p>}

        <SubmitButton loading={loading} loadingText="Logging in…">
          Log in
        </SubmitButton>
      </form>

      <p className="mt-6 text-center font-body-md text-[14px] text-on-surface-variant">
        New to phumsang.in?{' '}
        <Link to="/create-account" state={location.state} className="font-semibold text-primary underline decoration-primary/30 underline-offset-4 hover:decoration-primary">
          Create an account
        </Link>
      </p>
      <p className="mt-3 text-center font-body-md text-[12px] text-on-surface-variant">
        You can also book a stay without an account.
      </p>
      <p className="mt-3 text-center font-body-md text-[12px] text-on-surface-variant">
        By continuing, you agree to our{' '}
        <Link to="/terms" className="underline hover:text-primary">Terms of Service</Link> and{' '}
        <Link to="/privacy" className="underline hover:text-primary">Privacy Policy</Link>.
      </p>
    </AuthLayout>
  );
}
