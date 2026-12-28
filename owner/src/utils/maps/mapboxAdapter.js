import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import './mapbox-overrides.css';

// Mapbox GL behind the shared map API (see ./index.js). Mapbox's terms require
// its logo and the credits to stay visible on the map. Each map created here
// counts as one billed "map load".
const STYLE_URL = 'mapbox://styles/mapbox/satellite-streets-v12'; // satellite, roads and place names
const START_TIMEOUT_MS = 12000;
const PIN_COLOR = '#d71a27';

// Mapbox zoom levels are one lower than Leaflet's for the same scale (512px
// tiles). The shared API uses Leaflet's numbers.
const toMapboxZoom = (z) => (z === undefined || z === null ? undefined : z - 1);
const fromMapboxZoom = (z) => z + 1;

const toLngLat = (p) => [p.lng, p.lat];
const fromLngLat = (ll) => ({ lat: ll.lat, lng: ll.lng });
const toBounds = (b) => [[b.west, b.south], [b.east, b.north]];

const isAuthError = (err) => err?.status === 401 || err?.status === 403;

// `permanent`: trying again on this visit would fail the same way.
const startError = (message, permanent = false) => Object.assign(new Error(message), { permanent });

// Resolves once the style has loaded. Rejects on a refused token, a network
// failure, a timeout or an abort.
const waitForStyle = (map, signal) =>
  new Promise((resolve, reject) => {
    let timer = null;
    const settle = (fn, value) => {
      clearTimeout(timer);
      map.off('style.load', onLoad);
      map.off('error', onError);
      signal?.removeEventListener('abort', onAbort);
      fn(value);
    };
    const onLoad = () => settle(resolve);
    const onError = (e) =>
      settle(reject, startError(`Mapbox could not start: ${e.error?.message || 'unknown error'}`, isAuthError(e.error)));
    const onAbort = () =>
      settle(reject, Object.assign(new Error('Map creation was cancelled.'), { name: 'AbortError' }));
    timer = setTimeout(() => settle(reject, startError('Mapbox took too long to load.')), START_TIMEOUT_MS);
    map.on('style.load', onLoad);
    map.on('error', onError);
    signal?.addEventListener('abort', onAbort);
  });

export const createMapboxMap = async (el, options = {}, token) => {
  const {
    center,
    zoom = 12,
    minZoom,
    maxZoom,
    maxBounds,
    interactive = 'greedy',
    controls = true,
    onError,
    signal,
  } = options;

  if (!mapboxgl.supported()) throw startError('This browser cannot show Mapbox maps (no WebGL).', true);
  mapboxgl.accessToken = token;

  // Mapbox's stylesheet sets `position: relative` on its container, which would
  // undo an absolutely positioned `el`, so it gets an element of its own.
  const container = document.createElement('div');
  container.style.cssText = 'width:100%;height:100%;';
  el.appendChild(container);

  const map = new mapboxgl.Map({
    container,
    style: STYLE_URL,
    projection: 'mercator',
    center: toLngLat(center),
    zoom: toMapboxZoom(zoom),
    minZoom: toMapboxZoom(minZoom),
    maxZoom: toMapboxZoom(maxZoom),
    // Also stops zooming out past the area, so strictBounds needs nothing extra.
    maxBounds: maxBounds ? toBounds(maxBounds) : undefined,
    // Small embedded maps must not trap page scrolling: two fingers to move,
    // Ctrl/⌘ + scroll to zoom.
    cooperativeGestures: interactive === 'cooperative',
    // Always flat and north-up.
    dragRotate: false,
    pitchWithRotate: false,
    touchPitch: false,
  });
  map.touchZoomRotate.disableRotation();
  map.keyboard.disableRotation();
  if (controls) map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), 'top-right');

  try {
    await waitForStyle(map, signal);
  } catch (err) {
    map.remove();
    container.remove();
    throw err;
  }

  let destroyed = false;
  let failed = false;
  // Single tiles may fail and recover; a refused token does not.
  map.on('error', (e) => {
    if (failed || !isAuthError(e.error)) return;
    failed = true;
    onError?.();
  });

  const addMarker = ({ position, element, title, draggable = false, onClick, onDragEnd, zIndex = 0 }) => {
    // Mapbox moves a marker with an inline `transform`, so our own element,
    // which uses `transform` when selected, sits inside a host.
    let host;
    if (element) {
      host = document.createElement('div');
      host.className = 'pm-mapbox-host';
      host.appendChild(element);
    }
    const marker = new mapboxgl.Marker(
      host ? { element: host, anchor: 'bottom', draggable } : { color: PIN_COLOR, draggable }
    ).setLngLat(position ? toLngLat(position) : [0, 0]);

    const node = marker.getElement();
    if (title) node.title = title;
    node.style.zIndex = String(zIndex);
    if (onClick || draggable) {
      // A tap on a marker is not a tap on the map underneath it.
      node.addEventListener('click', (e) => {
        e.stopPropagation();
        onClick?.();
      });
    } else {
      node.style.pointerEvents = 'none';
    }
    if (onClick) {
      node.style.cursor = 'pointer';
      node.tabIndex = 0;
      node.setAttribute('role', 'button');
      if (title) node.setAttribute('aria-label', title);
      node.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        onClick();
      });
    }
    if (onDragEnd) marker.on('dragend', () => onDragEnd(fromLngLat(marker.getLngLat())));

    let visible = false;
    const show = () => {
      if (!visible) marker.addTo(map);
      visible = true;
    };
    const hide = () => {
      if (visible) marker.remove();
      visible = false;
    };
    if (position) show();
    return {
      setPosition: (p) => {
        marker.setLngLat(toLngLat(p));
        show();
      },
      getPosition: () => (visible ? fromLngLat(marker.getLngLat()) : null),
      show,
      hide,
      setZIndex: (z) => {
        node.style.zIndex = String(z);
      },
      remove: hide,
    };
  };

  return {
    provider: 'mapbox',
    addMarker,
    onMapClick: (fn) => {
      const handler = (e) => fn(fromLngLat(e.lngLat));
      map.on('click', handler);
      return () => map.off('click', handler);
    },
    panTo: (p, z) => map.easeTo({ center: toLngLat(p), zoom: toMapboxZoom(z) ?? map.getZoom() }),
    // Centre so `p` appears offsetX/offsetY px from the middle of the map
    // (e.g. above a bottom sheet).
    centerOn: (p, { zoom: z, offsetX = 0, offsetY = 0 } = {}) =>
      map.easeTo({ center: toLngLat(p), zoom: toMapboxZoom(z) ?? map.getZoom(), offset: [-offsetX, -offsetY] }),
    setZoom: (z) => map.easeTo({ zoom: toMapboxZoom(z) }),
    getZoom: () => fromMapboxZoom(map.getZoom()),
    zoomIn: () => map.zoomIn(),
    zoomOut: () => map.zoomOut(),
    fitBounds: (points, padding = 48, max = 16) => {
      if (!points.length) return;
      if (points.length === 1) {
        map.jumpTo({ center: toLngLat(points[0]), zoom: toMapboxZoom(max) });
        return;
      }
      const bounds = new mapboxgl.LngLatBounds();
      points.forEach((p) => bounds.extend(toLngLat(p)));
      map.fitBounds(bounds, { padding, maxZoom: toMapboxZoom(max), animate: false });
    },
    setMaxBounds: (b) => map.setMaxBounds(b ? toBounds(b) : null),
    destroy: () => {
      if (destroyed) return;
      destroyed = true;
      map.remove();
      container.remove();
    },
  };
};
