/**
 * Every page at a level is drawn by that level's one template (#55).
 *
 * The owner, 29 September 2026: the site has three levels — country,
 * university, programme — and "they should all be the same": every country
 * page one template with different pictures and universities, every
 * university page one template, every programme page one template. University
 * pages now keep all six sections and four comparison facts, including gaps
 * with a useful hand-off (#77). Two renderers per level
 * (Danish records and country school records) had drifted into two designs,
 * fixed one difference at a time.
 *
 * So each level has one template in src/templates/, which marks the page it
 * draws (`<main data-template="…">`) and each slot it fills (`data-slot`).
 * This reads every built page at each level back and fails when:
 *   1. a page at that level was not drawn by its template, or
 *   2. its slots are not a subsequence of the template's order (a slot may
 *      never move or be added), or
 *   3. it lacks one of its level's `required` sections, or shows them out of
 *      order — unless scripts/lib/template-gaps.json lists that page as
 *      waiting for that content (owner, 14 October 2026; see LEVELS).
 * And from the source: 4. no page module outside src/templates/ writes a
 * `data-template` or `data-slot`, so a second template cannot pose as the one.
 *
 * It self-tests its reader first, so a markup change cannot make it pass by
 * finding nothing. Built stage.
 */
import fs from 'node:fs';
import path from 'node:path';
import { load } from '../src/lib/data.mjs';
import { escape } from '../src/lib/html.mjs';
import { deliveryModeOf } from '../src/lib/delivery.mjs';
import { isEnglishStudyOption } from '../src/lib/schools.mjs';
import { photosBySrc, regionProblems } from '../src/lib/country-regions.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const DIST = process.env.DIST_DIR ? path.resolve(process.env.DIST_DIR) : path.join(ROOT, 'dist');

/**
 * Each level: which built pages belong to it, its slots in order, and the
 * sections every one of its pages must show (`required`: slots, and `#id`
 * for a section heading), in that order.
 *
 * The owner, 14 October 2026, after two Baltic programme pages looked like
 * two different designs: "the same program template for every single
 * program… the university template is the same for every university… if
 * we make changes, this will roll out to every single other one." One
 * template was not enough while sections vanished with their data; now a
 * mandatory section is always drawn, and a gap is filled, not hidden.
 * Pages still waiting for content are listed in scripts/lib/template-gaps.json
 * with what they lack; the list may only shrink.
 */
export const LEVELS = {
  /* Owner decision, docs/DECISIONS.md "Country": regions first, no costs up
     front, and a section with nothing to say is left out. So a country page
     must show its regions and the link to its practical page; how you learn
     and how you apply appear when the record can answer. */
  country: {
    required: ['regions', 'practical'],
    slots: ['regions', 'learn', 'apply', 'practical', 'pager'],
    pages: () => countryPages(),
  },
  'country-practical': {
    required: ['answers', '#sources'],
    slots: ['stats', 'answers'],
    pages: () => countryPages().map((p) => `${p}/practical`),
  },
  university: {
    /* Owner decision (#395, docs/DECISIONS.md): "Why this one?", its degrees,
       then practical tiles only where there is something to say. Nothing is
       drawn empty, so what a page must have depends on its record:
       universityShape() holds it to that. */
    required: [],
    slots: ['degrees', 'tiles', 'pager'],
    pages: () =>
      fs.readdirSync(path.join(DIST, 'universities'), { withFileTypes: true })
        .filter((d) => d.isDirectory() && fs.existsSync(path.join(DIST, 'universities', d.name, 'index.html')))
        .map((d) => `universities/${d.name}`)
        .filter((p) => !isRedirect(p)),
  },
  programme: {
    /* Owner decision, docs/DECISIONS.md "Degree page": tiles (#393). The same
       questions on every degree; programmeShape() checks each has an answer. */
    required: ['tiles', 'more', 'pager'],
    slots: ['tiles', 'more', 'pager'],
    pages: () => {
      const out = [];
      const dir = (d) => fs.readdirSync(path.join(DIST, d), { withFileTypes: true }).filter((x) => x.isDirectory());
      // Every programme lives under /universities/<school>/<programme>/.
      for (const u of dir('universities'))
        for (const x of dir(`universities/${u.name}`))
          if (fs.existsSync(path.join(DIST, 'universities', u.name, x.name, 'index.html'))) out.push(`universities/${u.name}/${x.name}`);
      return out.filter((p) => !isRedirect(p));
    },
  },
};

