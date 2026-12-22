// Google Maps behind the shared map API (see ./index.js). Used when the
// backend sets G_MAP=on and has GOOGLE_MAPS_API_KEY. In Google Cloud the key
// needs "Maps JavaScript API" enabled and must allow this portal's origin.

// Advanced markers need a map ID. DEMO_MAP_ID works everywhere; set
// VITE_GOOGLE_MAP_ID to your own map ID (Google Cloud → Map management).
const MAP_ID = import.meta.env.VITE_GOOGLE_MAP_ID || 'DEMO_MAP_ID';

const logSetupHint = () => {
  // eslint-disable-next-line no-console
  console.warn('[maps] Google refused to load the map. In Google Cloud check: billing is linked to the project, "Maps JavaScript API" is enabled, and the key\'s website restrictions allow this origin.');
};

// Google swaps the map for its own grey error box on key/billing problems,
// and gm_authFailure does not fire for all of them (not for billing).
const ERROR_SELECTOR = '.gm-err-container, .gm-err-message, a[href*="maps-no-account"]';

const watchMapError = (el, onError) => {
  let done = false;
  const check = () => {
    if (done || !el.querySelector(ERROR_SELECTOR)) return;
    done = true;
    observer.disconnect();
    logSetupHint();
    onError();
  };
  const observer = new MutationObserver(check);
  observer.observe(el, { childList: true, subtree: true });
  check();
  return () => observer.disconnect();
};

let mapsPromise = null;
let authFailed = false;
const authListeners = new Set();

// Google calls this global when the key is invalid or not allowed here.
if (typeof window !== 'undefined') {
  window.gm_authFailure = () => {
    authFailed = true;
    logSetupHint();
    authListeners.forEach((fn) => fn());
  };
}

const onAuthFailure = (fn) => {
  if (authFailed) fn();
  authListeners.add(fn);
  return () => authListeners.delete(fn);
};

const injectScript = (key) =>
  new Promise((resolve, reject) => {
    const callback = '__phumsangMapsReady';
    window[callback] = () => {
      delete window[callback];
      resolve(window.google.maps);
    };
    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&v=weekly&loading=async&callback=${callback}`;
    script.async = true;
    script.onerror = () => reject(new Error('Could not load Google Maps. Check your connection.'));
    document.head.appendChild(script);
  });

const loadGoogleMaps = (key) => {
  if (!mapsPromise) {
    mapsPromise = (window.google?.maps?.importLibrary ? Promise.resolve(window.google.maps) : injectScript(key)).catch(
      (err) => {
        mapsPromise = null;
        throw err;
      }
    );
  }
  return mapsPromise;
};

// Reads a google.maps.LatLng or a LatLngLiteral.
const readLatLng = (p) =>
  typeof p.lat === 'function' ? { lat: p.lat(), lng: p.lng() } : { lat: Number(p.lat), lng: Number(p.lng) };

export const createGoogleMap = async (el, options = {}, key) => {
  if (authFailed) throw new Error('The map could not load right now.');
  const {
    center,
    zoom = 12,
    minZoom,
    maxZoom,
    maxBounds,
    strictBounds = false,
    labels = false,
    interactive = 'greedy',
    controls = true,
    onError,
    signal,
  } = options;

  const maps = await loadGoogleMaps(key);
  const [{ Map }, { AdvancedMarkerElement }] = await Promise.all([
    maps.importLibrary('maps'),
    maps.importLibrary('marker'),
  ]);
  if (signal?.aborted) throw Object.assign(new Error('Map creation was cancelled.'), { name: 'AbortError' });

  const map = new Map(el, {
    center,
    zoom,
    minZoom,
    maxZoom,
    mapId: MAP_ID,
    // Satellite shows the phumdis on the lake; hybrid adds place names.
    mapTypeId: labels ? 'hybrid' : 'satellite',
    disableDefaultUI: true,
    zoomControl: controls,
    clickableIcons: false,
    gestureHandling: interactive === 'cooperative' ? 'cooperative' : 'greedy',
    // strictBounds also stops zooming out past the area.
    restriction: maxBounds ? { latLngBounds: maxBounds, strictBounds } : undefined,
  });

  const fail = () => onError?.();
  const offAuth = onAuthFailure(fail);
  const offWatch = watchMapError(el, fail);
  const listeners = [];

  const addMarker = ({ position, element, title, draggable = false, onClick, onDragEnd, zIndex = 0 }) => {
    const marker = new AdvancedMarkerElement({
      map: position ? map : null,
      position: position || null,
      content: element || null,
      title: title || '',
      gmpDraggable: draggable,
      zIndex,
    });
    if (onClick) listeners.push(marker.addListener('click', () => onClick()));
    if (onDragEnd) listeners.push(marker.addListener('dragend', () => onDragEnd(readLatLng(marker.position))));
    return {
      setPosition: (p) => {
        marker.position = p;
        marker.map = map;
      },
      getPosition: () => (marker.map && marker.position ? readLatLng(marker.position) : null),
      show: () => {
        marker.map = map;
      },
      hide: () => {
        marker.map = null;
      },
      setZIndex: (z) => {
        marker.zIndex = z;
      },
      remove: () => {
        marker.map = null;
      },
    };
  };

  return {
    provider: 'google',
    addMarker,
    onMapClick: (fn) => {
      const listener = map.addListener('click', (e) => e.latLng && fn(readLatLng(e.latLng)));
      return () => listener.remove();
    },
    panTo: (p, z) => {
      map.panTo(p);
      if (z !== undefined) map.setZoom(z);
    },
    centerOn: (p, { zoom, offsetX = 0, offsetY = 0 } = {}) => {
      if (zoom !== undefined) map.setZoom(zoom);
      map.panTo(p);
      if (offsetX || offsetY) map.panBy(offsetX, offsetY);
    },
    setZoom: (z) => map.setZoom(z),
    getZoom: () => map.getZoom(),
    zoomIn: () => map.setZoom(map.getZoom() + 1),
    zoomOut: () => map.setZoom(map.getZoom() - 1),
    fitBounds: (points, padding = 48, max = 16) => {
      if (!points.length) return;
      if (points.length === 1) {
        map.setCenter(points[0]);
        map.setZoom(max);
        return;
      }
      const bounds = new maps.LatLngBounds();
      points.forEach((p) => bounds.extend(p));
      map.fitBounds(bounds, padding);
      maps.event.addListenerOnce(map, 'idle', () => {
        if (map.getZoom() > max) map.setZoom(max);
      });
    },
    setMaxBounds: (b) => map.setOptions({ restriction: b ? { latLngBounds: b, strictBounds } : null }),
    destroy: () => {
      offAuth();
      offWatch();
      listeners.forEach((l) => l.remove());
      maps.event.clearInstanceListeners(map);
    },
  };
};
