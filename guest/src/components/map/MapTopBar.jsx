import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { placeOf } from '../../utils/homestay';

// Floating "Explore Loktak" bar: back, title, and a search that finds a
// homestay on the map by name or place.
export default function MapTopBar({ homestays, onPick }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? homestays.filter((h) => `${h.title} ${placeOf(h)}`.toLowerCase().includes(q))
      : homestays;
    return list.slice(0, 8);
  }, [query, homestays]);

  const close = () => {
    setOpen(false);
    setQuery('');
  };

  const back = () => {
    if (open) {
      close();
      return;
    }
    // React Router keeps the history index; with no in-app history go home.
    if (window.history.state?.idx > 0) navigate(-1);
    else navigate('/');
  };

  const pick = (homestay) => {
    close();
    onPick(homestay);
  };

  return (
    <div
      className="pointer-events-none absolute inset-x-0 top-0 z-30 px-4 md:px-6"
      style={{ paddingTop: 'max(14px, env(safe-area-inset-top))' }}
    >
      <div className="pointer-events-auto mx-auto max-w-xl rounded-[28px] bg-surface-bright/95 shadow-pill backdrop-blur-xl">
        <div className="flex h-14 items-center gap-1 px-2">
          <button
            type="button"
            onClick={back}
            aria-label={open ? 'Close search' : 'Go back'}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-primary transition-colors hover:bg-surface-container"
          >
            <span className="material-symbols-outlined text-[24px]">arrow_back</span>
          </button>

          {open ? (
            <input
              ref={inputRef}
              type="text"
              enterKeyHint="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') close();
                if (e.key === 'Enter' && results[0]) pick(results[0]);
              }}
              placeholder="Find a homestay"
              aria-label="Find a homestay on the map"
              className="h-11 min-w-0 flex-1 bg-transparent px-2 font-body-md text-[16px] text-on-surface outline-none placeholder:text-on-surface-variant focus-visible:outline-none focus-visible:ring-0 focus-visible:ring-offset-0"
            />
          ) : (
            <h1 className="min-w-0 flex-1 truncate px-2 font-headline-md text-[20px] font-bold text-primary">
              Explore Loktak
            </h1>
          )}

          <button
            type="button"
            onClick={() => (open ? close() : setOpen(true))}
            aria-label={open ? 'Clear search' : 'Search homestays'}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-primary transition-colors hover:bg-surface-container"
          >
            <span className="material-symbols-outlined text-[24px]">{open ? 'close' : 'search'}</span>
          </button>
        </div>

        {open && (
          <ul className="max-h-[50dvh] overflow-y-auto border-t border-outline-variant/70 py-2" role="listbox">
            {results.length === 0 && (
              <li className="px-5 py-3 font-body-md text-[14px] text-on-surface-variant">No homestays match “{query}”.</li>
            )}
            {results.map((h) => (
              <li key={h._id}>
                <button
                  type="button"
                  onClick={() => pick(h)}
                  className="flex w-full items-center gap-3 px-5 py-2.5 text-left transition-colors hover:bg-surface-container-low"
                >
                  <span className="material-symbols-outlined filled text-[20px] text-primary">home</span>
                  <span className="min-w-0">
                    <span className="block truncate font-body-md text-[15px] font-semibold text-on-surface">{h.title}</span>
                    {placeOf(h) && (
                      <span className="block truncate font-body-md text-[12.5px] text-on-surface-variant">{placeOf(h)}</span>
                    )}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