const failures = [];
const fail = (m) => failures.push(m);
const read = (p) => fs.readFileSync(path.join(DIST, p, 'index.html'), 'utf8');
const isRedirect = (p) => /http-equiv="refresh"/i.test(read(p));

const countryPages = () => [
  'denmark',
  ...fs.readdirSync(path.join(DIST, 'destinations'), { withFileTypes: true })
    .filter((d) => d.isDirectory() && fs.existsSync(path.join(DIST, 'destinations', d.name, 'index.html')))
    .map((d) => `destinations/${d.name}`),
].filter((p) => !isRedirect(p));

/** The template that drew a page, and the slots it filled, in page order. */
export function skeleton(html) {
  const main = html.match(/<main\b([^>]*)>([\s\S]*?)<\/main>/);
  if (!main) return { template: null, slots: [] };
  const template = main[1].match(/data-template="([^"]+)"/)?.[1] || null;
  const slots = [...main[2].matchAll(/data-slot="([^"]+)"/g)].map((m) => m[1]);
  // Slots and section headings together, in page order: what `required` names.
  const marks = [...main[2].matchAll(/data-slot="([^"]+)"|<(?:h2\b|header class="section-head")[^>]*\bid="([^"]+)"/g)].map((m) => m[1] || `#${m[2]}`);
  return { template, slots, marks };
}

/** The required sections a page lacks, or shows out of order. */
export function missingSections(marks, required) {
  const present = [...new Set(marks.filter((m) => required.includes(m)))];
  const missing = required.filter((r) => !present.includes(r));
  const order = required.filter((r) => present.includes(r));
  return { missing, outOfOrder: present.join() !== order.join() };
}

/** Is `got` the template's order with some slots left out? */
export function inOrder(got, order) {
  let at = -1;
  for (const s of got) {
    const i = order.indexOf(s);
    if (i < 0 || i <= at) return false;
    at = i;
  }
  return true;
}

/** Read a marked element including nested elements of the same tag. */
export function markedElements(source, attribute) {
  const out = [];
  const opening = /<([a-z][\w:-]*)\b([^>]*)>/gi;
  let match;
  while ((match = opening.exec(source))) {
    const mark = match[2].match(new RegExp(`(?:^|\\s)${attribute}(?:="([^"]*)")?(?=\\s|$)`));
    if (!mark) continue;
    const tags = new RegExp(`<(/?)${match[1]}\\b[^>]*>`, 'gi');
    tags.lastIndex = opening.lastIndex;
    let depth = 1, end;
    while ((end = tags.exec(source))) {
      depth += end[1] ? -1 : /\/>$/.test(end[0]) ? 0 : 1;
      if (!depth) break;
    }
    out.push({ value: mark[1] || '', attributes: match[2], html: source.slice(opening.lastIndex, end?.index ?? opening.lastIndex) });
  }
  return out;
}

const plainText = (html) => html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
  .replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#0*32;|&#x0*20;/gi, ' ').replace(/\s+/g, ' ').trim();
