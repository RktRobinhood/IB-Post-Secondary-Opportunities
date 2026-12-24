import { html, raw, md, plural, listSentence, firstSentence, slugify, escape } from '../lib/html.mjs';
import { page, url } from '../lib/layout.mjs';
import { hero, note, facts, stats, sources, crumbs, pager, sectorLandscape, contextNotes, close } from '../lib/components.mjs';
import { creditName, picture, money, REGION_ORDER, RESEARCH_DEPTH, countryOutline } from '../lib/data.mjs';
import { worldWindow, evidenceBlock, deadlineList } from '../lib/primitives.mjs';
import { representativePoint, visualCentre } from '../lib/geo.mjs';
import { contextFor } from '../lib/records.mjs';
import { institutionCount } from './programme-facts.mjs';
import { eventsForDestination } from '../lib/calendar.mjs';
import { groupInstitutions, routeSentence, variationRows } from '../lib/jurisdictions.mjs';
import { cardGroups } from '../lib/paths.mjs';
import { schoolCardGroups } from '../lib/families.mjs';

const prettyDay = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
/** The country's next deadline: the stats strip and the Deadlines answer say the same date. */
const nextOf = (events) => {
  const today = new Date().toISOString().slice(0, 10);
  /* A window's deadline is its last day ("2–30 November": 30 November), and
     a step that closes nothing (an opening) is not a deadline (round 8). */
  const due = (e) => e.endDate || e.date;
  const ahead = events
    .filter((e) => e.date && due(e) >= today && (e.type === 'submit' || /\b(clos|deadline)/i.test(e.label || '')))
    .sort((a, b) => due(a).localeCompare(due(b)));
  const e = ahead[0];
  return e ? { ...e, due: due(e) } : null;
};
import { countryTemplate, countryPracticalTemplate, hasPracticalAnswers } from '../templates/country.mjs';
import { nationalSources } from '../lib/national-sources.mjs';

/** A topic's id here → the country template's question it answers. */
const TOPIC_SLOT = { landscape: 'system', deadlines: 'dates', 'own-citizens': 'citizens' };
import { isEnglishStudyOption } from '../lib/schools.mjs';
import { photosBySrc } from '../lib/country-regions.mjs';
import { publishable } from '../lib/imagery.mjs';
import { nextDeadline, isBinding } from '../lib/school-dates.mjs';
import { countryContent } from './country-guides.mjs';
import { englishProgrammeCounts, englishProgrammeCountText } from '../lib/intake-language.mjs';
import { countryShortAnswer } from '../lib/summary.mjs';

/* Destinations: the Countries page (every Destination, by region) and one page per country. */

/* --- Country cards and indexes -------------------------------------------- */

/** A country's photograph: its own, or else the first of its institutions'
    that the site hosts. The tile and the globe's card for the country use the
    same one. */
export function countryPicture(site, c) {
  return (
    picture(site, c.code, { prefer: 'commons' }) ||
    publicInstitutions(c).map((i) => picture(site, i.key || i.id, { prefer: 'commons' })).find((p) => p && !p.external) ||
    null
  );
}

/** Institutions this English-taught study finder can actually recommend. */
const publicInstitutions = (c) => (c.institutions || []).filter(isEnglishStudyOption);

/**
 * A country as a photograph with its name on it: the place, the one-line
 * tagline, how many universities, and how far the research has got. Fees,
 * language and the rest are on the country page — a card that tried to carry
 * them cut each one off mid-sentence.
 */
export function countryTile(site, c) {
  const pic = countryPicture(site, c);
  // The rest of the country's photographs, as data: site.js creates each one
  // only when it is about to be shown, as the hero gallery does.
  const more = pic ? countrySlides(site, c).filter((s) => s.raw !== pic.src).slice(0, COUNTRY_SLIDES - 1).map(({raw,...s}) => s) : [];
  const institutions = publicInstitutions(c);


  // Coverage here is uneven and looks uniform, which is the worst combination,
  // so every tile still says which of the three depths it is — in the count
  // line, where it costs four words rather than a pill.
  const depth = depthLabel(site, c);

  return html`<li><a class="tile tile--place${pic ? '' : ' tile--bare'}" href="${url(c.href)}"${
    more.length ? raw(` data-slides="${escape(JSON.stringify(more))}"`) : ''
  }>
    ${pic ? html`<img class="tile__img" src="${url(pic.src)}" alt="${pic.alt || ''}" loading="lazy" decoding="async" width="800" height="600">` : ''}
    <span class="tile__text">
      <span class="tile__name">${c.name}</span>
      ${c.tagline ? html`<span class="tile__line">${c.tagline}</span>` : ''}
      <span class="tile__where">${institutionCount(institutions)}${depth ? ` · ${depth}` : ''}</span>
      ${pic?.credit ? html`<span class="tile__credit">${pic.credit.text}</span>` : ''}
    </span>
  </a></li>`;
}

/** How far a Destination has been researched, in the words every tile and light uses. */
export function depthLabel(site, c) {
  const hasProgrammes = [...(site.graph?.opportunities?.values() || [])].some((o) => o.destination === c.code);
  if (hasProgrammes && (!c.researchDepth || c.researchDepth.tier === 'researched')) return 'Programmes recorded';
  return c.researchDepth ? RESEARCH_DEPTH[c.researchDepth.tier].label : '';
}

