import { html, plural, truncate, firstSentence, toString } from '../lib/html.mjs';
import { page, url } from '../lib/layout.mjs';
import { universityTemplate } from '../templates/university.mjs';
import { card, hero, crumbs, sectionHead, emptyState, stamp, carriedForwardNote } from '../lib/components.mjs';
import { institutionPicture } from './programme-facts.mjs';
import { isHomepage, isEnglishStudyOption } from '../lib/schools.mjs';
import { degreeDates } from '../lib/school-dates.mjs';
import { schoolCardGroups } from '../lib/families.mjs';
import { cataloguePanel } from '../lib/studyinfo.mjs';
import { degreeCard } from '../lib/degree-card.mjs';
import { generalNotes, noteTopic } from '../lib/degree-legacy.mjs';
import { creditOf } from '../lib/programme-imagery.mjs';
import { whySentences } from '../lib/university-why.mjs';
import { degreeFacts, TILE } from '../lib/degree-facts.mjs';
import { feeHtml } from '../lib/currency.mjs';
import { section, splitLook } from '../lib/tile.mjs';
import { prettyDate } from '../lib/programme-deadline.mjs';

/**
 * A university's page: "Why this one?" (docs/DECISIONS.md, #395).
 *
 * Its photo, name, city and what makes it worth considering; its degrees; and
 * what is practical about the university as a whole. What is true of one degree
 * is on the degree's page, and what is true of the country on the country's.
 * Every part is left out when the record has nothing for it, so a university
 * with little recorded gets a short page.
 */

export const FIELD = {
  engineering: 'Engineering', computing: 'Computing', 'natural-sciences': 'Sciences', mathematics: 'Maths',
  business: 'Business', economics: 'Economics', 'social-sciences': 'Social sciences', law: 'Law',
  humanities: 'Humanities', languages: 'Languages', education: 'Education', health: 'Health',
  medicine: 'Medicine', veterinary: 'Veterinary', 'agriculture-environment': 'Environment',
  'design-architecture': 'Design', 'arts-music': 'Arts', sport: 'Sport', 'hospitality-tourism': 'Hospitality',
  interdisciplinary: 'Interdisciplinary', other: 'Other',
};
/** Field labels shared with the explorer filters. */
export const FIELD_CANON = {
  engineering: 'Engineering', computing: 'Computing and IT', 'natural-sciences': 'Natural sciences', mathematics: 'Mathematics',
  business: 'Business', economics: 'Economics', 'social-sciences': 'Social sciences', law: 'Law',
  humanities: 'Humanities', languages: 'Languages', education: 'Education', health: 'Health',
  medicine: 'Medicine', veterinary: 'Veterinary', 'agriculture-environment': 'Agriculture and environment',
  'design-architecture': 'Design and architecture', 'arts-music': 'Arts and music', sport: 'Sport',
  'hospitality-tourism': 'Hospitality and tourism', interdisciplinary: 'Interdisciplinary', other: 'Other',
};
/** A listed school's programmes in the order its page shows them; their own
    pages page through them in the same order. The ones a final-year student
    can apply to come first; a programme whose only round needs the Diploma
    in hand (`closesForDiplomaHolders`) waits after them. */
export const inCardOrder = (programmes) =>
  [...programmes].sort(
    (a, b) =>
      Number(Boolean(a.closesForDiplomaHolders)) - Number(Boolean(b.closesForDiplomaHolders)) ||
      a.field.localeCompare(b.field) ||
      a.name.localeCompare(b.name)
  );

/**
 * A listed school's cards, in card order: one per programme, or one per
 * family of paths — the same programme on several campuses, or as a double
 * degree or a longer version (issues #46 and #52; src/lib/families.mjs).
 */
export const schoolCards = (programmes) => schoolCardGroups(inCardOrder(programmes));

/** "3 years", "3½ years": a length as a path's fact. */
export const yearsText = (y) => `${String(y).replace(/\.5$/, '½')} ${Number(y) === 1 ? 'year' : 'years'}`;

