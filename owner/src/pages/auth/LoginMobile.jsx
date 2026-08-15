import useLoginFlow from './useLoginFlow';
import PhoneInput from '../../components/common/PhoneInput';

export default function LoginMobile() {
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
    <div className="flex min-h-screen flex-col justify-center px-6">
      <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-lake-600">
        PhumdhiX Owner Portal
      </p>
      <h1 className="font-display text-2xl leading-snug text-ink-900">
        Manage your homestay on the go
      </h1>

      <div className="mt-8">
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
                className="input text-center text-lg tracking-[0.4em]"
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
              className="w-full text-center text-sm text-ink-500"
            >
              Change phone number
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
