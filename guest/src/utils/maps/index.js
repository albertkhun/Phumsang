import { getPublicConfig } from '../../api/configApi';

// One map API for every map in the app, backed by Leaflet (satellite tiles,
// no key) or Google Maps. The backend picks which through /api/config
// (`mapProvider`, set by G_MAP=on|off in the backend env), so switching needs
// no frontend rebuild. Only the chosen provider's code is downloaded.
//
// createMap(el, options) resolves to:
//   addMarker({ position, element?, title?, draggable?, onClick?, onDragEnd?, zIndex? })
//     → { setPosition, getPosition, show, hide, setZIndex, remove }
//     `element` is a DOM node anchored at its bottom-centre; without one the
//     provider's default pin is used.
//   onMapClick(fn) → off, panTo(point, zoom?), centerOn(point, { zoom, offsetX, offsetY }), setZoom, getZoom, zoomIn, zoomOut,
//   fitBounds(points, padding?, maxZoom?), setMaxBounds(bounds), destroy()
//
// options: center, zoom, minZoom, maxZoom, maxBounds { south, west, north, east },
//   strictBounds (no panning or zooming out past maxBounds), labels (place-name overlay), interactive ('greedy' | 'cooperative'),
//   controls (built-in zoom buttons, default true), onError (load/auth failure
//   after the map was created), signal (AbortSignal: once aborted no map is
//   created and the promise rejects, so a React effect cleanup can call
//   controller.abort() and StrictMode never leaves two maps on one element).

// Loktak Lake, used when there is no pin yet.
export const DEFAULT_CENTER = { lat: 24.55, lng: 93.8 };

export const MAP_LOAD_ERROR = 'The map could not load right now.';

let providerPromise = null;

export const getMapProvider = () => {
  if (!providerPromise) {
    providerPromise = getPublicConfig()
      .then((res) => {
        const config = res.data || {};
        return config.mapProvider === 'google' && config.googleMapsApiKey
          ? { name: 'google', key: config.googleMapsApiKey }
          : { name: 'leaflet' };
      })
      .catch(() => {
        // Config unreachable: Leaflet needs no key, so it still works. Retry
        // the config on the next map.
        providerPromise = null;
        return { name: 'leaflet' };
      });
  }
  return providerPromise;
};

const abortError = () => Object.assign(new Error('Map creation was cancelled.'), { name: 'AbortError' });

export const createMap = async (el, options = {}) => {
  const { signal } = options;
  const provider = await getMapProvider();
  if (provider.name === 'google') {
    const { createGoogleMap } = await import('./googleAdapter');
    if (signal?.aborted) throw abortError();
    return createGoogleMap(el, options, provider.key);
  }
  const { createLeafletMap } = await import('./leafletAdapter');
  if (signal?.aborted) throw abortError();
  return createLeafletMap(el, options);
};

// A valid { lat, lng } from form strings or numbers, or null.
export const toPoint = (lat, lng) => {
  if (lat === '' || lat === null || lat === undefined || lng === '' || lng === null || lng === undefined) return null;
  const point = { lat: Number(lat), lng: Number(lng) };
  if (!Number.isFinite(point.lat) || !Number.isFinite(point.lng)) return null;
  if (Math.abs(point.lat) > 90 || Math.abs(point.lng) > 180) return null;
  return point;
};

export const inBounds = (p, b) => !!p && !!b && p.lat >= b.south && p.lat <= b.north && p.lng >= b.west && p.lng <= b.east;

export const googleMapsUrl = ({ lat, lng }) => `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