/**
 * Places as this reader meets them: the ones in their route where the record
 * splits them ("35 of 50 places in your route"), else all of them.
 */
export const placesText = (p) =>
  p.routePlaces && p.places ? `${p.routePlaces} of ${p.places} places in your route` : p.places ? plural(p.places, 'place') : null;

/**
 * A fee as a path's fact. A fee by the semester carries the path's number of
 * semesters beside it ("€8,700 a semester · 7 semesters"), because paths of
 * different lengths are not compared on the rate alone; no total is printed,
 * because whether every semester is charged is not recorded.
 */
export const feeText = (p) => {
  const fee = p.tuitionEuEea || null;
  if (!fee || !/\ba semester\b/i.test(fee) || !p.years) return fee;
  return `${fee} · ${Math.round(p.years * 2)} semesters`;
};

/* --- The page ---------------------------------------------------------------- */

const outside = (href, label) => html`<p><a href="${href}" rel="noopener nofollow">${label}<span aria-hidden="true"> ↗</span></a></p>`;
const same = (a, b) => String(a || '').replace(/\/$/, '') === String(b || '').replace(/\/$/, '');

/**
 * Where the page sends a student on: one official link at the top, and the
 * university's own full list where this site features only some of its degrees.
 * The front page is the official link only where the record has no closer page.
 */
export function officialLinks(inst) {
  const school = inst.school || {};
  const list = school.scope === 'catalogue' && school.programmes?.length ? school.handoff?.url : null;
  const open = school.programmes?.length ? [inst.admissionsUrl, school.handoff?.url] : [school.handoff?.url, inst.admissionsUrl];
  const official = [...open, inst.ibPageUrl]
    .find((href) => href && !isHomepage(href, inst.website) && !same(href, list));
  return { official: official || inst.website || list, list: same(official || inst.website, list) ? null : list };
}

const TYPES = { University: 'university', 'Technical university': 'technical university', 'Applied sciences': 'university of applied sciences', 'Business school': 'business school', 'Arts school': 'arts school', 'Liberal arts college': 'liberal arts college' };
const capital = (s) => s[0].toUpperCase() + s.slice(1);
const listed = (list) => (list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : list[0]);

/** Notes for a panel: `{ heading, text }`, those of one heading together. */
const noteSections = (list) => [...Map.groupBy(list, (n) => n.heading || '')].map(([heading, them]) => {
  const said = html`${them.map((n) => html`<p>${n.text}</p>`)}`;
  return heading ? section(heading, said) : said;
});

/** Several notes as one tile: the first opens it, the rest wait in the panel. */
function textTile(id, title, list, more = '') {
  if (!list.length) return null;
  const { look, rest } = splitLook(list[0].text);
  return { id, title, look: html`<p>${look}</p>`, more: html`${rest ? html`<p>${rest}</p>` : ''}${noteSections(list.slice(1))}${more}` };
}

/** What a university says about all its degrees, by tile: its headed notes, then the old ones still being converted (#409). */
function notesByTile(school) {
  const headed = (school.forDegrees?.more || []).filter((n) => !n.only)
    .map((n) => ({ heading: n.heading, text: n.text, tile: TILE[n.topic] === 'careers' ? 'study' : TILE[n.topic] }));
  return Map.groupBy([...headed, ...generalNotes(school).map((text) => ({ text, tile: noteTopic(text) }))], (n) => n.tile);
}

/* A university whose full list we link to: how much of it is in English, from the record. */
const inEnglish = (school) => ({
  many: 'Many degrees are taught in English', some: 'Some degrees are taught in English', few: 'Some degrees are taught in English',
  unknown: 'Ask which degrees are taught in English', none: 'Ask which degrees are taught in English',
})[school.languageOfInstruction?.englishTaughtUndergraduate] || 'Every degree is taught in English';

/* Who pays, in the order the fee is said. */
const PAYERS = ['citizens', 'eu-eea', 'all', 'non-eu'];