/* What a panel says beside its headings, its links and any list of sources. */
const panelSays = (more) => plainText(more.replace(/<ol class="(?:degree|university)-sources">[\s\S]*?<\/ol>/g, ' ').replace(/<(h3|a|summary)\b[^>]*>[\s\S]*?<\/\1>/g, ' ')).replace(/[^\p{L}\p{N}]+/gu, '');
/* The tiles of a university page, in the one order; each only where the record has something for it. */
const UNIVERSITY_TILES = {
  money: ['What about money?'], ib: ['What do I need to get in?'], dates: ['How do I apply?', 'When and how do I apply?'], notes: ['Good to know'],
  faculties: ['What does each faculty look for?'], basics: ['The basics'],
};
function universityShape(source, page, inst) {
  const main = source.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)?.[1] || '';
  const hero = main.slice(0, main.indexOf('</section>'));
  if (!hero.includes(`<h1>${escape(inst.name)}</h1>`)) fail(`/${page}/: does not open on its name`);
  if (inst.city && !plainText(hero).includes(plainText(escape(inst.city)))) fail(`/${page}/: does not say it is in ${inst.city}`);
  if ((main.match(/class="official-link"/g) || []).length !== 1 || !/class="official-link"/.test(hero)) fail(`/${page}/: needs one official link, at the top`);
  const degrees = markedElements(main, 'data-slot').find((x) => x.value === 'degrees');
  const has = Boolean(inst.school?.programmes?.length);
  if (has !== /class="degree-card"/.test(degrees?.html || '')) fail(`/${page}/: ${has ? 'does not show its degrees' : 'shows degrees its record does not have'}`);
  if (degrees && !/<h2 id="programmes">/.test(degrees.html)) fail(`/${page}/: its degrees have no heading`);
  if (degrees && !has && !/Ask the university/.test(degrees.html)) fail(`/${page}/: an empty degree section`);
  const tiles = markedElements(main, 'data-tile');
  if (/data-slot="tiles"/.test(main) !== tiles.length > 0) fail(`/${page}/: an empty tile section`);
  if (!inOrder(tiles.map((t) => t.value), Object.keys(UNIVERSITY_TILES))) fail(`/${page}/: its tiles are ${tiles.map((t) => t.value).join()}, not in the one order`);
  for (const tile of tiles) {
    const [look, more] = tile.html.split('<div class="peek__more">');
    const says = plainText(look);
    const title = UNIVERSITY_TILES[tile.value]?.find((x) => says.startsWith(x));
    if (!title || says.length < title.length + 3) fail(`/${page}/: the ${tile.value} tile has no title or nothing to say; leave it out`);
    if (/\b(?:Not (?:published|recorded) yet|undefined|null)\b/.test(says)) fail(`/${page}/: the ${tile.value} tile says "${says.slice(0, 60)}"`);
    if (/\bdata-opens\b/.test(tile.attributes) !== Boolean(more && plainText(more))) fail(`/${page}/: the ${tile.value} tile must open exactly when there is more to read`);
    if (more && !panelSays(more)) fail(`/${page}/: the ${tile.value} tile opens on links or sources alone; put them on the tile or in the sources line`);
  }
  // Each fact is said once.
  const paragraphs = [...main.replace(/<article class="degree-card">[\s\S]*?<\/article>/g, '').matchAll(/<(?:p|li)\b[^>]*>([\s\S]*?)<\/(?:p|li)>/g)].map((m) => plainText(m[1])).filter((x) => x.length > 40);
  const twice = paragraphs.find((x, i) => paragraphs.indexOf(x) !== i);
  if (twice) fail(`/${page}/: says "${twice.slice(0, 80)}" twice`);
}

/* The tiles of a degree page, in the one order. Careers alone may be missing:
   examples or nothing. The basics stand in its place when it is. */
const TILES = {
  what: 'What would I study?', basics: 'The basics', careers: 'Where could this lead?',
  requirements: 'Can I get in?', cost: 'What does it cost?', dates: 'When do I act?',
};
function programmeShape(source, page) {
  const tiles = markedElements(source, 'data-tile');
  const order = tiles.map((t) => t.value).join();
  if (order !== 'what,basics,requirements,cost,dates' && order !== 'what,careers,requirements,cost,dates,basics')
    fail(`/${page}/: its tiles are ${order}; every degree shows the same ones in the same order`);
  for (const tile of tiles) {
    const title = TILES[tile.value];
    const [look, more] = tile.html.split('<div class="peek__more">');
    const says = plainText(look);
    if (!says.startsWith(title) || says.length < title.length + 3) fail(`/${page}/: the ${tile.value} tile has no answer; say "Ask the university"`);
    if (/Not (published|recorded) yet/.test(says)) fail(`/${page}/: the ${tile.value} tile must say "Ask the university" for a gap`);
    if (/\bdata-opens\b/.test(tile.attributes) !== Boolean(more && plainText(more))) fail(`/${page}/: the ${tile.value} tile must open exactly when there is more to read`);
    if (more && !panelSays(more)) fail(`/${page}/: the ${tile.value} tile opens on links or sources alone; put them on the tile or in the sources line`);
  }
  const needs = tiles.find((t) => t.value === 'requirements')?.html.split('<div class="peek__more">')[1] || '';
  if (!/id="selection"><h3>How places are decided<\/h3>/.test(needs)) fail(`/${page}/: how places are decided is missing from "Can I get in?"`);
}