/**
 * The photographs that stand for a country: its own, then its gallery — the
 * cities and regions its universities are in first, then a little of the
 * country beyond them (owner, 14 October 2026: "focus on the areas of the
 * country where there are universities… each city or region represented as
 * well as some touristy stuff"). The card on /countries/ cycles through this
 * list, one slide loaded at a time.
 */
export const COUNTRY_SLIDES = 12;
export function countrySlides(site, c, max = COUNTRY_SLIDES) {
  const own = picture(site, c.code, { prefer: 'commons' });
  if (!own?.src) return [];
  const record = site.images?.[c.code];
  const out = [{ raw: own.src, src: own.external ? own.src : url(own.src), alt: own.alt || '', caption: record?.caption || null, credit: own.credit || null }];
  for (const g of record?.gallery || []) {
    if (out.length >= max) break;
    if (!g.src || out.some((s) => s.raw === g.src)) continue;
    out.push({
      raw: g.src,
      src: url(g.src),
      alt: g.caption || '',
      caption: g.caption || null,
      credit: { text: `${g.author || 'Unknown'} · ${g.licence || 'Wikimedia Commons'}`, url: g.page },
    });
  }
  return out;
}

/** A country's position on the map: the middle of its own outline, as the
    eye sees it (src/lib/geo.mjs visualCentre) — Kansas for the United States,
    not Detroit (the owner, #53: pins "not placed in the center of the
    country"). A country with no outline at the globe's scale falls back to
    the one of its own places nearest the rest (the medoid). The mean of its
    places was used once, and the mean of Canada's campuses is in Minnesota. */
export function centroid(c) {
  const rings = c?.code ? countryOutline(c.code) : [];
  return (rings.length && visualCentre(rings)) || representativePoint(c.places?.map((p) => p.coordinates).filter(Boolean) || []);
}

/** The institutions inside a country's light, for the globe's country →
    schools level (worldWindow `schools`, #53): each one with a position and a
    page of its own. Its own coordinates when the record has them, else its
    (first) place's. */
export function schoolsOf(site, c) {
  return publicInstitutions(c)
    .map((i) => {
      const at = i.coords || site.graph?.places?.get(i.place || i.placeIds?.[0])?.coordinates;
      if (!at || !i.href) return null;
      const pic = picture(site, i.key || i.id);
      return {
        id: i.key || i.id,
        /* The name a student can read (globeName): never initials ("UCF",
           #53 round 1) and never a nickname ("U of T", round 2). A long name
           that has no room on a crowded stage loses its label, as any label
           does; the card names it. */
        name: globeName(i),
        lat: at.lat, lon: at.lon, href: i.href, city: typeof i.city === 'string' ? i.city : '',
        // The catalogue's id, which a degree's institutionId names: the home
        // page's filters light a university by its degrees (globe levels).
        inst: i.key || i.id || '',
        image: pic && !pic.external ? pic.src : '',
      };
    })
    .filter(Boolean);
}

/* --- Countries: every Destination, from right here to the other side ------ */

/** Every country as the same tile-shaped record used by its page. */
export function placeTiles(site) {
  return site.destinations;
}

/**
 * The three ways into Countries, at the distance a student reads them.
 *
 * "Right here" is the school's country (`audience.schoolCountry` in
 * data/site-config.json) — where the reader is, which for four in five of them
 * is not home, so it is never called that. "Nearby" is the rest of Europe;
 * "Explore" is everywhere else. The same three name the menu's chips, the home
 * page's doors and the Countries page's doors, so a place is never called two
 * things. Photographs are chosen in `homeDoors` (here / nearby / far).
 */
export function distanceDoors(site) {
  const hereCode = site.config?.audience?.schoolCountry || null;
  const tiles = placeTiles(site);
  const hereTile = tiles.find((c) => c.code === hereCode) || null;
  const choices = site.config?.homeDoors || {};
  const photo = (key) => {
    const p = key ? picture(site, key, { prefer: 'commons' }) : null;
    return p && !p.external ? p : null;
  };
  const institutionsIn = (list) => institutionCount(list.flatMap(publicInstitutions));
  const near = tiles.filter((c) => c.scope === 'europe' && c.code !== hereCode);
  const far = tiles.filter((c) => c.scope === 'worldwide' && c.code !== hereCode);

  const doorsList = [];
  if (hereTile) {
    const hereInstitutions = publicInstitutions(hereTile);
    const teaching = hereInstitutions.filter((i) => i.programmes?.length);
    // Counted in cards, as a student sees them (#52).
    const degrees = teaching.reduce((n, i) => n + cardGroups(site, i.programmes).length, 0);
    doorsList.push({
      key: 'here',
      href: hereTile.href,
      label: hereTile.name,
      eyebrow: 'Right here',
      title: hereTile.name,
      count: degrees
        ? `${plural(degrees, 'programme')} in English · ${institutionCount(teaching)}`
        : institutionCount(hereInstitutions),
      image: photo(choices.here?.image),
    });
  }
  doorsList.push(
    {
      key: 'nearby',
      href: '/countries/#europe',
      label: 'Europe',
      eyebrow: 'Nearby',
      title: 'Europe',
      count: `${plural(near.length, 'country', 'countries')}${hereTile ? ` beyond ${hereTile.name}` : ''} · ${institutionsIn(near)}`,
      image: photo(choices.nearby?.image),
    },
    {
      key: 'far',
      href: '/countries/#worldwide',
      label: 'Worldwide',
      eyebrow: 'Explore',
      title: 'Worldwide',
      count: `${plural(far.length, 'country', 'countries')} · ${institutionsIn(far)}`,
      image: photo(choices.far?.image),
    }
  );
  return doorsList;
}

