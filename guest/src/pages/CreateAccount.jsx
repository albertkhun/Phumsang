import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Logo from '../components/common/Logo';
import { updateProfile } from '../api/authApi';
import { useAuth } from '../context/AuthContext';

export default function CreateAccount() {
  const navigate = useNavigate();
  const location = useLocation();
  const { updateUser } = useAuth();

  const [fullName, setFullName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const fromPath = location.state?.from?.pathname;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!fullName.trim()) {
      setError('Please enter your full name.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const res = await updateProfile(fullName.trim());
      updateUser(res.data);
      navigate(fromPath || '/', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-margin-mobile">
      <div className="w-full max-w-md text-center">
        <div className="mb-8 flex justify-center">
          <Logo />
        </div>

        <div className="bg-surface rounded-lg shadow-card p-8 md:p-10">
          <h1 className="font-display-lg-mobile text-display-lg-mobile text-on-surface mb-3">
            Complete your profile
          </h1>
          <p className="font-body-md text-body-md text-on-surface-variant mb-8">
            Just one more step to start booking your floating stay.
          </p>

          <form onSubmit={handleSubmit} className="text-left">
            <label className="block font-label-sm text-label-sm text-on-surface uppercase mb-2">
              Full Name
            </label>
            <div className="flex items-center gap-2 bg-surface-container-low rounded-md px-4 py-3.5 mb-4">
              <span className="material-symbols-outlined text-outline">person</span>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Jane Doe"
                className="flex-1 bg-transparent outline-none font-body-md text-body-md text-on-surface"
              />
            </div>

            {error && <p className="font-body-md text-body-md text-error mb-4">{error}</p>}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-primary text-on-primary rounded-full px-8 py-4 font-body-md text-body-md font-semibold flex items-center justify-center gap-2 hover:bg-primary/90 transition-colors disabled:opacity-50"
            >
              {loading ? 'Saving…' : 'Create Account'}
              {!loading && <span className="material-symbols-outlined text-[18px]">arrow_forward</span>}
            </button>
          </form>
        </div>

        <p className="flex items-center justify-center gap-1 font-label-sm text-label-sm text-on-surface-variant mt-6">
          <span className="material-symbols-outlined text-[16px]">lock</span>
          Your information is secure.
        </p>
      </div>
    </div>
  );
}
