import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import './leaflet-overrides.css';
import iconUrl from 'leaflet/dist/images/marker-icon.png';
import iconRetinaUrl from 'leaflet/dist/images/marker-icon-2x.png';
import shadowUrl from 'leaflet/dist/images/marker-shadow.png';

// Leaflet + Esri World Imagery (satellite, no key). Esri's terms require the
// imagery credit to stay visible on the map; for heavy commercial traffic
// Esri expects an ArcGIS Location Platform account. To change the imagery
// provider, change these constants.
const IMAGERY_URL = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const LABELS_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}';
const ATTRIBUTION = '&copy; Esri, Maxar, Earthstar Geographics, GIS User Community';
const MAX_NATIVE_ZOOM = 18;
const MAX_ZOOM = 19;

// Vite rewrites asset URLs, which breaks Leaflet's own icon path detection.
const defaultIcon = L.icon({
  iconUrl,
  iconRetinaUrl,
  shadowUrl,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  shadowSize: [41, 41],
});

const toLatLng = (p) => L.latLng(p.lat, p.lng);
const fromLatLng = (ll) => ({ lat: ll.lat, lng: ll.lng });
const toBounds = (b) => L.latLngBounds([b.south, b.west], [b.north, b.east]);

// Wraps a custom element so its bottom-centre sits on the marker's point,
// the same anchor Google uses for AdvancedMarkerElement content.
const htmlIcon = (element) => {
  const host = document.createElement('div');
  host.style.cssText = 'position:absolute;left:0;bottom:0;transform:translateX(-50%);';
  host.appendChild(element);
  return L.divIcon({ html: host, className: 'pm-leaflet-host', iconSize: [0, 0], iconAnchor: [0, 0] });
};

export const createLeafletMap = (el, options = {}) => {
  const {
    center,
    zoom = 12,
    minZoom,
    maxZoom = MAX_ZOOM,
    maxBounds,
    strictBounds = false,
    labels = false,
    interactive = 'greedy',
    controls = true,
  } = options;
  const cooperative = interactive === 'cooperative';
  let destroyed = false;
  let bounds = maxBounds ? toBounds(maxBounds) : null;

  const map = L.map(el, {
    center: toLatLng(center),
    zoom,
    minZoom,
    maxZoom,
    maxBounds: bounds || undefined,
    // Strict: panning stops hard at the edge instead of bouncing back, and
    // quarter zoom steps let the area fit the screen snugly.
    maxBoundsViscosity: strictBounds ? 1 : 0,
    zoomSnap: strictBounds ? 0.25 : 1,
    zoomControl: controls,
    // Small embedded maps must not trap page scrolling.
    scrollWheelZoom: !cooperative,
    dragging: !(cooperative && L.Browser.mobile),
  });

  // Leaflet's own prefix (name + flag) is optional; Esri's credit is not.
  map.attributionControl?.setPrefix(false);
  L.tileLayer(IMAGERY_URL, { attribution: ATTRIBUTION, maxNativeZoom: MAX_NATIVE_ZOOM, maxZoom, className: 'pm-imagery' }).addTo(map);
  if (labels) L.tileLayer(LABELS_URL, { maxNativeZoom: MAX_NATIVE_ZOOM, maxZoom }).addTo(map);

  // Strict bounds also stop zooming out past the area (as Google's
  // strictBounds does): the lowest zoom is the one where the view still fits
  // inside the bounds. It depends on the map's size, so redo it on resize.
  const lockZoom = () => {
    if (destroyed || !strictBounds || !bounds) return;
    map.setMinZoom(Math.max(minZoom ?? 0, map.getBoundsZoom(bounds, true)));
  };
  lockZoom();

  // Containers that start hidden or change size render grey tiles otherwise.
  const refit = () => {
    if (destroyed) return;
    map.invalidateSize();
    lockZoom();
  };
  const resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(refit) : null;
  resizeObserver?.observe(el);
  setTimeout(refit, 0);

  const addMarker = ({ position, element, title, draggable = false, onClick, onDragEnd, zIndex = 0 }) => {
    const marker = L.marker(position ? toLatLng(position) : [0, 0], {
      icon: element ? htmlIcon(element) : defaultIcon,
      title: title || '',
      draggable,
      interactive: !!(onClick || draggable),
      keyboard: !!onClick,
      zIndexOffset: zIndex,
      riseOnHover: !!onClick,
    });
    if (onClick) marker.on('click', () => onClick());
    if (onDragEnd) marker.on('dragend', () => onDragEnd(fromLatLng(marker.getLatLng())));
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
        marker.setLatLng(toLatLng(p));
        show();
      },
      getPosition: () => (visible ? fromLatLng(marker.getLatLng()) : null),
      show,
      hide,
      setZIndex: (z) => marker.setZIndexOffset(z),
      remove: hide,
    };
  };

  const api = {
    provider: 'leaflet',
    addMarker,
    onMapClick: (fn) => {
      const handler = (e) => fn(fromLatLng(e.latlng));
      map.on('click', handler);
      return () => map.off('click', handler);
    },
    panTo: (p, z) => (z === undefined ? map.panTo(toLatLng(p)) : map.setView(toLatLng(p), z, { animate: true })),
    // Centre so `p` appears offsetX/offsetY px from the middle of the map
    // (e.g. above a bottom sheet).
    centerOn: (p, { zoom, offsetX = 0, offsetY = 0 } = {}) => {
      const z = zoom ?? map.getZoom();
      const target = map.unproject(map.project(toLatLng(p), z).add([offsetX, offsetY]), z);
      map.setView(target, z, { animate: true });
    },
    setZoom: (z) => map.setZoom(z),
    getZoom: () => map.getZoom(),
    zoomIn: () => map.zoomIn(),
    zoomOut: () => map.zoomOut(),
    fitBounds: (points, padding = 48, max = 16) => {
      if (!points.length) return;
      if (points.length === 1) {
        map.setView(toLatLng(points[0]), max);
        return;
      }
      map.fitBounds(L.latLngBounds(points.map(toLatLng)), { padding: [padding, padding], maxZoom: max });
    },
    setMaxBounds: (b) => {
      bounds = b ? toBounds(b) : null;
      map.setMaxBounds(bounds);
      lockZoom();
    },
    destroy: () => {
      if (destroyed) return;
      destroyed = true;
      resizeObserver?.disconnect();
      map.remove();
    },
  };
  return api;
};
