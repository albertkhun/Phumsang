import { useAuth } from '../../context/AuthContext';
import Logo from '../../components/common/Logo';

export default function NotAuthorized() {
  const { user, logout } = useAuth();

  return (
    <div className="mx-auto min-h-dvh max-w-sm px-5 pt-[14vh]">
      <Logo suffix="Admin" />
      <h1 className="mt-8 text-xl font-bold text-ink-900">This account can&apos;t open the admin portal</h1>
      <p className="mt-2 text-ink-700">
        {user?.email ? `${user.email} is not an admin account.` : 'You are not signed in to an admin account.'} Log out, then sign in with
        one that is.
      </p>
      <button type="button" onClick={logout} className="btn-primary mt-5">
        Log out
      </button>
    </div>
  );
}
