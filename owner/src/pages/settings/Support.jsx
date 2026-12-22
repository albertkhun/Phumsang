import { useAuth } from '../../context/AuthContext';
import PageHeader from '../../components/common/PageHeader';
import Icon from '../../components/common/Icon';
import { GUEST_SITE_URL } from '../../utils/format';

// Kept intentionally simple per spec: direct contact channels only, no
// ticketing/case-management system. Contact details are configurable via
// env vars rather than hardcoded, and are omitted gracefully if not set.
export default function Support() {
  const { user } = useAuth();

  const supportPhone = import.meta.env.VITE_SUPPORT_PHONE;
  const supportEmail = import.meta.env.VITE_SUPPORT_EMAIL;

  const prefilledSubject = encodeURIComponent(`Owner support request${user?.fullName ? ` - ${user.fullName}` : ''}`);

  const row = 'flex h-16 items-center gap-3 px-5 transition-colors hover:bg-sand-50';

  return (
    <div className="page">
      <PageHeader
        back={{ to: '/settings', label: 'Settings' }}
        title="Help and support"
        description="Questions about your listing, a booking or your account go to the Phumsang team"
      />

      <div className="card mt-6 max-w-md divide-y divide-line overflow-hidden">
        {supportPhone && (
          <a href={`tel:${supportPhone}`} className={row}>
            <Icon name="call" className="text-ink-500" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-ink-900">Call support</p>
              <p className="font-mono text-xs text-ink-500">{supportPhone}</p>
            </div>
            <Icon name="chevron_right" className="text-ink-300" />
          </a>
        )}

        {supportEmail && (
          <a href={`mailto:${supportEmail}?subject=${prefilledSubject}`} className={row}>
            <Icon name="mail" className="text-ink-500" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-ink-900">Email support</p>
              <p className="truncate text-xs text-ink-500">{supportEmail}</p>
            </div>
            <Icon name="chevron_right" className="text-ink-300" />
          </a>
        )}

        {!supportPhone && !supportEmail && (
          <div className="p-5">
            <p className="text-sm text-ink-700">
              For help with your listing, bookings or account, use the Contact us page on the Phumsang website.
            </p>
            <a href={GUEST_SITE_URL} className="btn-secondary mt-4">
              Go to Phumsang
              <Icon name="open_in_new" />
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
