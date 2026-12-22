import { Link, useLocation, useNavigate } from 'react-router-dom';
import Logo from '../components/common/Logo';
import { useAuth } from '../context/AuthContext';

export default function ApplicationSubmitted() {
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated } = useAuth();
  const email = location.state?.email;

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="flex justify-center py-6">
        <Link to="/" aria-label="phumsang.in home" className="rounded-md">
          <Logo />
        </Link>
      </header>
      <main className="flex flex-grow items-center justify-center px-margin-mobile pb-section-padding pt-6">
        <div className="w-full max-w-[520px] text-center">
          <span className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-primary text-primary-fixed ring-8 ring-primary/10">
            <span className="material-symbols-outlined text-[30px]">check</span>
          </span>
          <p className="eyebrow mb-3">Application received</p>
          <h1 className="font-display-lg-mobile text-[36px] font-bold leading-[1.08] tracking-[-0.02em] text-on-surface md:text-[48px]">
            Welcome <em className="text-primary not-italic">aboard.</em>
          </h1>
          <p className="mx-auto mt-4 max-w-md font-body-md text-[16px] leading-relaxed text-on-surface-variant">
            Thank you! Our team will contact you to verify your homestay. Once approved, we&apos;ll email
            {email ? <> <strong className="text-on-surface">{email}</strong></> : ' you'} a link to create your owner account.
          </p>

          <ol className="card mx-auto mt-8 max-w-sm space-y-3 p-5 text-left font-body-md text-[14px]">
            {[
              ['task_alt', 'Application submitted', true],
              ['support_agent', 'Our team verifies your homestay', false],
              ['mail', 'You get an email to set up your owner account', false],
            ].map(([icon, text, done]) => (
              <li key={text} className="flex items-center gap-3">
                <span className={`flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full ${done ? 'bg-secondary text-on-secondary' : 'bg-surface-container text-on-surface-variant'}`}>
                  <span className="material-symbols-outlined text-[17px]">{icon}</span>
                </span>
                <span className={done ? 'font-semibold text-on-surface' : 'text-on-surface-variant'}>{text}</span>
              </li>
            ))}
          </ol>

          <div className="mx-auto mt-8 flex max-w-sm flex-col gap-3">
            {isAuthenticated && (
              <button type="button" onClick={() => navigate('/profile')} className="btn-primary w-full py-3.5">
                Back to profile
              </button>
            )}
            <button type="button" onClick={() => navigate('/')} className="btn-ghost w-full py-3.5">
              Go to home
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
