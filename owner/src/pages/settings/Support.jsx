import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

// Kept intentionally simple per spec: direct contact channels only, no
// ticketing/case-management system. Contact details are configurable via
// env vars rather than hardcoded, and are omitted gracefully if not set.
export default function Support() {
  const { user } = useAuth();

  const supportPhone = import.meta.env.VITE_SUPPORT_PHONE;
  const supportEmail = import.meta.env.VITE_SUPPORT_EMAIL;
  const guestSiteUrl = import.meta.env.VITE_GUEST_SITE_URL || 'http://localhost:5173';

  const prefilledSubject = encodeURIComponent(
    `Owner support request${user?.fullName ? ` - ${user.fullName}` : ''}`
  );

  return (
    <div className="px-4 py-6 pb-24 md:px-10 md:py-8 md:pb-8">
      <Link to="/settings" className="text-sm font-medium text-lake-700 hover:underline">
        &larr; Back to Settings
      </Link>

      <h1 className="mt-2 font-display text-2xl font-bold text-ink-900 md:text-3xl">Help & Support</h1>
      <p className="mt-1 text-sm text-ink-500 md:text-base">
        Need help with your listing, a booking, or your account? Reach out and the PhumdhiX team will get back to you.
      </p>

      <div className="mt-6 flex flex-col gap-3 max-w-md">
        {supportPhone && (
          <a href={`tel:${supportPhone}`} className="card flex items-center gap-3 p-4 transition hover:shadow-md">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-lake-50 text-lake-700">
              <PhoneIcon className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-semibold text-ink-900">Call Support</p>
              <p className="text-xs text-ink-500">{supportPhone}</p>
            </div>
          </a>
        )}

        {supportEmail && (
          <a
            href={`mailto:${supportEmail}?subject=${prefilledSubject}`}
            className="card flex items-center gap-3 p-4 transition hover:shadow-md"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-lake-50 text-lake-700">
              <MailIcon className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-semibold text-ink-900">Email Support</p>
              <p className="text-xs text-ink-500">{supportEmail}</p>
            </div>
          </a>
        )}

        {!supportPhone && !supportEmail && (
          <div className="card p-4">
            <p className="text-sm text-ink-700">
              For help with your homestay listing, bookings, or your account, please use the Contact Us page
              on the PhumdhiX website.
            </p>
            <a
              href={guestSiteUrl}
              className="btn-secondary mt-4 inline-flex items-center justify-center"
            >
              Go to PhumdhiX
            </a>
          </div>
        )}
      </div>
    </div>
  );
}

function PhoneIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" {...props}>
      <path
        d="M5 4h3l2 5-2.5 1.5a11 11 0 0 0 5 5L14 13l5 2v3a2 2 0 0 1-2 2A15 15 0 0 1 3 6a2 2 0 0 1 2-2Z"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
function MailIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" {...props}>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m4 6.5 8 6 8-6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
