import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import Logo from '../common/Logo';
import { useAuth } from '../../context/AuthContext';
import { sanitizeLocalPhone } from '../../utils/phone';
import { portalForRole, redirectToPortal } from '../../utils/portals';

// Where to go after signing in: back to the page that sent the user here
// (including its query string, e.g. a booking in progress), else home.
export const destinationFrom = (location) => {
  const from = location.state?.from;
  return from ? `${from.pathname}${from.search || ''}` : '/';
};

// Stores the session and routes on: Google sign-ups without a phone number
// go to /complete-profile first. Owners and admins are not signed in here;
// they are sent on to their own portal (returns a promise that rejects if
// that handoff fails, so the caller can show the error).
export function useFinishSignIn() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  return async ({ token, user, needsPhone }) => {
    if (portalForRole(user.role)) {
      await redirectToPortal(token);
      return;
    }
    login(token, user);
    if (needsPhone) {
      navigate('/complete-profile', { replace: true, state: { from: location.state?.from } });
    } else {
      navigate(destinationFrom(location), { replace: true });
    }
  };
}

export function AuthLayout({ headerLink, children }) {
  return (
    <div className="flex min-h-screen bg-background">
      {/* Photo panel (desktop) */}
      <aside className="relative hidden w-[44%] max-w-[640px] overflow-hidden lg:block">
        <img src="/loktak-lake-hero.webp" alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#111827]/90 via-[#111827]/35 to-[#111827]/20" />
        <div className="relative flex h-full flex-col justify-between p-10 text-white">
          <Link to="/" aria-label="phumsang.in home" className="self-start rounded-md">
            <Logo tone="light" size="xl" tagline />
          </Link>
          <div>
            <p className="text-[40px] font-display font-bold leading-[1.1] tracking-[-0.02em]">
              A quiet room
              <br />
              on <span className="text-primary-fixed">floating land.</span>
            </p>
            <p className="mt-4 max-w-sm font-body-md text-[15px] text-white/75">
              Sign in to save stays, track bookings and check in faster on Loktak Lake.
            </p>
          </div>
        </div>
      </aside>

      {/* Form */}
      <div className="flex min-h-screen flex-1 flex-col">
        <header className="flex w-full items-center justify-between px-margin-mobile py-5 md:px-10">
          <Link to="/" aria-label="phumsang.in home" className="rounded-md lg:invisible">
            <Logo />
          </Link>
          {headerLink}
        </header>

        <main className="flex flex-grow items-center justify-center px-margin-mobile pb-12 pt-4">
          <div className="w-full max-w-[420px]">{children}</div>
        </main>
      </div>
    </div>
  );
}

export function Field({ label, icon, children, hint }) {
  return (
    <div className="mb-4">
      <label className="mb-2 block font-body-md text-[13px] font-medium text-on-surface">{label}</label>
      <div className="flex items-center gap-2.5 rounded-md border border-outline-variant bg-surface-bright px-4 py-3 transition-shadow focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/10">
        {icon && <span className="material-symbols-outlined text-outline text-[20px]">{icon}</span>}
        {children}
      </div>
      {hint && <p className="mt-1.5 font-body-md text-[12px] text-on-surface-variant">{hint}</p>}
    </div>
  );
}

const inputClass = 'flex-1 min-w-0 bg-transparent outline-none focus-visible:ring-0 focus-visible:ring-offset-0 font-body-md text-[15px] text-on-surface';

export function TextInput(props) {
  return <input {...props} className={inputClass} />;
}

// 10-digit local number with a fixed +91 prefix.
export function PhoneInput({ value, onChange, autoFocus }) {
  return (
    <>
      <span className="border-r border-outline-variant pr-2.5 font-body-md text-[15px] font-medium text-on-surface-variant">+91</span>
      <input
        type="tel"
        inputMode="numeric"
        autoComplete="tel-national"
        autoFocus={autoFocus}
        value={value}
        onChange={(e) => onChange(sanitizeLocalPhone(e.target.value))}
        placeholder="98765 43210"
        className={inputClass}
      />
    </>
  );
}

export function PasswordInput({ value, onChange, autoComplete = 'current-password', placeholder = '••••••••' }) {
  const [visible, setVisible] = useState(false);
  return (
    <>
      <input
        type={visible ? 'text' : 'password'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete}
        placeholder={placeholder}
        className={inputClass}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        className="material-symbols-outlined text-outline text-[20px] hover:text-on-surface"
      >
        {visible ? 'visibility_off' : 'visibility'}
      </button>
    </>
  );
}

export function OrDivider({ label = 'or' }) {
  return (
    <div className="flex items-center gap-3 my-6">
      <span className="h-px flex-1 bg-outline-variant" />
      <span className="font-body-md text-[13px] font-semibold text-on-surface-variant">{label}</span>
      <span className="h-px flex-1 bg-outline-variant" />
    </div>
  );
}

export function SubmitButton({ loading, loadingText, children }) {
  return (
    <button
      type="submit"
      disabled={loading}
      className="btn-primary mt-2 w-full py-3.5 text-[15px]"
    >
      {loading ? loadingText : children}
      {!loading && <span className="material-symbols-outlined text-[18px]">arrow_forward</span>}
    </button>
  );
}

export const isValidEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());