function programmeBrowser(source, page) {
  for (const browser of markedElements(source, 'data-programme-browser')) {
    const choices = markedElements(browser.html, 'data-programme-view');
    if (choices.map((c) => c.value).join() !== 'cards,list') fail(`${page}: programme browser needs one Cards / List switch`);
    if (!/aria-pressed="true"/.test(choices[0]?.attributes || '') || !/aria-pressed="false"/.test(choices[1]?.attributes || ''))
      fail(`${page}: programme browser must start in Cards view`);
    for (const [index, choice] of choices.entries()) {
      const label = choice.attributes.match(/\baria-label="([^"]+)"/)?.[1];
      if (label !== ['Card view', 'List view'][index] || !/<svg\b[^>]*aria-hidden="true"/.test(choice.html) || plainText(choice.html))
        fail(`${page}: programme view icons need accessible names and no repeated visible text`);
    }
    const filters = markedElements(browser.html, 'data-subject-filter');
    const items = markedElements(browser.html, 'data-programme-item');
    const dynamic = /\bdata-programme-dynamic\b/.test(browser.attributes);
    const external = /\bdata-subject-select=/.test(browser.html);
    if (!items.length && !dynamic) fail(`${page}: programme browser is empty`);
    if (filters.some((filter) => !filter.value)) fail(`${page}: all subjects must be the unfiltered state, not a separate chip`);
    if (filters.some((filter) => !/aria-pressed="false"/.test(filter.attributes))) fail(`${page}: programme subjects must start unselected`);
    const subjects = new Set();
    for (const item of items) {
      const subject = item.attributes.match(/\bdata-subject="([^"]+)"/)?.[1];
      if (!subject) fail(`${page}: a programme has no subject for its filter`);
      else {
        subjects.add(subject);
        if (filters.length && !filters.some((filter) => filter.value === subject)) fail(`${page}: programme subject ${subject} has no filter`);
      }
    }
    // Home ships a partial result page; planner results arrive in the browser.
    if (!dynamic && !external) {
      if (subjects.size > 1 && !filters.length) fail(`${page}: multiple subjects need filter toggles`);
      if (subjects.size <= 1 && filters.length) fail(`${page}: a single subject must not show a redundant filter`);
    }
    // Both views reuse the one set; duplicate card destinations are not a list view.
    const identities = items.map((item) => {
      const href = item.html.match(/<a\b[^>]*href="([^"]+)"/)?.[1];
      const title = plainText(item.html.match(/<h[2-4]\b[^>]*>([\s\S]*?)<\/h[2-4]>/)?.[1] || '');
      return href && `${href}|${title}`;
    }).filter(Boolean);
    if (new Set(identities).size !== identities.length) fail(`${page}: programme browser repeats a programme card`);
  }
}

/* --- Self-test ------------------------------------------------------------ */
{
  const page = '<main id="main" data-template="university"><section data-slot="degrees"></section><section data-slot="tiles"></section></main>';
  const k = skeleton(page);
  if (k.template !== 'university' || k.slots.join() !== 'degrees,tiles') throw new Error('test-templates: the reader cannot read a skeleton');
  if (!inOrder(['degrees', 'pager'], LEVELS.university.slots)) throw new Error('test-templates: a missing slot was refused');
  if (inOrder(['tiles', 'degrees'], LEVELS.university.slots)) throw new Error('test-templates: a moved slot was accepted');
  if (inOrder(['degrees', 'extra'], LEVELS.university.slots)) throw new Error('test-templates: an unknown slot was accepted');
  const req = ['glance', '#what', '#requirements'];
  if (missingSections(['glance', '#requirements'], req).missing.join() !== '#what') throw new Error('test-templates: a missing section was not seen');
  if (!missingSections(['glance', '#requirements', '#what'], req).outOfOrder) throw new Error('test-templates: a moved section was accepted');
  if (skeleton('<main data-template="programme"><section data-slot="detail"><h2 id="what">W</h2></section></main>').marks.join() !== 'detail,#what') throw new Error('test-templates: the reader cannot read section headings');
  const nested = markedElements('<div data-section="study"><div>A</div><h2>B</h2></div><div data-section="ib">C</div>', 'data-section');
  if (nested.map((n) => n.value).join() !== 'study,ib' || !nested[0].html.includes('<h2>B</h2>')) throw new Error('test-templates: marked element reader loses nested contents');
  if (markedElements('<button data-subject-filter="Engineering">Engineering</button>', 'data-subject-filter')[0]?.value !== 'Engineering') throw new Error('test-templates: subject filter reader missed a button');
  if (/\b0\s+programmes\b/i.test(plainText('<p>10 programmes</p>')) || !/\b0\s+programmes\b/i.test(plainText('<p>0 <strong>programmes</strong></p>'))) throw new Error('test-templates: zero-programme reader is incorrect');
}

