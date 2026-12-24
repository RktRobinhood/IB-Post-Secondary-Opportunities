/** Student-visible programme photographs, credits, readable overlays and card facts. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { cardFaults, degreeCards, homeChunkCards, homeIndex } from './lib/home-cards.mjs';
import { load } from '../src/lib/data.mjs';
import { TOPICS, fit, regionOf, topicsFor } from '../src/lib/programme-topics.mjs';
import { VEIL, contrast, hex, worstBackground } from '../src/lib/programme-imagery.mjs';
import { html, toString } from '../src/lib/html.mjs';
import { localImage, imageElements } from './lib/built-images.mjs';
import { schoolCards } from '../src/pages/schools.mjs';
import { deadlineOf } from '../src/lib/programme-deadline.mjs';
import { url } from '../src/lib/layout.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const DIST = process.env.DIST_DIR ? path.resolve(process.env.DIST_DIR) : path.join(ROOT, 'dist');
const AA = 4.5;
let failures = 0;
const check = (name, fn) => {
  try { fn(); console.log(`  ok    ${name}`); }
  catch (e) { failures++; console.log(`  FAIL  ${name}\n          ${e.message}`); }
};
/** The "i" on a photograph: a button, the credit and its source (src/lib/photo-credit.mjs). */
const CREDIT = /<button class="photo-i__btn"[^>]*aria-label="Photo credit"[\s\S]*?class="photo-credit"/;
const site = await load();
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const built = rel => { const file = path.join(DIST, rel); return fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null; };
const jsonIn = (rel, id) => JSON.parse((built(rel)?.match(new RegExp(`<script type="application/json" id="${id}">([\\s\\S]*?)</script>`)) || [])[1] || 'null');
const schoolProgrammes = new Map(site.institutionCatalogue.all.flatMap(inst => inst.school.programmes.map(p => [`${inst.key}-${p.slug}`, { inst, p }])));
const photoPages = new Map([...schoolProgrammes.values()].map(({p}) => [p.href, p.backdrop]));
const credits = built('credits/index.html') || '';
const esc = value => toString(html`${value}`);

const emblem = (src) => /\/assets\/img\/emblems\/([a-z-]+)\.svg$/.exec(src || '')?.[1] || null;
/* The owner's order (docs/DECISIONS.md, #398): a photograph that fits the
   degree, else its subject's drawn emblem, which needs no credit. */
check('every photo carries topics from the list, and a real country or region where one is recorded', () => {
  const bad = [], KNOWN = new Set([TOPICS.topics].flat().flatMap((t) => t.split(/[\s|]+/)));
  for (const [key, r] of Object.entries(site.programmeImages)) {
    if (!r.topics?.length) bad.push(`${key}: no topic`);
    for (const t of r.topics || []) if (!KNOWN.has(t)) bad.push(`${key}: unknown topic ${t}`);
    if (r.place && !regionOf(r.place)) bad.push(`${key}: unknown place ${r.place}`);
  }
  assert.deepEqual(bad.slice(0, 20), [], `${bad.length} photo labels`);
});

check('no degree shows a photograph whose topics do not match it, nor offers one as a spare', () => {
  const byKey = new Map(site.photoLibrary.map((x) => [x.photo.key, x.topics]));
  const bad = [];
  for (const { inst, p } of schoolProgrammes.values()) {
    const rows = topicsFor(p.name, p.field);
    for (const photo of [p.backdrop, ...(p.backdrop?.spares || [])].filter((x) => x && !x.emblem)) {
      if (!fit(byKey.get(photo.key) || [], rows)) bad.push(`${inst.key}/${p.slug}: ${photo.key} (${byKey.get(photo.key)})`);
    }
    if (p.backdrop?.emblem && emblem(p.backdrop.src) !== p.field) bad.push(`${inst.key}/${p.slug}: emblem of another subject`);
  }
  assert.deepEqual(bad.slice(0, 20), [], `${bad.length} photographs off topic`);
});

check('every subject field has its emblem', () => {
  const fields = new Set([...schoolProgrammes.values()].map(({ p }) => p.field));
  assert.deepEqual([...fields].filter((f) => !fs.existsSync(path.join(DIST, `assets/img/emblems/${f}.svg`))), []);
});

