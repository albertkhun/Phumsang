import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { LazyMotion, domMax } from 'motion/react';
import BottomNav from '../components/layout/BottomNav';
import MapTopBar from '../components/map/MapTopBar';
import MapHomestaySheet, { NAV_SPACE } from '../components/map/MapHomestaySheet';
import { createHomestayMarker, createLakeLabel, createUserDot } from '../components/map/homestayMarker';
import { listMapHomestays } from '../api/homestayApi';
import useFavorites from '../hooks/useFavorites';
import { MAP_LOAD_ERROR, createMap, inBounds, toPoint } from '../utils/maps';

// The map is locked to the Loktak area: it opens on the lake, and can't be
// panned or zoomed out past LOKTAK_BOUNDS. Homestays pinned outside it are
// left off the map (their pin needs fixing in the owner portal).
// Wider east–west so a desktop screen can still show the whole lake.
const LOKTAK_CENTER = { lat: 24.53, lng: 93.8 };
const LOKTAK_BOUNDS = { south: 24.38, west: 93.58, north: 24.68, east: 94.02 };
// The lake itself, fitted on open.
const LAKE_EXTENT = [
  { lat: 24.44, lng: 93.73 },
  { lat: 24.62, lng: 93.87 },
];
const LAKE_LABEL_AT = { lat: 24.53, lng: 93.79 };
const SELECTED_Z = 1000;

// Mobile map card height (compact card + Book Now), and the gap above the nav.
const MOBILE_SHEET_H = 232;
const SHEET_GAP = 8;
const NAV_H = 82;
const TOP_BAR_H = 80;

// Where the map centre must sit, in px from a pin, so the pin shows in the
// part of the map the open card doesn't cover. Mobile: the strip between the
// top bar and the card. Desktop: right of the 380px side panel.
const cardOffset = () => {
  const h = window.innerHeight;
  if (window.innerWidth >= 768) return { offsetX: -200, offsetY: 0 };
  const sheetTop = h - NAV_H - SHEET_GAP - MOBILE_SHEET_H;
  const visibleMid = (TOP_BAR_H + sheetTop) / 2 + 20; // +20: centre the pin body, not its tip
  const mapMid = (h - NAV_H) / 2;
  return { offsetX: 0, offsetY: Math.round(mapMid - visibleMid) };
};

