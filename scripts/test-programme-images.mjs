/** Student-visible programme photographs, credits, readable overlays and card facts. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { homeChunkCards, homeIndex } from './lib/home-cards.mjs';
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

check('every programme and catalogue subject card draws a stored photograph and credit, or an emblem', () => {
  const bad = [];
  let cards = 0;
  const pages = [...site.institutionCatalogue.all.map(i => path.join(i.href, 'index.html')), 'index.html'];
  for (const rel of pages) {
    const text = built(rel) || '';
    for (const [card] of text.matchAll(/<article class="card[^>]*>[\s\S]*?<\/article>/g)) {
      if (!/card--backdrop|card--subject/.test(card) && !/\/universities\/[a-z0-9-]+\/[a-z0-9-]+\//.test(card)) continue;
      cards++;
      if (!imageElements(card).some(i => localImage(i.src))) bad.push(`${rel}: card has no stored photo`);
      if (!CREDIT.test(card) && !emblem(imageElements(card)[0]?.src)) bad.push(`${rel}: card has no photo credit`);
      if (/data-backdrop="designed"|card__media--empty/.test(card)) bad.push(`${rel}: obsolete fallback`);
    }
  }
  assert.ok(cards > 150, `only ${cards} cards inspected`);
  assert.deepEqual(bad.slice(0, 20), [], `${bad.length} card photo problems`);
});

check('every discovery card and planner result has a stored photograph', () => {
  const cards = homeChunkCards(DIST);
  assert.ok(cards.length, 'discovery card chunks missing');
  for (const [card] of cards.matchAll(/<article class="card[^>]*>[\s\S]*?<\/article>/g)) assert.ok(imageElements(card).some(i => localImage(i.src)), 'discovery card missing photograph');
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
    for (const [k, prop] of [['top', 'veil-top'], ['text', 'veil-text'], ['foot', 'veil-foot'], ['dim', 'veil-dim']]) {
      const got = Number(token(body, prop));
      if (got !== want[k]) bad.push(`${name}: --${prop} is ${got}, VEIL says ${want[k]}`);
    }
  }
  assert.deepEqual(bad, []);
});

check('text starts below the light band, and the veil under it is never lighter than --veil-text', () => {
  const rules = css.slice(css.indexOf('.card--backdrop,\n.prog--backdrop {'));
  /* A card (#67 round 2): the picture is the card's top, --card-headroom
     tall; the text follows it, reaching back --card-overlap
     over its foot, and there the picture's mask lets through at most
     1 − --veil-text of it: the same worst case as a --veil-text veil. */
  assert.match(rules, /\.card--backdrop \.card__backdrop \{[^}]*flex: 0 0 var\(--card-headroom\)[^}]*margin-bottom: calc\(-1 \* var\(--card-overlap\)\)/, 'the card picture is not --card-headroom tall, ending --card-overlap under the text');
  assert.match(rules, /\.card--backdrop \.card__body \{ padding-top: 0;/, 'card text does not start straight after the picture');
  const masks = rules.match(/(?<!-webkit-)mask-image: linear-gradient\(to bottom, #000 calc\(100% - var\(--card-overlap\) - [\d.]+rem\), rgb\(0 0 0 \/ calc\(1 - var\(--veil-text\)\)\) calc\(100% - var\(--card-overlap\)\), transparent 100%\)/g) || [];
  assert.equal(masks.length, 1, 'the card picture does not fade to 1 − --veil-text where the text starts');
  assert.match(rules, /\.card--backdrop::before \{\s*background: color-mix\(in srgb, var\(--paper\) calc\(var\(--veil-top\) \* 100%\), transparent\);\s*\}/, 'the card veil over the picture is not the light band');
  assert.match(rules, /calc\(var\(--veil-text\) \* 100%\), transparent\) var\(--card-headroom\)/, 'the shared veil does not reach --veil-text at --card-headroom');
  // The row's own rule, on a line of its own: it comes after the shared one and overrides it.
  const row = /(?<!,\n)^\.prog--backdrop::before \{([\s\S]*?)\}/m.exec(rules)?.[1] || '';
  assert.doesNotMatch(row, /--veil-top/, 'a finder row has text across it and must not use the light band');
  assert.match(row, /--veil-text/, 'the row veil does not name its minimum');
  assert.match(rules, /brightness\(var\(--veil-dim\)\)/, 'the photograph is not dimmed by --veil-dim, so the dark worst case is wrong');
});

check('inside a veiled card the palest grey, the link colour and the warning colour are swapped', () => {
  const rule = /\.card--backdrop,\n\.prog--backdrop \{([\s\S]*?)\}/.exec(css)?.[1] || '';
  assert.match(rule, /--ink-mute:\s*var\(--ink-soft\)/, '--ink-mute is not swapped for --ink-soft over images');
  assert.match(rule, /--accent:\s*var\(--accent-2\)/, '--accent is not swapped for --accent-2 over images');
  assert.match(rule, /--warn:\s*var\(--veil-warn\)/, '--warn is not swapped for --veil-warn over images');
});

