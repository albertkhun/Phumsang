import { useEffect, useState } from 'react';

const MOBILE_BREAKPOINT = 768; // px - below this, render the dedicated mobile layout

const getIsMobile = () =>
  typeof window !== 'undefined' && window.innerWidth < MOBILE_BREAKPOINT;

// Central source of truth for "which layout should render". Pages import
// this and pick between their Desktop/Mobile components - never resize one
// layout with Tailwind breakpoints, per project spec.
export default function useIsMobile() {
  const [isMobile, setIsMobile] = useState(getIsMobile);

  useEffect(() => {
    let frame = null;
    const handleResize = () => {
      // Debounce via rAF to avoid thrashing state on drag-resize.
      if (frame) cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setIsMobile(getIsMobile()));
    };
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return isMobile;
}
