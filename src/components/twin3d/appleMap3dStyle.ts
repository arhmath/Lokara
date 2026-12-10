import type * as MapLibreGL from 'maplibre-gl'
import type * as GeoJSON from 'geojson'
import type { ThemeMode } from '../../lib/theme'

/** Koridor pemantauan utama Kota Palu (Pantai Talise -> Sam Ratulangi -> Sudirman -> Vatulemo -> Diponegoro). */
export const PALU_CIVIC_CORRIDOR: [number, number][] = [
  [119.8782, -0.8815],
  [119.8768, -0.8865],
  [119.8765, -0.8925],
  [119.8764, -0.8968],
  [119.8812, -0.8982],
  [119.8845, -0.8992],
  [119.8762, -0.8975],
  [119.8685, -0.8962],
  [119.8628, -0.8948],
  [119.8575, -0.8918],
  [119.8532, -0.8892],
]

/** Label 8 kecamatan & Teluk Palu agar tampilan 'Satu Palu' langsung terbaca jelas. */
export const PALU_DISTRICTS_GEOJSON: GeoJSON.FeatureCollection<GeoJSON.Point> = {
  type: 'FeatureCollection',
  features: [
    { type: 'Feature', properties: { name: 'Teluk Palu', kind: 'water' }, geometry: { type: 'Point', coordinates: [119.863, -0.862] } },
    { type: 'Feature', properties: { name: 'Palu Timur', kind: 'district' }, geometry: { type: 'Point', coordinates: [119.8772, -0.8942] } },
    { type: 'Feature', properties: { name: 'Palu Barat', kind: 'district' }, geometry: { type: 'Point', coordinates: [119.8565, -0.8925] } },
    { type: 'Feature', properties: { name: 'Palu Selatan', kind: 'district' }, geometry: { type: 'Point', coordinates: [119.8745, -0.9145] } },
    { type: 'Feature', properties: { name: 'Mantikulore', kind: 'district' }, geometry: { type: 'Point', coordinates: [119.8905, -0.8855] } },
    { type: 'Feature', properties: { name: 'Tatanga', kind: 'district' }, geometry: { type: 'Point', coordinates: [119.8535, -0.9185] } },
    { type: 'Feature', properties: { name: 'Ulujadi', kind: 'district' }, geometry: { type: 'Point', coordinates: [119.8375, -0.8745] } },
    { type: 'Feature', properties: { name: 'Palu Utara', kind: 'district' }, geometry: { type: 'Point', coordinates: [119.882, -0.789] } },
    { type: 'Feature', properties: { name: 'Tawaeli', kind: 'district' }, geometry: { type: 'Point', coordinates: [119.872, -0.725] } },
    { type: 'Feature', properties: { name: 'Taman Vatulemo', kind: 'park' }, geometry: { type: 'Point', coordinates: [119.8842, -0.8992] } },
    { type: 'Feature', properties: { name: 'Pantai Talise', kind: 'park' }, geometry: { type: 'Point', coordinates: [119.8775, -0.8802] } },
  ],
}

function makeBoxPoly(lng: number, lat: number, wDeg: number, dDeg: number, height: number, base = 0): GeoJSON.Feature<GeoJSON.Polygon> {
  const hw = wDeg / 2
  const hd = dDeg / 2
  return {
    type: 'Feature',
    properties: { height, base },
    geometry: {
      type: 'Polygon',
      coordinates: [[
        [lng - hw, lat - hd],
        [lng + hw, lat - hd],
        [lng + hw, lat + hd],
        [lng - hw, lat + hd],
        [lng - hw, lat - hd],
      ]],
    },
  }
}

/**
 * Jejak poligon 3D gedung landmark & blok utama Kota Palu agar skyline 3D sudah terlihat
 * sejak zoom 'Satu Palu' (zoom 12+) dan menyatu mulus dengan ribuan gedung OSM di zoom 13+.
 */
