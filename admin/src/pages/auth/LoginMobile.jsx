import useLoginFlow from './useLoginFlow';
import LoginForm from './LoginForm';
import Logo from '../../components/common/Logo';

export default function LoginMobile() {
  const flow = useLoginFlow();

  return (
    <div className="flex min-h-dvh flex-col bg-sand-50 px-6 pb-8 pt-[calc(env(safe-area-inset-top)+16px)]">
      <Logo suffix="Admin" />
      <div className="flex flex-1 flex-col justify-center py-12">
        <h1 className="text-[28px] font-semibold leading-tight text-ink-900">Admin sign in</h1>
        <p className="mt-2 text-sm text-ink-700">Admin accounts only</p>

        <div className="mt-8">
          <LoginForm flow={flow} />
        </div>
      </div>
    </div>
  );
}
