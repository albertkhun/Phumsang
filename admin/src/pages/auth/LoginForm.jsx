import { useState } from 'react';
import GoogleSignInButton from '../../components/auth/GoogleSignInButton';
import Icon from '../../components/common/Icon';

// Google + email/password sign-in, shared by the desktop and mobile layouts.
export default function LoginForm({ flow }) {
  const { email, setEmail, password, setPassword, loading, error, handleSubmit, handleGoogle } = flow;
  const [showPassword, setShowPassword] = useState(false);

  return (
    <div className="space-y-4">
      <GoogleSignInButton onCredential={handleGoogle} disabled={loading} />

      <div className="flex items-center gap-3 py-1">
        <span className="h-px flex-1 bg-line" />
        <span className="text-xs text-ink-500">or</span>
        <span className="h-px flex-1 bg-line" />
      </div>

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="login-email" className="field-label">
            Email
          </label>
          <input
            id="login-email"
            className="input"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="login-password" className="field-label">
            Password
          </label>
          <div className="relative">
            <input
              id="login-password"
              className="input pr-12"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-ink-500 hover:text-ink-900"
            >
              <Icon name={showPassword ? 'visibility_off' : 'visibility'} />
            </button>
          </div>
        </div>
        {error && (
          <p className="flex items-start gap-1.5 text-sm text-red-600" role="alert">
            <Icon name="error" className="mt-px" />
            {error}
          </p>
        )}
        <button type="submit" disabled={loading} className="btn-primary w-full">
          {loading ? 'Signing in' : 'Sign in'}
        </button>
      </form>
    </div>
  );
}
