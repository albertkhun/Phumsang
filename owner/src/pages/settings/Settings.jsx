import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import PageHeader from '../../components/common/PageHeader';
import Icon from '../../components/common/Icon';
import Status from '../../components/common/Status';
import { GUEST_SITE_URL, formatPhone } from '../../utils/format';

export default function Settings() {
  const { user, logout } = useAuth();

  return (
    <div className="page">
      <PageHeader title="Settings" />

      <section className="card mt-6 max-w-2xl">
        <div className="p-5 md:p-6">
          <h2 className="text-base font-medium text-ink-900">Account</h2>
          <p className="mt-1 text-sm text-ink-500">Your name and phone are managed on the Phumsang website</p>
        </div>

        <dl className="divide-y divide-line border-t border-line">
          <FieldRow label="Full name" value={user?.fullName || '—'} actionLabel="Edit" actionHref={`${GUEST_SITE_URL}/profile`} />
          <FieldRow label="Email" value={user?.email || '—'} />
          <FieldRow
            label="Phone number"
            value={user?.phone ? <span className="font-mono">{formatPhone(user.phone)}</span> : '—'}
            actionLabel="Edit"
            actionHref={`${GUEST_SITE_URL}/profile`}
          />
          <FieldRow
            label="Account type"
            value={
              <span className="flex flex-wrap items-center gap-3">
                {user?.role === 'owner' ? 'Owner partner' : user?.role || '—'}
                {user?.isApprovedOwner !== undefined && (
                  <Status tone={user.isApprovedOwner ? 'good' : 'amber'}>
                    {user.isApprovedOwner ? 'Verified' : 'Pending approval'}
                  </Status>
                )}
              </span>
            }
          />
        </dl>
      </section>

      <section className="card mt-6 max-w-2xl divide-y divide-line">
        <Link to="/support" className="flex h-14 items-center gap-3 px-5 text-sm text-ink-900 transition-colors hover:bg-sand-50 md:px-6">
          <Icon name="help" className="text-ink-500" />
          <span className="flex-1">Help and support</span>
          <Icon name="chevron_right" className="text-ink-300" />
        </Link>
        <a href={GUEST_SITE_URL} className="flex h-14 items-center gap-3 px-5 text-sm text-ink-900 transition-colors hover:bg-sand-50 md:px-6">
          <Icon name="arrow_back" className="text-ink-500" />
          <span className="flex-1">Back to Phumsang</span>
          <Icon name="open_in_new" className="text-ink-300" />
        </a>
        <button
          type="button"
          onClick={logout}
          className="flex h-14 w-full items-center gap-3 px-5 text-left text-sm text-red-700 transition-colors hover:bg-red-50 md:px-6"
        >
          <Icon name="logout" />
          Log out
        </button>
      </section>
    </div>
  );
}

function FieldRow({ label, value, actionLabel, actionHref }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-5 py-4 sm:grid-cols-[160px_minmax(0,1fr)_auto] md:px-6">
      <dt className="text-sm text-ink-500">{label}</dt>
      <dd className="col-start-1 row-start-2 min-w-0 truncate text-sm text-ink-900 sm:col-start-auto sm:row-start-auto">{value}</dd>
      {actionLabel ? (
        <a href={actionHref} className="link tap row-span-2 text-sm sm:row-span-1">
          {actionLabel}
        </a>
      ) : (
        <span className="hidden sm:block" />
      )}
    </div>
  );
}
