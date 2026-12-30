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
    name: 'Esri World Street Map',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
    attribution:
      'Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ, TomTom, USGS',
    maxNativeZoom: 19,
  },
  {
    name: 'OpenStreetMap',
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
    maxNativeZoom: 19,
  },
  {
    name: 'Carto Voyager',
    url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
    attribution: '&copy; OpenStreetMap contributors &copy; CARTO',
    subdomains: 'abcd',
    maxNativeZoom: 19,
  },
  {
    name: 'Esri World Street Map (Backup)',
    url: 'https://services.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
    attribution:
      'Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ, TomTom, USGS',
    maxNativeZoom: 19,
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
 * Attach reliable street map tiles (Esri World Street Map primary, with instant fallback
 * to OpenStreetMap, Carto Voyager, and Esri backup). Omits crossOrigin so Android WebView
 * loads tiles natively without CORS blocks.
 */
export function attachMapTileController(
  map: L.Map,
  maxZoom = 19,
  onStatusChange?: (status: MapTileStatus) => void
): MapTileController {
  const resolvedMaxZoom = Math.min(maxZoom, 19);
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
    }, index === 0 ? 3200 : 3500);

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
  maxZoom = 19,
  onStatusChange?: (status: MapTileStatus) => void
): () => void {
  return attachMapTileController(map, maxZoom, onStatusChange).cleanup;
}
