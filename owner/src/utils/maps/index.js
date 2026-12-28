// One map API for every map in the app: Mapbox (satellite with place names)
// when VITE_MAPBOX_TOKEN is set, else Leaflet with Esri satellite tiles, which
// needs no key. Leaflet also takes over when Mapbox cannot start (refused
// token, no WebGL, no connection to Mapbox). Only the code of the provider in
// use is downloaded.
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
//   strictBounds (no panning or zooming out past maxBounds), labels (place names; Mapbox always shows them), interactive ('greedy' | 'cooperative'),
//   controls (built-in zoom buttons, default true), onError (load/auth failure
//   after the map was created), signal (AbortSignal: once aborted no map is
//   created and the promise rejects, so a React effect cleanup can call
//   controller.abort() and StrictMode never leaves two maps on one element).

// Loktak Lake, used when there is no pin yet.
export const DEFAULT_CENTER = { lat: 24.55, lng: 93.8 };

export const MAP_LOAD_ERROR = 'The map could not load right now.';

// Public Mapbox token. A secret one (sk.…) must never reach the browser, so
// anything that isn't a pk. token is ignored.
const envToken = String(import.meta.env.VITE_MAPBOX_TOKEN || '').trim();
const MAPBOX_TOKEN = envToken.startsWith('pk.') ? envToken : '';

let mapboxUnavailable = false; // set when retrying on this visit is pointless

const abortError = () => Object.assign(new Error('Map creation was cancelled.'), { name: 'AbortError' });

export const createMap = async (el, options = {}) => {
  const { signal } = options;
  if (MAPBOX_TOKEN && !mapboxUnavailable) {
    try {
      const { createMapboxMap } = await import('./mapboxAdapter');
      if (signal?.aborted) throw abortError();
      return await createMapboxMap(el, options, MAPBOX_TOKEN);
    } catch (err) {
      if (signal?.aborted || err.name === 'AbortError') throw abortError();
      if (err.permanent) mapboxUnavailable = true;
      // eslint-disable-next-line no-console
      console.warn(`[maps] ${err.message} Showing the backup map. If this keeps happening, check VITE_MAPBOX_TOKEN and its allowed URLs in Mapbox.`);
      el.replaceChildren();
    }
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
