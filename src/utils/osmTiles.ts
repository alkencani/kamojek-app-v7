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
