import useLoginFlow from './useLoginFlow';
import LoginForm from './LoginForm';

export default function LoginMobile() {
  const flow = useLoginFlow();

  return (
    <div className="flex min-h-screen flex-col justify-center px-6">
      <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-lake-600">
        StayLoktak Admin
      </p>
      <h1 className="font-display text-2xl leading-snug text-ink-900">Platform administration</h1>

      <div className="mt-8">
        <LoginForm flow={flow} />
      </div>
    </div>
  );
}
