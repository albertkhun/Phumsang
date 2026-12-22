import { useCallback, useState } from 'react';

// Day (sunrise) / night (moonlight) choice for the homepage hero backdrop.
// Defaults to day; the visitor's pick is remembered in localStorage.

const STORAGE_KEY = 'phumsang_hero_mode';

function readMode() {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === 'night' ? 'night' : 'day';
  } catch {
    return 'day';
  }
}

export default function useHeroMode() {
  const [mode, setModeState] = useState(() => (typeof window === 'undefined' ? 'day' : readMode()));

  const setMode = useCallback((next) => {
    setModeState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Storage unavailable (e.g. private mode): the choice just isn't remembered.
    }
  }, []);

  return [mode, setMode];
}
