/**
 * The globe's close-zoom borders: Natural Earth 50m, with Denmark at 10m.
 *
 *   node scripts/make-globe-borders.mjs [50m.geojson] [10m.geojson]
 *
 * `data/geo/countries.json` (110m, simplified to 0.22°) is right for the globe
 * from a distance. Dived in on a single country it is not: the Netherlands is
 * a pentagon. (The build also reads this finer layer, to put a country's light
 * at the middle of its outline: src/lib/geo.mjs visualCentre.)
 * This writes a finer layer to `src/assets/geo/borders-50m.json`, which the
 * multi-level globe uses from its first frame for consistent camera fits.
 * Single-country pages can still request it on demand.
 *
 * Ids are made exactly as `make-basemap.mjs` makes them, so a country is the
 * same id in both layers and the globe can swap one for the other.
 *
 * Source: Natural Earth 1:50m Admin 0 – Countries, public domain,
 * https://www.naturalearthdata.com/downloads/50m-cultural-vectors/ — fetched
 * from the project's own GitHub mirror when no path is given.
 */
import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const URL50 = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_countries.geojson';
const URL10 = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.1/geojson/ne_10m_admin_0_countries.geojson';
const CACHE = path.join(ROOT, '.cache', 'geo', 'ne50m.geojson');
const CACHE10 = path.join(ROOT, '.cache', 'geo', 'ne10m-v5.1.1.geojson');
const OUT = path.join(ROOT, 'src', 'assets', 'geo', 'borders-50m.json');

/** Degrees, ~1.5 km. A country level frames a small country (Denmark) at a
    few kilometres a pixel, and at 0.05° its islands were triangles (globe
    levels round 1, 6 October 2026): 742 KB raw, 259 KB gzip, fetched only
    once the camera comes down to a country. */
const TOLERANCE = 0.015;
/** Square degrees. Islands smaller than this are dropped. */
const MIN_AREA = 0.006;

function simplifyRing(ring, tolerance) {
  const open = ring.slice(0, -1);
  if (open.length < 4) return ring;
  const half = Math.floor(open.length / 2);
  const a = simplify(open.slice(0, half + 1), tolerance);
  const b = simplify([...open.slice(half), open[0]], tolerance);
  return [...a.slice(0, -1), ...b];
}

function simplify(points, tolerance) {
  if (points.length < 3) return points;
  let maxDist = 0, index = 0;
  const [ax, ay] = points[0];
  const [bx, by] = points[points.length - 1];
  const dx = bx - ax, dy = by - ay;
  const denom = Math.hypot(dx, dy) || 1;
  for (let i = 1; i < points.length - 1; i++) {
    const [px, py] = points[i];
    const dist = Math.abs(dy * px - dx * py + bx * ay - by * ax) / denom;
    if (dist > maxDist) { maxDist = dist; index = i; }
  }
  if (maxDist <= tolerance) return [points[0], points[points.length - 1]];
  return [...simplify(points.slice(0, index + 1), tolerance).slice(0, -1), ...simplify(points.slice(index), tolerance)];
}

function area(ring) {
  let a = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) a += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
  return Math.abs(a / 2);
}

async function readGeometry(given, cache, url) {
  if (given) return JSON.parse(await fs.readFile(given, 'utf8'));
  try {
    return JSON.parse(await fs.readFile(cache, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${url}: ${res.status}`);
    const text = await res.text();
    await fs.mkdir(path.dirname(cache), { recursive: true });
    await fs.writeFile(cache, text);
    return JSON.parse(text);
  }
}

const [raw, detail] = await Promise.all([
  readGeometry(process.argv[2], CACHE, URL50),
  readGeometry(process.argv[3], CACHE10, URL10),
]);
const countryCode = (f) => (f.properties.ISO_A2_EH || f.properties.ISO_A2 || '').toLowerCase().replace('-99', '') || null;
const denmark = detail.features.find((f) => countryCode(f) === 'dk');
if (!denmark) throw new Error('Natural Earth 10m Denmark geometry is missing');

const out = [];
let pointsOut = 0;
for (const f of raw.features) {
  const id = countryCode(f);
  const detailed = id === 'dk';
  const g = detailed ? denmark.geometry : f.geometry;
  const tolerance = detailed ? 0.006 : TOLERANCE;
  const minArea = detailed ? 0.0006 : MIN_AREA;
  const precision = detailed ? 1000 : 100;
  const round = (n) => Math.round(n * precision) / precision;
  if (!g) continue;
  const polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
  const rings = [];
  for (const poly of polys) {
    const ring = poly[0];
    if (!ring || ring.length < 4 || area(ring) < minArea) continue;
    const small = simplifyRing(ring, tolerance).map(([lon, lat]) => [round(lon), round(lat)]);
    if (small.length < 4) continue;
    pointsOut += small.length;
    rings.push(small.flat());
  }
  if (!rings.length) continue;
  out.push({
    id,
    name: f.properties.ADMIN || f.properties.SOVEREIGNT || '',
    rings,
  });
}

const json = JSON.stringify({
  source: 'Natural Earth admin 0 countries, 50m worldwide and 10m Denmark, public domain',
  url: 'https://www.naturalearthdata.com/',
  simplifiedToDegrees: TOLERANCE,
  countries: out,
});
await fs.mkdir(path.dirname(OUT), { recursive: true });
await fs.writeFile(OUT, json);
const { gzipSync } = await import('node:zlib');
console.log(`${out.length} countries · ${pointsOut} points · ${(json.length / 1024).toFixed(0)} KB raw · ${(gzipSync(json).length / 1024).toFixed(0)} KB gzip`);
