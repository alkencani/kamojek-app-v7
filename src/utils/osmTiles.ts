import L from 'leaflet';

export interface TileProvider {
  name: string;
  url: string;
  attribution: string;
  subdomains?: string;
  maxNativeZoom: number;
}

// OpenStreetMap diutamakan: label paling detail (nama kampung/kelurahan,
// jalan, daerah, rumah makan, toko, tempat ibadah, sekolah, dan POI lain).
export const MAP_TILE_PROVIDERS: TileProvider[] = [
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
    name: 'Esri World Street Map',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
    attribution:
      'Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ, TomTom, USGS',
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

/**
 * Adds a tile layer that automatically tries alternate tile providers
 * when the current provider has repeated tile errors.
 */
export function addTileLayerWithFallback(
  map: L.Map,
  options: L.TileLayerOptions = {}
): L.TileLayer {
  let providerIndex = 0;
  let tileErrors = 0;
  let layer: L.TileLayer;

  const createLayer = (index: number) => {
    const provider = MAP_TILE_PROVIDERS[index];
    const tileOptions: L.TileLayerOptions = {
      attribution: provider.attribution,
      maxNativeZoom: provider.maxNativeZoom,
      maxZoom: 19,
      keepBuffer: 4,
      updateWhenIdle: false,
      crossOrigin: true,
      ...options,
    };

    if (provider.subdomains) {
      tileOptions.subdomains = provider.subdomains;
    }

    const tileLayer = L.tileLayer(provider.url, tileOptions);

    tileLayer.on('tileerror', () => {
      tileErrors += 1;
      if (tileErrors >= 6 && providerIndex < MAP_TILE_PROVIDERS.length - 1) {
        tileErrors = 0;
        providerIndex += 1;
        map.removeLayer(layer);
        layer = createLayer(providerIndex);
        layer.addTo(map);
      }
    });

    tileLayer.on('tileload', () => {
      tileErrors = 0;
    });

    return tileLayer;
  };

  layer = createLayer(providerIndex);
  layer.addTo(map);
  return layer;
}

export const ESRI_TILE_URL = MAP_TILE_PROVIDERS[2].url;
export const ESRI_ATTRIBUTION = MAP_TILE_PROVIDERS[2].attribution;
export const ESRI_MAX_NATIVE_ZOOM = MAP_TILE_PROVIDERS[2].maxNativeZoom;

export interface MapTileController {
  getLayer: () => L.TileLayer;
  getProviderIndex: () => number;
  ensureVisibleTiles: () => void;
  destroy: () => void;
}

export function attachMapTileController(map: L.Map, options: L.TileLayerOptions = {}): MapTileController {
  let providerIndex = 0;
  let layer: L.TileLayer;
  let consecutiveErrors = 0;
  let loadedInCurrentView = 0;
  let destroyed = false;
  let fallbackTimer: ReturnType<typeof setTimeout> | null = null;
  const clearFallbackTimer = () => {
    if (fallbackTimer !== null) { clearTimeout(fallbackTimer); fallbackTimer = null; }
  };
  const switchToNextProvider = () => {
    if (destroyed || providerIndex >= MAP_TILE_PROVIDERS.length - 1) return;
    clearFallbackTimer();
    providerIndex += 1;
    consecutiveErrors = 0;
    loadedInCurrentView = 0;
    const oldLayer = layer;
    layer = createLayer(providerIndex);
    layer.addTo(map);
    if (oldLayer && map.hasLayer(oldLayer)) map.removeLayer(oldLayer);
    scheduleFallbackCheck();
  };
  const scheduleFallbackCheck = () => {
    clearFallbackTimer();
    if (destroyed || providerIndex >= MAP_TILE_PROVIDERS.length - 1) return;
    fallbackTimer = setTimeout(() => {
      if (!destroyed && loadedInCurrentView === 0) switchToNextProvider();
    }, 4500);
  };
  const createLayer = (index: number): L.TileLayer => {
    const provider = MAP_TILE_PROVIDERS[index];
    const tileOptions: L.TileLayerOptions = {
      attribution: provider.attribution,
      maxNativeZoom: provider.maxNativeZoom,
      maxZoom: 19,
      keepBuffer: 4,
      updateWhenIdle: false,
      crossOrigin: true,
      ...options,
    };
    if (provider.subdomains) tileOptions.subdomains = provider.subdomains;
    const tileLayer = L.tileLayer(provider.url, tileOptions);
    tileLayer.on('tileload', () => {
      if (destroyed || tileLayer !== layer) return;
      loadedInCurrentView += 1;
      consecutiveErrors = 0;
      clearFallbackTimer();
    });
    tileLayer.on('tileerror', () => {
      if (destroyed || tileLayer !== layer) return;
      consecutiveErrors += 1;
      if (consecutiveErrors >= 6 && loadedInCurrentView === 0) switchToNextProvider();
    });
    return tileLayer;
  };
  const onMoveStart = () => { loadedInCurrentView = 0; scheduleFallbackCheck(); };
  layer = createLayer(providerIndex);
  layer.addTo(map);
  map.on('movestart', onMoveStart);
  scheduleFallbackCheck();
  return {
    getLayer: () => layer,
    getProviderIndex: () => providerIndex,
    ensureVisibleTiles: () => {
      if (destroyed) return;
      if (!map.hasLayer(layer)) layer.addTo(map);
      layer.redraw();
      scheduleFallbackCheck();
    },
    destroy: () => {
      destroyed = true;
      clearFallbackTimer();
      map.off('movestart', onMoveStart);
      if (map.hasLayer(layer)) map.removeLayer(layer);
    },
  };
}

export function attachOsmTileLayer(map: L.Map, options: L.TileLayerOptions = {}): L.TileLayer {
  return attachMapTileController(map, options).getLayer();
}
