import L from 'leaflet';

export type MapTileStatus = 'loading' | 'ready' | 'error';

export interface TileProvider {
  name: string;
  url: string;
  attribution: string;
  subdomains?: string;
  maxNativeZoom: number;
}

// Peta utama: OpenFreeMap gaya "Liberty" (vektor, gratis tanpa API key,
// boleh komersial). Gaya bersih mirip Google Maps: jalan besar kuning,
// jalan kecil/permukiman putih, label nama jalan, POI, bangunan.
// Data tetap OpenStreetMap. Atribusi wajib: OpenFreeMap, OpenMapTiles, OSM.
export const OPENFREEMAP_STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';
export const OPENFREEMAP_ATTRIBUTION =
  '<a href="https://openfreemap.org" target="_blank" rel="noreferrer">OpenFreeMap</a> &copy; <a href="https://www.openmaptiles.org/" target="_blank" rel="noreferrer">OpenMapTiles</a> &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a>';

// Cadangan raster bila vektor/WebGL gagal dimuat: OSM paling detail labelnya.
export const MAP_TILE_PROVIDERS: TileProvider[] = [
  {
    name: 'OpenStreetMap',
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
    maxNativeZoom: 19,
  },
  {
    name: 'OpenStreetMap France',
    url: 'https://{s}.tile.openstreetmap.fr/osmfr/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors OSM France',
    subdomains: 'abc',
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

const MAPLIBRE_JS = 'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js';
const MAPLIBRE_CSS = 'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css';
const MAPLIBRE_LEAFLET_JS =
  'https://unpkg.com/@maplibre/maplibre-gl-leaflet@0.0.22/leaflet-maplibre-gl.js';

let maplibreLoadPromise: Promise<boolean> | null = null;

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${src}"]`
    );
    if (existing?.dataset.loaded === '1') {
      resolve();
      return;
    }
    const script = existing ?? document.createElement('script');
    script.addEventListener('load', () => {
      script.dataset.loaded = '1';
      resolve();
    });
    script.addEventListener('error', () => reject(new Error(src)));
    if (!existing) {
      script.src = src;
      script.async = true;
      document.head.appendChild(script);
    }
  });
}

function loadMaplibre(): Promise<boolean> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.resolve(false);
  }
  const w = window as unknown as Record<string, unknown>;
  if (w.maplibregl && (L as unknown as Record<string, unknown>).maplibreGL) {
    return Promise.resolve(true);
  }
  if (!maplibreLoadPromise) {
    maplibreLoadPromise = (async () => {
      // Plugin Leaflet membaca global L dan maplibregl.
      w.L = L;
      if (!document.querySelector(`link[href="${MAPLIBRE_CSS}"]`)) {
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = MAPLIBRE_CSS;
        document.head.appendChild(link);
      }
      await loadScript(MAPLIBRE_JS);
      await loadScript(MAPLIBRE_LEAFLET_JS);
      return Boolean(
        (L as unknown as Record<string, unknown>).maplibreGL
      );
    })().catch(() => {
      maplibreLoadPromise = null;
      return false;
    });
  }
  return maplibreLoadPromise;
}

type VectorLayer = L.Layer & {
  getMaplibreMap?: () => {
    on: (event: string, handler: () => void) => void;
    once?: (event: string, handler: () => void) => void;
  };
};

/**
 * Coba pasang layer vektor OpenFreeMap di atas raster cadangan.
 * onReady dipanggil setelah gaya benar-benar termuat; bila gagal,
 * layer vektor dibuang dan raster tetap tampil (peta tidak pernah kosong).
 */
function tryAddVectorLayer(
  map: L.Map,
  isDestroyed: () => boolean,
  onReady: (layer: VectorLayer) => void
): void {
  void loadMaplibre().then((ok) => {
    if (!ok || isDestroyed()) return;
    try {
      const factory = (
        L as unknown as {
          maplibreGL?: (options: Record<string, unknown>) => VectorLayer;
        }
      ).maplibreGL;
      if (!factory) return;
      const layer = factory({
        style: OPENFREEMAP_STYLE_URL,
        attribution: OPENFREEMAP_ATTRIBUTION,
        interactive: false,
      });
      layer.addTo(map);
      const glMap = layer.getMaplibreMap?.();
      if (!glMap) {
        map.removeLayer(layer);
        return;
      }
      let settled = false;
      const fail = () => {
        if (settled) return;
        settled = true;
        if (!isDestroyed() && map.hasLayer(layer)) map.removeLayer(layer);
      };
      const timer = window.setTimeout(fail, 20000);
      glMap.on('error', () => {
        if (!settled) {
          window.clearTimeout(timer);
          fail();
        }
      });
      const ready = () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        if (isDestroyed()) {
          if (map.hasLayer(layer)) map.removeLayer(layer);
          return;
        }
        onReady(layer);
      };
      if (glMap.once) glMap.once('load', ready);
      else glMap.on('load', ready);
    } catch {
      // WebGL tidak tersedia: raster cadangan tetap dipakai.
    }
  });
}