/**
 * The distance, drawn rather than said. Every door starts from the same dot —
 * you, at the school — so the three read as one scale: at "Right here" the dot
 * is the place and rings open around it; at "Nearby" a short hop lands inside
 * the frame; at "Explore" the line leaves the frame altogether. The line draws
 * itself once when the door comes into view (site.js; it spends the
 * `geographic` motion token, because it is geographic movement), and is simply
 * there under reduced motion or without JavaScript. Decorative: the eyebrow and
 * the title carry the meaning.
 */
function distanceTrace(key) {
  const you = '<circle class="trace-you" cx="46" cy="100" r="5"/>';
  const shapes = {
    here: `<circle class="trace-ring" cx="46" cy="100" r="16"/><circle class="trace-ring trace-ring--2" cx="46" cy="100" r="30"/>${you}`,
    nearby: `<path class="trace-line" pathLength="1" d="M46 100 Q 110 20 170 68"/><circle class="trace-end" cx="170" cy="68" r="4"/>${you}`,
    far: `<path class="trace-line" pathLength="1" d="M46 100 Q 260 -60 900 -40"/>${you}`,
  };
  return raw(
    `<svg class="door__trace" viewBox="0 0 300 150" preserveAspectRatio="xMinYMid meet" aria-hidden="true" focusable="false">${shapes[key] || ''}</svg>`
  );
}

/** The three doors, each a photograph with its distance drawn on it. */
export function distanceDoorsHtml(items) {
  return html`<div class="doors doors--distance" data-trace>${items.map(
    (d, i) => html`<a class="door door--${d.key}" href="${url(d.href)}" style="--i:${i}">
      ${d.image
        ? html`<img class="door__img" src="${url(d.image.src)}" alt="" loading="lazy" decoding="async" width="900" height="1100">`
        : ''}
      ${distanceTrace(d.key)}
      <span class="door__text">
        <span class="door__eyebrow">${d.eyebrow}</span>
        <span class="door__title">${d.title}</span>
        ${d.count ? html`<span class="door__count">${d.count}</span>` : ''}
      </span>
      ${d.image?.credit?.text ? html`<span class="door__credit">${d.image.credit.text}</span>` : ''}
    </a>`
  )}</div>`;
}

/**
 * The name a label can carry. A short name that is a word ("Leiden") or names
 * its place ("TU Delft", "KU Leuven") reads on its own; a single word with two
 * or more capitals ("UT", "EUR", "BUas") is a code only its own students know,
 * so the label takes the full name instead.
 */
export function readableName(i) {
  const s = i.shortName;
  return !s || (!/\s/.test(s) && (s.match(/\p{Lu}/gu) || []).length >= 2) ? i.name : s;
}

/**
 * The name a school carries on the globe, where a student meets it with no
 * page around it (#53 round 2: "U of T", "Dal", "Unistra", "Nord" and
 * "Western" were cryptic, and "Michigan" read as a state). Its full name
 * whenever that is short enough to be a label ("University of Michigan",
 * "Yale University", "Dalhousie University"); for a long one, its short name
 * only when every word of it is in the full name, none is a code, and it is
 * not the place the school is "of" ("Illinois"): "Chalmers", "Queen's";
 * else the full name. Derived, never listed.
 */
