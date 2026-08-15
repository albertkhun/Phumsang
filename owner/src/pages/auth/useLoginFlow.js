import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { sendOtp, verifyOtp } from '../../api/authApi';
import { useAuth } from '../../context/AuthContext';
import { toApiPhone, sanitizeLocalPhone, isValidLocalPhone } from '../../utils/phone';

export default function useLoginFlow() {
  const [step, setStep] = useState('phone');
  const [phone, setPhoneRaw] = useState('');
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [devOtpHint, setDevOtpHint] = useState(null);

  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const setPhone = (value) => setPhoneRaw(sanitizeLocalPhone(value));

  const handleSendOtp = async (e) => {
    e.preventDefault();
    setError('');
    if (!isValidLocalPhone(phone)) {
      setError('Enter a valid 10-digit mobile number.');
      return;
    }
    setLoading(true);
    try {
      const res = await sendOtp(toApiPhone(phone));
      setDevOtpHint(res.data?.devOtp || null);
      setStep('otp');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError('');
    if (otp.trim().length < 4) {
      setError('Enter the OTP you received.');
      return;
    }
    setLoading(true);
    try {
      const res = await verifyOtp(toApiPhone(phone), otp.trim());
      login(res.data.token, res.data.user);
      if (res.data.user.role === 'owner' && res.data.user.isApprovedOwner) {
        const redirectTo = location.state?.from?.pathname || '/dashboard';
        navigate(redirectTo, { replace: true });
      } else {
        navigate('/not-approved', { state: { role: res.data.user.role }, replace: true });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return {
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
    goBackToPhone: () => setStep('phone'),
  };
}