/* --- Built pages ---------------------------------------------------------- */
console.log('\nOne template per level (#55), the same sections on every page\n');
const GAPS_FILE = path.join(ROOT, 'scripts', 'lib', 'template-gaps.json');
const gaps = fs.existsSync(GAPS_FILE) ? JSON.parse(fs.readFileSync(GAPS_FILE, 'utf8')) : {};
const baseline = {};
const deliverySite = await load();
const institutions = new Map(deliverySite.countries.flatMap((country) => country.institutions.map((institution) => [institution.key, institution])));
for (const [level, { slots, required, pages }] of Object.entries(LEVELS)) {
  const list = pages();
  if (!list.length) fail(`${level}: no pages found — the reader is looking in the wrong place`);
  let ok = 0, whole = 0, waiting = 0;
  for (const p of list) {
    const source = read(p);
    const k = skeleton(source);
    if (k.template !== level) { fail(`/${p}/: drawn by ${k.template ? `the "${k.template}" template` : 'no template'}, not the ${level} template`); continue; }
    if (!inOrder(k.slots, slots)) { fail(`/${p}/: slots ${k.slots.join(' → ')} are not in the ${level} template's order (${slots.join(' → ')})`); continue; }
    ok++;
    if (level === 'university') universityShape(source, p, institutions.get(p.split('/')[1]));
    if (level === 'programme') programmeShape(source, p);
    const { missing, outOfOrder } = missingSections(k.marks, required);
    if (outOfOrder) fail(`/${p}/: its sections are out of the ${level} order (${required.join(' → ')})`);
    if (missing.length) baseline[p] = missing;
    const listed = gaps[p] || [];
    const unlisted = missing.filter((m) => !listed.includes(m));
    if (unlisted.length) fail(`/${p}/: lacks ${unlisted.join(', ')} — every ${level} page shows ${required.join(', ')}; fill the section, never drop it`);
    else if (listed.length && listed.some((m) => !missing.includes(m))) fail(`/${p}/: now shows ${listed.filter((m) => !missing.includes(m)).join(', ')} — take it off scripts/lib/template-gaps.json`);
    if (!missing.length) whole++; else waiting++;
  }
  console.log(`  ${level}: ${ok} of ${list.length} pages from the one template; ${whole} with every section, ${waiting} listed as waiting for content`);
}

let browserCount = 0, builtPages = 0;
function checkPageCopy(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) checkPageCopy(file);
    else if (entry.name.endsWith('.html')) {
      const source = fs.readFileSync(file, 'utf8');
      const page = path.relative(DIST, file).replaceAll(path.sep, '/');
      builtPages++;
      if (/\b0\s+programmes\b/i.test(plainText(source))) fail(`${page}: a missing or unconfirmed degree is described as 0 programmes`);
      browserCount += markedElements(source, 'data-programme-browser').length;
      programmeBrowser(source, page);
    }
  }
}
checkPageCopy(DIST);
if (!browserCount) fail('No shared programme browsers found in the build');
console.log(`  copy and programme views: ${builtPages} pages checked; ${browserCount} shared browsers`);
for (const p of Object.keys(gaps)) if (!fs.existsSync(path.join(DIST, p, 'index.html'))) fail(`scripts/lib/template-gaps.json lists /${p}/, which is not built`);
if (process.argv.includes('--baseline')) {
  fs.writeFileSync(GAPS_FILE, `${JSON.stringify(baseline, null, 1)}\n`);
  console.log(`  wrote ${Object.keys(baseline).length} pages to scripts/lib/template-gaps.json`);
  process.exit(0);
}

/* Remote study must agree on the detail page, finder and planner, not merely
   survive schema validation. The canonical fixture guard also tests a stale
   physical place, so this integration check is not the only mode coverage. */
