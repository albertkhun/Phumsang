import useLoginFlow from './useLoginFlow';
import LoginForm from './LoginForm';
import Logo from '../../components/common/Logo';

export default function LoginDesktop() {
  const flow = useLoginFlow();

  return (
    <div className="flex min-h-screen flex-col bg-sand-50">
      <header className="flex h-16 items-center px-8">
        <Logo suffix="Owner" />
      </header>

      <main className="mx-auto grid w-full max-w-5xl flex-1 grid-cols-2 items-center gap-16 px-8 pb-16">
        <div className="max-w-md">
          <h1 className="text-[40px] font-medium leading-[1.1] tracking-[-0.02em] text-ink-900">
            Manage your homestay's slots, bookings and guests
          </h1>
          <p className="mt-4 text-base leading-7 text-ink-700">
            Sign in with the Google account or email you use on PhumdhiX. Your owner partner application must be approved
            first.
          </p>
        </div>

        <div className="card w-full max-w-sm justify-self-end p-8">
          <h2 className="text-lg font-medium text-ink-900">Sign in</h2>
          <div className="mt-6">
            <LoginForm flow={flow} />
          </div>
        </div>
      </main>
    </div>
  );
}
