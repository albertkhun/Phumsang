import { useEffect, useRef, useState } from 'react';
import Icon from './Icon';
import { DEFAULT_CENTER, MAP_LOAD_ERROR, createMap, toPoint } from '../../utils/maps';

const SAME = 2e-6; // values are stored to 6 decimals

// Map for placing the homestay pin (Leaflet satellite or Google, per the
// backend's G_MAP switch). Click the map or drag the pin; lat/lng come back
// through onChange as 6-decimal strings. Typing coordinates or "Use my
// current location" moves the pin too.
export default function LocationPicker({ lat, lng, onChange }) {
  const elRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const startRef = useRef(toPoint(lat, lng));
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [error, setError] = useState('');

  const point = toPoint(lat, lng);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    let api = null;
    const fail = (message) => {
      if (cancelled) return;
      setStatus('error');
      setError(message);
    };

    const start = startRef.current;
    createMap(elRef.current, {
      center: start || DEFAULT_CENTER,
      zoom: start ? 16 : 11,
      labels: true, // satellite + place names, so owners can find their spot
      interactive: 'greedy',
      signal: controller.signal,
      onError: () => fail(MAP_LOAD_ERROR),
    })
      .then((map) => {
        if (cancelled) {
          map.destroy();
          return;
        }
        api = map;
        const emit = (p) => onChangeRef.current(p.lat.toFixed(6), p.lng.toFixed(6));
        const marker = map.addMarker({
          position: start,
          draggable: true,
          title: 'Homestay location',
          onDragEnd: emit,
        });
        map.onMapClick((p) => {
          marker.setPosition(p);
          emit(p);
        });
        mapRef.current = map;
        markerRef.current = marker;
        setStatus((s) => (s === 'error' ? s : 'ready'));
      })
      .catch((err) => fail(err.message || 'Maps are not available right now.'));

    return () => {
      cancelled = true;
      controller.abort();
      api?.destroy();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  // Follow coordinates changed outside the map (typing, "current location").
  useEffect(() => {
    const map = mapRef.current;
    const marker = markerRef.current;
    if (status !== 'ready' || !map || !marker) return;
    if (!point) {
      marker.hide();
      return;
    }
    const current = marker.getPosition();
    if (current && Math.abs(current.lat - point.lat) < SAME && Math.abs(current.lng - point.lng) < SAME) return;
    marker.setPosition(point);
    map.panTo(point, map.getZoom() < 15 ? 16 : undefined);
  }, [status, point?.lat, point?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div>
      <div className="relative h-72 overflow-hidden rounded-lg border border-line bg-sand-100 sm:h-80">
        <div ref={elRef} className="h-full w-full" />
        {status === 'loading' && <div className="absolute inset-0 animate-pulse bg-sand-100" aria-hidden="true" />}
        {status === 'error' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-sand-100 p-6 text-center">
            <Icon name="map" size={28} className="text-ink-500" />
            <p className="max-w-sm text-sm text-ink-700">{error}</p>
            <p className="text-xs text-ink-500">You can still enter the latitude and longitude below.</p>
          </div>
        )}
      </div>
      {status === 'ready' && (
        <p className="mt-2 text-xs text-ink-500">
          {point ? 'Drag the pin to adjust it.' : 'Tap the map where your homestay is to drop a pin.'}
        </p>
      )}
    </div>
  );
}
