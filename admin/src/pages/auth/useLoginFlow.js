import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { login as loginRequest, googleLogin } from '../../api/authApi';
import { useAuth } from '../../context/AuthContext';

// Admins sign in with the email seeded by `npm run seed:admin` (password or
// "Sign in with Google" on that email). Everyone else is turned away.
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
    if (user.role === 'admin') {
      const redirectTo = location.state?.from?.pathname || '/dashboard';
      navigate(redirectTo, { replace: true });
    } else {
      navigate('/not-authorized', { replace: true });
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
