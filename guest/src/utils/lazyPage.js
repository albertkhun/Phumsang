import { lazy } from 'react';

const RELOAD_KEY = 'phumsang_chunk_reload';

// React.lazy for route pages. After a deploy, an open tab may ask for a page
// chunk that no longer exists; reload once to pick up the new build instead
// of showing a blank screen.
export default function lazyPage(load) {
  return lazy(() =>
    load()
      .then((mod) => {
        sessionStorage.removeItem(RELOAD_KEY);
        return mod;
      })
      .catch((err) => {
        if (!sessionStorage.getItem(RELOAD_KEY)) {
          sessionStorage.setItem(RELOAD_KEY, '1');
          window.location.reload();
          return new Promise(() => {});
        }
        throw err;
      })
  );
}