/** The fees every one of its degrees shares, and whether any differ. */
function sharedFees(facts) {
  const lists = facts.map((f) => f.fees || []);
  const rate = (f) => [f.amount, f.currency, f.period].join();
  const groups = [...new Set(lists.flat().map((f) => f.group))].sort((a, b) => PAYERS.indexOf(a) - PAYERS.indexOf(b));
  const shared = groups.map((g) => lists.map((l) => l.find((f) => f.group === g)))
    .filter((all) => all.every((f) => f && rate(f) === rate(all[0]))).map((all) => all[0]);
  return { shared, differ: shared.length < groups.length };
}

/**
 * The practical tiles of a university with degrees here. Each opens on one
 * short line worked out from its degrees; the university's own notes, which
 * are conditions and exceptions, wait in the panel (docs/DECISIONS.md, "quick look").
 */
function degreeTiles(site, inst, c, about) {
  const facts = inst.programmes.map((p) => degreeFacts(site, inst, c, p));
  const { shared, differ } = sharedFees(facts);
  const known = shared.length || differ;
  const money = known || about('cost').length ? {
    id: 'money', title: 'What about money?',
    look: shared.length
      ? html`<p>${feeHtml(shared, { country: c.code, countryName: c.name })}</p>${differ ? html`<p class="peek__small">Other fees depend on the degree.</p>` : ''}`
      : html`<p>${known ? 'It depends on the degree. Each one shows its own fee.' : 'Ask the university'}</p>`,
    more: html`${noteSections(about('cost'))}`,
  } : null;
  const ways = [...new Set(facts.map((f) => (f.applyThrough || []).join(' or ')))];
  const parts = [['needs', 'Getting in'], ['dates', 'Dates'], ['study', 'Good to know']].filter(([topic]) => about(topic).length);
  const way = ways.length > 1 ? 'It depends on the degree.' : ways[0] === 'Direct to the university' ? 'You apply directly to the university.' : ways[0] ? `You apply through ${ways[0].replace('Direct to the university', 'directly to the university').replace(/^directly to the university or (.+)$/, '$1 or directly to the university')}.` : null;
  const apply = way || parts.length ? {
    id: 'dates', title: 'How do I apply?', look: html`<p>${way || 'Ask the university'}</p>`,
    more: html`${noteSections(parts.flatMap(([topic, heading]) => about(topic).map((n) => ({ ...n, heading: n.heading || heading }))))}`,
  } : null;
  return [money, apply];
}

