import { useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import Logo from '../../components/common/Logo';
import { GUEST_SITE_URL } from '../../utils/format';

export default function NotApproved() {
  const location = useLocation();
  const { logout } = useAuth();
  const role = location.state?.role;

  return (
    <div className="flex min-h-screen flex-col bg-sand-50 px-6">
      <header className="flex h-16 items-center">
        <Logo suffix="Owner" />
      </header>
      <main className="mx-auto flex max-w-md flex-1 flex-col justify-center pb-16">
        <h1 className="text-2xl font-medium text-ink-900">Owner portal access required</h1>
        <p className="mt-3 text-sm leading-6 text-ink-700">
          {role === 'owner'
            ? 'Your partner application is still being reviewed.'
            : "This account isn't registered as a PhumdhiX owner partner yet. Apply from the PhumdhiX website to get started."}
        </p>
        <div className="mt-6 flex items-center gap-2">
          <a href={GUEST_SITE_URL} className="btn-primary">
            Back to PhumdhiX
          </a>
          <button onClick={logout} className="btn-ghost">
            Log out
          </button>
        </div>
      </main>
    </div>
  );
}
