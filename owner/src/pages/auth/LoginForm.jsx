import GoogleSignInButton from '../../components/auth/GoogleSignInButton';
import PasswordInput from '../../components/common/PasswordInput';

export function OrDivider() {
  return (
    <div className="flex items-center gap-3">
      <span className="h-px flex-1 bg-line" />
      <span className="text-xs text-ink-500">or</span>
      <span className="h-px flex-1 bg-line" />
    </div>
  );
}

// Google + email/password sign-in, shared by the desktop and mobile layouts.
export default function LoginForm({ flow }) {
  const { email, setEmail, password, setPassword, loading, error, handleSubmit, handleGoogle } = flow;

  return (
    <div className="space-y-5">
      <GoogleSignInButton onCredential={handleGoogle} disabled={loading} />

      <OrDivider />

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
          <PasswordInput
            id="login-password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button type="submit" disabled={loading} className="btn-primary w-full">
          {loading ? 'Signing in' : 'Sign in'}
        </button>
      </form>
    </div>
  );
}
