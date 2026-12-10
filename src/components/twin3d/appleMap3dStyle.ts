import type * as MapLibreGL from 'maplibre-gl'
import type * as GeoJSON from 'geojson'
import { statusHex } from '../../data'
import type { Report } from '../../lib/store'
import type { ThemeMode } from '../../lib/theme'

/** Label 8 kecamatan, Teluk Palu, dan ruang terbuka utama. */
export const PALU_DISTRICTS_GEOJSON: GeoJSON.FeatureCollection<GeoJSON.Point> = {
  type: 'FeatureCollection',
  features: [
    { type: 'Feature', properties: { name: 'Teluk Palu', kind: 'water' }, geometry: { type: 'Point', coordinates: [119.863, -0.864] } },
    { type: 'Feature', properties: { name: 'Palu Timur', kind: 'district' }, geometry: { type: 'Point', coordinates: [119.8775, -0.8942] } },
    { type: 'Feature', properties: { name: 'Palu Barat', kind: 'district' }, geometry: { type: 'Point', coordinates: [119.8565, -0.8925] } },
    { type: 'Feature', properties: { name: 'Palu Selatan', kind: 'district' }, geometry: { type: 'Point', coordinates: [119.8745, -0.9145] } },
    { type: 'Feature', properties: { name: 'Mantikulore', kind: 'district' }, geometry: { type: 'Point', coordinates: [119.8905, -0.8855] } },
    { type: 'Feature', properties: { name: 'Tatanga', kind: 'district' }, geometry: { type: 'Point', coordinates: [119.8535, -0.9185] } },
    { type: 'Feature', properties: { name: 'Ulujadi', kind: 'district' }, geometry: { type: 'Point', coordinates: [119.8375, -0.8745] } },
    { type: 'Feature', properties: { name: 'Palu Utara', kind: 'district' }, geometry: { type: 'Point', coordinates: [119.882, -0.789] } },
    { type: 'Feature', properties: { name: 'Tawaeli', kind: 'district' }, geometry: { type: 'Point', coordinates: [119.872, -0.725] } },
    { type: 'Feature', properties: { name: 'Taman Vatulemo', kind: 'park' }, geometry: { type: 'Point', coordinates: [119.8842, -0.8992] } },
    { type: 'Feature', properties: { name: 'Pantai Talise', kind: 'park' }, geometry: { type: 'Point', coordinates: [119.8775, -0.8805] } },
  ],
}

/** Poligon berotasi / oktagonal agar landmark berundak tidak tampak kaku di zoom menengah. */
function makeRotatedPoly(
  lng: number,
  lat: number,
  wDeg: number,
  dDeg: number,
  angleDeg: number,
  height: number,
  base = 0,
): GeoJSON.Feature<GeoJSON.Polygon> {
  const rad = (angleDeg * Math.PI) / 180
  const cos = Math.cos(rad)
  const sin = Math.sin(rad)
  const hw = wDeg / 2
  const hd = dDeg / 2
  const corners: [number, number][] = [
    [-hw, -hd],
    [hw, -hd],
    [hw, hd],
    [-hw, hd],
    [-hw, -hd],
  ].map(([dx, dy]) => [lng + dx * cos - dy * sin, lat + dx * sin + dy * cos])
  return {
    type: 'Feature',
    properties: { height, base },
    geometry: { type: 'Polygon', coordinates: [corners] },
  }
}

function makeOctagonPoly(
  lng: number,
  lat: number,
  rDeg: number,
  height: number,
  base = 0,
): GeoJSON.Feature<GeoJSON.Polygon> {
  const pts: [number, number][] = []
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * Math.PI * 2
    pts.push([lng + Math.cos(a) * rDeg, lat + Math.sin(a) * rDeg])
  }
  return {
    type: 'Feature',
    properties: { height, base },
    geometry: { type: 'Polygon', coordinates: [pts] },
  }
}

