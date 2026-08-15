import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const guestSiteUrl = () => import.meta.env.VITE_GUEST_SITE_URL || 'http://localhost:5173';

export default function Settings() {
  const { user, logout } = useAuth();

  return (
    <div className="px-4 py-6 pb-24 md:px-10 md:py-8 md:pb-8">
      <h1 className="font-display text-2xl font-bold text-ink-900 md:text-3xl">Settings</h1>

      <div className="card mt-6 max-w-2xl p-6">
        <h2 className="font-display text-lg font-bold text-ink-900">Account Information</h2>
        <p className="mt-1 text-sm text-ink-500">Manage your personal details and preferences.</p>

        <div className="mt-5 grid grid-cols-1 gap-4 border-t border-ink-500/10 pt-5 sm:grid-cols-2">
          <FieldRow
            label="Full Name"
            value={user?.fullName || '—'}
            actionLabel="Edit"
            actionHref={`${guestSiteUrl()}/profile`}
          />
          <FieldRow
            label="Phone Number"
            value={user?.phone}
            actionLabel="Edit"
            actionHref={`${guestSiteUrl()}/profile`}
          />
          <FieldRow
            label="Account Type"
            value={user?.role === 'owner' ? 'Owner Partner' : user?.role || '—'}
            chip={
              user?.isApprovedOwner !== undefined
                ? { label: user.isApprovedOwner ? 'Verified' : 'Pending Approval', ok: user.isApprovedOwner }
                : null
            }
          />
        </div>

        <div className="mt-6 flex flex-col gap-3 border-t border-ink-500/10 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <a
            href={guestSiteUrl()}
            className="flex items-center gap-1.5 text-sm font-semibold text-ink-900 hover:text-lake-700"
          >
            &larr; Back to PhumdhiX
          </a>
          <div className="flex items-center gap-3">
            <Link to="/support" className="btn-secondary">
              Help &amp; Support
            </Link>
            <button
              onClick={logout}
              className="rounded-full bg-red-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-red-700"
            >
              Logout
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function FieldRow({ label, value, actionLabel, actionHref, chip }) {
  return (
    <div>
      <p className="mb-1.5 text-sm font-medium text-ink-900">{label}</p>
      <div className="flex items-center justify-between rounded-lg border border-ink-500/15 bg-sand-100 px-4 py-3">
        <span className="flex items-center gap-2 text-sm text-ink-900">
          {value}
          {chip && (
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                chip.ok ? 'bg-lake-50 text-lake-700' : 'bg-accent-100 text-accent-600'
              }`}
            >
              {chip.label}
            </span>
          )}
        </span>
        {actionLabel && (
          <a href={actionHref} className="text-sm font-semibold text-lake-700 hover:underline">
            {actionLabel}
          </a>
        )}
      </div>
    </div>
  );
}

