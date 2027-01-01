import { useState } from 'react';

// Has this form been changed since it opened? Pass everything it would save.
export default function useDirty(values) {
  const now = JSON.stringify(values);
  const [start] = useState(now);
  return now !== start;
}