/** Kompleks landmark berundak (podium + menara + rotunda) untuk memperkaya skyline Satu Palu (zoom 10.5 - 13.5). */
export const PALU_LANDMARK_BUILDINGS_GEOJSON: GeoJSON.FeatureCollection<GeoJSON.Polygon> = {
  type: 'FeatureCollection',
  features: [
    // Balai Kota & Kawasan Vatulemo (berundak + rotunda)
    makeRotatedPoly(119.8856, -0.8992, 0.0014, 0.0008, -8, 22),
    makeRotatedPoly(119.8856, -0.8992, 0.0008, 0.0005, -8, 36, 22),
    makeOctagonPoly(119.8856, -0.8992, 0.00024, 46, 36),
    // Koridor Sam Ratulangi & Sudirman
    makeRotatedPoly(119.8773, -0.8952, 0.00085, 0.00065, 12, 26),
    makeRotatedPoly(119.8773, -0.8952, 0.00055, 0.00045, 12, 54, 26),
    makeOctagonPoly(119.8755, -0.8935, 0.00042, 42),
    makeRotatedPoly(119.8775, -0.8912, 0.0009, 0.0006, -6, 34),
    makeRotatedPoly(119.8754, -0.8886, 0.00075, 0.00065, 15, 44),
    makeRotatedPoly(119.8732, -0.8968, 0.0009, 0.00065, -10, 38),
    // Pesisir Besusu & Talise
    makeOctagonPoly(119.8712, -0.8836, 0.00048, 30),
    makeOctagonPoly(119.8712, -0.8836, 0.00028, 48, 30),
    makeRotatedPoly(119.8748, -0.8831, 0.00095, 0.00055, -18, 32),
    // Palu Selatan (Tatura / Emy Saelan / Birobuli)
    makeRotatedPoly(119.8768, -0.9058, 0.0014, 0.0009, 6, 24),
    makeRotatedPoly(119.8768, -0.9058, 0.0008, 0.0005, 6, 38, 24),
    makeRotatedPoly(119.8746, -0.9095, 0.0009, 0.0007, -12, 40),
    makeRotatedPoly(119.8765, -0.9142, 0.00085, 0.00065, 8, 32),
    // Mantikulore & Kampus Untad
    makeRotatedPoly(119.8932, -0.8808, 0.0013, 0.00075, -22, 26),
    makeOctagonPoly(119.8932, -0.8808, 0.00032, 40, 26),
    makeRotatedPoly(119.8884, -0.8868, 0.00085, 0.00065, -14, 30),
    // Palu Barat, Tatanga & Ulujadi
    makeRotatedPoly(119.8582, -0.8928, 0.0009, 0.00065, 14, 38),
    makeRotatedPoly(119.8548, -0.8898, 0.0011, 0.0007, -9, 32),
    makeRotatedPoly(119.8545, -0.9145, 0.0009, 0.00065, 11, 26),
    makeRotatedPoly(119.8395, -0.8765, 0.0009, 0.00065, 24, 28),
  ],
}

/** Lingkaran aura 3D di permukaan jalan tepat di bawah setiap pin laporan agar menyatu dengan ruang 3D. */
export function buildReportAurasGeoJson(
  reports: Report[],
  selectedId: string | null,
): GeoJSON.FeatureCollection<GeoJSON.Point> {
  return {
    type: 'FeatureCollection',
    features: reports
      .filter((r) => r.lat != null && r.lng != null)
      .map((r) => ({
        type: 'Feature',
        properties: {
          id: r.id,
          color: statusHex[r.status],
          selected: r.id === selectedId ? 1 : 0,
        },
        geometry: {
          type: 'Point',
          coordinates: [r.lng!, r.lat!],
        },
      })),
  }
}

