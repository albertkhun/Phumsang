import { useState } from 'react';
import GoogleSignInButton from '../../components/auth/GoogleSignInButton';

// Google + email/password sign-in, shared by the desktop and mobile layouts.
export default function LoginForm({ flow }) {
  const { email, setEmail, password, setPassword, loading, error, handleSubmit, handleGoogle } = flow;
  const [showPassword, setShowPassword] = useState(false);

  return (
    <div className="space-y-4">
      <GoogleSignInButton onCredential={handleGoogle} disabled={loading} />

      <div className="flex items-center gap-3 py-1">
        <span className="h-px flex-1 bg-ink-500/15" />
        <span className="text-xs font-medium uppercase tracking-wide text-ink-500">or</span>
        <span className="h-px flex-1 bg-ink-500/15" />
      </div>

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="login-email" className="mb-1.5 block text-sm font-medium text-ink-700">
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
          <label htmlFor="login-password" className="mb-1.5 block text-sm font-medium text-ink-700">
            Password
          </label>
          <div className="relative">
            <input
              id="login-password"
              className="input pr-16"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute inset-y-0 right-3 text-xs font-medium text-lake-700"
            >
              {showPassword ? 'Hide' : 'Show'}
            </button>
          </div>
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button type="submit" disabled={loading} className="btn-primary w-full">
          {loading ? 'Signing in...' : 'Sign in'}
        </button>
      </form>
    </div>
  );
}
