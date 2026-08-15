import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Header from '../components/layout/Header';
import Footer from '../components/layout/Footer';
import BottomNav from '../components/layout/BottomNav';
import { updateProfile } from '../api/authApi';
import { getMyApplications } from '../api/partnerApplicationApi';
import { useAuth } from '../context/AuthContext';

const OWNER_PORTAL_URL = import.meta.env.VITE_OWNER_APP_URL || 'http://localhost:5001';

export default function Profile() {
  const { user, updateUser, logout } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const [pendingApplication, setPendingApplication] = useState(null);
  const [loadingApplications, setLoadingApplications] = useState(true);

  useEffect(() => {
    if (user?.isApprovedOwner) {
      setLoadingApplications(false);
      return;
    }
    getMyApplications()
      .then((res) => {
        const pending = res.data.find((a) => a.status === 'pending');
        setPendingApplication(pending || null);
      })
      .catch(() => {})
      .finally(() => setLoadingApplications(false));
  }, [user]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSaveError(null);
    setSaveSuccess(false);
    try {
      const res = await updateProfile(fullName.trim());
      updateUser(res.data);
      setSaveSuccess(true);
    } catch (err) {
      setSaveError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  if (!user) return null;

  return (
    <div className="bg-background text-on-background antialiased min-h-screen flex flex-col">
      <Header />
      <main className="flex-grow pt-[88px] pb-24 md:pb-0">
        <section className="max-w-container-max mx-auto px-margin-mobile md:px-gutter pt-8">
          <h1 className="font-display-lg-mobile text-display-lg-mobile md:text-headline-md md:font-headline-md text-on-surface mb-2">
            {user.fullName || 'Your Profile'}
          </h1>
          <div className="flex items-center gap-3 mb-10">
            <span className="flex items-center gap-1 font-body-md text-body-md text-on-surface-variant">
              <span className="material-symbols-outlined text-[18px]">smartphone</span>
              {user.phone}
            </span>
            <span className="inline-flex items-center gap-1 bg-secondary-container text-on-secondary-container rounded-full px-3 py-1 font-label-sm text-label-sm">
              <span className="material-symbols-outlined text-[14px]">verified</span>
              Verified
            </span>
          </div>
        </section>

        <section className="max-w-container-max mx-auto px-margin-mobile md:px-gutter pb-section-padding grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-8">
          {/* Account Information */}
          <div className="bg-surface rounded-lg shadow-card p-6 h-fit">
            <h2 className="font-headline-md text-[20px] font-semibold text-on-surface pb-4 mb-6 border-b border-outline-variant/30">
              Account Information
            </h2>
            <form onSubmit={handleSave}>
              <label className="block font-label-sm text-label-sm text-on-surface-variant uppercase mb-2">
                Full Name
              </label>
              <div className="flex items-center gap-2 bg-surface-container-low rounded-full px-4 py-3.5 mb-6">
                <span className="material-symbols-outlined text-outline">person</span>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="flex-1 bg-transparent outline-none font-body-md text-body-md text-on-surface"
                />
              </div>

              <label className="block font-label-sm text-label-sm text-on-surface-variant uppercase mb-2">
                Phone Number
              </label>
              <div className="flex items-center gap-2 bg-surface-container-low rounded-full px-4 py-3.5 mb-2">
                <span className="material-symbols-outlined text-outline">call</span>
                <span className="flex-1 font-body-md text-body-md text-on-surface-variant">{user.phone}</span>
                <span className="material-symbols-outlined text-outline">lock</span>
              </div>
              <p className="font-label-sm text-label-sm text-on-surface-variant mb-6">
                Phone number cannot be changed directly. Contact support.
              </p>

              {saveError && <p className="font-body-md text-body-md text-error mb-4">{saveError}</p>}
              {saveSuccess && (
                <p className="font-body-md text-body-md text-primary mb-4">Profile updated.</p>
              )}

              <button
                type="submit"
                disabled={saving}
                className="bg-primary text-on-primary rounded-full px-8 py-3.5 font-body-md text-body-md font-semibold hover:bg-primary/90 transition-colors disabled:opacity-50"
              >
                {saving ? 'Saving…' : 'Save Changes'}
              </button>
            </form>
          </div>

          {/* Right column */}
          <div className="flex flex-col gap-6">
            <div className="bg-surface rounded-lg shadow-card p-6">
              <h2 className="font-headline-md text-[20px] font-semibold text-on-surface pb-4 mb-4 border-b border-outline-variant/30">
                My Activity
              </h2>
              <div className="flex flex-col gap-3">
                <Link
                  to="/bookings"
                  className="flex items-center justify-between bg-surface-container-low rounded-md px-4 py-4 hover:bg-surface-container transition-colors"
                >
                  <span className="flex items-center gap-3">
                    <span className="material-symbols-outlined text-primary">luggage</span>
                    <span>
                      <span className="block font-body-md text-body-md font-semibold text-on-surface">
                        My Bookings
                      </span>
                      <span className="block font-label-sm text-label-sm text-on-surface-variant">
                        View upcoming and past stays
                      </span>
                    </span>
                  </span>
                  <span className="material-symbols-outlined text-outline">chevron_right</span>
                </Link>
                <Link
                  to="/favorites"
                  className="flex items-center justify-between bg-surface-container-low rounded-md px-4 py-4 hover:bg-surface-container transition-colors"
                >
                  <span className="flex items-center gap-3">
                    <span className="material-symbols-outlined text-primary">favorite</span>
                    <span>
                      <span className="block font-body-md text-body-md font-semibold text-on-surface">
                        Favorites
                      </span>
                      <span className="block font-label-sm text-label-sm text-on-surface-variant">
                        Saved properties and experiences
                      </span>
                    </span>
                  </span>
                  <span className="material-symbols-outlined text-outline">chevron_right</span>
                </Link>
              </div>
            </div>

            {!loadingApplications && (
              <>
                {user.isApprovedOwner ? (
                  <div className="bg-primary rounded-lg p-6 text-on-primary">
                    <h2 className="font-headline-md text-[20px] font-semibold mb-2">
                      Partner with PhumdhiX
                    </h2>
                    <p className="font-body-md text-body-md opacity-90 mb-2">You are a PhumdhiX Partner.</p>
                    <p className="font-body-md text-body-md opacity-80 mb-6">
                      Manage your homestays, bookings, availability, and earnings.
                    </p>
                    <a
                      href={OWNER_PORTAL_URL}
                      className="inline-flex items-center gap-2 bg-surface text-on-surface rounded-full px-6 py-3 font-body-md text-body-md font-semibold hover:bg-surface-container-low transition-colors"
                    >
                      Open Owner Portal
                      <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
                    </a>
                  </div>
                ) : pendingApplication ? (
                  <div className="bg-surface rounded-lg shadow-card p-6">
                    <h2 className="font-headline-md text-[20px] font-semibold text-on-surface pb-4 mb-4 border-b border-outline-variant/30">
                      Partner Application
                    </h2>
                    <p className="font-body-md text-body-md text-on-surface-variant mb-4">
                      Your application is currently under review.
                    </p>
                    <Link
                      to="/become-partner/status"
                      className="inline-flex items-center gap-1 bg-surface-container-high text-on-surface-variant rounded-full px-4 py-2 font-label-sm text-label-sm hover:bg-surface-container transition-colors"
                    >
                      <span className="material-symbols-outlined text-[16px]">schedule</span>
                      Status: Pending
                    </Link>
                  </div>
                ) : (
                  <div className="bg-surface rounded-lg shadow-card p-6">
                    <h2 className="font-headline-md text-[20px] font-semibold text-on-surface mb-2">
                      Partner with PhumdhiX
                    </h2>
                    <p className="font-label-sm text-label-sm text-on-surface-variant uppercase mb-3">
                      Not a partner yet?
                    </p>
                    <p className="font-body-md text-body-md text-on-surface-variant mb-6">
                      List your floating homestay on PhumdhiX and start welcoming guests.
                    </p>
                    <Link
                      to="/become-partner"
                      className="block text-center bg-primary text-on-primary rounded-full px-6 py-3.5 font-body-md text-body-md font-semibold hover:bg-primary/90 transition-colors"
                    >
                      Apply to Become a Partner
                    </Link>
                  </div>
                )}
              </>
            )}

            <button
              onClick={handleLogout}
              className="border border-error text-error rounded-full px-6 py-4 font-body-md text-body-md font-semibold flex items-center justify-center gap-2 hover:bg-error-container/20 transition-colors"
            >
              <span className="material-symbols-outlined text-[18px]">logout</span>
              Logout
            </button>
          </div>
        </section>
      </main>
      <Footer />
      <div className="h-16 md:hidden" />
      <BottomNav />
    </div>
  );
}