export const PALU_LANDMARK_BUILDINGS_GEOJSON: GeoJSON.FeatureCollection<GeoJSON.Polygon> = {
  type: 'FeatureCollection',
  features: [
    // Kawasan Balai Kota & Vatulemo
    makeBoxPoly(119.8856, -0.8992, 0.0014, 0.0009, 26),
    makeBoxPoly(119.8856, -0.8992, 0.0008, 0.0005, 36, 26),
    makeBoxPoly(119.8824, -0.8975, 0.0011, 0.0008, 22),
    // Koridor Jl. Sam Ratulangi & Jl. Sudirman
    makeBoxPoly(119.8774, -0.8952, 0.0009, 0.0008, 42),
    makeBoxPoly(119.8756, -0.8938, 0.0008, 0.0007, 32),
    makeBoxPoly(119.8776, -0.8915, 0.0010, 0.0008, 28),
    makeBoxPoly(119.8754, -0.8888, 0.0009, 0.0008, 35),
    makeBoxPoly(119.8785, -0.8862, 0.0011, 0.0007, 24),
    makeBoxPoly(119.8732, -0.8968, 0.0010, 0.0008, 30),
    makeBoxPoly(119.8698, -0.8958, 0.0009, 0.0008, 26),
    // Pesisir Besusu & Talise
    makeBoxPoly(119.8712, -0.8838, 0.0010, 0.0008, 38),
    makeBoxPoly(119.8748, -0.8832, 0.0011, 0.0007, 25),
    // Palu Selatan (Mall Tatura / Emy Saelan / Masomba / Birobuli)
    makeBoxPoly(119.8768, -0.9058, 0.0015, 0.0011, 24),
    makeBoxPoly(119.8746, -0.9095, 0.0011, 0.0009, 34),
    makeBoxPoly(119.8765, -0.9142, 0.0010, 0.0008, 28),
    makeBoxPoly(119.8825, -0.9138, 0.0011, 0.0008, 20),
    // Mantikulore & Kampus Untad
    makeBoxPoly(119.8932, -0.8808, 0.0014, 0.0010, 28),
    makeBoxPoly(119.8912, -0.8835, 0.0011, 0.0009, 22),
    makeBoxPoly(119.8882, -0.8868, 0.0010, 0.0008, 26),
    // Palu Barat & Diponegoro
    makeBoxPoly(119.8582, -0.8928, 0.0010, 0.0008, 32),
    makeBoxPoly(119.8548, -0.8898, 0.0013, 0.0009, 28),
    makeBoxPoly(119.8562, -0.8975, 0.0010, 0.0008, 24),
    makeBoxPoly(119.8515, -0.8945, 0.0011, 0.0008, 20),
    // Tatanga & Ulujadi
    makeBoxPoly(119.8545, -0.9145, 0.0011, 0.0008, 20),
    makeBoxPoly(119.8395, -0.8765, 0.0011, 0.0008, 22),
  ],
}

export function buildCorridorGeoJson(coords: [number, number][]): GeoJSON.FeatureCollection<GeoJSON.LineString> {
  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: {},
        geometry: {
          type: 'LineString',
          coordinates: coords,
        },
      },
    ],
  }
}

/**
 * MapLibre StyleSpecification bergaya Apple Maps 3D Navigation:
 * - Gedung 3D slate-biru matte lembut dengan pencahayaan fasad arah
 * - Jalan berlapis (trotoar, kerb, aspal slate-periwinkle, marka lajur putus-putus)
 * - Taman hijau teal (Freeway Park style) & perairan Teluk/Sungai Palu halus
 * - Pita rute pemantauan cyan bercahaya & label jalan berbentuk kapsul
 */
