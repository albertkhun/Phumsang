import { useState } from 'react';

// Reuses the real PhumdhiX logo asset (copied from the Guest App's public
// folder) instead of a text wordmark. Falls back to text only if the image
// fails to load.
export default function Logo({ className = '' }) {
  const [imgFailed, setImgFailed] = useState(false);

  if (imgFailed) {
    return <span className={`font-display text-lg font-bold text-lake-800 ${className}`}>PhumdhiX</span>;
  }

  return (
    <img
      src="/logo.png"
      alt="PhumdhiX"
      className={`h-8 w-auto object-contain ${className}`}
      onError={() => setImgFailed(true)}
    />
  );
}
