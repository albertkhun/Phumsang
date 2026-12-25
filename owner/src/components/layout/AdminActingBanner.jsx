import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import Icon from '../common/Icon';

// Shown while a Phumsang admin is managing this portal for the owner
// (opened with "Manage portal" in the admin panel).
export default function AdminActingBanner() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  if (!user?.actingAdmin) return null;

  const exit = () => {
    logout();
    window.close();
    // Still here if the browser didn't let the tab close.
    navigate('/login', { replace: true });
  };

  return (
    <div className="flex items-center gap-3 bg-amber-100 px-4 py-2 text-sm text-amber-900 md:px-8">
      <Icon name="visibility" className="shrink-0" />
      <p className="min-w-0 flex-1">
        Managing <span className="font-semibold">{user.fullName}</span>&apos;s portal as Phumsang admin
        {user.actingAdmin.fullName ? ` (${user.actingAdmin.fullName})` : ''}.
      </p>
      <button type="button" onClick={exit} className="inline-flex shrink-0 items-center gap-1 font-semibold hover:underline">
        <Icon name="logout" />
        Exit
      </button>
    </div>
  );
}
