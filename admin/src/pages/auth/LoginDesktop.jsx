import useLoginFlow from './useLoginFlow';
import LoginForm from './LoginForm';

export default function LoginDesktop() {
  const flow = useLoginFlow();

  return (
    <div className="mx-auto flex min-h-screen max-w-5xl items-center justify-center gap-16 px-8">
      <div className="max-w-sm">
        <p className="mb-2 text-sm font-semibold uppercase tracking-wide text-lake-600">
          StayLoktak Admin
        </p>
        <h1 className="font-display text-4xl leading-tight text-ink-900">
          Platform administration
        </h1>
        <p className="mt-4 text-ink-500">Sign in with an admin-registered email.</p>
      </div>

      <div className="card w-full max-w-sm p-8">
        <LoginForm flow={flow} />
      </div>
    </div>
  );
}
