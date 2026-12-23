import { useState } from 'react';

// Day (sunrise) / night (moonlight) choice for the homepage hero backdrop.
// The app always opens on night; the toggle switches it for the current visit.

export default function useHeroMode() {
  return useState('night');
}
