import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import Logo from '../components/common/Logo';
import { sendOtp, verifyOtp } from '../api/authApi';
import { useAuth } from '../context/AuthContext';
import { toApiPhone } from '../utils/phone';

const RESEND_SECONDS = 30;

export default function OtpVerification() {
  const location = useLocation();
  const navigate = useNavigate();
  const { login } = useAuth();

  const phone = location.state?.phone;
  const fromPath = location.state?.from?.pathname;

  const [digits, setDigits] = useState(['', '', '', '', '', '']);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(RESEND_SECONDS);
  const [devOtp, setDevOtp] = useState(location.state?.devOtp || null);
  const inputRefs = useRef([]);

  useEffect(() => {
    if (!phone) {
      navigate('/login', { replace: true });
    }
  }, [phone, navigate]);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft]);

  if (!phone) return null;

  const handleDigitChange = (index, value) => {
    const clean = value.replace(/\D/g, '').slice(-1);
    const next = [...digits];
    next[index] = clean;
    setDigits(next);
    if (clean && index < 5) inputRefs.current[index + 1]?.focus();
  };

  const handleKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleResend = async () => {
    setError('');
    try {
      const res = await sendOtp(toApiPhone(phone));
      setDevOtp(res.data?.devOtp || null);
      setSecondsLeft(RESEND_SECONDS);
      setDigits(['', '', '', '', '', '']);
      inputRefs.current[0]?.focus();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleVerify = async (e) => {
    e.preventDefault();
    const code = digits.join('');
    if (code.length < 4) {
      setError('Enter the OTP you received.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const res = await verifyOtp(toApiPhone(phone), code);
      login(res.data.token, res.data.user);
      if (res.data.isNewUser) {
        navigate('/create-account', { state: { from: location.state?.from } });
      } else {
        navigate(fromPath || '/', { replace: true });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <header className="w-full flex justify-between items-center px-margin-mobile md:px-gutter py-4 max-w-container-max mx-auto">
        <Link to="/" aria-label="PhumdhiX home">
          <Logo />
        </Link>
        <Link to="/login" className="flex items-center gap-1 font-body-md text-body-md text-on-surface">
          <span className="material-symbols-outlined text-[18px]">login</span>
          Login
        </Link>
      </header>

      <main className="flex-grow flex items-center justify-center px-margin-mobile">
        <div className="w-full max-w-md bg-surface rounded-lg shadow-card p-8 md:p-10">
          <button
            onClick={() => navigate('/login')}
            className="flex items-center gap-2 font-label-sm text-label-sm text-on-surface uppercase mb-6 hover:text-primary transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]">arrow_back</span>
            Back to Login
          </button>

          <h1 className="font-display-lg-mobile text-display-lg-mobile text-on-surface mb-3">
            Verify your phone number
          </h1>
          <p className="font-body-md text-body-md text-on-surface-variant mb-1">
            We've sent a 6-digit code to
          </p>
          <p className="font-body-md text-body-md text-on-surface font-semibold mb-6">
            {toApiPhone(phone)}
          </p>

          <form onSubmit={handleVerify}>
            <div className="flex gap-2 mb-4">
              {digits.map((d, i) => (
                <input
                  key={i}
                  ref={(el) => (inputRefs.current[i] = el)}
                  type="text"
                  inputMode="numeric"
                  maxLength={1}
                  value={d}
                  onChange={(e) => handleDigitChange(i, e.target.value)}
                  onKeyDown={(e) => handleKeyDown(i, e)}
                  className="h-12 sm:h-14 flex-1 min-w-0 text-center font-headline-md text-[20px] font-semibold bg-surface-container-low rounded-md border border-outline-variant/40 outline-none focus:border-primary focus:ring-2 focus:ring-primary/30 transition-colors"
                />
              ))}
            </div>

            {devOtp && (
              <p className="font-label-sm text-label-sm text-primary mb-2">Dev mode: use OTP {devOtp}</p>
            )}

            <div className="flex items-center gap-1 mb-6 font-body-md text-body-md">
              <span className="text-on-surface-variant">Didn't receive the code?</span>
              {secondsLeft > 0 ? (
                <span className="text-on-surface-variant">Resend in {secondsLeft}s</span>
              ) : (
                <button
                  type="button"
                  onClick={handleResend}
                  className="text-primary font-semibold hover:text-primary/80 transition-colors"
                >
                  Resend
                </button>
              )}
            </div>

            {error && <p className="font-body-md text-body-md text-error mb-4">{error}</p>}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-primary text-on-primary rounded-full px-8 py-4 font-body-md text-body-md font-semibold flex items-center justify-center gap-2 hover:bg-primary/90 transition-colors disabled:opacity-50"
            >
              {loading ? 'Verifying…' : 'Verify & Continue'}
              {!loading && <span className="material-symbols-outlined text-[18px]">arrow_forward</span>}
            </button>
          </form>
        </div>
      </main>

      <footer className="w-full px-gutter py-8 flex flex-col md:flex-row justify-between items-center max-w-container-max mx-auto text-center gap-4">
        <Logo className="h-6" />
        <p className="font-body-md text-body-md text-on-surface-variant">
          © {new Date().getFullYear()} PhumdhiX. All rights reserved.
        </p>
        <div className="flex flex-wrap justify-center gap-4">
          <a href="#" className="font-body-md text-body-md text-on-surface-variant hover:text-primary underline">
            Privacy Policy
          </a>
          <a href="#" className="font-body-md text-body-md text-on-surface-variant hover:text-primary underline">
            Terms of Service
          </a>
        </div>
      </footer>
    </div>
  );
}