export function addTileLayerWithFallback(
  map: L.Map,
  options: L.TileLayerOptions = {}
): L.TileLayer {
  let providerIndex = 0;
  let tileErrors = 0;
  let layer: L.TileLayer;
  let vectorReady = false;
  let destroyed = false;

  const createLayer = (index: number) => {
    const provider = MAP_TILE_PROVIDERS[index];
    const tileOptions: L.TileLayerOptions = {
      attribution: provider.attribution,
      maxNativeZoom: provider.maxNativeZoom,
      maxZoom: 19,
      keepBuffer: 4,
      updateWhenIdle: false,
      ...options,
    };
    if (provider.subdomains) tileOptions.subdomains = provider.subdomains;
    else delete tileOptions.subdomains;
    return L.tileLayer(provider.url, tileOptions);
  };

  const attachErrorHandler = (tileLayer: L.TileLayer) => {
    tileLayer.on('tileerror', () => {
      if (vectorReady) return;
      tileErrors += 1;
      if (tileErrors < 6) return;
      if (providerIndex >= MAP_TILE_PROVIDERS.length - 1) return;
      providerIndex += 1;
      tileErrors = 0;
      const nextLayer = createLayer(providerIndex);
      attachErrorHandler(nextLayer);
      nextLayer.addTo(map);
      map.removeLayer(tileLayer);
      layer = nextLayer;
    });
    tileLayer.on('tileload', () => {
      tileErrors = 0;
    });
  };

  layer = createLayer(providerIndex);
  attachErrorHandler(layer);
  layer.addTo(map);
  tryAddVectorLayer(
    map,
    () => destroyed,
    () => {
      vectorReady = true;
      if (map.hasLayer(layer)) map.removeLayer(layer);
    }
  );
  map.once('unload', () => {
    destroyed = true;
  });
  return layer;
}

export const ESRI_STREET_TILE_URL = MAP_TILE_PROVIDERS[2].url;
export const ESRI_STREET_ATTRIBUTION = MAP_TILE_PROVIDERS[2].attribution;
export const ESRI_BACKUP_TILE_URL = MAP_TILE_PROVIDERS[3].url;

export interface MapTileController {
  ensureVisibleTiles: () => void;
  switchProvider: () => void;
  destroy: () => void;
}

export function attachMapTileController(
  map: L.Map,
  maxZoom = 19,
  onStatusChange?: (status: MapTileStatus) => void
): MapTileController {
  let providerIndex = 0;
  let tileErrors = 0;
  let layer: L.TileLayer | null = null;
  let vectorLayer: VectorLayer | null = null;
  let vectorReady = false;
  let destroyed = false;
  let lastTileLoadAt = Date.now();
  let watchdog: number | null = null;

  const createLayer = (index: number) => {
    const provider = MAP_TILE_PROVIDERS[index];
    const options: L.TileLayerOptions = {
      attribution: provider.attribution,
      maxNativeZoom: provider.maxNativeZoom,
      maxZoom,
      keepBuffer: 4,
      updateWhenIdle: false,
    };
    if (provider.subdomains) options.subdomains = provider.subdomains;
    const tileLayer = L.tileLayer(provider.url, options);
    tileLayer.on('tileload', () => {
      tileErrors = 0;
      lastTileLoadAt = Date.now();
      if (!vectorReady) onStatusChange?.('ready');
    });
    tileLayer.on('tileerror', () => {
      if (destroyed || vectorReady) return;
      tileErrors += 1;
      if (tileErrors >= 6) switchProvider();
    });
    return tileLayer;
  };

  const addCurrentLayer = () => {
    layer = createLayer(providerIndex);
    layer.addTo(map);
    lastTileLoadAt = Date.now();
  };

  const switchProvider = () => {
    if (destroyed || vectorReady) return;
    if (providerIndex >= MAP_TILE_PROVIDERS.length - 1) {
      onStatusChange?.('error');
      return;
    }
    providerIndex += 1;
    tileErrors = 0;
    onStatusChange?.('loading');
    const previous = layer;
    addCurrentLayer();
    if (previous && map.hasLayer(previous)) map.removeLayer(previous);
  };

  const ensureVisibleTiles = () => {
    if (destroyed || vectorReady) return;
    if (!layer || !map.hasLayer(layer)) {
      addCurrentLayer();
      return;
    }
    layer.redraw();
    if (Date.now() - lastTileLoadAt > 12000) switchProvider();
  };

  onStatusChange?.('loading');
  addCurrentLayer();
  tryAddVectorLayer(
    map,
    () => destroyed,
    (readyLayer) => {
      vectorReady = true;
      vectorLayer = readyLayer;
      if (layer && map.hasLayer(layer)) map.removeLayer(layer);
      layer = null;
      onStatusChange?.('ready');
    }
  );
  watchdog = window.setInterval(() => {
    if (destroyed || vectorReady) return;
    if (Date.now() - lastTileLoadAt > 15000) {
      lastTileLoadAt = Date.now();
      switchProvider();
    }
  }, 5000);

  return {
    ensureVisibleTiles,
    switchProvider,
    destroy: () => {
      destroyed = true;
      if (watchdog !== null) window.clearInterval(watchdog);
      if (vectorLayer && map.hasLayer(vectorLayer)) {
        map.removeLayer(vectorLayer);
      }
      if (layer && map.hasLayer(layer)) map.removeLayer(layer);
    },
  };
}

export function attachOsmTileLayer(map: L.Map, maxZoom = 19): L.TileLayer {
  return addTileLayerWithFallback(map, { maxZoom });
}