export function globeName(i) {
  const name = i.name || i.shortName || '';
  const s = i.shortName || '';
  if (!s || name.length <= 26) return name;
  const words = new Set(name.toLowerCase().split(/[^\p{L}'’-]+/u).filter(Boolean));
  const code = (w) => w.length < 3 || (w.match(/\p{Lu}/gu) || []).length >= 2;
  /* "Illinois" for the University of Illinois is a state, not a school. */
  const ofPlace = new RegExp(`\\bof\\s+${s.split(/\s+/)[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'iu').test(name);
  if (ofPlace || !s.split(/\s+/).every((w) => words.has(w.toLowerCase()) && !code(w))) return name;
  /* A one-word short name is also a place ("Zealand" is an island): it takes
     the full name's next word with it ("Zealand Academy", globe levels round 5). */
  if (!/\s/.test(s)) {
    const after = name.slice(name.toLowerCase().indexOf(s.toLowerCase()) + s.length).match(/\p{L}[\p{L}'’-]*/u);
    if (after) return `${s} ${after[0]}`;
  }
  return s;
}

const regionSlug = (region) => `region-${slugify(region)}`;
const regionOrder = (r) => (REGION_ORDER.indexOf(r) + 99) % 99;

/**
 * /countries/: the doors, then every Destination grouped by region, then the
 * globe, then compare. Europe and Worldwide used to be two pages built from
 * one function; they are the two halves of this one, at #europe and
 * #worldwide, and their old addresses redirect here.
 */
export function countriesIndex(site) {
  const tiles = placeTiles(site);
  const hereCode = site.config?.audience?.schoolCountry || null;
  const halves = [
    { id: 'europe', title: 'Europe', list: tiles.filter((c) => c.scope === 'europe') },
    { id: 'worldwide', title: 'Worldwide', list: tiles.filter((c) => c.scope === 'worldwide') },
  ].filter((h) => h.list.length);

  const grouped = halves.map((h) => {
    const byRegion = new Map();
    for (const c of h.list) {
      if (!byRegion.has(c.region)) byRegion.set(c.region, []);
      byRegion.get(c.region).push(c);
    }
    const regions = [...byRegion.keys()].sort((a, b) => regionOrder(a) - regionOrder(b) || a.localeCompare(b));
    return {
      ...h,
      regions: regions.map((region) => ({
        region,
        // The reader's own region starts with where they are; the rest alphabetically.
        list: byRegion
          .get(region)
          .sort((a, b) => (b.code === hereCode) - (a.code === hereCode) || a.name.localeCompare(b.name)),
      })),
    };
  });

  const mapPlaces = tiles
    .map((c) => ({ c, pos: centroid(c) }))
    .filter((x) => x.pos)
    .map(({ c, pos }) => ({
      id: c.code,
      name: `${c.flag} ${c.name}`,
      lat: pos.lat,
      lon: pos.lon,
      href: c.href,
      count: publicInstitutions(c).length,
      country: c.code,
      image: (() => {
        const p = countryPicture(site, c);
        return p && !p.external ? p.src : '';
      })(),
      precision: 'region',
      schools: schoolsOf(site, c),
      // How much is known about this destination, in the page's own words: a
      // light that says nothing about its own evidence implies a confidence
      // this site is not allowed to imply.
      state: depthLabel(site, c),
    }));

  const tilePhotos = new Set(tiles.flatMap(c=>countrySlides(site,c).map(p=>p.raw)));
  const doors = distanceDoors(site).map(door => {
    if (!tilePhotos.has(door.image?.src)) return door;
    const country = tiles.find(c=>countryPicture(site,c)?.src===door.image.src);
    const alternative = publicInstitutions(country || {}).map(i=>picture(site,i.key)).find(p=>p && !tilePhotos.has(p.src));
    return {...door,image:alternative || door.image};
  });

  const body = html`
${hero({
  variant: 'plain',
  eyebrow: `${tiles.length} countries`,
  title: 'Countries',
  lede: 'Where the English-taught degrees are, and what each country asks of your IB.',
})}

<section class="section section--doors section--tight">
  <div class="wrap wrap--wide">
    ${distanceDoorsHtml(doors)}
  </div>
</section>

<section class="section section--tight">
  <div class="wrap wrap--wide">
    <nav class="region-nav" aria-label="Regions">
      <ul class="chips region-nav__list" role="list">
        ${grouped.flatMap((h) =>
          h.regions.map((g) => html`<li><a class="chip" href="#${regionSlug(g.region)}">${regionHeadline(g.region)}</a></li>`)
        )}
      </ul>
    </nav>
    ${grouped.map(
      (h) => html`<div class="half" id="${h.id}">
        <h2 class="half__name">${h.title}</h2>
        ${h.regions.map(
          (g) => html`<div class="region" id="${regionSlug(g.region)}">
            <h3 class="region__name">${regionHeadline(g.region)}</h3>
            ${g.list.some((c) => c.researchDepth?.tier !== 'outline')
              ? html`<ul class="tiles" role="list">${g.list.filter((c) => c.researchDepth?.tier !== 'outline').map((c) => countryTile(site, c))}</ul>`
              : ''}
            ${g.list.some((c) => c.researchDepth?.tier === 'outline')
              ? html`<p class="region__outline">Basics only, so far:</p>
                <ul class="chips" role="list">${g.list.filter((c) => c.researchDepth?.tier === 'outline').map((c) => html`<li><a class="chip" href="${url(c.href)}">${c.flag ? `${c.flag} ` : ''}${c.name}</a></li>`)}</ul>`
              : ''}
          </div>`
        )}
      </div>`
    )}
  </div>
</section>

${mapPlaces.length
  ? html`<section class="section section--tinted" id="map">
      <div class="wrap wrap--wide atlas-surface">
        <h2 class="region__name">On the map</h2>
        ${worldWindow({
          places: mapPlaces,
          id: 'index-countries',
          unit: 'institution',
          // The page above already names every country, so the list folds.
          foldList: 'Every country',
          poster: '/assets/img/globe/poster-index-countries.webp',
          activeLayer: 'Destinations covered',
          caption: 'Choose a continent, then a country, then a university.',
        })}
      </div>
    </section>`
  : ''}

${close({
  title: 'Two or three in mind?',
  copy: 'Put their fees, language and deadlines side by side.',
  invitation: { href: '/compare/', label: 'Compare countries' },
  also: [{ href: '/timeline/', label: 'Deadlines' }],
})}`;

  return page({
    title: 'Countries',
    description: `${tiles.length} countries where an IB student can study in English, from right here to the other side of the world.`,
    path: '/countries/',
    section: '/countries/',
    body,
    scripts: ['map.js'],
  });
}

function regionHeadline(region) {
  return (
    {
      Nordics: 'The Nordics',
      'British Isles': 'Britain and Ireland',
      'Western Europe': 'Western Europe',
      'Central Europe': 'Central Europe',
      Baltics: 'The Baltics',
      'Southern Europe': 'Southern Europe',
      'North America': 'North America',
      'Asia-Pacific': 'Asia and the Pacific',
      'Middle East': 'The Gulf',
    }[region] || region
  );
}

/** Six universities with a photograph lead a region; the rest are names. */
const REGION_CARDS = 6;

/** The first place in a city line: "Paris, plus campuses in Dijon…" is Paris. */
const firstCity = (city) => String(city || '').split(/\s*[,(/]\s*/)[0];

/**
 * The record's regions as the template's view: each photograph once on the
 * page, the first six universities as cards and the others by name.
 */
function regionViews(site, c) {
  const photos = photosBySrc(site.images);
  const listed = new Map(publicInstitutions(c).map((i) => [i.key, i]));
  const shown = new Set();
  const views = c.regions.map((r) => {
    const record = r.photo && photos.get(r.photo.src);
    if (record) shown.add(record.src).add(record.page);
    return { ...r, photo: publishable(record)
      ? { src: record.src, shows: r.photo.shows, credit: { text: `${creditName(record.author)} · ${record.licence}`, url: record.page } } : null };
  });
  return views.map((r) => {
    const all = r.universities.map((key) => listed.get(key)).filter(Boolean).map((i) => {
      const own = picture(site, i.key);
      const fresh = own && !shown.has(own.src) && !shown.has(own.credit.url);
      if (fresh) shown.add(own.src).add(own.credit.url);
      return { href: i.href, name: i.name, city: firstCity(i.city), photo: fresh ? own : null };
    });
    const cards = [...all.filter((u) => u.photo), ...all.filter((u) => !u.photo)].slice(0, REGION_CARDS);
    const rest = all.filter((u) => !cards.includes(u)).sort((a, b) => a.name.localeCompare(b.name));
    return { id: r.id, name: r.name, sentence: r.sentence, photo: r.photo, cards, rest };
  });
}

const continentCrumb = (c) => ({
  href: c.scope === 'europe' ? '/countries/#europe' : '/countries/#worldwide',
  label: c.scope === 'europe' ? 'Europe' : 'Worldwide',
});

/** The country page: the place, its universities by region, how you learn and how you apply. */
export function destination(site, c, { prev, next } = {}) {
  const practical = practicalView(site, c);
  const names = c.regions.map((r) => r.name);
  return countryTemplate({
    name: c.name,
    crumbs: [continentCrumb(c), { label: c.name }],
    regions: regionViews(site, c),
    learn: c.learn || null,
    apply: c.apply || null,
    practical: { href: `${c.href}practical/`, label: hasPracticalAnswers(practical.topics) ? 'Dates, fees and practical details' : 'Where this comes from' },
    pager: { prev, next },
    page: {
      title: c.name,
      description: names.length > 1
        ? `Study in English in ${c.articleName || c.name}: ${listSentence(names)}. See the universities in each, how you learn and how you apply.`
        : `Study in English in ${c.articleName || c.name}. ${c.regions[0].sentence}`,
      path: c.href,
      section: '/countries/',
      styles: ['country.css'],
      scripts: ['country.js'],
    },
  });
}

/** Everything else the record says, behind the country page's one quiet link. */
export function destinationPractical(site, c) {
  return countryPracticalTemplate(practicalView(site, c));
}

function practicalView(site, c) {
  const shared = site.graph?.destinations?.get(c.code) || c;
  const landscape = shared.sectorLandscape || null;
  const guide = c.guideContent || null;
  // A note about the application system is a note about applying here, and the
  // destination page is where someone reads about applying here. Collecting
  // them at the point of display rather than duplicating the note keeps one
  // observation in one place.
  const notes = shared
    ? [
        ...contextFor(site.graph, 'destination', c.code),
        ...(shared.applicationSystems || []).flatMap((id) =>
          contextFor(site.graph, 'application-system', id)
        ),
      ]
    : [];

  // Dated events come from one model, whether they were written on the country
  // profile or migrated into an Application Route. The page does not need to
  // know which, and must not be able to tell — that is what stopped the
  // calendar and the country pages drifting apart.
  const events = eventsForDestination(c, site.graph);

  // How this Destination's institutions divide for the purpose of applying.
  // Declared in the record, never inferred here: a country that is genuinely
  // one system and a country nobody has examined both render as one group, and
  // `grouping.declared` is the only thing that tells them apart.
  const institutions = publicInstitutions(c);
  const counted = institutions.map((i) => ({ ...i, programmes: (i.school?.programmes || i.programmes || []).map((p) => ({ ...p, id: p.id || `${i.key}-${p.slug || slugify(p.name)}` })) }));
  const languageCounts = guide?.programmeCounts ? englishProgrammeCounts(site.graph, counted.flatMap((i) => i.programmes)) : null;
  const countLede = languageCounts ? `${englishProgrammeCountText(languageCounts, 'degree choice')} at ${institutionCount(counted.filter((i) => { const n = englishProgrammeCounts(site.graph, i.programmes); return n.confirmed + n.pending; }))}.` : null;
  const publicCountry = { ...c, institutions };
  const { grouping, groups } = groupInstitutions(publicCountry, site.graph);

  const eu = money(c.costs?.tuitionEuEea);
  const nonEu = money(c.costs?.tuitionNonEu);
  const living = money(c.costs?.livingCostMonthly);

  /* Each question is a short answer taken from the record, with the full
     researched prose one tap beneath it. */
  const one = countryShortAnswer;
  const portalName = String(c.application?.portal?.name || '');
  // No central portal: said either as a name starting "None", or by the record
  // declaring the system decentralised — in which case its "name" is a
  // description ("Each university's own portal…") and reads as one.
  const saysNone = /^none\b/i.test(portalName.trim());
  const noPortal = saysNone || (c.application?.centralised === false && Boolean(portalName));
  const portalRest = saysNone
    ? portalName.replace(/^none(?:\s+nationally)?[\s.:,;–—-]*/i, '').trim()
    : noPortal
      ? portalName.trim()
      : '';
  const summaryLead = one(c.summary);
  // When a later, concrete sentence leads, retain the full account below it.
  const summaryRest = summaryLead !== firstSentence(c.summary, Infinity, 1)
    ? c.summary
    : String(c.summary || '').replace(/\s+/g, ' ').trim().slice(summaryLead.length).trim();
  const lead = (label, t) => (t ? `**${label}:** ${one(t)}` : null);
  const lines = (...xs) => xs.filter(Boolean).join('\n\n') || null;

  /* A line about this page's own coverage is not a thing to watch for. */
  const watch = c.watchOuts.filter((x) => !/^outline only\b/i.test(x));
  /* The next deadline anywhere in the country: the calendar's, and each
     school's own (IE's 6 November round is in its record, not the
     country's calendar; round 8). */
  const fromCalendar = nextOf(events);
  const fromSchools = institutions
    .map((i) => ({ i, due: nextDeadline(site, { ...i, id: i.key, destination: c.code }, { keep: i.school?.ownDeadline ? (e) => e.schoolOwn || !isBinding(e) : null }) }))
    .filter((x) => x.due)
    .sort((a, b) => a.due.localeCompare(b.due))[0];
  const nextClose = fromSchools && (!fromCalendar || fromSchools.due < fromCalendar.due)
    ? { due: fromSchools.due, institutions: [fromSchools.i.key] }
    : fromCalendar;
  /* A school by the name a student knows it by: "Deusto", not "UD". */
  const schoolShort = (id) => {
    const i = (c.institutions || []).find((x) => x.key === id || x.id === id);
    if (!i) return id;
    return i.shortName && i.shortName.length > 4 ? i.shortName : i.name.replace(/^Universi(?:dad|tat|ty of|té|tà degli Studi di)\s+(?:de\s+)?/i, '');
  };
  const topics = [
    c.whyConsider.length &&
      ({
        id: 'why',
        title: 'Why it might suit you',
        short: one(c.whyConsider[0]),
        body: c.whyConsider.length > 1 || one(c.whyConsider[0]) !== c.whyConsider[0] ? html`<ul class="ticks">${c.whyConsider.map((x) => html`<li>${x}</li>`)}</ul>` : '',
        more: `All ${plural(c.whyConsider.length, 'reason')}`,
      }),

    watch.length &&
      ({
        id: 'watch',
        title: 'What to watch for',
        short: one(watch[0]),
        body: watch.length > 1 || one(watch[0]) !== watch[0] ? html`<ul class="crosses">${watch.map((x) => html`<li>${x}</li>`)}</ul>` : '',
        more: `All ${plural(watch.length, 'thing')} to watch`,
      }),

    landscape?.routes?.length &&
      ({
        id: 'landscape',
        title: `The shape of ${c.name}'s system`,
        short: one(landscape.summary),
        body: sectorLandscape(landscape, { destinationName: c.name, heading: false }),
        more: `The ${plural(landscape.routes.length, 'route')} in full`,
      }),

    (notes.length || c.additionalGuidance?.length) &&
      ({
        id: 'context',
        title: 'What it is actually like',
        short: notes.length
          ? `${plural(notes.length, 'observation')} from people who have watched students go through this — observations, not rules.`
          : one(c.additionalGuidance[0].text),
        body: html`${notes.length ? contextNotes(notes, { heading: false }) : ''}${(c.additionalGuidance || []).map((g) => html`${g.title ? html`<h3>${g.title}</h3>` : ''}${md(g.text)}`)}`,
        more: 'Read them',
      }),

    c.ibRecognition &&
      ({
        id: 'ib',
        title: 'How your IB is read here',
        short: c.ibRecognition.accepted === false
          ? 'Not straightforwardly — see the notes.'
          : (c.ibRecognition.minimumPoints ? one(c.ibRecognition.minimumPoints) : null) || 'Yes, an IB Diploma is accepted.',
        body: html`${facts([
            { label: 'Accepted', value: c.ibRecognition.accepted === false ? 'Not straightforwardly — see the notes' : 'Yes' },
            { label: 'Minimum', value: c.ibRecognition.minimumPoints },
            { label: 'Subjects and levels', value: c.ibRecognition.subjectLevelRule },
            { label: 'Score conversion', value: c.ibRecognition.gradeConversion },
          ])}
          ${(c.ibRecognition.notes || []).length
            ? html`<ul>${(c.ibRecognition.notes || []).map((n) => html`<li>${n}</li>`)}</ul>`
            : ''}
          ${evidenceBlock({
            claim: `How ${c.name} reads an IB Diploma.`,
            records: (c.sources || []).slice(0, 6).map((s) => ({
              sourceUrl: s.url,
              publisher: s.title || s.url,
              retrievedAt: s.retrieved || c.dataAsOf,
              verificationState: 'needs-review',
            })),
            summary: 'These are the pages this section was written from. None has been signed off by a person yet, so confirm anything consequential at the source.',
          })}`,
        more: 'Subjects, levels and conversion',
      }),

    c.ibRecognition?.subjectLevelRule &&
      ({
        id: 'subjects',
        short: one(c.ibRecognition.subjectLevelRule),
        body: one(c.ibRecognition.subjectLevelRule) !== c.ibRecognition.subjectLevelRule ? md(c.ibRecognition.subjectLevelRule) : null,
        more: 'Subjects and levels in full',
      }),

    c.application?.selectionNotes &&
      ({
        id: 'selection',
        short: one(c.application.selectionNotes),
        body: one(c.application.selectionNotes) !== c.application.selectionNotes ? md(c.application.selectionNotes) : null,
        more: 'Selection in full',
      }),

    c.application?.steps?.length &&
      ({
        id: 'apply',
        title: 'How applying actually works',
        // The portal is the one thing a student does next, so it is the short
        // answer — in the record's own words, linked where the record links.
        // A record with no central portal says so in the name ("None. You apply
        // to each university…"); that reads as advice, not as a portal called
        // "None".
        short: noPortal
          ? html`<p>Apply directly to each university.</p>`
          : c.application.portal?.name
          ? html`<p>Through ${c.application.portal.url
              ? html`<a href="${c.application.portal.url}" rel="noopener nofollow">${one(c.application.portal.name)}</a>`
              : one(c.application.portal.name)}</p>`
          : one(c.application.steps[0]),
        body: html`${noPortal
            ? note(
                html`${portalRest || 'There is no central portal — you apply to each institution separately.'}
                ${c.application.portal.url ? html` <a href="${c.application.portal.url}" rel="noopener nofollow">Where to find the programmes</a>.` : ''}`,
                { kind: '', title: 'Where to apply' }
              )
            : c.application.portal?.name
            ? note(
                html`Applications go through <a href="${c.application.portal.url}" rel="noopener nofollow">${c.application.portal.name}</a>.
                ${c.application.centralised === false ? 'There is no single national portal — you apply to each institution separately.' : ''}`,
                { kind: '', title: 'Where to apply' }
              )
            : ''}
          <ol class="steps">${c.application.steps.map((s) => html`<li>${md(s)}</li>`)}</ol>
          ${c.application.selectionNotes ? md(c.application.selectionNotes) : ''}`,
        more: `The ${plural(c.application.steps.length, 'step')}`,
      }),

    events.length &&
      ({
        id: 'deadlines',
        title: 'Deadlines',
        /* The next date, said as a date; all of them one tap down. */
        // The strip's next deadline, in a sentence: the same date, the same school.
        short: nextClose ? `${nextClose.institutions?.length === 1 ? schoolShort(nextClose.institutions[0]) : nextClose.label || 'Next'}: by ${prettyDay(nextClose.due)}.` : null,
        body: deadlineList(events),
        more: `All ${plural(events.length, 'date')}`,
      }),

    ({
      id: 'money',
      title: 'Money',
      short: lines(
        eu ? one(eu.value) : nonEu ? one(nonEu.value) : null
      ),
      body: html`${facts([
          { label: 'Tuition, EU/EEA', value: eu ? `${eu.value}${eu.year ? ` *(${eu.year})*` : ''}` : null },
          { label: 'Tuition, non-EU', value: nonEu ? `${nonEu.value}${nonEu.year ? ` *(${nonEu.year})*` : ''}` : null },
          { label: 'Application fee', value: c.costs?.applicationFee },
          { label: 'Living costs', value: living ? `${living.value}${living.year ? ` *(${living.year})*` : ''}` : null },
        ])}
        ${(c.costs?.notes || []).length ? html`<ul>${c.costs.notes.map((n) => html`<li>${n}</li>`)}</ul>` : ''}
        ${c.funding.length
          ? html`<h3>Funding you could actually get</h3>
              <ul>${c.funding.map((f) => html`<li>${f}</li>`)}</ul>`
          : ''}`,
      more: 'Fees, living costs and funding',
    }),

    /* Most of this page is written for an EU/EEA citizen from somewhere else.
       Some readers hold this country's citizenship; the record says what
       changes for them. */
    c.ownCitizens &&
      (() => {
        const first = one(c.ownCitizens);
        return ({
          id: 'own-citizens',
          title: `If you are ${c.adjective || 'a citizen'}`,
          short: first,
          body: first !== c.ownCitizens ? md(c.ownCitizens) : '',
          more: 'What else changes',
        });
      })(),

    c.language &&
      ({
        id: 'language',
        title: 'Language',
        short: c.language.englishTaughtBachelors ? one(c.language.englishTaughtBachelors) : null,
        body: html`${facts([
            { label: 'English-taught bachelors', value: c.language.englishTaughtBachelors },
            { label: 'Proving your English', value: c.language.englishProof },
            { label: 'Local language needed?', value: c.language.localLanguageRequired === true ? 'Yes, for most programmes' : c.language.localLanguageRequired === false ? 'Not for English-taught programmes' : null },
          ])}
          ${(c.language.notes || []).length ? html`<ul>${c.language.notes.map((n) => html`<li>${n}</li>`)}</ul>` : ''}`,
        more: 'Proving your English, and the rest',
      }),

    ({
      id: 'living',
      title: 'Living there',
      short: c.residency ? one(c.residency) : c.housing ? one(c.housing) : null,
      body: facts([
        { label: 'Residency', value: c.residency },
        { label: 'Working', value: c.workRights },
        { label: 'Housing', value: c.housing },
        { label: 'Healthcare', value: c.healthcare },
      ]),
      more: 'Residency, work, housing and healthcare',
    }),

    // Last, and closed. The sources are what the short answers stand on, not
    // what a student came for — and they used to sit above the universities.
    c.sources.length &&
      ({
        id: 'sources',
        title: 'Sources',
        // Always one quiet row, the list one tap down (round 8).
        short: null,
        body: sources(c.sources, { title: null }),
        more: `All ${plural(c.sources.length, 'source')}`,
      }),
  ].filter(Boolean);

  /* The numbers at the top of the page, from what the records can count
     rather than from prose: how many places, how many degrees are mapped one
     by one, where you apply, and how often IB students already go there. A
     number nothing supports is left out. */
  const mapped = institutions.reduce((n, i) => n + degreesIn(site, i), 0);
  /* Where you apply, only when the record leaves no doubt: it names one
     central portal without a qualifier ("Norwegian-taught only", "then each
     region's…"), or it says in its own words that there is none. A portal
     name with a caveat reads as advice it is not, so it is left to the
     "How applying actually works" topic below. */
  const portalShort = portalName.split(/ \(| — | - |[.;,]/)[0].trim();
  const qualified = /\b(only|then|accreditation|information|pre-?enrol)/i.test(portalName);
  const saysNoPortal = /^(none|no central portal|no shared application)\b/i.test(portalName.trim());
  /* What a student plans with, in a fixed order: when, how much, where,
     how many. A slot with nothing to say is left out (template review). */
  const shortDay = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  const strip = [
    // Whose deadline it is, when it is one school's: public applicants apply in June.
    nextClose ? { value: shortDay(nextClose.due), label: nextClose.institutions?.length === 1 ? `Next deadline · ${schoolShort(nextClose.institutions[0])}` : 'Next deadline' } : null,
    eu && eu.value.length <= 14 ? { value: eu.value, label: 'Tuition a year, EU/EEA' } : null,
    institutions.length ? { value: String(institutions.length), label: institutions.length === 1 ? 'University teaching in English' : 'Universities teaching in English' } : null,
    mapped ? { value: String(mapped), label: mapped === 1 ? 'Degree in English' : 'Degrees in English' } : null,
    saysNoPortal
      ? { value: 'Direct', label: 'You apply to each university' }
      : c.application?.centralised === true && !qualified && portalShort && portalShort.split(/\s+/).length <= 3
        ? { value: portalShort, label: 'National application portal' }
        : null,
  ].filter(Boolean);

  return {
    title: `${c.name}: dates, fees and practical details`,
    crumbs: [continentCrumb(c), { href: c.href, label: c.name }, { label: 'Practical details' }],
    lede: guide?.lede || summaryLead,
    counts: countLede,
    more: summaryRest || null,
    checked: c.dataAsOf,
    adjective: c.adjective || null,
    stats: guide?.stats || strip,
    nationalSources: nationalSources(site, c.code, institutions),
    // Where the way you apply differs inside the country, each part says so.
    groups: groups.map((g) => ({
      name: groups.length === 1 ? c.name : String(g.name).split(/\s+[—–-]\s+/)[0],
      route: routeSentence(g),
      routeHref: g.route?.portalUrl || null,
      more: groupMore(g),
    })).filter((g) => g.route || g.more),
    footnote: guide?.footnote ? countryContent(guide.footnote) : null,
    // The record's answers, keyed by the template's questions (TOPICS).
    topics: {
      ...Object.fromEntries(topics.map(({ id, title, ...t }) => [TOPIC_SLOT[id] || id, t])),
      ...Object.fromEntries(Object.entries(guide?.topics || {}).map(([slot, t]) => [slot, {
        ...t,
        short: t.short?.html ? countryContent(t.short) : one(t.short),
        body: html`${typeof t.short === 'string' && one(t.short) !== t.short ? md(t.short) : ''}${t.body ? countryContent(
          // Older guides embedded the shared system panel inside Language.
          // The country template now gives that same data its own section.
          landscape?.routes?.length
            ? (typeof t.body === 'string' ? t.body : t.body.html || '').replace(/<div class="landscape">[\s\S]*<\/div>\s*$/, '')
            : t.body
        ) : ''}`,
      }])),
    },
    deeper: guide?.deeper || [
      mapped ? { href: `/?where=dest:${c.code}#discover`, label: `Every degree in ${c.articleName || c.name}` } : null,
      events.length ? { href: `/timeline/?destinations=${c.code}`, label: 'The dates on the calendar' } : null,
      { href: '/compare/', label: 'Compare countries' },
      { href: '/countries/', label: 'Every country' },
    ].filter(Boolean),
    page: {
      title: `${c.name}: dates, fees and practical details`,
      description: `Dates, fees, how the IB is read, and living in ${c.articleName || c.name}, with the sources.`,
      path: `${c.href}practical/`,
      section: '/countries/',
      styles: ['country.css'],
    },
  };
}

/**
 * What varies along one group's route (#37): detail for someone already
 * choosing, one tap beneath the route line.
 */
function groupMore(g) {
  const rows = variationRows(g);
  if (!g.summary && !rows.length) return null;
  return html`${g.summary ? html`<p class="jgroup__summary">${g.summary}</p>` : ''}
    ${rows.length
      ? html`<dl class="jgroup__vary">
          ${rows.map((r) => html`<div><dt>${r.label}</dt><dd>${md(r.value)}${r.source
            ? html` <small><a href="${r.source}" rel="noopener nofollow">Source</a></small>`
            : ''}</dd></div>`)}
        </dl>`
      : ''}`;
}

/** The degree cards recorded for an institution. */
function degreesIn(site, i) {
  if (i.school?.scope === 'listed') return schoolCardGroups(i.school.programmes).length;
  return i.programmes?.length ? cardGroups(site, i.programmes).length : 0;
}
