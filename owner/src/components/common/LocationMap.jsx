import { useEffect, useRef, useState } from 'react';
import Icon from './Icon';
import { MAP_LOAD_ERROR, createMap, googleMapsUrl, toPoint } from '../../utils/maps';

// Read-only map with the homestay's pin and a link out to Google Maps.
export default function LocationMap({ lat, lng, title }) {
  const elRef = useRef(null);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');
  const point = toPoint(lat, lng);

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
      labels: true,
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
        map.addMarker({ position: point, title });
        setStatus((s) => (s === 'error' ? s : 'ready'));
      })
      .catch((err) => fail(err.message || 'Maps are not available right now.'));

    return () => {
      cancelled = true;
      controller.abort();
      api?.destroy();
    };
  }, [point?.lat, point?.lng, title]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!point) {
    return <p className="text-sm text-ink-500">No map pin yet. Edit the homestay to add one.</p>;
  }

  return (
    <div>
      <div className="relative h-64 overflow-hidden rounded-lg border border-line bg-sand-100">
        <div ref={elRef} className="h-full w-full" />
        {status === 'loading' && <div className="absolute inset-0 animate-pulse bg-sand-100" aria-hidden="true" />}
        {status === 'error' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-sand-100 p-6 text-center">
            <Icon name="map" size={28} className="text-ink-500" />
            <p className="max-w-sm text-sm text-ink-700">{error}</p>
          </div>
        )}
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-mono text-ink-500">
          {point.lat.toFixed(6)}, {point.lng.toFixed(6)}
        </span>
        <a
          href={googleMapsUrl(point)}
          target="_blank"
          rel="noreferrer"
          className="tap inline-flex items-center gap-1 font-medium text-lake-800 hover:underline"
        >
          Open in Google Maps
          <Icon name="open_in_new" size={14} />
        </a>
      </div>
    </div>
  );
}
