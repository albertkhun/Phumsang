import useLoginFlow from './useLoginFlow';
import LoginForm from './LoginForm';
import Logo from '../../components/common/Logo';

// One layout for every screen: a card on the grey page.
export default function Login() {
  const flow = useLoginFlow();
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[26rem] flex-col px-4 pb-8 pt-[max(2.5rem,10vh)]">
      <Logo suffix="Admin" className="self-center" />
      <div className="card mt-7 px-5 py-6 md:px-7 md:py-7">
        <h1 className="text-xl font-bold text-ink-900">Sign in to the admin portal</h1>
        <p className="mt-1 text-ink-500">For Phumsang staff accounts only.</p>
        <div className="mt-6">
          <LoginForm flow={flow} />
        </div>
      </div>
    </main>
  );
}