const finderMembers = JSON.parse(fs.readFileSync(path.join(DIST, 'discover/index.json'), 'utf8')).cards.flatMap((c) => c.members);
const plannerHtml = fs.readFileSync(path.join(DIST, 'planner/index.html'), 'utf8');
const plannerRows = JSON.parse(plannerHtml.match(/<script[^>]*id="planner-opportunities"[^>]*>([\s\S]*?)<\/script>/)?.[1] || '[]');
const remote = deliverySite.countries.flatMap(c => c.institutions.flatMap(i=>i.programmes || [])).filter(p=>deliveryModeOf(p)==='online' && p.href);
for (const p of remote) {
  const file = path.join(DIST, p.href.replace(/^\//, ''), 'index.html');
  if (!fs.existsSync(file)) { fail(`${p.href}: online programme page missing`); continue; }
  const h = fs.readFileSync(file, 'utf8');
  const basics = plainText(markedElements(h, 'data-tile').find((t) => t.value === 'basics')?.html || '');
  if (!/, online\b/.test(basics)) fail(`${p.href}: the basics must say it is online`);
  const row = finderMembers.find((m) => m.id === (p.opportunityId || p.id || p.href));
  if (!row || row.c !== 'Online' || row.p) fail(`${p.href}: finder assigns physical attendance to online study`);
  if (p.opportunityId) {
    const planned = plannerRows.find((o) => o.id === p.opportunityId);
    if (planned?.display?.campus !== 'Online') fail(`${p.href}: planner disagrees about online delivery`);
  }
}
console.log(`  delivery: ${remote.length} online pages agree with finder and planner locations`);
for (const p of deliverySite.programmes.filter((p) => p.requirementsText && !p.requirementsOfficial)) {
  const h = fs.readFileSync(path.join(DIST, p.href.replace(/^\//, ''), 'index.html'), 'utf8');
  if (!h.includes('Requirements summary')) fail(`${p.href}: a requirements paraphrase lacks its summary label`);
}

/* --- Countries: every listed university once, in one region (#394) --------- */
{
  const record = { regions: [{ id: 'a', universities: ['x', 'y'] }, { id: 'b', universities: ['y'] }] };
  const none = new Map();
  if (regionProblems(record, ['x', 'y'], none).length !== 1 || regionProblems(record, ['x', 'y', 'z'], none).length !== 2
    || regionProblems({ regions: [record.regions[0]] }, ['x', 'y'], none).length) fail('self-test: the region rule does not catch a university with no region, or with two');
}
const creditable = photosBySrc(deliverySite.images);
for (const country of deliverySite.countries) {
  const listed = country.institutions.filter(isEnglishStudyOption);
  for (const problem of regionProblems(country, listed.map((i) => i.key), creditable)) fail(`${country.href}: ${problem}`);
  const h = read(country.href.replace(/^\/|\/$/g, ''));
  const inRegions = markedElements(h, 'data-region').map((r) => r.html).join('');
  for (const i of listed) {
    const links = inRegions.split(`${i.href}"`).length - 1;
    if (links !== 1) fail(`${country.href}: links ${i.key} ${links} times in its regions; once is right`);
  }
}
for (const p of [...LEVELS.country.pages(), ...LEVELS['country-practical'].pages()])
  if (/has no answer yet/i.test(read(p))) fail(`/${p}/: says it has no answer yet; leave the section out`);

/* --- Source --------------------------------------------------------------- */
const pagesDir = path.join(ROOT, 'src', 'pages');
for (const f of fs.readdirSync(pagesDir)) {
  const src = fs.readFileSync(path.join(pagesDir, f), 'utf8');
  // Only a level's own names count: other pages use data-template for their
  // own client-side <template>s.
  const levels = Object.keys(LEVELS).join('|');
  const slotNames = [...new Set(Object.values(LEVELS).flatMap((l) => l.slots))].join('|');
  if (new RegExp(`data-template="(${levels})"|data-slot="(${slotNames})"`).test(src))
    fail(`src/pages/${f}: writes a level template's marks; only src/templates/ may`);
}

if (failures.length) {
  console.error(`\n  ✗ ${failures.length} problem(s):`);
  for (const m of failures.slice(0, 40)) console.error(`    · ${m}`);
  process.exit(1);
}
console.log('\n  ✓ every page at each level comes from its one template\n');
