import { useNavigate } from 'react-router-dom';

export default function ApplicationSubmitted() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-margin-mobile">
      <div className="w-full max-w-md bg-surface rounded-lg shadow-card p-8 md:p-10 text-center">
        <div className="inline-flex items-center justify-center w-16 h-16 bg-primary rounded-full mb-6">
          <span className="material-symbols-outlined filled text-[32px] text-primary-fixed">
            check_circle
          </span>
        </div>
        <h1 className="font-headline-md text-headline-md text-on-surface mb-4">
          Application Submitted
        </h1>
        <p className="font-body-md text-body-md text-on-surface-variant mb-8">
          Your application has been submitted successfully. Our team will review your application
          and contact you once a decision has been made.
        </p>
        <div className="flex flex-col gap-3">
          <button
            onClick={() => navigate('/profile')}
            className="w-full bg-primary text-on-primary rounded-full px-6 py-4 font-body-md text-body-md font-semibold hover:bg-primary/90 transition-colors"
          >
            Back to Profile
          </button>
          <button
            onClick={() => navigate('/')}
            className="w-full border border-outline-variant text-on-surface rounded-full px-6 py-4 font-body-md text-body-md font-semibold hover:bg-surface-container-low transition-colors"
          >
            Go to Home
          </button>
        </div>
      </div>
    </div>
  );
}