export default function ExploreMap() {
  const elRef = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef(new Map()); // id → { marker, setSelected, point }
  const userMarkerRef = useRef(null);
  const focusZoomRef = useRef(null); // zoom to use when centring the next selection
  const toastTimer = useRef(null);
  const [searchParams, setSearchParams] = useSearchParams();

  const [homestays, setHomestays] = useState([]);
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [error, setError] = useState('');
  const [selectedId, setSelectedId] = useState(() => searchParams.get('h'));
  const [locating, setLocating] = useState(false);
  const [toast, setToast] = useState('');
  const { favoriteIds, toggleFavorite } = useFavorites();

  const pinned = useMemo(
    () => homestays.filter((h) => inBounds(toPoint(h.location?.lat, h.location?.lng), LOKTAK_BOUNDS)),
    [homestays]
  );
  const selected = useMemo(() => pinned.find((h) => h._id === selectedId) || null, [pinned, selectedId]);

  const showToast = useCallback((text) => {
    setToast(text);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 3500);
  }, []);

  // Map and homestays load in parallel; markers go on once both are ready.
  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    let api = null;
    const fail = (message) => {
      if (cancelled) return;
      setStatus('error');
      setError(message);
    };

    Promise.all([
      listMapHomestays(),
      createMap(elRef.current, {
        center: LOKTAK_CENTER,
        zoom: 12,
        maxBounds: LOKTAK_BOUNDS,
        strictBounds: true,
        labels: true,
        controls: false, // our own zoom + locate buttons
        interactive: 'greedy',
        signal: controller.signal,
        onError: () => fail(MAP_LOAD_ERROR),
      }).then((map) => {
        // Unmounted while loading: clean up as soon as it exists.
        if (cancelled) map.destroy();
        else api = map;
        return map;
      }),
    ])
      .then(([res, map]) => {
        if (cancelled) return;
        const list = res.data?.homestays || [];

        // Mapbox names the lake itself.
        if (map.provider !== 'mapbox') map.addMarker({ position: LAKE_LABEL_AT, element: createLakeLabel() });

        list.forEach((h) => {
          const point = toPoint(h.location?.lat, h.location?.lng);
          if (!inBounds(point, LOKTAK_BOUNDS)) return;
          const { element, setSelected } = createHomestayMarker({ name: h.title });
          const marker = map.addMarker({
            position: point,
            element,
            title: h.title,
            onClick: () => setSelectedId(h._id),
          });
          markersRef.current.set(h._id, { marker, setSelected, point });
        });

        map.onMapClick(() => setSelectedId(null));

        // Open on the whole lake. A shared ?h= link is instead centred on its
        // homestay (zoom 15) by the selection effect below.
        if (markersRef.current.has(searchParams.get('h'))) focusZoomRef.current = 15;
        else map.fitBounds(LAKE_EXTENT, 16, 13);

        mapRef.current = map;
        setHomestays(list);
        setStatus((s) => (s === 'error' ? s : 'ready'));
      })
      .catch((err) => fail(err.message || 'Maps are not available right now.'));

    return () => {
      cancelled = true;
      controller.abort();
      clearTimeout(toastTimer.current);
      api?.destroy();
      mapRef.current = null;
      userMarkerRef.current = null;
      markersRef.current = new Map();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Highlight the selected pin, bring it into view beside the card, and
  // keep ?h= in the URL for sharing.
  useEffect(() => {
    markersRef.current.forEach((entry, id) => {
      const isSelected = id === selectedId;
      entry.setSelected(isSelected);
      entry.marker.setZIndex(isSelected ? SELECTED_Z : 0);
    });
    const entry = markersRef.current.get(selectedId);
    if (entry && mapRef.current) {
      mapRef.current.centerOn(entry.point, { zoom: focusZoomRef.current ?? undefined, ...cardOffset() });
    }
    focusZoomRef.current = null;
    if ((searchParams.get('h') || null) !== (selectedId || null)) {
      setSearchParams(selectedId ? { h: selectedId } : {}, { replace: true });
    }
  }, [selectedId, status]); // eslint-disable-line react-hooks/exhaustive-deps

  const pickFromSearch = (homestay) => {
    if (!markersRef.current.has(homestay._id) || !mapRef.current) return;
    focusZoomRef.current = Math.max(mapRef.current.getZoom(), 15);
    setSelectedId(homestay._id);
  };

  const locateMe = () => {
    const map = mapRef.current;
    if (!map) return;
    if (!navigator.geolocation) {
      showToast('Location isn’t available on this device.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        if (!mapRef.current) return;
        const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        if (userMarkerRef.current) userMarkerRef.current.setPosition(p);
        else userMarkerRef.current = map.addMarker({ position: p, element: createUserDot(), title: 'Your location', zIndex: 500 });
        if (inBounds(p, LOKTAK_BOUNDS)) {
          map.panTo(p, Math.max(map.getZoom(), 14));
        } else {
          showToast('You’re outside the Loktak area.');
        }
      },
      (err) => {
        setLocating(false);
        showToast(err.code === 1 ? 'Location permission was denied.' : 'Couldn’t find your location.');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  };

  const ready = status === 'ready';

  return (
    <LazyMotion features={domMax}>
      <div className="fixed inset-0 overflow-hidden bg-[#111827] text-on-background antialiased" style={{ '--nav-space': NAV_SPACE }}>
        <div ref={elRef} className="absolute inset-x-0 top-0 bottom-[var(--nav-space)] md:bottom-0" />

        {status === 'loading' && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#111827]" aria-live="polite">
            <div className="flex items-center gap-2 rounded-full bg-surface-bright/95 px-4 py-2 font-body-md text-[14px] text-on-surface shadow-pill">
              <span className="material-symbols-outlined animate-spin text-[18px] text-primary">progress_activity</span>
              Loading map
            </div>
          </div>
        )}

        {status === 'error' && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-surface-container p-6">
            <div className="max-w-sm text-center">
              <span className="material-symbols-outlined text-[36px] text-on-surface-variant">map</span>
              <p className="mt-2 font-body-md text-[15px] text-on-surface">{error}</p>
              <button type="button" onClick={() => window.location.reload()} className="btn-primary mt-5">
                Try again
              </button>
            </div>
          </div>
        )}

        <MapTopBar homestays={pinned} onPick={pickFromSearch} />

        {ready && (
          <div className="absolute right-4 top-[calc(max(14px,env(safe-area-inset-top))+76px)] z-20 flex flex-col items-end gap-3 md:right-6">
            <button
              type="button"
              onClick={locateMe}
              disabled={locating}
              aria-label="Show my location"
              className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-bright text-primary shadow-pill transition-transform active:scale-95 disabled:opacity-70"
            >
              <span className={`material-symbols-outlined text-[24px] ${locating ? 'animate-pulse' : ''}`}>my_location</span>
            </button>
            <div className="flex flex-col overflow-hidden rounded-2xl bg-surface-bright shadow-pill">
              <button
                type="button"
                onClick={() => mapRef.current?.zoomIn()}
                aria-label="Zoom in"
                className="flex h-12 w-12 items-center justify-center text-primary transition-colors hover:bg-surface-container"
              >
                <span className="material-symbols-outlined text-[24px]">add</span>
              </button>
              <span className="mx-2.5 h-px bg-outline-variant" />
              <button
                type="button"
                onClick={() => mapRef.current?.zoomOut()}
                aria-label="Zoom out"
                className="flex h-12 w-12 items-center justify-center text-primary transition-colors hover:bg-surface-container"
              >
                <span className="material-symbols-outlined text-[24px]">remove</span>
              </button>
            </div>
          </div>
        )}

        {ready && pinned.length === 0 && (
          <div className="pointer-events-none absolute inset-x-0 top-1/2 z-20 flex justify-center px-6">
            <p className="rounded-full bg-surface-bright/95 px-4 py-2 font-body-md text-[14px] text-on-surface shadow-pill">
              No homestays on the map yet.
            </p>
          </div>
        )}

        {toast && (
          <div className="pointer-events-none absolute inset-x-0 top-[calc(max(14px,env(safe-area-inset-top))+76px)] z-50 flex justify-center px-20">
            <p role="status" className="rounded-full bg-inverse-surface px-4 py-2 font-body-md text-[14px] text-inverse-on-surface shadow-pill">
              {toast}
            </p>
          </div>
        )}

        <MapHomestaySheet
          homestay={selected}
          isFavorite={selected ? favoriteIds.has(selected._id) : false}
          onToggleFavorite={toggleFavorite}
          onClose={() => setSelectedId(null)}
        />

        <BottomNav />
      </div>
    </LazyMotion>
  );
}
