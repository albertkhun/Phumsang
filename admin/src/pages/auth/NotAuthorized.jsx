import { useAuth } from '../../context/AuthContext';
import Logo from '../../components/common/Logo';
import Icon from '../../components/common/Icon';

export default function NotAuthorized() {
  const { user, logout } = useAuth();

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-sand-50 px-6 text-center">
      <Logo suffix="Admin" />
      <span className="mt-10 flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
        <Icon name="lock" size={24} />
      </span>
      <h1 className="mt-4 text-2xl font-semibold text-ink-900">Admin access required</h1>
      <p className="mt-2 max-w-sm text-sm text-ink-500">
        {user?.email ? `${user.email} is not an admin account.` : 'This account is not an admin account.'} Sign in with an
        admin account to continue.
      </p>
      <button onClick={logout} className="btn-primary mt-6">
        <Icon name="logout" />
        Log out
      </button>
    </div>
  );
}
