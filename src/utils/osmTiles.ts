import L from 'leaflet';

export interface TileProvider {
  name: string;
  url: string;
  attribution: string;
  subdomains?: string;
  maxNativeZoom: number;
}

export const MAP_TILE_PROVIDERS: TileProvider[] = [
  {
    name: 'OpenStreetMap France',
    url: 'https://{s}.tile.openstreetmap.fr/osmfr/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap France &copy; OpenStreetMap contributors',
    subdomains: 'abc',
    maxNativeZoom: 20,
  },
  {
    name: 'OpenStreetMap DE',
    url: 'https://tile.openstreetmap.de/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
    maxNativeZoom: 20,
  },
  {
    name: 'OpenStreetMap HOT',
    url: 'https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors, HOT',
    subdomains: 'abc',
    maxNativeZoom: 18,
  },
  {
    name: 'Esri World Street Map',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
    attribution:
      'Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ, TomTom, USGS',
    maxNativeZoom: 17,
  },
];

// Keep backwards-compatible exports used elsewhere
export const ESRI_PRIMARY_TILE_URL = MAP_TILE_PROVIDERS[0].url;
export const ESRI_FALLBACK_TILE_URLS = MAP_TILE_PROVIDERS.slice(1).map((p) => p.url);
export const ESRI_ATTRIBUTION = MAP_TILE_PROVIDERS[0].attribution;

// Subtle blank light map background so tiles never show harsh broken icons or dark grid
const NEUTRAL_ERROR_TILE_SVG =
  `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">` +
  `<rect width="256" height="256" fill="#edf0f2"/>` +
  `</svg>`;

export const NEUTRAL_ERROR_TILE_URL = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
  NEUTRAL_ERROR_TILE_SVG
)}`;

export type MapTileStatus = 'loading' | 'ready' | 'fallback' | 'error';

export interface MapTileController {
  cleanup: () => void;
  retry: () => void;
}

/**
 * Attach reliable watermark-free street map tiles (OpenStreetMap France primary for
 * richest Indonesian alley names and shop/warung/restaurant POIs up to zoom 20, with
 * instant failover to OSM DE, OSM HOT, and Esri World Street Map) without API keys.
 */
export function attachMapTileController(
  map: L.Map,
  maxZoom = 20,
  onStatusChange?: (status: MapTileStatus) => void
): MapTileController {
  const resolvedMaxZoom = Math.min(maxZoom, 20);
  let activeIndex = 0;
  let loadedCount = 0;
  let errorCount = 0;
  let activeLayer: L.TileLayer | null = null;
  let timeoutId: number | null = null;
  let disposed = false;

  const clearTimer = () => {
    if (timeoutId !== null) {
      window.clearTimeout(timeoutId);
      timeoutId = null;
    }
  };

  const notify = (status: MapTileStatus) => {
    if (!disposed) {
      onStatusChange?.(status);
    }
  };

  const mountLayer = (index: number) => {
    clearTimer();
    if (disposed) return;
    if (index >= MAP_TILE_PROVIDERS.length) {
      notify('error');
      return;
    }

    if (activeLayer) {
      activeLayer.remove();
      activeLayer = null;
    }

    loadedCount = 0;
    errorCount = 0;
    activeIndex = index;
    notify(index === 0 ? 'loading' : 'fallback');

    const provider = MAP_TILE_PROVIDERS[index];
    const layer = L.tileLayer(provider.url, {
      attribution: provider.attribution,
      subdomains: provider.subdomains || 'abc',
      maxZoom: resolvedMaxZoom,
      maxNativeZoom: provider.maxNativeZoom,
      detectRetina: false,
      keepBuffer: 6,
      updateWhenIdle: false,
      updateWhenZooming: false,
      errorTileUrl: NEUTRAL_ERROR_TILE_URL,
    });

    layer.on('tileload', () => {
      loadedCount += 1;
      clearTimer();
      if (loadedCount === 1) {
        notify('ready');
      }
    });

    layer.on('tileerror', () => {
      errorCount += 1;
      if (loadedCount === 0 && errorCount >= 2) {
        clearTimer();
        mountLayer(activeIndex + 1);
      }
    });

    // Fail over automatically if a provider stalls without painting tiles quickly
    timeoutId = window.setTimeout(() => {
      if (!disposed && loadedCount === 0) {
        mountLayer(activeIndex + 1);
      }
    }, index === 0 ? 3500 : 3500);

    layer.addTo(map);
    activeLayer = layer;
  };

  mountLayer(0);

  return {
    cleanup: () => {
      disposed = true;
      clearTimer();
      if (activeLayer) {
        activeLayer.remove();
        activeLayer = null;
      }
    },
    retry: () => {
      if (!disposed) {
        mountLayer(0);
      }
    },
  };
}

export function attachOsmTileLayer(
  map: L.Map,
  maxZoom = 20,
  onStatusChange?: (status: MapTileStatus) => void
): () => void {
  return attachMapTileController(map, maxZoom, onStatusChange).cleanup;
}

export interface RoadRouteResult {
  coords: [number, number][];
  distanceKm: number;
  durationMin: number;
}

/**
 * Fetch road route using free OSRM public servers with automatic failover
 * (router.project-osrm.org -> routing.openstreetmap.de).
 */
export async function fetchRoadRoute(
  from: { lat: number; lng: number },
  to: { lat: number; lng: number },
  vehicle: 'motor' | 'mobil' | 'kurir' | 'food' = 'motor',
  signal?: AbortSignal
): Promise<RoadRouteResult | null> {
  const coordPair = `${from.lng},${from.lat};${to.lng},${to.lat}`;
  const osmDeProfile = vehicle === 'mobil' ? 'routed-car' : 'routed-bike';
  const endpoints = [
    `https://router.project-osrm.org/route/v1/driving/${coordPair}?overview=full&geometries=geojson`,
    `https://routing.openstreetmap.de/${osmDeProfile}/route/v1/driving/${coordPair}?overview=full&geometries=geojson`,
  ];

  for (const url of endpoints) {
    if (signal?.aborted) return null;
    const localController = new AbortController();
    const onParentAbort = () => localController.abort();
    signal?.addEventListener('abort', onParentAbort, { once: true });
    const timeoutId = window.setTimeout(() => localController.abort(), 7000);

    try {
      const res = await fetch(url, { signal: localController.signal });
      if (!res.ok) continue;
      const data = await res.json();
      const route = data?.routes?.[0];
      const coords: [number, number][] = (route?.geometry?.coordinates || []).map(
        ([lng, lat]: [number, number]) => [lat, lng]
      );
      if (coords.length >= 2) {
        return {
          coords,
          distanceKm: (route.distance || 0) / 1000,
          durationMin: Math.max(2, Math.round((route.duration || 0) / 60)),
        };
      }
    } catch {
      if (signal?.aborted) return null;
    } finally {
      window.clearTimeout(timeoutId);
      signal?.removeEventListener('abort', onParentAbort);
    }
  }

  return null;
}

