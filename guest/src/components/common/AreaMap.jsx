import { useEffect, useRef, useState } from 'react';
import { MAP_LOAD_ERROR, createMap, googleMapsUrl, toPoint } from '../../utils/maps';
import { createHomestayMarker } from '../map/homestayMarker';

// Satellite map with the homestay's exact pin (Leaflet or Google, per the
// backend's G_MAP switch) and a link to directions in Google Maps.
export default function AreaMap({ location, title, className = '' }) {
  const elRef = useRef(null);
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [error, setError] = useState('');
  const point = toPoint(location?.lat, location?.lng);

  useEffect(() => {
    if (!point) return undefined;
    let cancelled = false;
    const controller = new AbortController();
    let api = null;
    const fail = (message) => {
      if (cancelled) return;
      setStatus('error');
      setError(message);
    };

    createMap(elRef.current, {
      center: point,
      zoom: 15,
      interactive: 'cooperative',
      signal: controller.signal,
      onError: () => fail(MAP_LOAD_ERROR),
    })
      .then((map) => {
        if (cancelled) {
          map.destroy();
          return;
        }
        api = map;
        const { element } = createHomestayMarker({ name: title });
        map.addMarker({ position: point, element, title });
        setStatus((s) => (s === 'error' ? s : 'ready'));
      })
      .catch((err) => fail(err.message || 'Maps are not available right now.'));

    return () => {
      cancelled = true;
      controller.abort();
      api?.destroy();
    };
  }, [point?.lat, point?.lng, title]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!point) return null;

  return (
    <div className={className}>
      <div className="relative h-64 overflow-hidden rounded-lg border border-outline-variant bg-surface-container md:h-80">
        <div ref={elRef} className="h-full w-full" />
        {status === 'loading' && <div className="absolute inset-0 animate-pulse bg-surface-container" aria-hidden="true" />}
        {status === 'error' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-surface-container p-6 text-center">
            <span className="material-symbols-outlined text-[28px] text-on-surface-variant">map</span>
            <p className="max-w-sm font-body-md text-[13px] text-on-surface-variant">{error}</p>
          </div>
        )}
      </div>
      <a
        href={googleMapsUrl(point)}
        target="_blank"
        rel="noreferrer"
        className="mt-3 inline-flex items-center gap-1.5 font-body-md text-[13px] font-medium text-primary hover:underline"
      >
        <span className="material-symbols-outlined text-[18px]">directions</span>
        Get directions in Google Maps
      </a>
    </div>
  );
}
