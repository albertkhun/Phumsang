import { useEffect, useRef, useState } from 'react';
import { getPublicConfig } from '../../api/configApi';

// "Sign in with Google" via Google Identity Services. The OAuth client ID
// comes from the backend's /api/config (GOOGLE_CLIENT_ID), so it is set in
// one place. Calls onCredential(idToken) after the user picks an account.

const GIS_SRC = 'https://accounts.google.com/gsi/client';
let gisPromise = null;
let clientIdPromise = null;

const loadGis = () => {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (!gisPromise) {
    gisPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = GIS_SRC;
      script.async = true;
      script.defer = true;
      script.onload = () => resolve();
      script.onerror = () => {
        gisPromise = null;
        reject(new Error('Could not load Google sign-in. Check your connection.'));
      };
      document.head.appendChild(script);
    });
  }
  return gisPromise;
};

const getClientId = () => {
  if (!clientIdPromise) {
    clientIdPromise = getPublicConfig()
      .then((res) => res.data?.googleClientId || null)
      .catch((err) => {
        clientIdPromise = null;
        throw err;
      });
  }
  return clientIdPromise;
};

// text: 'continue_with' | 'signin_with' | 'signup_with'
export default function GoogleSignInButton({ onCredential, text = 'continue_with', disabled = false }) {
  const containerRef = useRef(null);
  const callbackRef = useRef(onCredential);
  callbackRef.current = onCredential;
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    Promise.all([getClientId(), loadGis()])
      .then(([clientId]) => {
        if (cancelled || !containerRef.current) return;
        if (!clientId) {
          setStatus('error');
          setError('Google sign-in is not available right now.');
          return;
        }
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: (response) => callbackRef.current?.(response.credential),
        });
        containerRef.current.innerHTML = '';
        const width = Math.min(400, Math.max(220, containerRef.current.offsetWidth || 320));
        window.google.accounts.id.renderButton(containerRef.current, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          shape: 'pill',
          text,
          logo_alignment: 'center',
          width,
        });
        setStatus('ready');
      })
      .catch((err) => {
        if (cancelled) return;
        setStatus('error');
        setError(err.message || 'Google sign-in is not available right now.');
      });
    return () => {
      cancelled = true;
    };
  }, [text]);

  return (
    <div className={disabled ? 'pointer-events-none opacity-50' : ''}>
      <div className="relative min-h-[44px] w-full">
        <div ref={containerRef} className="flex w-full justify-center" />
        {status === 'loading' && (
          <div className="absolute inset-0 animate-pulse rounded-full bg-surface-container-low" aria-hidden="true" />
        )}
      </div>
      {status === 'error' && (
        <p className="mt-2 rounded-md bg-surface-container-low px-3 py-2 text-center font-body-md text-[12px] text-on-surface-variant">{error}</p>
      )}
    </div>
  );
}