check('every published programme resolves a stored photograph with a source credit, or its emblem', () => {
  const bad = [];
  for (const {inst, p} of schoolProgrammes.values()) {
    if (!localImage(p.backdrop?.src)) bad.push(`${inst.key}/${p.slug}: no local photograph`);
    if (p.backdrop?.emblem) continue;
    if (!p.backdrop?.credit?.text || !p.backdrop?.credit?.url) bad.push(`${inst.key}/${p.slug}: no credit`);
    if (p.backdrop?.credit?.url && !credits.includes(esc(p.backdrop.credit.url))) bad.push(`${p.href}: source missing from /credits/`);
  }
  assert.deepEqual(bad.slice(0, 20), [], `${bad.length} missing programme photographs/credits`);
});

check('every university header is a stored photograph', () => {
  const bad = [];
  const pages = [...site.institutionCatalogue.all.filter(i=>i.school.scope!=='none'||i.school.publicPage).map(i => i.href)];
  for (const href of pages) {
    const page = built(path.join(href, 'index.html'));
    if (!page) { bad.push(`${href}: page missing`); continue; }
    const hero = page.match(/<section class="hero[^>]*>[\s\S]*?<\/section>/)?.[0] || '';
    const images = imageElements(hero);
    if (!images.some(i => localImage(i.src))) bad.push(`${href}: header has no stored photograph`);
    if (!CREDIT.test(hero)) bad.push(`${href}: header has no photo credit`);
  }
  assert.deepEqual(bad.slice(0, 20), [], `${bad.length} header problems`);
});

/* Owner decisions, docs/DECISIONS.md: a country page opens on its regions, and
   a credit sits behind a small icon on its photograph. A region with no stored
   photograph of the place is drawn, never shown with a photo of elsewhere. */
check('every country page opens on stored, credited photographs of its regions', () => {
  const bad = [];
  for (const c of site.countries) {
    const page = built(path.join(c.href, 'index.html'));
    if (!page) { bad.push(`${c.href}: page missing`); continue; }
    const [top] = (page.split('id="institutions"')[1] || '').split('data-region');
    const images = imageElements(top);
    const shown = c.regions.filter(r => r.photo);
    if (!shown.length || images.length !== shown.length || !images.every((i, n) => localImage(i.src) && i.src.endsWith(shown[n].photo.src))) bad.push(`${c.href}: a region's stored photograph is missing`);
    if ((top.match(/class="snap__drawn"/g) || []).length !== c.regions.length - shown.length) bad.push(`${c.href}: a region has no picture`);
    const country = page.match(/data-slot="regions"[\s\S]*?(?=data-slot="|<\/main>)/)?.[0] || '';
    if (imageElements(country).length !== (country.match(/class="photo-i__btn"/g) || []).length) bad.push(`${c.href}: a photograph has no credit`);
  }
  assert.deepEqual(bad.slice(0, 20), [], `${bad.length} country photo problems`);
});

check('every programme page opens on its card picture, with a credit on a photograph', () => {
  const bad = [];
  for (const [href, photo] of photoPages) {
    const page = built(path.join(href, 'index.html'));
    if (!page) { bad.push(`${href}: page missing`); continue; }
    const hero = page.match(/<section class="hero[^>]*>[\s\S]*?<\/section>/)?.[0] || '';
    const src = imageElements(hero)[0]?.src || '';
    if (!photo?.src || !src.endsWith(photo.src)) bad.push(`${href}: hero ${src} differs from card ${photo?.src}`);
    if (!photo?.emblem && !CREDIT.test(hero)) bad.push(`${href}: no photo credit`);
  }
  assert.deepEqual(bad.slice(0, 20), [], `${bad.length} programme hero problems`);
});

check('every degree card draws a stored photograph and credit, or an emblem', () => {
  const bad = [];
  let cards = 0;
  const pages = [...site.institutionCatalogue.all.map(i => path.join(i.href, 'index.html')), ...[...photoPages.keys()].map((href) => path.join(href, 'index.html')), 'index.html'];
  for (const rel of pages) {
    for (const { html: card } of degreeCards(built(rel) || '')) {
      cards++;
      if (!imageElements(card).some(i => localImage(i.src))) bad.push(`${rel}: card has no stored photo`);
      if (!CREDIT.test(card) && !emblem(imageElements(card)[0]?.src)) bad.push(`${rel}: card has no photo credit`);
    }
  }
  assert.ok(cards > 150, `only ${cards} cards inspected`);
  assert.deepEqual(bad.slice(0, 20), [], `${bad.length} card photo problems`);
});

check('every discovery card and planner result has a stored photograph', () => {
  const cards = homeChunkCards(DIST);
  assert.ok(cards.length, 'discovery card chunks missing');
  const drawn = degreeCards(cards);
  assert.equal(drawn.length, homeIndex(DIST).cards.length, 'a discovery card is not the shared degree card');
  for (const { html: card } of drawn) assert.ok(imageElements(card).some(i => localImage(i.src)), 'discovery card missing photograph');
  const opportunities = jsonIn('planner/index.html', 'planner-opportunities');
  assert.ok(Array.isArray(opportunities) && opportunities.length, 'planner data missing');
  assert.deepEqual(opportunities.filter(o => !localImage(o.display?.backdrop?.src)).map(o => o.id), []);
});

check('a photo credit is never inside a link, and its button is at least 44 px', () => {
  const bad = [];
  for (const rel of ['index.html', 'countries/index.html', ...site.countries.map(c => path.join(c.href, 'index.html')), ...site.institutionCatalogue.all.map(i => path.join(i.href, 'index.html'))]) {
    for (const [link] of (built(rel) || '').matchAll(/<a\b[^>]*>[\s\S]*?<\/a>/g)) if (link.includes('photo-i')) bad.push(rel);
  }
  assert.deepEqual(bad.slice(0, 20), []);
  assert.match(read('src/assets/css/photo-credit.css'), /\.photo-i__btn \{[^}]*min-width: var\(--tap\); min-height: var\(--tap\)/);
});

/* --- 3. Contrast, computed from the overlay ----------------------------- */

const css = read('src/assets/css/site.css');
/** The body of the first rule block whose selector line matches, braces balanced. */
function block(selectorRe) {
  const m = selectorRe.exec(css);
  if (!m) throw new Error(`no block matching ${selectorRe}`);
  let depth = 0;
  for (let i = css.indexOf('{', m.index); i < css.length; i++) {
    if (css[i] === '{') depth++;
    else if (css[i] === '}' && --depth === 0) return css.slice(m.index, i);
  }
  throw new Error(`unclosed block ${selectorRe}`);
}
const token = (body, name) => {
  const m = new RegExp(`--${name}:\\s*([^;]+);`).exec(body);
  if (!m) throw new Error(`--${name} not found`);
  return m[1].trim();
};
const themes = {
  light: block(/^:root \{/m),
  dark: block(/^:root\[data-theme="dark"\] \{/m),
};

check('the stylesheet veil matches VEIL in src/lib/programme-imagery.mjs, in every theme block', () => {
  const bad = [];
  for (const [name, body] of Object.entries(themes)) {
    const want = VEIL[name.startsWith('dark') ? 'dark' : 'light'];
    for (const [k, prop] of [['text', 'veil-text'], ['foot', 'veil-foot'], ['dim', 'veil-dim']]) {
      const got = Number(token(body, prop));
      if (got !== want[k]) bad.push(`${name}: --${prop} is ${got}, VEIL says ${want[k]}`);
    }
  }
  assert.deepEqual(bad, []);
});

/* A degree card's words sit under its photograph, on the page itself (#399).
   The planner's rows still have theirs across it. */
check('no text lies on a degree card photograph, and the veil under a finder row is never lighter than --veil-text', () => {
  const cardCss = read('src/assets/css/cards.css');
  assert.doesNotMatch(cardCss, /::before|margin(?:-top|-bottom)?:\s*(?:calc\()?-|\.degree-card__(?:title|hook|place) \{[^}]*position: absolute/, 'card text reaches over the photograph');
  assert.match(cardCss, /\.degree-card__photo \{[^}]*aspect-ratio/, 'the photograph has no room of its own');
  const row = /^\.prog--backdrop::before \{([\s\S]*?)\}/m.exec(css)?.[1] || '';
  assert.match(row, /--veil-text/, 'the row veil does not name its minimum');
  assert.match(css, /\.prog__backdrop \{[^}]*brightness\(var\(--veil-dim\)\)/, 'the photograph is not dimmed by --veil-dim, so the dark worst case is wrong');
});

check('inside a veiled row the palest grey, the link colour and the warning colour are swapped', () => {
  const rule = /^\.prog--backdrop \{([\s\S]*?)\}/m.exec(css)?.[1] || '';
  assert.match(rule, /--ink-mute:\s*var\(--ink-soft\)/, '--ink-mute is not swapped for --ink-soft over images');
  assert.match(rule, /--accent:\s*var\(--accent-2\)/, '--accent is not swapped for --accent-2 over images');
  assert.match(rule, /--warn:\s*var\(--veil-warn\)/, '--warn is not swapped for --veil-warn over images');
});

check(`every text colour on a veiled row reaches ${AA}:1 over the worst pixel, in both themes`, () => {
  const bad = [];
  const rows = [];
  for (const [name, body] of Object.entries(themes)) {
    // A theme inherits tokens it does not override from :root.
    const get = (t) => { try { return token(body, t); } catch { return token(themes.light, t); } };
    const veil = VEIL[name.startsWith('dark') ? 'dark' : 'light'];
    const paper = hex(get('paper'));
    // What a veiled row actually paints text in, after the swaps above.
    const colours = {
      '--ink (titles, requirements)': get('ink'),
      '--ink-soft (meta, and --ink-mute swapped)': get('ink-soft'),
      '--accent-2 (links, swapped from --accent)': get('accent-2'),
      '--veil-warn (no IB route, swapped from --warn)': get('veil-warn'),
    };
    for (const [label, c] of Object.entries(colours)) {
      const text = hex(c);
      const ratio = contrast(text, worstBackground(paper, veil.text, text, veil.dim));
      rows.push(`${name.padEnd(14)} ${label.padEnd(48)} ${ratio.toFixed(2)}:1`);
      if (ratio < AA) bad.push(`${name}: ${label} ${c} is ${ratio.toFixed(2)}:1`);
    }
  }
  console.log(rows.map((r) => `          ${r}`).join('\n'));
  assert.deepEqual(bad, []);
});

/* Check each chip against its background in both site themes, including the
   cut-off chip on a veiled row. Transparent chips sit on the paper. */
check(`every tag chip reaches ${AA}:1 on its own background, in every theme and on a veiled row`, () => {
  const rule = (sel) => {
    const m = new RegExp(`^${sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\{([^}]*)\\}`, 'm').exec(css);
    return m ? m[1] : null;
  };
  const prop = (body, name) => (body ? (new RegExp(`(?:^|;|\\s)${name}:\\s*([^;]+);`).exec(body) || [])[1]?.trim() : null);
  const base = rule('.tag');
  const mods = [...css.matchAll(/^\.tag--([a-z]+)\s*\{/gm)].map((m) => m[1]);
  const override = (theme, mod) => {
    const sel = theme === 'dark'
      ? `:root[data-theme="dark"] .tag--${mod}`
      : null;
    if (!sel) return null;
    const m = new RegExp(`${sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\{([^}]*)\\}`).exec(css);
    return m ? m[1] : null;
  };
  const bad = [];
  const rows = [];
  for (const [name, body] of Object.entries(themes)) {
    const get = (t) => { try { return token(body, t); } catch { return token(themes.light, t); } };
    const resolve = (v) => {
      if (!v || v === 'transparent') return hex(get('paper'));
      const m = /^var\(--([a-z0-9-]+)\)$/.exec(v);
      return hex(m ? get(m[1]) : v);
    };
    const pairs = [['.tag', prop(base, 'color'), prop(base, 'background')]];
    for (const mod of mods) {
      const own = rule(`.tag--${mod}`);
      const over = override(name, mod);
      pairs.push([`.tag--${mod}`, prop(over, 'color') || prop(own, 'color') || prop(base, 'color'), prop(own, 'background') || prop(base, 'background')]);
    }
    const veiled = rule('.prog--backdrop .tag--sand');
    assert.ok(veiled, 'the chip on a veiled row has no rule');
    pairs.push(['.tag--sand on a veiled row', prop(veiled, 'color'), prop(rule('.tag--sand'), 'background')]);
    for (const [label, fg, bg] of pairs) {
      const ratio = contrast(resolve(fg), resolve(bg));
      rows.push(`${name.padEnd(14)} ${label.padEnd(30)} ${ratio.toFixed(2)}:1`);
      if (ratio < AA) bad.push(`${name}: ${label} (${fg} on ${bg}) is ${ratio.toFixed(2)}:1`);
    }
  }
  console.log(rows.map((r) => `          ${r}`).join('\n'));
  assert.deepEqual(bad, []);
});

/* --- 4. No special cases ------------------------------------------------ */

/* --- 5. One card for a degree (#399) ---------------------------------------
   The same on the home list, a university's page and under "other degrees":
   photo, name, place, hook, how places are decided, and room for the light.
   scripts/lib/home-cards.mjs cardFaults() says what is wrong with one. */

check('the card guard can see what it is for', () => {
  const card = ({ photo = '<img class="degree-card__img" src="/a.jpg" data-backdrop="a"><span class="photo-i">i</span>', words = '<p class="degree-card__hook">Study how companies work.</p><ul class="decided decided--small"><li>Grades</li></ul>', light = '<p class="degree-card__light" data-light="u/x"></p>' } = {}) =>
    `<article class="degree-card">${photo}<h3 class="degree-card__title"><a href="/x/">X</a></h3><p class="degree-card__place">Aarhus</p>${words}${light}</article>`;
  assert.deepEqual(cardFaults(card()), []);
  assert.deepEqual(cardFaults(card({ photo: '<img class="degree-card__img" src="/assets/img/emblems/sport.svg" data-backdrop="emblem-sport">' })), []);
  const seen = (html, re) => assert.ok(cardFaults(html).some((f) => re.test(f)), `misses ${re}`);
  seen(card({ photo: '<img class="degree-card__img" src="/a.jpg" data-backdrop="a">' }), /photo/);
  seen(card({ light: '' }), /light/);
  seen(card({ words: '<ul class="decided"><li>Grades</li></ul>' }), /says nothing/);
  seen(card({ words: '<p class="degree-card__hook">Study how companies work.</p>' }), /how places are decided/);
  seen(card({ words: '<p class="degree-card__hook">Study how companies work.</p><p class="degree-card__ask">Ask the university</p><p>Selective</p>' }), /retired/);
  seen(card({ words: '<p class="degree-card__hook">Study how companies work.</p><p class="degree-card__ask">Ask the university</p><div data-req>Needs X</div>' }), /requirements/);
  seen('<article class="card card--link"><h3>X</h3></article>', /not the shared/);
});

check('every degree card, on every page that has one, is the one card and whole', () => {
  const said = new Map([...schoolProgrammes.values()].map(({ p }) => [esc(url(p.href)), Boolean(p.hook || p.about || p.summary)]));
  const bad = [];
  let seen = 0;
  const look = (where, html) => { for (const card of degreeCards(html)) {
    seen++;
    const f = cardFaults(`<article class="degree-card">${card.html}</article>`, { hook: said.get(card.href) ?? true });
    if (f.length) bad.push(`${where} ${card.href}: ${f.join('; ')}`);
  } };
  look('home', homeChunkCards(DIST));
  for (const inst of site.institutionCatalogue.all) look(inst.href, built(path.join(inst.href, 'index.html')) || '');
  for (const href of photoPages.keys()) look(href, built(path.join(href, 'index.html')) || '');
  assert.ok(seen > 1000, `only ${seen} degree cards found`);
  assert.deepEqual(bad.slice(0, 12), [], `${bad.length} cards`);
});

check('the "how decided" filter uses the words beside the icons', () => {
  const select = built('index.html').match(/<select[^>]*id="f-decided"[\s\S]*?<\/select>/)?.[0] || '';
  const options = [...select.matchAll(/<option value="([^"]+)">([^<]+)</g)].map((m) => [m[1], m[2].trim()]);
  const index = homeIndex(DIST);
  const chunks = degreeCards(homeChunkCards(DIST));
  assert.ok(options.length > 3, 'the filter is missing');
  for (const [id, word] of options) {
    const n = index.cards.findIndex((c) => c.members.length === 1 && c.members[0].x.includes(id));
    assert.ok(n >= 0, `no degree answers ${id}`);
    assert.ok(chunks[n].html.includes(word), `the filter says "${word}", but the card it finds does not`);
  }
});

check('home starts with twelve mixed-subject cards from the configured country, aligned with its deferred cards and index', () => {
  const page = built('index.html');
  const cards = [...page.matchAll(/<li class="discover__card"([^>]*)>([\s\S]*?<\/article>)\s*<\/li>/g)];
  assert.equal(cards.length, 12, 'home must render one page of twelve cards before any downloads');
  const data = jsonIn('index.html', 'discover-data');
  const index = homeIndex(DIST);
  const chunk = JSON.parse(built('discover/cards-0.json'));
  assert.equal(data.cards.length, 12, 'inline filter data must cover exactly the rendered cards');
  assert.deepEqual(data.cards, index.cards.slice(0, 12), 'initial filter facts differ from the full index');
  assert.equal(data.total, index.cards.length, 'the total must count cards, including each degree family once');
  assert.ok(data.cards.every(card => card.members.every(member => member.d === site.config.homeOrder.country)),
    'the first page must start in the configured country');
  assert.ok(new Set(data.cards.flatMap(card => card.members.map(member => member.f))).size >= 3,
    'the first page must span several subject areas');
  assert.equal(Object.hasOwn(data, 'photos'), false, 'the photo list must remain deferred');
  assert.ok(index.photos?.length, 'the deferred photo list is missing');
  for (const [position, card] of cards.entries()) {
    assert.equal(Number(card[1].match(/\bdata-card="(\d+)"/)?.[1]), position, 'initial card positions are out of order');
    assert.equal(card[1].match(/\bdata-subject="([^"]+)"/)?.[1], esc(data.cards[position].members[0].f),
      `card ${position}: visible subject and filter data differ`);
    assert.equal(card[2].match(/<article[\s\S]*?<\/article>/)?.[0], chunk[position],
      `card ${position}: initial card differs from its deferred copy`);
  }
});

check('home counts every degree family once and orders authoritative upcoming Apply-by dates before unknowns', () => {
  const identity = members => members.map(member => member.id).sort().join('|');
  const expected = [];
  for (const country of site.countries) {
    for (const inst of country.institutions || []) {
      if (!inst.school?.programmes?.length || !['listed', 'catalogue'].includes(inst.school.scope)) continue;
      for (const group of schoolCards(inst.school.programmes)) {
        const members = group.members || [group];
        expected.push({
          id: members.map(p => p.opportunityId || p.id || p.href).sort().join('|'),
          country: country.code,
          closes: members.map(p => deadlineOf(site, inst, country, p).closes).filter(Boolean).sort()[0] || null,
          // A degree whose every path is taught in another language comes after the English ones.
          other: members.every(p => { const l = (typeof p.language === 'object' ? p.language?.instruction : p.language) || ''; return l && !/English/i.test(l); }),
          paths: members.length,
          href: group.lead?.href || group.href,
        });
      }
    }
  }
  assert.ok(expected.some(card => card.paths > 1), 'the family-count check needs a real multi-path degree');
  const byId = new Map(expected.map(card => [card.id, card]));
  const index = homeIndex(DIST);
  const identities = index.cards.map(card => identity(card.members));
  assert.equal(new Set(identities).size, identities.length, 'a degree family appears on more than one card');
  assert.deepEqual([...identities].sort(), [...byId.keys()].sort(), 'the home index splits, omits or adds a degree family');
  const cards = identities.map(id => byId.get(id));
  const preferred = site.config.homeOrder.country;
  const priority = card => card.country === preferred ? 0 : 1;
  assert.deepEqual(cards.map(priority), cards.map(priority).sort(), 'preferred-country cards must precede all others');
  for (const group of [0, 1]) {
    const inGroup = cards.filter(card => priority(card) === group);
    const languages = inGroup.map(card => Number(card.other));
    assert.deepEqual(languages, [...languages].sort(), `country group ${group}: a degree not taught in English precedes one that is`);
    for (const other of [false, true]) {
      const deadlines = inGroup.filter(card => card.other === other).map(card => card.closes || '9999-99-99');
      assert.deepEqual(deadlines, [...deadlines].sort(), `country group ${group}: deadlines are out of order or unknown dates lead`);
    }
  }
  const chunks = [];
  for (let number = 0; chunks.length < index.cards.length; number++) {
    const chunk = built(`discover/cards-${number}.json`);
    assert.ok(chunk, `deferred card chunk ${number} is missing`);
    chunks.push(...JSON.parse(chunk));
  }
  assert.equal(chunks.length, cards.length, 'deferred markup and filter index count different numbers of cards');
  for (const [position, card] of cards.entries()) {
    assert.ok(chunks[position].includes(`href="${esc(url(card.href))}"`),
      `card ${position}: the index points at a different degree from the deferred markup`);
  }
  // Another home: the same cards, no country first, in the same order otherwise.
  assert.deepEqual([...index.order].sort((a, b) => a - b), cards.map((_, n) => n), 'the order for another home drops or repeats a card');
  const elsewhere = index.order.map((n) => cards[n]);
  for (const other of [false, true]) {
    const deadlines = elsewhere.filter((card) => card.other === other).map((card) => card.closes || '9999-99-99');
    assert.deepEqual(deadlines, [...deadlines].sort(), 'another home: deadlines are out of order or unknown dates lead');
  }
});

/* --- 6. The home page lands on places (#44 round 2) ----------------------
   The first screen had no photograph: a form in the hero pushed the cards
   below the fold. The filters are one row — the search and "Filters", a
   sheet at every width — and the legend under the globe is one line. A door
   ends on its researched countries' tiles, and a word with no degree can
   find the degrees whose descriptions use it. */

check('the discovery surface folds its filters into one row: a sheet at every width', () => {
  const page = built('index.html');
  assert.ok(/id="f-sheet-open"/.test(page) && /class="finder__sheet" id="f-sheet"/.test(page), 'no "Filters" button and sheet');
  const finder = page.match(/<form[^>]+id="prog-filters"[\s\S]*?<\/form>/)?.[0] || '';
  assert.ok(/type="search" id="f-q"/.test(finder), 'no search in the degree finder');
  assert.ok(finder.indexOf('id="f-sheet"') < finder.indexOf('id="f-field"'), 'subject area must live inside Filters');
  assert.ok(!page.includes('data-subject-filter='), 'redundant homepage subject chip wall');
  assert.ok(page.indexOf('id="prog-count"') < page.indexOf('data-programme-view="cards"'), 'put Cards/List beside the result count');
  const css = read('src/assets/css/site.css');
  // The rule that hides the sheet once the script is there, outside any @media block.
  const topLevel = css.replace(/@media[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '');
  assert.ok(/\.discover__filters\[data-enhanced\] \.finder__sheet \{ display: none; \}/.test(topLevel), 'the sheet is folded only at some widths');
});

check('the legend under the globe is one line; the rest is one tap down', () => {
  const page = built('index.html');
  const caption = (page.match(/<figcaption class="world__caption">([\s\S]*?)<\/figcaption>/) || [])[1] || '';
  const outside = caption.replace(/<details class="world__how">[\s\S]*?<\/details>/, '');
  const lines = (outside.match(/class="world__legend"/g) || []).length;
  assert.equal(lines, 1, `${lines} legend lines outside "How to use the globe"`);
  assert.ok(/<details class="world__how">/.test(caption), 'no "How to use the globe"');
});

check('every researched country with no mapped degree is a tile a door can land on, and every degree carries its description\'s words', () => {
  const page = built('index.html');
  const tpl = (page.match(/<template id="discover-places-tiles">([\s\S]*?)<\/template>/) || [])[1] || '';
  const scopes = [...tpl.matchAll(/<li class="tile-box" data-scope="([a-z]+)">/g)].map((m) => m[1]);
  const code = (p) => (typeof p.destination === 'object' ? p.destination?.code : p.destination);
  const index = homeIndex(DIST);
  const withDegrees = new Set(index ? index.cards.flatMap((c) => c.members.map((m) => m.d)) : site.programmes.map(code));
  const researched = [...(site.destinations || []), ...(site.countries || [])].map((d) => d.code).filter((c) => c && !withDegrees.has(c));
  assert.equal(scopes.length, new Set(researched).size, `${scopes.length} tiles for ${new Set(researched).size} countries`);
  const data = JSON.parse((page.match(/<script type="application\/json" id="discover-data">([\s\S]*?)<\/script>/) || [])[1] || '{}');
  const bare = (index || data).cards.flatMap((c) => c.members).filter((m) => typeof m.w !== 'string');
  assert.deepEqual(bare.map((m) => m.id), []);
});

console.log(failures ? `\n${failures} failing\n` : '\nAll programme background guards pass\n');
process.exit(failures ? 1 : 0);