export interface ReverseGeocodeResult {
  street: string;
  city: string;
  area: string;
}

/**
 * Reverse geocode Indonesian coordinates using free Nominatim with automatic
 * failover to Photon (Komoot) if Nominatim rate-limits or fails.
 */
export async function reverseGeocodeIndonesia(
  lat: number,
  lng: number,
  zoom = 17,
  fallbackCity = 'Indonesia',
  signal?: AbortSignal
): Promise<ReverseGeocodeResult | null> {
  // 1. Primary: Nominatim OSM
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=${zoom}&accept-language=id&countrycodes=id`;
    const res = await fetch(url, { signal });
    if (res.ok) {
      const data = await res.json();
      const addr = data?.address || {};
      const street =
        addr.road ||
        addr.pedestrian ||
        addr.footway ||
        addr.neighbourhood ||
        addr.suburb ||
        addr.village ||
        addr.amenity ||
        data?.name ||
        '';
      const city =
        addr.city || addr.town || addr.county || addr.state_district || fallbackCity;
      const area = [addr.suburb || addr.city_district, city, addr.state]
        .filter((v, i, arr) => v && arr.indexOf(v) === i)
        .slice(0, 2)
        .join(', ');
      if (street || area) {
        return { street, city, area };
      }
    }
  } catch {
    if (signal?.aborted) return null;
  }

  // 2. Fallback: Photon Komoot (OSM-backed, fast & CORS-enabled)
  try {
    const photonUrl = `https://photon.komoot.io/reverse?lat=${lat}&lon=${lng}`;
    const res = await fetch(photonUrl, { signal });
    if (res.ok) {
      const data = await res.json();
      const props = data?.features?.[0]?.properties || {};
      const street =
        props.street ||
        props.name ||
        props.locality ||
        props.district ||
        '';
      const city =
        props.city || props.county || props.state || fallbackCity;
      const area = [props.district || props.locality, city, props.state]
        .filter((v, i, arr) => v && arr.indexOf(v) === i)
        .slice(0, 2)
        .join(', ');
      if (street || area) {
        return { street, city, area };
      }
    }
  } catch {
    // caller handles null fallback
  }

  return null;
}
