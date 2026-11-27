import { useState } from 'react';
import Icon from './Icon';

// Password field with an eye button that toggles visibility.
export default function PasswordInput({ className = '', ...props }) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <input {...props} type={visible ? 'text' : 'password'} className={`input pr-10 ${className}`} />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        aria-pressed={visible}
        className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-ink-500 transition-colors hover:text-ink-900"
      >
        <Icon name={visible ? 'visibility_off' : 'visibility'} />
      </button>
    </div>
  );
}