/**
 * MapLibre StyleSpecification 3D Halus (Terrain DEM Pegunungan Lembah Palu + Horizon Sky + Gedung 3D Bergradasi):
 * - Kontur 3D asli Pegunungan Gawalise & Mantikulore menggunakan AWS Terrarium DEM (tanpa API key)
 * - Atmosfer langit & kabut horizon lembut ketika kamera dimiringkan (pitch 60+)
 * - Ekstrusi gedung OSM dengan skala proporsional, bayangan dasar (AO), dan gradasi cahaya fasad
 */
export function buildAppleMap3dStyle(
  theme: ThemeMode,
  aurasData: GeoJSON.FeatureCollection<GeoJSON.Point> = { type: 'FeatureCollection', features: [] },
): MapLibreGL.StyleSpecification {
  const dark = theme === 'dark'

  const cBg = dark ? '#1b2436' : '#eff3f8'
  const cBlock = dark ? '#243047' : '#e4eaf2'
  const cPark = dark ? '#1f4d43' : '#ccead9'
  const cParkLine = dark ? '#2f7364' : '#86efac'
  const cWater = dark ? '#173763' : '#93c5fd'

  const cRoadCurb = dark ? '#131b2b' : '#cbd5e1'
  const cSidewalk = dark ? '#2f3e59' : '#e2e8f0'
  const cRoadMinor = dark ? '#415373' : '#f8fafc'
  const cRoadMajor = dark ? '#587099' : '#ffffff'
  const cLaneDash = dark ? '#94a3b8' : '#cbd5e1'

  const bldgShadow = dark ? '#0f172a' : '#94a3b8'
  const bldgLow = dark ? '#3b4c6b' : '#d5deeb'
  const bldgMid = dark ? '#4f658c' : '#e6ecf5'
  const bldgHigh = dark ? '#6984b2' : '#f8fafc'

  // Ekspresi tinggi gedung OSM: mengangkat bangunan 1 lantai (3m) menjadi volume 3D yang jelas & proporsional
  const osmHeightExpr: MapLibreGL.ExpressionSpecification = [
    '+',
    10,
    ['*', ['coalesce', ['get', 'render_height'], 6], 2.2],
  ]

  return {
    version: 8,
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sky: {
      'sky-color': dark ? '#111a2b' : '#bfdbfe',
      'horizon-color': dark ? '#1e293b' : '#eff6ff',
      'fog-color': dark ? '#1b2436' : '#eff3f8',
      'sky-horizon-blend': 0.78,
      'horizon-fog-blend': 0.75,
      'fog-ground-blend': 0.68,
    },
    light: {
      anchor: 'viewport',
      color: dark ? '#e0f2fe' : '#ffffff',
      intensity: dark ? 0.48 : 0.38,
      position: [1.45, 220, 40],
    },
    terrain: {
      source: 'palu-dem',
      exaggeration: 1.32,
    },
    sources: {
      openmaptiles: {
        type: 'vector',
        url: 'https://tiles.openfreemap.org/planet',
      },
      'palu-dem': {
        type: 'raster-dem',
        tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
        tileSize: 256,
        maxzoom: 14,
        encoding: 'terrarium',
      },
      'palu-landmarks': {
        type: 'geojson',
        data: PALU_LANDMARK_BUILDINGS_GEOJSON,
      },
      'palu-districts': {
        type: 'geojson',
        data: PALU_DISTRICTS_GEOJSON,
      },
      'palu-auras': {
        type: 'geojson',
        data: aurasData,
      },
    },
    layers: [
      {
        id: 'background',
        type: 'background',
        paint: { 'background-color': cBg },
      },
      {
        id: 'terrain-hillshade',
        type: 'hillshade',
        source: 'palu-dem',
        paint: {
          'hillshade-exaggeration': dark ? 0.35 : 0.28,
          'hillshade-shadow-color': dark ? '#09111e' : '#8da2c0',
          'hillshade-highlight-color': dark ? '#476288' : '#ffffff',
          'hillshade-accent-color': dark ? '#1e3a5f' : '#cbd5e1',
        },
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
          'fill-opacity': 0.72,
        },
      },
      {
        id: 'park-fill',
        type: 'fill',
        source: 'openmaptiles',
        'source-layer': 'park',
        paint: {
          'fill-color': cPark,
          'fill-opacity': 0.88,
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
          'line-opacity': 0.65,
        },
      },
      {
        id: 'waterway-line',
        type: 'line',
        source: 'openmaptiles',
        'source-layer': 'waterway',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': cWater,
          'line-width': ['interpolate', ['linear'], ['zoom'], 11, 2.2, 15, 11, 18, 24],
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

      // --- JALAN MULTI-LAPIS HALUS ---
      {
        id: 'road-curb-major',
        type: 'line',
        source: 'openmaptiles',
        'source-layer': 'transportation',
        filter: ['in', 'class', 'motorway', 'trunk', 'primary', 'secondary', 'tertiary'],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': cRoadCurb,
          'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 11, 2.2, 14, 9.5, 16, 25, 18, 54],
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
          'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 11, 1.8, 14, 7.8, 16, 21, 18, 46],
        },
      },
      {
        id: 'road-curb-minor',
        type: 'line',
        source: 'openmaptiles',
        'source-layer': 'transportation',
        filter: ['in', 'class', 'minor', 'service'],
        minzoom: 12.8,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': cRoadCurb,
          'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 13, 1.5, 15, 5.8, 17, 16, 18, 26],
        },
      },
      {
        id: 'road-fill-minor',
        type: 'line',
        source: 'openmaptiles',
        'source-layer': 'transportation',
        filter: ['in', 'class', 'minor', 'service'],
        minzoom: 12.8,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': cRoadMinor,
          'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 13, 1.1, 15, 4.2, 17, 12, 18, 20],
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
          'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 11, 1.4, 14, 5.6, 16, 16, 18, 36],
        },
      },
      {
        id: 'road-lane-markings',
        type: 'line',
        source: 'openmaptiles',
        'source-layer': 'transportation',
        filter: ['in', 'class', 'motorway', 'trunk', 'primary', 'secondary'],
        minzoom: 13.8,
        paint: {
          'line-color': cLaneDash,
          'line-opacity': 0.52,
          'line-width': ['interpolate', ['linear'], ['zoom'], 14, 0.9, 17, 1.9],
          'line-dasharray': [2, 2.4],
        },
      },

      // --- AURA 3D DI PERMUKAAN TANAH BAWAH PIN LAPORAN ---
      {
        id: 'report-aura-outer',
        type: 'circle',
        source: 'palu-auras',
        paint: {
          'circle-pitch-alignment': 'map',
          'circle-pitch-scale': 'map',
          'circle-radius': [
            'interpolate',
            ['linear'],
            ['zoom'],
            11,
            ['case', ['==', ['get', 'selected'], 1], 14, 7],
            16,
            ['case', ['==', ['get', 'selected'], 1], 36, 18],
          ],
          'circle-color': ['get', 'color'],
          'circle-opacity': ['case', ['==', ['get', 'selected'], 1], 0.34, 0.18],
          'circle-blur': 0.65,
        },
      },
      {
        id: 'report-aura-ring',
        type: 'circle',
        source: 'palu-auras',
        paint: {
          'circle-pitch-alignment': 'map',
          'circle-pitch-scale': 'map',
          'circle-radius': [
            'interpolate',
            ['linear'],
            ['zoom'],
            11,
            ['case', ['==', ['get', 'selected'], 1], 8, 4],
            16,
            ['case', ['==', ['get', 'selected'], 1], 20, 9],
          ],
          'circle-color': 'rgba(0,0,0,0)',
          'circle-stroke-color': ['get', 'color'],
          'circle-stroke-width': ['case', ['==', ['get', 'selected'], 1], 2.2, 1.2],
          'circle-stroke-opacity': ['case', ['==', ['get', 'selected'], 1], 0.95, 0.55],
        },
      },

      // --- BAYANGAN DASAR (AMBIENT OCCLUSION) & GEDUNG 3D ---
      {
        id: 'osm-buildings-ao',
        type: 'fill',
        source: 'openmaptiles',
        'source-layer': 'building',
        minzoom: 13,
        paint: {
          'fill-color': bldgShadow,
          'fill-opacity': dark ? 0.36 : 0.2,
          'fill-translate': [2, 2],
        },
      },
      {
        id: 'palu-landmarks-3d',
        type: 'fill-extrusion',
        source: 'palu-landmarks',
        minzoom: 10.5,
        maxzoom: 13.8,
        paint: {
          'fill-extrusion-color': [
            'interpolate',
            ['linear'],
            ['get', 'height'],
            18,
            bldgLow,
            34,
            bldgMid,
            50,
            bldgHigh,
          ],
          'fill-extrusion-height': ['get', 'height'],
          'fill-extrusion-base': ['get', 'base'],
          'fill-extrusion-opacity': 0.92,
          'fill-extrusion-vertical-gradient': true,
        },
      },
      {
        id: 'osm-buildings-3d',
        type: 'fill-extrusion',
        source: 'openmaptiles',
        'source-layer': 'building',
        minzoom: 12.8,
        paint: {
          'fill-extrusion-color': [
            'interpolate',
            ['linear'],
            osmHeightExpr,
            12,
            bldgLow,
            26,
            bldgMid,
            52,
            bldgHigh,
          ],
          'fill-extrusion-height': [
            'interpolate',
            ['linear'],
            ['zoom'],
            12.8,
            4,
            13.6,
            osmHeightExpr,
          ],
          'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
          'fill-extrusion-opacity': 0.93,
          'fill-extrusion-vertical-gradient': true,
        },
      },

      // --- LABEL JALAN, TAMAN, & WILAYAH ---
      {
        id: 'road-labels',
        type: 'symbol',
        source: 'openmaptiles',
        'source-layer': 'transportation_name',
        minzoom: 13.4,
        layout: {
          'symbol-placement': 'line',
          'text-field': ['coalesce', ['get', 'name:latin'], ['get', 'name']],
          'text-font': ['Noto Sans Bold'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 13.4, 10, 16, 12.5],
          'text-letter-spacing': 0.02,
        },
        paint: {
          'text-color': dark ? '#f1f5f9' : '#1e293b',
          'text-halo-color': dark ? '#24344d' : '#ffffff',
          'text-halo-width': 3.4,
          'text-halo-blur': 0.6,
        },
      },
      {
        id: 'palu-park-labels',
        type: 'symbol',
        source: 'palu-districts',
        filter: ['==', ['get', 'kind'], 'park'],
        minzoom: 12,
        layout: {
          'text-field': ['get', 'name'],
          'text-font': ['Noto Sans Bold'],
          'text-size': 11.5,
        },
        paint: {
          'text-color': dark ? '#6ee7b7' : '#047857',
          'text-halo-color': dark ? '#0f2f2e' : '#ffffff',
          'text-halo-width': 2.4,
        },
      },
      {
        id: 'palu-district-labels',
        type: 'symbol',
        source: 'palu-districts',
        filter: ['!=', ['get', 'kind'], 'park'],
        minzoom: 10,
        maxzoom: 15,
        layout: {
          'text-field': ['get', 'name'],
          'text-font': ['Noto Sans Bold'],
          'text-size': ['match', ['get', 'kind'], 'water', 12.5, 11],
          'text-letter-spacing': 0.05,
        },
        paint: {
          'text-color': [
            'match',
            ['get', 'kind'],
            'water',
            dark ? '#7dd3fc' : '#0369a1',
            dark ? '#e2e8f0' : '#1e293b',
          ],
          'text-halo-color': dark ? '#131f33' : '#ffffff',
          'text-halo-width': 2.6,
        },
      },
    ],
  }
}
