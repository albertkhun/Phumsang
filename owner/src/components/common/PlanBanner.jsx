import { Link } from 'react-router-dom';
import Icon from './Icon';
import { useAuth } from '../../context/AuthContext';
import { fmtDate } from '../../utils/format';

const DAY = 24 * 60 * 60 * 1000;

// Dashboard reminder when Pro ends within a week or is in its grace period.
export default function PlanBanner({ className = '' }) {
  const { user } = useAuth();
  if (user?.plan !== 'pro' || !user.planEndsAt) return null;
  const msLeft = new Date(user.planEndsAt).getTime() - Date.now();
  if (msLeft > 7 * DAY) return null;
  const inGrace = msLeft <= 0;
  const days = Math.ceil(msLeft / DAY);

  return (
    <div
      className={`flex flex-col gap-3 rounded-xl border border-accent-400/40 bg-accent-50 p-4 text-sm text-accent-600 sm:flex-row sm:items-center ${className}`}
    >
      <Icon name={inGrace ? 'warning' : 'schedule'} />
      <p className="flex-1">
        {inGrace
          ? `Your Pro plan ended on ${fmtDate(user.planEndsAt)}. Renew soon — after the grace period only one homestay stays listed.`
          : `Your Pro plan ends in ${days} day${days === 1 ? '' : 's'} (${fmtDate(user.planEndsAt)}).`}
      </p>
      <Link to="/plan" className="btn-primary h-9 px-4 text-xs">
        Renew Pro
      </Link>
    </div>
  );
}