check(`every text colour on a veiled card reaches ${AA}:1 over the worst pixel, in both themes`, () => {
  const bad = [];
  const rows = [];
  for (const [name, body] of Object.entries(themes)) {
    // A theme inherits tokens it does not override from :root.
    const get = (t) => { try { return token(body, t); } catch { return token(themes.light, t); } };
    const veil = VEIL[name.startsWith('dark') ? 'dark' : 'light'];
    const paper = hex(get('paper'));
    // What a veiled card actually paints text in, after the swaps above.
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
   cut-off chip on a veiled card. Transparent chips sit on the paper. */
check(`every tag chip reaches ${AA}:1 on its own background, in every theme and on a veiled card`, () => {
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
    const veiled = rule('.card--backdrop .tag--sand,\n.prog--backdrop .tag--sand') || (/\.card--backdrop \.tag--sand[^{]*\{([^}]*)\}/.exec(css) || [])[1];
    if (veiled) pairs.push(['.tag--sand on a veiled card', prop(veiled, 'color'), prop(rule('.tag--sand'), 'background')]);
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

/* --- 5. One line per block (#46 round 2, #44 round 1) --------------------
   A programme card is a photograph, a title, a credential line that always
   names the degree, one Needs line, one tag and the institution. The
   programme page keeps the detail. Read from the built pages, so a card any
   page draws is held to it. */

/** A degree named in a credential line: an abbreviation (BSc, BEng, LLB) or a word.
    The long professional degrees ("Doctor of Dental Surgery (DDS)", a
    medical doctor's or a dentist's title) name the profession they qualify
    for; their cards came into this check with their designed backdrops (#67). */
const DEGREE_WORD = /\b(?:B[A-Z][A-Za-z]{0,4}|LLB|M[A-Z][A-Za-z]{0,4}|PhD|bachelor|master|degrees?|diploma|certificate|associate|doctor|dentist|DDS)\b/i;

const cardText = (s) => s.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();

/** What is wrong with one programme card's markup. */
function cardFaults(card) {
  const out = [];
  const cred = card.match(/<p class="card__cred">([\s\S]*?)<\/p>/);
  if (!cred) out.push('no credential line');
  else {
    const line = cardText(cred[1]);
    if (!DEGREE_WORD.test(line)) out.push(`the credential line "${line}" names no degree`);
    if (/^·|·$|· ·|\d \/ yrs/.test(line)) out.push(`the credential line "${line}" is broken`);
  }
  if (/class="[^"]*\breq(?:__local|-local)\b/.test(card)) out.push('it carries the published (local) requirement; that belongs on the programme page');
  if (/As published:/.test(card)) out.push('it quotes "As published:"; that belongs on the programme page');
  if (/class="req__floor"/.test(card)) out.push('it carries a separate quota line');
  const needs = (card.match(/<p class="req__ib"/g) || []).length;
  if (needs > 1) out.push(`${needs} Needs lines`);
  const tags = (card.match(/<li class="tag\b/g) || []).length;
  if (tags > 1) out.push(`${tags} tags`);
  const pointFigures = cardText(card).match(/\b\d+(?:[.,]\d+)?\+? IB points\b/g) || [];
  const cutOffTag = /<li class="tag tag--sand">[^<]*IB points<\/li>/.test(card);
  if (cutOffTag && pointFigures.length > 1) out.push(`it repeats ${pointFigures.length} IB-points figures (${pointFigures.join(', ')})`);
  if (/<\/span> \+ <span/.test(card)) out.push('it joins requirements with "+" instead of "and"');
  return out;
}

/** Programme cards in a built page: articles with a backdrop. */
const programmeCards = (page) => [...page.matchAll(/<article class="card card--link[^"]*card--backdrop[^"]*">[\s\S]*?<\/article>/g)]
  .map((m) => m[0]).filter((card) => !/^<article[^>]*\bcard--subject\b/.test(card));

const programmeCardPages = () => [
  'index.html',
  ...site.institutionCatalogue.all.filter((i) => i.programmes.length).map((i) => path.join(i.href, 'index.html')),
  ...new Set([...schoolProgrammes.values()].map(({ inst }) => path.join(inst.href, 'index.html'))),
];

check('the card guard can see what it is for', () => {
  const old = '<article class="card card--link card--backdrop"><h3 class="card__title">Electronics</h3><p class="card__cred">Sønderborg</p>' +
    '<div class="req" data-req><p class="req__ib">Needs X</p><p class="req__local"><span class="req-local">Danish requirement: English B</span></p></div>' +
    '<ul class="tags"><li class="tag tag--sand">A</li><li class="tag tag--ok">B</li></ul></article>';
  const f = cardFaults(old);
  assert.ok(f.some((x) => /names no degree/.test(x)), 'misses a credential line with no degree');
  assert.ok(f.some((x) => /published/.test(x)), 'misses the published requirement on a card');
  assert.ok(f.some((x) => /2 tags/.test(x)), 'misses two tags');
  const repeated = cardFaults('<article class="card card--link card--backdrop"><p class="card__cred">BSc · 3 yrs</p><p class="req__ib">Needs 28+ IB points</p><li class="tag tag--sand">Last year: 42 IB points</li></article>');
  assert.ok(repeated.some((x) => /repeats 2 IB-points figures/.test(x)), 'misses two competing point figures');
  const joined = cardFaults('<article class="card card--link card--backdrop"><p class="card__cred">BSc · 3 yrs</p><p class="req__ib"><span>Physics</span> + <span>Chemistry</span></p></article>');
  assert.ok(joined.some((x) => /instead of "and"/.test(x)), 'misses a symbolic subject join');
  const good = '<article class="card card--link card--backdrop"><p class="card__cred"><span class="card__facts"><span class="card__fact">BSc or BEng</span><span class="card__fact"><span class="card__sep"> · </span>3–3½ yrs</span></span></p>' +
    '<div class="req" data-req><p class="req__ib"><strong>Needs</strong> X <span class="req__count">+2 more</span></p></div></article>';
  assert.deepEqual(cardFaults(good), []);
});

check('every programme card: a degree on its credential line, one Needs line, one tag, no published form', () => {
  const pages = programmeCardPages();
  const bad = [];
  let seen = 0;
  for (const rel of pages) {
    const page = built(rel);
    if (!page) continue;
    for (const c of programmeCards(page)) {
      seen++;
      const f = cardFaults(c);
      if (f.length) bad.push(`${rel} ${(c.match(/\/programmes\/([a-z0-9-]+)\//) || [])[1]}: ${f.join('; ')}`);
    }
  }
  assert.ok(seen > 150, `only ${seen} programme cards found`);
  assert.deepEqual(bad.slice(0, 12), [], `${bad.length} cards`);
});

/* One tag answers admission (#77); past cut-offs belong in the body.
   Missing selection information is an explicit gap, never open entry. */
const TAG_KIND = [
  ['open', /^Open entry$/],
  ['selective', /^Selective$/],
  ['limited', /^Limited places$/],
  ['gap', /^Ask the university$/],
];
function vocabularyFaults(cards) {
  const out = [];
  const kinds = new Set();
  for (const c of cards) {
    const id = (c.match(/\/programmes\/([a-z0-9-]+)\//) || [])[1];
    for (const m of c.matchAll(/<li class="tag\b[^"]*">([\s\S]*?)<\/li>/g)) {
      const label = cardText(m[1]);
      const kind = TAG_KIND.find(([, re]) => re.test(label));
      if (!kind) out.push(`${id}: the tag "${label}" is not one of the card's four kinds`);
      else kinds.add(kind[0]);
    }
    const words = cardText(c);
    for (const bad of [/\bQuota \d/, /Restricted admission/, /\bRequires\b/]) if (bad.test(words)) out.push(`${id}: says "${words.match(bad)[0]}"`);
  }
  if (kinds.size > 4) out.push(`${kinds.size} kinds of tag`);
  return out;
}

check('the admission vocabulary guard can see what it is for', () => {
  const old = '<article class="card card--link card--backdrop"><a href="/programmes/x/">x</a><ul class="tags"><li class="tag tag--sand">Restricted admission</li></ul>' +
    '<p class="req__ib"><strong>Needs</strong> <span class="req-ib">Quota 1: at least 31 IB points</span></p></article>';
  const f = vocabularyFaults([old]);
  assert.ok(f.some((x) => /not one of/.test(x)), 'misses "Restricted admission"');
  assert.ok(f.some((x) => /Quota/.test(x)), 'misses "Quota 1" on a card');
  assert.ok(vocabularyFaults(['<article class="card card--link card--backdrop"><ul class="tags"><li class="tag tag--sand">Last year: 38 IB points</li></ul></article>']).length, 'accepts a past cut-off as an admission tag');
  for (const label of ['Open entry', 'Selective', 'Limited places', 'Ask the university'])
    assert.deepEqual(vocabularyFaults([`<article class="card card--link card--backdrop"><ul class="tags"><li class="tag tag--sand">${label}</li></ul><p>Last cut-off: 38 IB points</p></article>`]), []);
});

check('every programme card speaks one admission vocabulary: at most four kinds of tag, no quota names, no "Restricted admission"', () => {
  const pages = ['index.html', ...site.institutionCatalogue.all.filter((i) => i.programmes.length).map((i) => path.join(i.href, 'index.html'))];
  const cards = pages.map(built).filter(Boolean).flatMap(programmeCards);
  assert.ok(cards.length > 50, `only ${cards.length} programme cards found`);
  const bad = vocabularyFaults(cards);
  assert.deepEqual(bad.slice(0, 12), [], `${bad.length} faults`);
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
