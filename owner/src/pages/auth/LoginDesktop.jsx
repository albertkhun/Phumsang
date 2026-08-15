import useLoginFlow from './useLoginFlow';
import PhoneInput from '../../components/common/PhoneInput';

export default function LoginDesktop() {
  const {
    step,
    phone,
    setPhone,
    otp,
    setOtp,
    loading,
    error,
    devOtpHint,
    handleSendOtp,
    handleVerifyOtp,
    goBackToPhone,
  } = useLoginFlow();

  return (
    <div className="mx-auto flex min-h-screen max-w-6xl items-center justify-center gap-16 px-8">
      <div className="max-w-sm">
        <p className="mb-2 text-sm font-semibold uppercase tracking-wide text-lake-600">
          PhumdhiX Owner Portal
        </p>
        <h1 className="font-display text-4xl leading-tight text-ink-900">
          Manage your homestay, calendar, and bookings.
        </h1>
        <p className="mt-4 text-ink-500">
          Log in with the phone number linked to your approved Owner Partner account.
        </p>
      </div>

      <div className="card w-full max-w-sm p-8">
        {step === 'phone' ? (
          <form onSubmit={handleSendOtp} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-ink-700">
                Phone number
              </label>
              <PhoneInput value={phone} onChange={setPhone} />
            </div>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <button type="submit" disabled={loading} className="btn-primary w-full">
              {loading ? 'Sending OTP...' : 'Send OTP'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-ink-700">
                Enter OTP sent to +91 {phone}
              </label>
              <input
                className="input tracking-[0.3em]"
                type="text"
                inputMode="numeric"
                maxLength={6}
                placeholder="123456"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
              />
              {devOtpHint && (
                <p className="mt-1.5 text-xs text-lake-600">
                  Dev mode: use OTP <strong>{devOtpHint}</strong>
                </p>
              )}
            </div>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <button type="submit" disabled={loading} className="btn-primary w-full">
              {loading ? 'Verifying...' : 'Verify & Continue'}
            </button>
            <button
              type="button"
              onClick={goBackToPhone}
              className="w-full text-center text-sm text-ink-500 hover:text-ink-700"
            >
              Change phone number
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