/** What is practical about the whole university, as tiles. */
function practicalTiles(site, inst, c, why) {
  const school = inst.school || {};
  const degrees = Boolean(school.programmes?.length);
  const { official } = officialLinks(inst);
  const notes = notesByTile(school);
  const about = (topic) => notes.get(topic) || [];
  const tiles = degrees ? degreeTiles(site, inst, c, about) : [textTile('money', 'What about money?', about('cost'))];

  /* A degree's page has the IB rule and the dates. Without degrees here, this
     is the page for them. */
  if (!degrees) {
    tiles.push(textTile('ib', 'What do I need to get in?', [...(school.ib?.text ? [{ text: school.ib.text }] : []), ...about('needs')]));
    const dates = degreeDates(site, { ...inst, id: inst.key, destination: c.code }, {
      programme: null, official, today: new Date().toISOString().slice(0, 10), keep: (e) => e.schoolOwn,
    });
    const through = school.apply?.via?.split(' (')[0];
    tiles.push(textTile('dates', 'When and how do I apply?', [...(through ? [{ text: `You apply through ${through}.` }] : []), ...about('dates')],
      dates.dates ? section('Every date', dates.dates) : ''));
    tiles.push(textTile('notes', 'Good to know', about('study')));
  }

  if (school.faculties?.length) {
    const names = school.faculties.map((f) => f.name);
    tiles.push({
      id: 'faculties', title: 'What does each faculty look for?',
      look: html`<p>${names.length > 4 ? `${names.slice(0, 3).join(', ')} and ${names.length - 3} more.` : `${listed(names)}.`}</p>`,
      more: html`${[...Map.groupBy(school.faculties, (f) => f.line)].map(([line, them]) => section(listed(them.map((f) => f.name)), html`<p>${line}</p>${them.filter((f) => !same(f.url, official)).map((f) => outside(f.url, them.length > 1 ? f.name : 'Its own page'))}`))}`,
    });
  }

  const campuses = school.campuses || inst.campuses || [];
  const said = (n) => why.includes(String(n)) || why.includes(Number(n).toLocaleString('en-GB'));
  const type = [inst.ownership, TYPES[inst.universityType] || String(inst.type || '').replace(/-/g, ' ').replace(/^(Art\/Design\/Music academy)$/, 'arts school').toLowerCase()];
  const facts = [
    type[1] && (type[0] || type[1] !== 'university') ? capital((type[1].startsWith(type[0]) ? type.slice(1) : type).filter(Boolean).join(' ')) : null,
    inst.founded && !said(inst.founded) ? `Founded in ${inst.founded}` : null,
    inst.students && !said(inst.students) ? `${inst.students.toLocaleString('en-GB')} students` : null,
    campuses.length > 1 ? `Campuses in ${campuses.length > 5 ? `${campuses.length} places` : listed(campuses)}` : null,
    school.scope === 'catalogue' ? inEnglish(school) : null,
    school.scope === 'none' && school.language ? `Bachelor’s degrees are taught in ${school.language}` : null,
  ].filter(Boolean);
  const statement = inst.ibRecognitionStatement;
  const pages = [
    inst.ibPageUrl && !isHomepage(inst.ibPageUrl, inst.website) ? { href: inst.ibPageUrl, label: 'Its page for IB students' } : null,
    statement?.url ? { href: statement.url, label: 'Its IB recognition statement' } : null,
  ].filter((l) => l && !same(l.href, official));
  const code = school.ibisCode || inst.ibisCode || inst.codes?.ibResultsService;
  const checked = school.retrieved || c.dataAsOf;
  // Two pages of one name are one source to a reader; the first is linked.
  const from = (school.sources || []).filter((s, i, all) => all.findIndex((x) => (x.title || x.url) === (s.title || s.url)) === i);
  if (!facts.length && code) facts.push(`IB results code: ${code}`);
  if (facts.length || pages.length || from.length) {
    tiles.push({
      id: 'basics', title: facts.length ? 'The basics' : 'Where does this come from?',
      look: facts.length ? html`<ul class="peek__lines" role="list">${facts.map((f) => html`<li>${f}</li>`)}</ul>` : html`<p>Checked ${prettyDate(checked)}.</p>`,
      more: html`
        ${campuses.length > 5 ? section('Campuses', `${listed(campuses)}.`) : ''}
        ${section('For IB students', html`${code ? html`<p>IB results code: ${code}</p>` : ''}${pages.map((l) => outside(l.href, l.label))}`)}
        ${cataloguePanel(site.externalCatalogues?.studyinfo, inst.key)}
        ${from.length ? section('Where this comes from', html`${facts.length ? html`<p>${stamp(checked)}</p>` : ''}${carriedForwardNote(school.carryForward)}<details class="peek__fold"><summary>${plural(from.length, 'source')}</summary><ol class="university-sources">${from.map((s) =>
          html`<li>${same(s.url, official) ? `${s.title || 'The official page'} (the official page)` : html`<a href="${s.url}" rel="noopener nofollow">${s.title || s.url}</a>`}${s.retrieved ? `, checked ${prettyDate(s.retrieved)}` : ''}</li>`)}</ol></details>`) : ''}`,
    });
  }
  return tiles.filter(Boolean);
}

