import { useState } from 'react';

// Drop the real PhumdhiX logo file into guest/public/logo.svg (or logo.png —
// update the src below to match). Falls back to the text wordmark until then
// or if the image fails to load.
export default function Logo({ className = '' }) {
  const [imgFailed, setImgFailed] = useState(false);

  if (imgFailed) {
    return (
      <span className={`font-headline-md font-bold text-primary ${className}`}>PhumdhiX</span>
    );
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