export function buildAppleMap3dStyle(
  theme: ThemeMode,
  corridorCoords: [number, number][] = PALU_CIVIC_CORRIDOR,
): MapLibreGL.StyleSpecification {
  const dark = theme === 'dark'

  const cBg = dark ? '#232e42' : '#e3eaf3'
  const cBlock = dark ? '#2a374f' : '#d8e1ee'
  const cPark = dark ? '#185c58' : '#b8e8d4'
  const cParkLine = dark ? '#28857f' : '#7dd3b0'
  const cWater = dark ? '#163357' : '#7ab8f5'

  const cRoadCurb = dark ? '#161f30' : '#bcc9dc'
  const cSidewalk = dark ? '#374863' : '#dce4f0'
  const cRoadMinor = dark ? '#536789' : '#f3f6fb'
  const cRoadMajor = dark ? '#6e85ac' : '#ffffff'
  const cLaneDash = dark ? '#b8cae8' : '#94a3b8'

  const bldgLow = dark ? '#485973' : '#cbd5e4'
  const bldgMid = dark ? '#5b7090' : '#dae2ef'
  const bldgHigh = dark ? '#6f87ab' : '#ebf0f8'

  return {
    version: 8,
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    light: {
      anchor: 'viewport',
      color: '#ffffff',
      intensity: dark ? 0.38 : 0.3,
      position: [1.35, 215, 36],
    },
    sources: {
      openmaptiles: {
        type: 'vector',
        url: 'https://tiles.openfreemap.org/planet',
      },
      'palu-corridor': {
        type: 'geojson',
        data: buildCorridorGeoJson(corridorCoords),
      },
      'palu-landmarks': {
        type: 'geojson',
        data: PALU_LANDMARK_BUILDINGS_GEOJSON,
      },
      'palu-districts': {
        type: 'geojson',
        data: PALU_DISTRICTS_GEOJSON,
      },
    },
    layers: [
      {
        id: 'background',
        type: 'background',
        paint: { 'background-color': cBg },
      },
      {
        id: 'landuse-blocks',
        type: 'fill',
        source: 'openmaptiles',
        'source-layer': 'landuse',
        paint: {
          'fill-color': [
            'match',
            ['get', 'class'],
            ['park', 'grass', 'cemetery', 'pitch', 'stadium'],
            cPark,
            cBlock,
          ],
          'fill-opacity': 0.85,
        },
      },
      {
        id: 'park-fill',
        type: 'fill',
        source: 'openmaptiles',
        'source-layer': 'park',
        paint: {
          'fill-color': cPark,
          'fill-opacity': 0.92,
        },
      },
      {
        id: 'park-outline',
        type: 'line',
        source: 'openmaptiles',
        'source-layer': 'park',
        paint: {
          'line-color': cParkLine,
          'line-width': 1.2,
          'line-opacity': 0.7,
        },
      },
      {
        id: 'waterway-line',
        type: 'line',
        source: 'openmaptiles',
        'source-layer': 'waterway',
        paint: {
          'line-color': cWater,
          'line-width': ['interpolate', ['linear'], ['zoom'], 11, 2, 15, 10, 18, 22],
        },
      },
      {
        id: 'water-fill',
        type: 'fill',
        source: 'openmaptiles',
        'source-layer': 'water',
        paint: {
          'fill-color': cWater,
        },
      },

      // --- JALAN BERLAPIS ALA APPLE MAPS 3D ---
      {
        id: 'road-curb-major',
        type: 'line',
        source: 'openmaptiles',
        'source-layer': 'transportation',
        filter: ['in', 'class', 'motorway', 'trunk', 'primary', 'secondary', 'tertiary'],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': cRoadCurb,
          'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 11, 2.2, 14, 9, 16, 24, 18, 52],
        },
      },
      {
        id: 'road-sidewalk-major',
        type: 'line',
        source: 'openmaptiles',
        'source-layer': 'transportation',
        filter: ['in', 'class', 'motorway', 'trunk', 'primary', 'secondary', 'tertiary'],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': cSidewalk,
          'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 11, 1.8, 14, 7.5, 16, 20.5, 18, 45],
        },
      },
      {
        id: 'road-curb-minor',
        type: 'line',
        source: 'openmaptiles',
        'source-layer': 'transportation',
        filter: ['in', 'class', 'minor', 'service'],
        minzoom: 13,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': cRoadCurb,
          'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 13, 1.4, 15, 5.5, 17, 16, 18, 26],
        },
      },
      {
        id: 'road-fill-minor',
        type: 'line',
        source: 'openmaptiles',
        'source-layer': 'transportation',
        filter: ['in', 'class', 'minor', 'service'],
        minzoom: 13,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': cRoadMinor,
          'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 13, 1, 15, 4, 17, 12, 18, 20],
        },
      },
      {
        id: 'road-fill-major',
        type: 'line',
        source: 'openmaptiles',
        'source-layer': 'transportation',
        filter: ['in', 'class', 'motorway', 'trunk', 'primary', 'secondary', 'tertiary'],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': cRoadMajor,
          'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 11, 1.3, 14, 5.4, 16, 15.5, 18, 35],
        },
      },
      {
        id: 'road-lane-markings',
        type: 'line',
        source: 'openmaptiles',
        'source-layer': 'transportation',
        filter: ['in', 'class', 'motorway', 'trunk', 'primary', 'secondary'],
        minzoom: 14,
        paint: {
          'line-color': cLaneDash,
          'line-opacity': 0.5,
          'line-width': ['interpolate', ['linear'], ['zoom'], 14, 0.8, 17, 1.8],
          'line-dasharray': [2, 2.4],
        },
      },

      // --- PITA RUTE PEMANTAUAN CYAN BERCAHAYA ---
      {
        id: 'corridor-glow',
        type: 'line',
        source: 'palu-corridor',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': '#06b6d4',
          'line-width': ['interpolate', ['linear'], ['zoom'], 11, 6, 15, 14, 17, 22],
          'line-blur': 5,
          'line-opacity': 0.36,
        },
      },
      {
        id: 'corridor-core',
        type: 'line',
        source: 'palu-corridor',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': '#22d3ee',
          'line-width': ['interpolate', ['linear'], ['zoom'], 11, 2.6, 15, 6, 17, 10],
          'line-opacity': 0.94,
        },
      },

      // --- GEDUNG 3D (LANDMARK SATU PALU + RIBUAN GEDUNG OSM ASLI) ---
      {
        id: 'palu-landmarks-3d',
        type: 'fill-extrusion',
        source: 'palu-landmarks',
        minzoom: 10.5,
        paint: {
          'fill-extrusion-color': [
            'interpolate',
            ['linear'],
            ['get', 'height'],
            15,
            bldgLow,
            28,
            bldgMid,
            42,
            bldgHigh,
          ],
          'fill-extrusion-height': ['get', 'height'],
          'fill-extrusion-base': ['get', 'base'],
          'fill-extrusion-opacity': 0.9,
          'fill-extrusion-vertical-gradient': true,
        },
      },
      {
        id: 'osm-buildings-3d',
        type: 'fill-extrusion',
        source: 'openmaptiles',
        'source-layer': 'building',
        minzoom: 13,
        paint: {
          'fill-extrusion-color': [
            'interpolate',
            ['linear'],
            ['coalesce', ['get', 'render_height'], 11],
            0,
            bldgLow,
            16,
            bldgMid,
            38,
            bldgHigh,
          ],
          'fill-extrusion-height': [
            'interpolate',
            ['linear'],
            ['zoom'],
            13,
            0,
            13.6,
            ['coalesce', ['get', 'render_height'], 11],
          ],
          'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
          'fill-extrusion-opacity': 0.9,
          'fill-extrusion-vertical-gradient': true,
        },
      },

      // --- LABEL JALAN KAPSUL, TAMAN, & 8 KECAMATAN KOTA PALU ---
      {
        id: 'road-labels',
        type: 'symbol',
        source: 'openmaptiles',
        'source-layer': 'transportation_name',
        minzoom: 13.5,
        layout: {
          'symbol-placement': 'line',
          'text-field': ['coalesce', ['get', 'name:latin'], ['get', 'name']],
          'text-font': ['Noto Sans Bold'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 13.5, 10, 16, 12.5],
          'text-letter-spacing': 0.02,
        },
        paint: {
          'text-color': dark ? '#f1f5f9' : '#1e293b',
          'text-halo-color': dark ? '#2a3950' : '#ffffff',
          'text-halo-width': 3.2,
          'text-halo-blur': 0.5,
        },
      },
      {
        id: 'palu-park-labels',
        type: 'symbol',
        source: 'palu-districts',
        filter: ['==', ['get', 'kind'], 'park'],
        minzoom: 12.2,
        layout: {
          'text-field': ['get', 'name'],
          'text-font': ['Noto Sans Bold'],
          'text-size': 11.5,
        },
        paint: {
          'text-color': dark ? '#6ee7b7' : '#047857',
          'text-halo-color': dark ? '#113634' : '#ffffff',
          'text-halo-width': 2.2,
        },
      },
      {
        id: 'palu-district-labels',
        type: 'symbol',
        source: 'palu-districts',
        filter: ['!=', ['get', 'kind'], 'park'],
        minzoom: 10,
        maxzoom: 15.2,
        layout: {
          'text-field': ['get', 'name'],
          'text-font': ['Noto Sans Bold'],
          'text-size': ['match', ['get', 'kind'], 'water', 12, 11],
          'text-letter-spacing': 0.04,
        },
        paint: {
          'text-color': [
            'match',
            ['get', 'kind'],
            'water',
            dark ? '#7dd3fc' : '#0369a1',
            dark ? '#e2e8f0' : '#1e293b',
          ],
          'text-halo-color': dark ? '#172234' : '#ffffff',
          'text-halo-width': 2.5,
        },
      },
    ],
  }
}
