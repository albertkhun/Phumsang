import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Header from '../components/layout/Header';
import Footer from '../components/layout/Footer';
import BottomNav from '../components/layout/BottomNav';
import { updateProfile } from '../api/authApi';
import { getMyApplications } from '../api/partnerApplicationApi';
import { useAuth } from '../context/AuthContext';
import { formatPhone, isValidLocalPhone, sanitizeLocalPhone, toApiPhone, toLocalPhone } from '../utils/phone';
import { PORTAL_URLS } from '../utils/portals';

const OWNER_PORTAL_URL = PORTAL_URLS.owner;

export default function Profile() {
  const { user, updateUser, logout } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(toLocalPhone(user?.phone));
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
    setSaveSuccess(false);
    if (!fullName.trim()) {
      setSaveError('Full name cannot be empty.');
      return;
    }
    if (!isValidLocalPhone(phone)) {
      setSaveError('Enter a valid 10-digit mobile number.');
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      const res = await updateProfile({ fullName: fullName.trim(), phone: toApiPhone(phone) });
      updateUser({ ...user, ...res.data });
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

  const initials = (user.fullName || 'P')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');

  const label = 'mb-2 block font-body-md text-[13px] font-medium text-on-surface';
  const box =
    'flex items-center gap-2.5 rounded-md border border-outline-variant bg-surface-bright px-4 py-3 transition-shadow focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/10';
  const inputCls = 'min-w-0 flex-1 bg-transparent font-body-md text-[15px] text-on-surface outline-none focus-visible:ring-0 focus-visible:ring-offset-0';

  const activity = [
    { to: '/bookings', icon: 'luggage', title: 'My Bookings', text: 'View upcoming and past stays' },
    { to: '/favorites', icon: 'favorite', title: 'Favorites', text: 'Saved properties and experiences' },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-background text-on-background antialiased">
      <Header />

      <main className="flex-grow pb-24 pt-[72px] md:pb-0">
        <section className="mx-auto max-w-container-max px-margin-mobile pt-10 md:px-gutter md:pt-16">
          {/* Identity card */}
          <div className="relative mb-10 overflow-hidden rounded-lg bg-primary px-6 py-8 text-on-primary md:px-10 md:py-10">
            <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full border border-white/10" aria-hidden="true" />
            <div className="pointer-events-none absolute -right-4 top-10 h-40 w-40 rounded-full border border-white/10" aria-hidden="true" />
            <div className="relative flex flex-col gap-5 md:flex-row md:items-center">
              <span className="flex h-20 w-20 flex-shrink-0 items-center justify-center rounded-full bg-primary-fixed text-[30px] font-display font-bold text-on-primary-fixed ring-4 ring-white/15">
                {initials}
              </span>
              <div className="min-w-0">
                <p className="mb-1 font-label-sm text-[11px] uppercase tracking-[0.18em] text-primary-fixed">
                  {user.isApprovedOwner ? 'phumdix.in Partner' : 'Guest'}
                </p>
                <h1 className="truncate font-display-lg-mobile text-[32px] font-bold leading-tight tracking-[-0.02em] md:text-[44px]">
                  {user.fullName || 'Your Profile'}
                </h1>
                <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1.5 font-body-md text-[14px] text-on-primary/80">
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span className="material-symbols-outlined text-[17px]">mail</span>
                    <span className="truncate">{user.email}</span>
                  </span>
                  {user.phone && (
                    <span className="flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[17px]">smartphone</span>
                      {formatPhone(user.phone)}
                    </span>
                  )}
                  {user.googleLinked && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[12px] font-semibold text-on-primary">
                      <span className="material-symbols-outlined text-[14px]">account_circle</span>
                      Google account
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto grid max-w-container-max grid-cols-1 gap-8 px-margin-mobile pb-section-padding md:px-gutter lg:grid-cols-[1fr_380px]">
          {/* Account Information */}
          <div className="card h-fit p-6 md:p-8">
            <p className="mb-1 text-[14px] text-tertiary font-bold">Settings</p>
            <h2 className="mb-6 font-headline-md text-[26px] font-bold text-on-surface">Account information</h2>

            <form onSubmit={handleSave} className="space-y-5">
              <div>
                <label className={label} htmlFor="pf-name">Full name</label>
                <div className={box}>
                  <span className="material-symbols-outlined text-[20px] text-outline">person</span>
                  <input id="pf-name" type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} className={inputCls} />
                </div>
              </div>

              <div>
                <label className={label} htmlFor="pf-phone">Phone number</label>
                <div className={box}>
                  <span className="material-symbols-outlined text-[20px] text-outline">call</span>
                  <span className="border-r border-outline-variant pr-2.5 font-body-md text-[15px] font-medium text-on-surface-variant">+91</span>
                  <input
                    id="pf-phone"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    value={phone}
                    onChange={(e) => setPhone(sanitizeLocalPhone(e.target.value))}
                    className={inputCls}
                  />
                </div>
                <p className="mt-1.5 font-body-md text-[12px] text-on-surface-variant">Hosts use this number to reach you about your bookings.</p>
              </div>

              <div>
                <span className={label}>Email</span>
                <div className="flex items-center gap-2.5 rounded-md border border-outline-variant/60 bg-surface-container-low px-4 py-3">
                  <span className="material-symbols-outlined text-[20px] text-outline">mail</span>
                  <span className="min-w-0 flex-1 truncate font-body-md text-[15px] text-on-surface-variant">{user.email}</span>
                  <span className="material-symbols-outlined text-[18px] text-outline">lock</span>
                </div>
              </div>

              {saveError && <p className="rounded-md bg-error-container px-3 py-2 font-body-md text-[13px] text-on-error-container">{saveError}</p>}
              {saveSuccess && (
                <p className="flex items-center gap-1.5 rounded-md bg-secondary-container px-3 py-2 font-body-md text-[13px] font-medium text-on-secondary-container">
                  <span className="material-symbols-outlined text-[16px]">check_circle</span>
                  Profile updated.
                </p>
              )}

              <button type="submit" disabled={saving} className="btn-primary px-8 py-3.5">
                {saving ? 'Saving…' : 'Save changes'}
              </button>
            </form>
          </div>

          {/* Right column */}
          <div className="flex flex-col gap-6">
            <div className="card overflow-hidden">
              <p className="px-6 pb-2 pt-5 font-label-sm text-[11px] uppercase tracking-[0.16em] text-on-surface-variant">My activity</p>
              <ul className="divide-y divide-outline-variant/60">
                {activity.map((a) => (
                  <li key={a.to}>
                    <Link to={a.to} className="group flex items-center gap-4 px-6 py-4 transition-colors hover:bg-surface-container-low">
                      <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-tertiary-container text-tertiary">
                        <span className="material-symbols-outlined text-[20px]">{a.icon}</span>
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-body-md text-[15px] font-semibold text-on-surface">{a.title}</span>
                        <span className="block font-body-md text-[13px] text-on-surface-variant">{a.text}</span>
                      </span>
                      <span className="material-symbols-outlined text-outline transition-transform group-hover:translate-x-0.5">chevron_right</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {!loadingApplications && (
              <>
                {user.isApprovedOwner ? (
                  <div className="rounded-lg bg-inverse-surface p-6 text-inverse-on-surface">
                    <p className="eyebrow mb-3 text-primary-fixed">Partner</p>
                    <h2 className="mb-2 font-headline-md text-[22px] font-bold">Partner with phumdix.in</h2>
                    <p className="mb-1 font-body-md text-[14px] text-inverse-on-surface/90">You are a phumdix.in Partner.</p>
                    <p className="mb-6 font-body-md text-[14px] text-inverse-on-surface/70">Manage your homestays, bookings, availability, and earnings.</p>
                    <a href={OWNER_PORTAL_URL} className="btn bg-primary-fixed py-3 text-on-primary-fixed hover:bg-primary-fixed-dim">
                      Open Owner Portal
                      <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
                    </a>
                  </div>
                ) : pendingApplication ? (
                  <div className="card p-6">
                    <p className="eyebrow mb-3">Partner application</p>
                    <p className="mb-4 font-body-md text-[15px] text-on-surface-variant">Your application is currently under review.</p>
                    <Link
                      to="/become-partner/status"
                      className="inline-flex items-center gap-1.5 rounded-full bg-tertiary-container px-3.5 py-1.5 font-body-md text-[13px] font-semibold text-on-tertiary-container transition-colors hover:bg-tertiary-fixed-dim"
                    >
                      <span className="material-symbols-outlined text-[16px]">schedule</span>
                      Status: Pending
                    </Link>
                  </div>
                ) : (
                  <div className="card p-6">
                    <p className="eyebrow mb-3">Not a partner yet?</p>
                    <h2 className="mb-2 font-headline-md text-[22px] font-bold text-on-surface">Partner with phumdix.in</h2>
                    <p className="mb-6 font-body-md text-[14px] text-on-surface-variant">List your floating homestay on phumdix.in and start welcoming guests.</p>
                    <Link to="/become-partner" className="btn-accent w-full py-3">
                      Apply to become a partner
                    </Link>
                  </div>
                )}
              </>
            )}

            <button
              type="button"
              onClick={handleLogout}
              className="btn w-full border border-outline-variant bg-transparent py-3.5 text-error hover:border-error/40 hover:bg-error-container/40"
            >
              <span className="material-symbols-outlined text-[18px]">logout</span>
              Log out
            </button>

            <p className="text-center font-body-md text-[12px] text-on-surface-variant md:hidden">
              <Link to="/terms" className="underline hover:text-primary">Terms of Service</Link>
              {' · '}
              <Link to="/privacy" className="underline hover:text-primary">Privacy Policy</Link>
            </p>
          </div>
        </section>
      </main>

      <Footer />
      <div className="h-16 md:hidden" />
      <BottomNav />
    </div>
  );
}
