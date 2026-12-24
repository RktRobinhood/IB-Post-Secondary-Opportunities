/** Student-facing guarantees for the country-level globe (ADR 0005).
 * Browser review checks drawing and phone layout; this gate covers the fallback,
 * motion contract, local assets and the places that must be available to choose.
 * Home/filter/history interactions execute the real listeners in test-controls.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { isEnglishStudyOption } from '../src/lib/schools.mjs';
import { continentOf } from '../src/lib/continents.mjs';
import { runGlobeRuntimeTests } from './lib/globe-runtime-test.mjs';
import { checkCountryDetailAssets } from './lib/globe-detail-assets.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const read = (file) => fsSync.readFileSync(path.join(ROOT, file), 'utf8');
const css = read('src/assets/css/primitives.css');
const siteCss = read('src/assets/css/site.css');
const entryJs = read('src/assets/js/map.js');
const globeJs = read('src/assets/js/globe.js');
const lifeJs = read('src/assets/js/atlas-life.js');
const primitives = read('src/lib/primitives.mjs');
const layout = read('src/lib/layout.mjs');
const worldWindowSrc = (primitives.match(/export function worldWindow\([\s\S]*?\n\}\n/) || [''])[0];
let failures = 0;
function check(name, fn) {
  try { fn(); console.log(`  ok    ${name}`); }
  catch (e) { failures++; console.log(`  FAIL  ${name}\n          ${String(e.message).slice(0, 800)}`); }
}
const decl = (source, selector, prop) => {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const block = source.match(new RegExp(`(?:^|\\n)${escaped}\\s*\\{([^}]*)\\}`));
  return block?.[1].match(new RegExp(`(?:^|;|\\n)\\s*${prop}\\s*:\\s*([^;]+)`))?.[1].trim() || null;
};
console.log('\nGlobe\n');

check('one local pastel globe replaces the satellite, street map and travel vehicle', () => {
  assert.ok(worldWindowSrc, 'worldWindow() is missing');
  assert.doesNotMatch(worldWindowSrc, /<svg/i, 'a second map is drawn before the globe');
  assert.equal(/globe-close|maplibre|world__vehicle|earth-day|earth-clouds|earth-detail|EOxCloudless|OpenFreeMap/i.test(entryJs + globeJs + css + primitives), false,
    'a removed mode is still referenced by the runtime or styles');
  for (const file of ['src/assets/js/globe-close.js', 'src/assets/vendor/maplibre-gl/maplibre-gl.js', 'src/assets/vendor/maplibre-gl/maplibre-gl.css', 'scripts/make-globe-textures.mjs']) {
    assert.equal(fsSync.existsSync(path.join(ROOT, file)), false, `${file} remains`);
  }
  assert.doesNotMatch(globeJs.replaceAll('http://www.w3.org/2000/svg', ''), /https?:\/\//, 'the globe depends on another host');
});

check('the globe loads near the viewport, with a stable transparent stage and eager still', () => {
  assert.match(entryJs, /await import\('\.\/globe\.js'\)/);
  assert.match(entryJs, /IntersectionObserver/);
  assert.doesNotMatch(entryJs, /^\s*import[^;]*['"]\.\/globe\.js['"]/m);
  assert.equal(decl(css, '.world__stage', 'background'), 'transparent');
  assert.match(decl(css, '.world__stage', 'border') || '', /^(0|none)$/);
  assert.match(decl(css, '.world__stage', 'aspect-ratio') || '', /^\d+ \/ \d+$/);
  assert.match(globeJs, /alpha: true, premultipliedAlpha: true/);
  assert.match(globeJs, /gl\.clearColor\(0, 0, 0, 0\)/);
  assert.match(worldWindowSrc, /loading="eager" fetchpriority="high"/);
  assert.match(layout, /rel="preload" as="image"/);
  for (const name of ['discover-map', 'index-countries']) for (const theme of ['', '-dark']) {
    const file = path.join(ROOT, 'src/assets/img/globe', `poster-${name}${theme}.webp`);
    const bytes = fsSync.statSync(file).size;
    assert.ok(bytes > 1000 && bytes < 90 * 1024, `${file}: ${bytes} bytes`);
  }
});

function fallbackFigure() {
  const rows = ['one', 'two'].map(id => ({
    dataset: { place: id }, badge: { textContent: '' }, attrs: new Map(),
    querySelector() { return this.badge; },
    toggleAttribute(k, on) { on ? this.attrs.set(k, '') : this.attrs.delete(k); },
    setAttribute(k, v) { this.attrs.set(k, v); },
    removeAttribute(k) { this.attrs.delete(k); },
  }));
  const fold = { open: false };
  return {
    rows, fold, dataset: {}, hasAttribute: () => false,
    querySelector: () => fold, querySelectorAll: () => rows,
  };
}
function fallbackController(figure, search) {
  const enhance = vm.runInNewContext(entryJs.replace('export function enhanceWorld', 'function enhanceWorld') + '\nenhanceWorld;', {
    URLSearchParams, location: { search }, window: {}, document: { querySelectorAll: () => [], addEventListener() {} },
  });
  return enhance(figure);
}
check('without WebGL, the real controller opens the list and keeps counts, dimming and selection usable', () => {
  for (const search of ['', '?map=off']) {
    const figure = fallbackFigure();
    const controller = fallbackController(figure, search);
    assert.equal(controller.mode, 'off');
    assert.equal(figure.dataset.globe, 'off');
    assert.equal(figure.fold.open, true);
    controller.setCounts(new Map([['one', 4]]), { selected: 'one' });
    assert.equal(figure.rows[0].badge.textContent, '4');
    assert.equal(figure.rows[0].attrs.get('aria-current'), 'true');
    assert.equal(figure.rows[1].attrs.has('data-dim'), true);
    controller.setCounts(new Map([['two', 2]]));
    assert.equal(figure.rows[0].attrs.has('aria-current'), false);
    assert.equal(figure.rows[1].badge.textContent, '2');
    assert.equal(figure.rows[1].attrs.has('data-dim'), false);
  }
});
check('failed or lost WebGL and JavaScript-off retain the list fallback', () => {
  assert.match(entryJs, /catch\s*\(err\)\s*\{[\s\S]{0,500}noGlobe\(/);
  assert.match(entryJs, /onFail:\s*\(\w*\)\s*=>\s*noGlobe\(/);
  assert.match(globeJs, /webglcontextlost/);
  assert.match(css, /:root:not\(\[data-js\]\) \.world__off/);
  assert.match(css, /\.world\[data-globe="off"\] \.world__off\s*\{\s*display:\s*block/);
  assert.match(worldWindowSrc, /class="world__off"/);
});

check('phone controls and card sit outside the stage, with thumb-sized controls', () => {
  assert.match(globeJs, /if \(narrowMQ\.matches\) \{\s*stage\.before\(controls\);\s*stage\.after\(card\);/);
  assert.equal(decl(css, '.world > .world__controls', 'position'), 'static');
  assert.equal(decl(css, '.world > .world__card', 'position'), 'relative');
  assert.match(css, /@media \(max-width: 44rem\)[\s\S]{0,200}\.world__stage\s*\{[^}]*aspect-ratio/);
  assert.match(siteCss, /--tap:\s*44px/);
  assert.match(css, /@media \(pointer: coarse\)\s*\{\s*\.world__pin::before, \.world__cluster::before\s*\{[^}]*width:\s*var\(--tap\)/);
});

check('the page scrolls until the globe is engaged, and one gesture steps one level', () => {
  const wheel = globeJs.match(/addEventListener\(\s*'wheel',\s*\(e\)\s*=>\s*\{([\s\S]{0,2500}?)\n  \}, \{ passive: false \}\);/)?.[1];
  assert.ok(wheel, 'wheel handler missing');
  const guard = wheel.search(/if\s*\(\s*!engaged\s*&&\s*!e\.ctrlKey\s*&&\s*!e\.metaKey\s*\)/);
  assert.ok(guard >= 0 && wheel.indexOf('e.preventDefault()') > guard, 'wheel cancels page scrolling before engagement');
  assert.match(globeJs, /touchAction\s*=\s*engaged \? 'none' : 'pan-y'/);
  assert.match(globeJs, /let pinch = null/);
  assert.match(globeJs, /wheelStep\(e\)/);
  assert.match(globeJs, /held < 900/);
});

check('the living atlas stays under the pins and out of the way', () => {
  assert.match(lifeJs, /setAttribute\('aria-hidden', 'true'\)/);
  assert.match(siteCss, /\.world__life\s*\{[^}]*pointer-events:\s*none/);
  assert.match(globeJs, /canvas\.after\(\.\.\.life\.layers\)/, 'the layer sits between the map and its pins');
  assert.match(globeJs, /if \(!best && atlas && toyAt\(x, y\)\) return life\.poke\(x, y\)/, 'a pin always wins the press');
  assert.match(globeJs, /the map is complete without it/);
});

check('the explorer moves by default with its own pause button, and rendering pauses offscreen and in hidden tabs', () => {
  // Owner decision, 22 December 2026: the explorer animates on every computer.
  assert.match(globeJs, /reducedMotion = \(\) => stillMap \|\| \(!focusedAtlas && motionMQ\.matches\)/);
  assert.match(globeJs, /'Play map animation' : 'Pause map animation'/);
  assert.match(globeJs, /localStorage\.setItem\(STILL_KEY/);
  const fly = globeJs.match(/function flyTo\([\s\S]*?\n  \}/)?.[0];
  assert.match(fly || '', /if \(instantZoom\(\)\) \{[\s\S]{0,200}Object\.assign\(view, to\)[\s\S]{0,200}return;/);
  assert.match(globeJs, /let idle = !reducedMotion\(\)/);
  assert.match(globeJs, /idle && !reducedMotion\(\)/);
  assert.match(globeJs, /document\.hidden/);
  assert.match(globeJs, /new IntersectionObserver/);
  const cap = Number(globeJs.match(/const DPR_CAP = ([\d.]+)/)?.[1]);
  assert.ok(cap > 0 && cap <= 2, 'device pixel ratio must be capped');
});

check('the list names every place and cards use real accessible links', () => {
  assert.doesNotMatch(worldWindowSrc, /tabindex/, 'the build adds a second tab stop per place');
  assert.match(globeJs, /class: 'world__pins', 'aria-hidden': 'true'/);
  assert.doesNotMatch(globeJs, /world__pin[^\n]*tabindex/i);
  assert.match(globeJs, /class: 'world__card-link', href/);
  assert.match(css, /\.world__card-link::after\s*\{[^}]*position:\s*absolute;[^}]*inset:\s*0/);
  assert.match(globeJs, /class: 'visually-hidden' \}, ` — \$\{label\}`\)/);
  assert.match(worldWindowSrc, /inst: s\.inst/);
  assert.match(worldWindowSrc, /schools: d\.schools/);
});

{
  const { load } = await import('../src/lib/data.mjs');
  const { centroid } = await import('../src/pages/destinations.mjs');
  const { insideRings, kmToRings } = await import('../src/lib/geo.mjs');
  const borders = JSON.parse(await fs.readFile(path.join(ROOT, 'src', 'assets', 'geo', 'borders-50m.json'), 'utf8'));
  const { LANES, WATERS, MARKS, HERDS, HERD, LAKES, LAIRS, FLOCKS, GREAT, FIGURES, smoothLane, watersAt, weighted } = await import('../src/assets/js/atlas-life.js');
  const art = await import('../src/assets/js/atlas-art.js');
  const { WATER_BODIES } = await import('../src/assets/js/atlas-lakes.js');
  const { BOATS } = await import('../src/assets/js/atlas-culture.js'), { FLYERS } = await import('../src/assets/js/atlas-fauna.js');
  check('old sea routes keep to the water from port to port', () => {
    const boxes = borders.countries.flatMap((c) => c.rings.map((ring) => {
      let [w, s, e, n] = [180, 90, -180, -90];
      for (let i = 0; i < ring.length; i += 2) { w = Math.min(w, ring[i]); e = Math.max(e, ring[i]); s = Math.min(s, ring[i + 1]); n = Math.max(n, ring[i + 1]); }
      return { id: c.id || c.name, ring, w, s, e, n };
    }));
    const aground = [];
    for (const [from, to, fleet, points] of LANES) {
      assert.ok(from && to && Object.keys(fleet).length && points.length > 1, `${from} to ${to}`);
      for (const [lat, lon] of smoothLane(points, 0.1)) {
        const hit = boxes.find((b) => lon >= b.w && lon <= b.e && lat >= b.s && lat <= b.n && insideRings(lat, lon, [b.ring]));
        if (hit) { aground.push(`${from} to ${to}: ${hit.id} at ${lat.toFixed(1)},${lon.toFixed(1)}`); break; }
      }
    }
    assert.deepEqual(aground, []);
  });
  check('everyone cast on the map has been drawn, and answers a press', () => {
    const drawn = { ...art.SHIPS, ...art.CREATURES };
    const cast = [...LANES.map((l) => l[2]), ...WATERS.flatMap((w) => w.slice(4))].flatMap((t) => Object.keys(t));
    for (const who of new Set(cast)) assert.equal(typeof drawn[who.split(':')[0]], 'function', who);
    const cast2 = [...MARKS.map(([k, , id]) => [FIGURES, k, id]), ...HERDS.flatMap(([id, , , kinds]) => kinds.split(' ').map((k) => [HERD, k.split(':')[0], id])), ...LAKES.map(([k, id]) => [BOATS, k, id])];
    for (const [table, kind, country] of cast2) { assert.equal(typeof table[kind], 'function', kind); assert.ok(borders.countries.some((c) => c.id === country), country); }
    const source = ['art', 'animals', 'fauna', 'sites', 'heritage', 'culture'].map((n) => read(`src/assets/js/atlas-${n}.js`)).join('\n');
    for (const kind of Object.keys({ ...FIGURES, ...HERD, ...BOATS })) assert.match(source, new RegExp(`function ${kind}\\(c, t, \\{[^}]*poke`), `${kind} has its own trick`);
    for (const f of FLOCKS) for (const bird of Object.keys(f[4])) assert.ok(FLYERS.includes(bird), bird);
    for (const [who] of LAIRS) assert.equal(typeof art.CREATURES[who.split(':')[0]], 'function', who);
    // Enough of a choice that a country is not the same animal every time.
    for (const id of ['dk', 'gb', 'de', 'fr', 'es', 'it', 'pl', 'nl', 'se', 'no', 'us', 'ca', 'au', 'cn', 'in', 'jp']) assert.ok(new Set(HERDS.filter((h) => h[0] === id).flatMap((h) => h[3].split(' '))).size >= 5, id);
  });
  check('landmarks stand in their own country, or in the sea beside it', () => {
    const astray = [];
    for (const [kind, , id, lat, lon, place] of MARKS) {
      const { rings } = borders.countries.find((c) => c.id === id);
      if (!insideRings(lat, lon, rings) && (!place || kmToRings(lat, lon, rings) > 160)) astray.push(`${place || kind} (${id})`);
    }
    for (const [id, lat, lon, kinds] of HERDS) if (!insideRings(lat, lon, borders.countries.find((c) => c.id === id).rings)) astray.push(`${kinds} (${id})`);
    const ashore = (lat, lon) => borders.countries.find((c) => insideRings(lat, lon, c.rings))?.id;
    for (const [who, lat, lon] of LAIRS) if (ashore(lat, lon)) astray.push(`${who}'s lair at ${lat},${lon}`);
    for (const [name, look, ...points] of GREAT) if (look === 'reef') { for (const [lat, lon] of points) if (ashore(lat, lon)) astray.push(name); } else if (look === 'wall') for (const [lat, lon] of points.slice(0, -1)) if (ashore(lat, lon) !== 'cn') astray.push(`${name} at ${lat},${lon}`);
    // A bridge needs water: only straits, never a viaduct drawn on bare land.
    assert.deepEqual(MARKS.filter((m) => m[0] === 'bridge').map((m) => m[5]).sort(), ['Great Belt Bridge', 'Çanakkale Bridge'].sort());
    // An inland boat keeps to its lake; the rest are on lagoons and small lakes.
    for (const [kind, id, a, b] of LAKES) { const on = [0, 0.5, 1].map((u) => WATER_BODIES.find(([, ...v]) => insideRings(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, [v]))?.[0]); if (new Set(on).size > 1) astray.push(`${kind} (${id}) leaves the water`); }
    assert.deepEqual(astray, []);
    // One spot each: a view may show or hide a landmark, never move it. Only
    // what roams is moved, and only by walking.
    assert.match(read('src/assets/js/atlas-life.js'), /if \(m\.roams\) amble\(m, dt\)/);
    assert.equal(read('src/assets/js/atlas-life.js').match(/\bm\.xyz = toXYZ/g).length, 1);
  });
  check('each sea has its own monsters, and they are kept apart from wildlife', () => {
    assert.ok(watersAt(61, 3).monsters.kraken && watersAt(57.5, -5).monsters.nessie && watersAt(37, 23).monsters.hydra && watersAt(37, 136).monsters.umibozu);
    assert.ok(watersAt(60, 3).ships.longship && watersAt(28, 122).ships.junk && watersAt(50, -3).ships['tallship:british']);
    for (const w of WATERS) assert.ok(!Object.keys(w[5]).some((k) => w[6][k]), 'monster among the wildlife');
    assert.equal(weighted({ a: 1, b: 0 }), 'a');
  });
  const ringsOf = new Map();
  for (const c of borders.countries) if (c.id) ringsOf.set(c.id, [...(ringsOf.get(c.id) || []), ...c.rings]);
  const site = await load({ quiet: true });
  const lights = [];
  for (const c of site.countries) {
    const at = centroid(c);
    if (at) lights.push({ what: `${c.name} (its country light)`, country: c.code, ...at });
    for (const i of c.institutions || []) if (i.coords) lights.push({ what: i.shortName || i.name, country: c.code, ...i.coords });
  }
  for (const p of site.graph?.places?.values() || []) {
    if (p.coordinates && p.destination) lights.push({ what: p.id, country: p.destination, ...p.coordinates });
  }
  const ABROAD = new Map([
    ['hu-vienna-austria', 'Central European University is accredited in Hungary and teaches in Vienna'],
  ]);
  const placeOf = new Map();
  for (const c of site.countries) for (const i of c.institutions || []) if (i.place) placeOf.set(i.shortName || i.name, i.place);
  const misplaced = lights
    .filter((l) => !ABROAD.has(l.what) && !ABROAD.has(placeOf.get(l.what)))
    .filter((l) => ringsOf.has(l.country))
    .filter((l) => {
      const rings = ringsOf.get(l.country);
      return !insideRings(l.lat, l.lon, rings) && kmToRings(l.lat, l.lon, rings) > 30;
    })
    .map((l) => `${l.what} [${l.country}] at ${l.lat.toFixed(2)}, ${l.lon.toFixed(2)}`);
  check(`every light sits inside its own country (${lights.length} lights, within 30 km of the 50m outline)`, () => {
    assert.deepEqual(misplaced, [], 'these lights are drawn outside their own country');
  });

  const shallow = [];
  for (const c of site.countries) {
    const rings = ringsOf.get(c.code);
    const at = centroid(c);
    if (!rings || !at) continue;
    let w = Infinity, e = -Infinity, s = Infinity, n = -Infinity;
    for (const r of rings) for (let i = 0; i < r.length; i += 2) { w = Math.min(w, r[i]); e = Math.max(e, r[i]); s = Math.min(s, r[i + 1]); n = Math.max(n, r[i + 1]); }
    let deepest = 0;
    const N = 36;
    for (let i = 0; i <= N; i++) {
      for (let j = 0; j <= N; j++) {
        const lat = s + ((n - s) * i) / N, lon = w + ((e - w) * j) / N;
        if (insideRings(lat, lon, rings)) deepest = Math.max(deepest, kmToRings(lat, lon, rings));
      }
    }
    const depth = insideRings(at.lat, at.lon, rings) ? kmToRings(at.lat, at.lon, rings) : 0;
    if (depth < deepest / 3) shallow.push(`${c.code}: ${Math.round(depth)} km deep, the country goes to ${Math.round(deepest)} km`);
  }
  check('every country\'s light is at its middle, not at a campus near its edge', () => {
    assert.deepEqual(shallow, [], 'these country lights sit near an edge rather than in the middle');
  });

  const { schoolsOf } = await import('../src/pages/destinations.mjs');
  const missing = [];
  const initials = [];
  let schoolCount = 0, withPhoto = 0;
  for (const c of site.countries) {
    const list = schoolsOf(site, c);
    if (c.researchDepth?.tier !== 'outline') {
      schoolCount += list.length;
      withPhoto += list.filter((x) => x.image).length;
    }
    const fullName = new Map((c.institutions || []).map((i) => [i.key || i.id, i.name]));
    for (const x of list) {
      const full = fullName.get(x.id);
      if (x.name === full) continue;
      const words = new Set(full.toLowerCase().split(/[^\p{L}'’-]+/u));
      if (full.length <= 26 || !x.name.split(/\s+/).every((w) => words.has(w.toLowerCase()))) initials.push(`${x.id}: "${x.name}" for "${full}"`);
    }
    initials.push(...list.filter((x) => /^[A-Z][A-Za-z]?[A-Z][A-Z-]*$/.test(x.name) && fullName.get(x.id) !== x.name).map((x) => `${x.id}: ${x.name}`));
    const ids = new Set(list.map((s) => s.id));
    for (const i of c.institutions || []) {
      if (isEnglishStudyOption(i) && i.coords && i.href && !ids.has(i.key)) missing.push(`${c.code}: ${i.key}`);
    }
  }
  check('every public institution with a position rides on its country\'s light, for the globe\'s schools level', () => {
    assert.deepEqual(missing, [], 'these institutions would never show as their own dot when their country is zoomed into');
    assert.deepEqual(initials, [], 'these schools are named by their initials on the globe');
    assert.ok(withPhoto >= schoolCount * 0.8, `only ${withPhoto} of ${schoolCount} schools on the globe carry a photograph for their card`);
  });
}

check('every country names a continent from the shared vocabulary', () => {
  for (const file of fsSync.readdirSync(path.join(ROOT, 'data/countries')).filter(f => f.endsWith('.json'))) {
    const record = JSON.parse(read(`data/countries/${file}`));
    assert.ok(continentOf(record), `${file} has no known continent`);
  }
});

check('every destination has bounded and clipped 10m detail with proven islands, water and date-line coverage', () => checkCountryDetailAssets(ROOT));

try {
  const scenarios = await runGlobeRuntimeTests();
  console.log(`  ok    real mount, counts, choices, navigation and gestures (${scenarios} DOM/WebGL-double scenarios; no pixel validation)`);
} catch (error) {
  failures++;
  console.log(`  FAIL  globe runtime: ${error.message}`);
}

console.log(failures ? `\n${failures} failing\n` : '\nAll globe guards pass\n');
process.exit(failures ? 1 : 0);