export function schoolPage(site, inst, c, { prev, next }) {
  const school = inst.school;
  const pic = institutionPicture(site, { ...inst, id: inst.id || inst.key });
  const why = whySentences(inst, c.name);
  const { official, list } = officialLinks(inst);
  const groups = schoolCards(school?.programmes || []);
  return universityTemplate({
    hero: {
      crumbs: crumbs([{ href: `${c.href}#institutions`, label: c.name }, { label: inst.shortName || inst.name }]),
      title: inst.name,
      eyebrow: inst.city || null,
      lede: why || null,
      image: pic ? { ...pic, focal: '50% 45%' } : null,
      slides: pic ? universitySlides(site, inst) : [],
    },
    official,
    degrees: groups.length
      ? {
          cards: groups.map((g) => ({ field: FIELD[g.lead.field], html: toString(degreeCard(site, inst, c, g)) })),
          list: list ? { href: list, label: `See every degree at ${inst.shortName || inst.name}` } : null,
        }
      : null,
    closed: !groups.length && school?.retiredProgrammes?.length ? 'Applications have closed for now. Ask the university about the next round.' : null,
    tiles: practicalTiles(site, inst, c, why),
    pager: { prev, next },
    page: {
      title: inst.name,
      description: truncate(why || `${inst.name} in ${[inst.city, c.name].filter(Boolean).join(', ')}, for IB students.`, 155),
      path: inst.href,
      section: '/countries/',
    },
  });
}

function universitySlides(site, inst, max = 4) {
  const own = institutionPicture(site, inst);
  const out = [];

  // Further photographs of the institution itself, where they were collected:
  // a different building, a different season, the same place from the other
  // side. These come first because they are of the university, not of one
  // department's marketing.
  const key = (inst.id || inst.key).replace(/^[a-z]{2}-/, '');
  for (const g of site.images?.[key]?.gallery || site.images?.[inst.id || inst.key]?.gallery || []) {
    if (out.length >= max) break;
    if (g.src === own?.src || out.some(s=>s.rawSrc===g.src)) continue;
    out.push({
      rawSrc: g.src,
      src: url(g.src),
      caption: g.caption || g.description || inst.shortName || inst.name,
      credit: creditOf(g),
    });
  }

  return out.map(({ rawSrc, ...slide }) => slide);
}


export function universitiesIndex(site) {
  const catalogue = site.institutionCatalogue;
  const destinations = catalogue.byDestination.map((d) => ({
    ...d, institutions: d.institutions.filter((i) => isEnglishStudyOption(i) || i.school?.publicPage),
  })).filter((d) => d.institutions.length);
  const scope = destinations.length === catalogue.byDestination.length
    ? catalogue.scope
    : { label: plural(destinations.length, 'destination') };

  const body = html`
${hero({
  variant: 'plain',
  eyebrow: scope.label,
  title: 'Where you can study',
  lede: `Every institution in ${scope.label} with degrees taught in English — and the ones without, so you know.`,
})}
<section class="section">
  <div class="wrap">
    ${crumbs([{ label: 'Institutions' }])}
    ${destinations.length
      ? destinations.map(
          (d) => html`
          <details class="topic__more"><summary>${d.name} · ${plural(d.institutions.length, 'institution')}</summary><div class="topic__body">
          ${sectionHead({
            eyebrow: plural(d.institutions.length, 'institution'),
            title: `In ${d.sentenceName}`,
          })}
          <div class="grid grid--3 grid--spaced">
            ${d.institutions
              .slice()
              .sort((a, b) => b.programmes.length - a.programmes.length || a.name.localeCompare(b.name))
              .map((i) => {
                const p = institutionPicture(site, i);
                return card({
                  href: i.href,
                  title: i.shortName && !i.name.startsWith(i.shortName) ? `${i.shortName} — ${i.name}` : i.name,
                  text: firstSentence(i.about, 32),
                  image: p ? { src: p.src, alt: p.alt } : null,
                  meta: [i.city],
                });
              })}
          </div></div></details>`
        )
      : emptyState('Institution data has not been built yet.')}
  </div>
</section>`;

  return page({
    title: `Institutions in ${scope.label}`,
    description: `Universities, university colleges and academies in ${scope.label} with English-taught undergraduate programmes.`,
    path: '/universities/',
    // No section. This page spans Destinations, and highlighting one of them in
    // the navigation is the same claim the old heading made.
    body,
  });
}
