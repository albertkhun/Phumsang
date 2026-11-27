import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { login as loginRequest, googleLogin } from '../../api/authApi';
import { useAuth } from '../../context/AuthContext';

// Owners sign in with the same account they use on the guest website
// (Google or email + password). Only approved Owner Partners get in.
export default function useLoginFlow() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const finish = ({ token, user }) => {
    login(token, user);
    if (user.role === 'owner' && user.isApprovedOwner) {
      const redirectTo = location.state?.from?.pathname || '/dashboard';
      navigate(redirectTo, { replace: true });
    } else {
      navigate('/not-approved', { state: { role: user.role }, replace: true });
    }
  };

  const run = async (request) => {
    setError('');
    setLoading(true);
    try {
      const res = await request();
      finish(res.data);
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }
    run(() => loginRequest(email.trim(), password));
  };

  const handleGoogle = (credential) => run(() => googleLogin(credential));

  return { email, setEmail, password, setPassword, loading, error, handleSubmit, handleGoogle };
}
