import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import Logo from '../components/common/Logo';
import { sendOtp } from '../api/authApi';
import { sanitizeLocalPhone, isValidLocalPhone, toApiPhone } from '../utils/phone';

export default function LoginPhone() {
  const navigate = useNavigate();
  const location = useLocation();

  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleContinue = async (e) => {
    e.preventDefault();
    setError('');
    if (!isValidLocalPhone(phone)) {
      setError('Enter a valid 10-digit mobile number.');
      return;
    }
    setLoading(true);
    try {
      const res = await sendOtp(toApiPhone(phone));
      navigate('/verify-otp', {
        state: {
          phone,
          devOtp: res.data?.devOtp || null,
          from: location.state?.from,
        },
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen flex flex-col bg-cover bg-center"
      style={{
        backgroundImage:
          'linear-gradient(rgba(248,250,250,0.85), rgba(248,250,250,0.85)), url(/loktak-lake-hero.jpg)',
      }}
    >
      <header className="w-full flex justify-between items-center px-margin-mobile md:px-gutter py-4 max-w-container-max mx-auto">
        <Link to="/" aria-label="PhumdhiX home">
          <Logo />
        </Link>
        <span className="font-body-md text-body-md text-on-surface font-semibold border-b-2 border-primary pb-0.5">
          Login
        </span>
      </header>

      <main className="flex-grow flex items-center justify-center px-margin-mobile">
        <div className="w-full max-w-md bg-surface/90 backdrop-blur-md rounded-lg shadow-card p-8 md:p-10 text-center">
          <h1 className="font-display-lg-mobile text-display-lg-mobile text-on-surface mb-3">
            Welcome to PhumdhiX
          </h1>
          <p className="font-body-md text-body-md text-on-surface-variant mb-8">
            Sign in to book and manage your floating homestays.
          </p>

          <form onSubmit={handleContinue} className="text-left">
            <label className="block font-label-sm text-label-sm text-on-surface uppercase mb-2">
              Phone Number
            </label>
            <div className="flex items-center gap-2 mb-2">
              <span className="flex items-center gap-1 bg-surface-container-low rounded-md px-4 py-3.5 font-body-md text-body-md text-on-surface">
                +91
              </span>
              <input
                type="tel"
                inputMode="numeric"
                value={phone}
                onChange={(e) => setPhone(sanitizeLocalPhone(e.target.value))}
                placeholder="Enter your 10-digit mobile number"
                className="flex-1 bg-surface-container-low rounded-md px-4 py-3.5 font-body-md text-body-md text-on-surface outline-none focus:ring-2 focus:ring-primary/40"
              />
            </div>

            {error && <p className="font-body-md text-body-md text-error mb-2">{error}</p>}

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-4 bg-primary text-on-primary rounded-full px-8 py-4 font-body-md text-body-md font-semibold flex items-center justify-center gap-2 hover:bg-primary/90 transition-colors disabled:opacity-50"
            >
              {loading ? 'Sending…' : 'Continue'}
              {!loading && <span className="material-symbols-outlined text-[18px]">arrow_forward</span>}
            </button>

            <p className="font-label-sm text-label-sm text-on-surface-variant text-center mt-6">
              By continuing, you agree to our{' '}
              <a href="#" className="underline hover:text-primary">
                Terms of Service
              </a>{' '}
              and{' '}
              <a href="#" className="underline hover:text-primary">
                Privacy Policy
              </a>
              .
            </p>
          </form>
        </div>
      </main>
    </div>
  );
}
