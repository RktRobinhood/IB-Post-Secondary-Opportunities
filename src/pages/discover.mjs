import { html, raw, toString, slugify } from '../lib/html.mjs';
import { url, SITE } from '../lib/layout.mjs';
import { picture } from '../lib/data.mjs';
import { worldWindow, filterQuestion, flagsInHtml } from '../lib/primitives.mjs';
import { entryAward, ENTRY_AWARD } from '../lib/eligibility.mjs';
import { institutionPicture } from './programme-facts.mjs';
import { distanceDoors, worldOf, placeTiles, countryTile, centroid, depthLabel, schoolsOf, countryPicture } from './destinations.mjs';
import { requiresMathsHL } from './explorer.mjs';
import { isEnglishStudyOption, displayName } from '../lib/schools.mjs';
import { schoolCards, FIELD_CANON } from './schools.mjs';
import { degreeCard, groupFacts, placesOf } from '../lib/degree-card.mjs';
import { DECIDED_WORDS, decidedShown } from '../lib/decided-icons.mjs';
import { deadlineOf } from '../lib/programme-deadline.mjs';
import { continentOf } from '../lib/continents.mjs';
import { deliveryModeOf, studyLocation } from '../lib/delivery.mjs';
import { onPage, photoList } from '../lib/programme-imagery.mjs';
import { programmeControls } from '../lib/programme-view.mjs';
import { homeOrder } from '../lib/home-order.mjs';
import { distances } from '../assets/js/starting-points.js';
import { settingsForm } from '../assets/js/settings-form.js';

const instructionOf = (p) => (typeof p.language === 'object' ? p.language?.instruction : p.language) || '';

/**
 * The discovery surface: the home page's globe, the three distances, a few
 * filters, and every mapped degree as a card beneath them.
 *
 * The owner's brief: adventure, discovery and opportunity, with no text that
 * does not change what a student does. So: the globe first; one line over it;
 * the three distances as ways to move it; filters that answer the questions a
 * student actually filters on; then the cards, drawn here at build time
 * as the one degree card (src/lib/degree-card.mjs), so a card looks and
 * reads the same wherever it is. The first twelve cards are in the page;
 * discover.js fetches another page only when a choice needs it.
 *
 * Nothing here names a country. The school's country is read from the site
 * config, the scopes from the Destination records, the places from the graph.
 */

/* Cards open on the page before the rest fold behind "Show all" (#44: no text walls). */
const FIRST_CARDS = 12;
/** Cards to a file of card markup that discover.js fetches as it needs them. */
const CHUNK = 48;

/* Words too common in English to say what a degree is about. */
const STOP = new Set(('the and for you are but not its with from that this into your than then they them what when who how all any can has have '
  + 'was were will one two per yet own also about after more most such each only over very much other some who which where their there these those '
  + 'year years first second third degree programme course courses taught english study studies student students').split(' '));

/** A description's distinct words, lower case, three letters or more, in one string. */
/** The still of home's desk globe (scripts/make-globe-poster.mjs). */
export const DISCOVER_POSTER = '/assets/img/globe/poster-discover-map.webp';

export function wordsOf(text) {
  const words = String(text || '').toLowerCase().normalize('NFC').match(/\p{L}{3,}/gu) || [];
  // Sixty words say what a degree is about; more only weigh down the index.
  return [...new Set(words)].filter((w) => !STOP.has(w)).slice(0, 60).join(' ');
}

export function discoverSection(site) {
  const tiles = placeTiles(site);
  const hereCode = site.config?.audience?.schoolCountry || null;
  const instById = new Map(site.institutionCatalogue.all.map((i) => [i.id, i]));
  const destOf = (p) => (typeof p.destination === 'object' ? p.destination : null);
  const destCode = (p) => destOf(p)?.code || (typeof p.destination === 'string' ? p.destination : '');

  /* How far a Destination is, in the three words the doors use. */
  const distance = distances(worldOf(site), hereCode);
  const scopeOf = (code) => distance[code] || 'far';

  /* Every card and filter row comes from the same school programme. Optional
     structured rules deepen its facts without introducing another catalogue. */
  const facts = (p, inst, c, own) => {
    const structured = Array.isArray(p.requirements);
    return {
      id: p.opportunityId || p.id || p.href,
      // The degree's address, where the id does not end in it: for its light.
      ...((p.opportunityId || p.id) === `${inst.key}-${p.slug}` ? {} : { s: p.slug }),
      f: FIELD_CANON[p.field] || 'Other',
      d: c.code,
      c: studyLocation(p, inst.city) || '',
      i: inst.key,
      p: deliveryModeOf(p) === 'online' ? '' : p.placeId || '',
      a: structured ? entryAward(p) : '',
      // A missing subject rule cannot establish the absence of Maths HL.
      m: structured ? requiresMathsHL(p.entryRequirements) ? 1 : 0 : null,
      // How places are decided, as the card's icons show it.
      x: decidedShown(own.decided),
      q: [displayName(p.name), p.name, inst.name, inst.shortName, FIELD_CANON[p.field], studyLocation(p, inst.city), p.degree || p.credential, c.name]
        .filter(Boolean).join(' ').toLowerCase(),
      w: wordsOf([own.hook, own.study, p.about || p.summary].filter(Boolean).join(' ')),
    };
  };
  const all = [];
  for (const c of site.countries || []) {
    for (const inst of c.institutions || []) {
      const sc = inst.school;
      if (!sc?.programmes?.length || !['listed', 'catalogue'].includes(sc.scope)) continue;
      for (const g of schoolCards(sc.programmes)) {
        const members = g.members || [g];
        const lead = g.lead || g;
        all.push({
          title: displayName(g.family?.name || lead.name),
          inst: inst.key,
          field: FIELD_CANON[lead.field] || 'Other',
          dest: c.code,
          english: members.some((p) => !instructionOf(p) || /English/i.test(instructionOf(p))),
          closes: members.map((p) => deadlineOf(site, inst, c, p).closes).filter(Boolean).sort()[0] || null,
          members: () => { const own = groupFacts(site, inst, c, g).all; return members.map((p, i) => facts(p, inst, c, own[i])); },
          group: g, institution: inst, country: c,
        });
      }
    }
  }
  const entries = homeOrder(all, site.config.homeOrder);
  const cardData = entries.map((e) => ({ members: e.members() }));
  const used = new Set();
  const cardHtml = entries.map((e,n) => {
    if(n % FIRST_CARDS === 0) used.clear();
    const backdrop = onPage(e.group.lead.backdrop, used);
    const place = placesOf(e.institution, e.group.members);
    const at = [...new Set([e.institution.name, ...(place === 'Online' ? ['online'] : [place, e.country.name])])].filter(Boolean).join(', ');
    return toString(degreeCard(site, e.institution, e.country, e.group, { at, backdrop }));
  });
  const cards = cardHtml.slice(0, FIRST_CARDS).map((h, n) => html`<li class="discover__card" data-card="${n}" data-programme-item data-subject="${entries[n].field}">${raw(h)}</li>`);
  /* The rest, for discover.js: chunks of card markup, and the facts of all.
     src/build.mjs writes them beside the page. */
  const chunks = [];
  for (let k = 0; k * CHUNK < cardHtml.length; k++) chunks.push(cardHtml.slice(k * CHUNK, (k + 1) * CHUNK));
  /* The same cards with no country first, for a home other than the default:
     discover.js puts that home's own in front. */
  const place = new Map(entries.map((e, n) => [e, n]));
  site.discoverFiles = { chunks, index: {
    cards: cardData,
    order: homeOrder(all, { ...site.config.homeOrder, country: null }).map((e) => place.get(e)),
    photos: photoList(site.photoLibrary, url),
  } };

  /* --- The filters' options, from the records ------------------------------ */
  /* Every number counts cards, what a student sees and can count (#52): a
     card matches when any of its paths does, as the filters do. */
  const count = (pred) => cardData.filter((c) => c.members.some(pred)).length;
  const membersAll = cardData.flatMap((c) => c.members);
  const fields = [...new Set(membersAll.map((m) => m.f).filter(Boolean))].sort();
  const destName = new Map([
    ...(site.countries || []).map((c) => [c.code, c.name]),
  ]);
  const instName = new Map([
    ...(site.countries || []).flatMap((c) => (c.institutions || []).map((i) => [i.key, i.name])),
    ...site.institutionCatalogue.all.map((i) => [i.id, i.name]),
  ]);
  // A university chosen on the globe is named on its chip (discover.js).
  site.discoverFiles.index.names = Object.fromEntries([...new Set(membersAll.map((m) => m.i))].filter((id) => instName.get(id)).map((id) => [id, instName.get(id)]));
  const dests = [...new Set(membersAll.map((m) => m.d).filter(Boolean))]
    .sort((x, y) => (destName.get(x) || x).localeCompare(destName.get(y) || y));
  /* Where: one choice per country, by distance. A city or a university is a
     word in the search, or a light on the globe (round 7: a list of every
     campus on the site was a thousand options and a wall of words). */
  const DISTANCE = [['here', 'Right here'], ['nearby', 'Nearby'], ['far', 'Explore']];
  const whereGroups = DISTANCE.map(([key, label]) => ({
    key,
    label,
    options: dests.filter((code) => scopeOf(code) === key).map((code) => ({
      value: `dest:${code}`,
      label: destName.get(code) || code,
    })),
  }));
  const total = cardData.length;
  const accepted = count((m) => m.a === ENTRY_AWARD.COURSE_RESULTS_ACCEPTED);
  const noMaths = count((m) => m.m === 0);
  const awardNote = 'These take DP Course Results (the IB’s award for separate subjects) in place of the Diploma, on points, grade and HL conditions that differ by country. A degree that says nothing either way is not among them: ask the university.';
  const decidedOptions = DECIDED_WORDS.filter(([id]) => count((m) => m.x.includes(id))).map(([value, label]) => ({ value, label }));

  /* --- The globe ------------------------------------------------------------ */
  const withDegrees = new Set(membersAll.map((m) => m.d));
  const placeIndex = {};
  for (const p of site.programmes) {
    if (deliveryModeOf(p) === 'online' || !p.placeId) continue;
    const place = site.graph?.places?.get(p.placeId);
    if (!place?.coordinates) continue;
    placeIndex[p.placeId] ||= {
      id: place.id,
      name: place.name,
      lat: place.coordinates.lat,
      lon: place.coordinates.lon,
      precision: place.coordinatePrecision,
      country: place.destination || destCode(p),
      href: '#discover-results',
      count: 0,
      image: '',
    };
    if (!placeIndex[p.placeId].image) {
      const pic = picture(site, p.id, { prefer: 'commons' }) || institutionPicture(site, instById.get(p.institutionId), { prefer: 'commons' });
      if (pic && !pic.external) placeIndex[p.placeId].image = pic.src;
    }
  }
  // Counted in cards, as the filter and the count under the globe are (#52,
  // #67): a card of several paths at one place is one there.
  for (const id of Object.keys(placeIndex)) placeIndex[id].count = count((p) => p.placeId === id);
  // Every Destination without a mapped degree is a light too, so "Explore"
  // swings out to somewhere rather than to an empty planet. Its light goes to
  // its own page.
  /* The globe's levels (the owner, 6 October 2026): every Destination is one
     light, holding its universities, whether its degrees are mapped one by
     one or not — continent, then country, then university, as the templates
     go. The ones with no mapped degree are also the "doors" the filters
     light by country. */
  const allLights = tiles
    .map((c) => ({ c, pos: centroid(c) }))
    .filter((x) => x.pos)
    .map(({ c, pos }) => ({
      id: c.code,
      name: `${c.flag} ${c.name}`.trim(),
      lat: pos.lat,
      lon: pos.lon,
      href: c.href,
      // Only the places the finder can recommend: a school checked and found
      // to teach nothing in English is research, not a light (QA 29 Sep:
      // Austria's light said 15 where its card said 8).
      count: c.institutions.filter(isEnglishStudyOption).length,
      country: c.code,
      precision: 'region',
      // A door: a country with no degree on this page. Its light counts
      // institutions, never degrees, and a group of doors says how many
      // countries it holds (#53 round 1).
      door: !withDegrees.has(c.code),
      schools: schoolsOf(site, c),
      state: depthLabel(site, c),
      image: (() => { const p = countryPicture(site, c); return p && !p.external ? p.src : ''; })(),
    }));
  const countryLights = allLights.filter((l) => l.door);
  // Region links must narrow the list even where WebGL cannot start.
  const regions = {};
  for (const country of tiles) {
    const region = continentOf(country);
    if (!region) continue;
    regions[region.id] ||= { name: region.name, nations: [] };
    regions[region.id].nations.push(country.code);
  }

  /* The three distances, as ways to move the globe. Each frames what it names:
     the student's own country, the rest of its continent, or the far lights. */
  const doors = distanceDoors(site);

  // Enough to draw accurate initial lights and filter counts without downloading
  // every programme's search facts and every possible replacement photograph.
  const initialCounts = new Map();
  const initialFields = new Map();
  for (const card of cardData) {
    for (const [key, prefix] of [['p', ''], ['i', ''], ['d', 'deg:']]) {
      for (const id of new Set(card.members.map((m) => m[key]).filter(Boolean))) {
        initialCounts.set(prefix + id, (initialCounts.get(prefix + id) || 0) + 1);
      }
    }
    for (const m of card.members) {
      const fields = initialFields.get(m.i) || initialFields.set(m.i, new Map()).get(m.i);
      fields.set(m.f, (fields.get(m.f) || 0) + 1);
    }
  }
  for (const light of allLights) initialCounts.set(light.id, light.door ? light.count : 1);
  const summary = {
    counts: Object.fromEntries(initialCounts),
    fields: Object.fromEntries([...initialFields].map(([id, fields]) => [id, [...fields].sort((a, b) => b[1] - a[1]).map(([field]) => field)])),
  };

  const noDegreeTiles = tiles.filter((c) => !withDegrees.has(c.code));

  return html`
<script>
  // Asked once, on a plain first visit: never over a link to a search or a place.
  try {
    if (!location.search && /^(#discover)?$/.test(location.hash) && !(JSON.parse(localStorage.getItem('ibp-settings')) || {}).welcomed) {
      document.documentElement.setAttribute('data-welcome', '');
    }
  } catch (e) {}
</script>
<section class="discover" id="discover" aria-labelledby="discover-title">
  <div class="discover__hero">
    <div class="discover__intro wrap wrap--wide">
      <div class="discover__lead">
        <p class="eyebrow discover__eyebrow">${SITE.cycle.label}</p>
        <h1 id="discover-title" class="discover__title">Your IB is a passport. This is the map.</h1>
        <div class="discover__presets" role="group" aria-label="How far from here">
          ${doors.map(
            (d) => html`<button type="button" class="preset preset--${d.key}" data-scope="${d.key}" aria-pressed="false"
                data-view="${JSON.stringify(d.view)}"${d.empty ? raw(' data-empty') : ''} data-start="${d.key}">
              <span class="preset__eyebrow">${d.eyebrow}</span>
              <span class="preset__title">${d.title}</span>
              <span class="preset__count">${d.count}${/* The globe's Europe holds the
                 student's own country too: the door says what it leaves out. */
                d.beyond ? html`<span class="preset__beyond">${d.beyond}</span>` : ''}</span>
            </button>`
          )}
        </div>
        <p class="home-line" id="home-line" hidden><span></span>. <button type="button" class="settings__link" data-open-settings>Change</button></p>
      </div>
    </div>

    <div class="discover__globe atlas-surface wrap wrap--wide" id="prog-map">
      ${worldWindow({
        places: allLights,
        id: 'discover-map',
        here: hereCode || '',
        unit: 'programme',
        activeLayer: 'Where the universities are',
        caption: 'Choose a continent, then a country, then a university.',
        foldList: 'All places',
        helpLabel: 'Globe help',
        poster: DISCOVER_POSTER,
      })}
    </div>
    <form class="settings welcome" id="welcome" aria-labelledby="welcome-title">${raw(settingsForm(worldOf(site), {
      id: 'welcome', home: hereCode, currency: SITE.currency, title: 'Where’s home?', line: 'We’ll start your map there.',
      buttons: '<button type="submit" class="btn btn--primary">Show my map</button><button type="button" class="settings__link" data-skip>Skip</button>',
    }))}</form>
  </div>

  <div class="wrap wrap--wide discover__results">
    <noscript><p class="discover__noscript">The filters and the globe need JavaScript. Every degree is on its university's page, by country.</p></noscript>
    <div class="programme-browser" data-programme-browser data-view="cards" role="region" aria-labelledby="discover-browser-title">
      <h2 class="discover__question" id="discover-browser-title">Find a degree</h2>
      <form class="filters finder__filters discover__filters" id="prog-filters" role="search" aria-label="Filter degrees">
        <script>document.currentScript.parentNode.dataset.enhanced = '';</script>
        <div class="finder__top">
          <div class="field filter-q" data-field="q">
            <label for="f-q" class="visually-hidden">Search by degree, subject, city or university</label>
            <svg class="discover__search-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true" focusable="false"><circle cx="10.8" cy="10.8" r="6.3"/><path d="m15.4 15.4 4.1 4.1"/></svg>
            <input type="search" id="f-q" data-filter="q" placeholder="Search degrees" autocomplete="off">
          </div>
          <button type="button" class="btn finder__open" id="f-sheet-open" aria-controls="f-sheet" aria-expanded="false">
            Filters<span class="finder__n" data-n></span>
          </button>
        </div>
        <div class="finder__sheet" id="f-sheet" role="group" aria-label="Filters">
          <div class="finder__sheet-head">
            <p class="finder__sheet-title">Filters</p>
            <button type="button" class="btn btn--ghost" data-sheet-close>Close</button>
          </div>
          <div class="filters__row">
            ${filterQuestion({ id: 'f-field', question: 'Subject area', field: 'field', options: fields.map((f) => ({ value: f, label: f })) })}
            ${filterQuestion({ id: 'f-decided', question: 'How places are decided', field: 'decided', options: decidedOptions })}
            <div class="field filter-q" data-field="where">
              <label for="f-where">Where</label>
              <select id="f-where" data-filter="where">
                <option value="">Anywhere</option>
                ${whereGroups.map(
                  (g) => html`<optgroup label="${g.label}" data-scope="${g.key}"${g.options.length ? '' : raw(' hidden')}>${g.options.map((o) => html`<option value="${o.value}">${o.label}</option>`)}</optgroup>`
                )}
              </select>
            </div>
          </div>
          <div class="chips finder__chips">
            <a class="chip chip--go" href="${url('/planner/')}" data-open-grades>Fits my grades</a>
            ${accepted
              ? html`<span class="chip-with-info">
                  <button type="button" class="chip" id="f-award" aria-pressed="false" data-value="${ENTRY_AWARD.COURSE_RESULTS_ACCEPTED}">Accepts Course Results</button>
                  <button type="button" class="info" data-info aria-expanded="false" aria-controls="f-award-note" aria-label="About Course Results">i</button>
                  <span class="info__panel" id="f-award-note" role="note" hidden>${awardNote} <a href="${url('/guides/course-results/')}">How it works in each country</a></span>
                </span>`
              : ''}
            ${noMaths && noMaths < total ? html`<button type="button" class="chip" id="f-nomath" aria-pressed="false">No Maths HL needed</button>` : ''}
            <button type="button" class="chip" id="f-reset">Clear all</button>
          </div>
          <div class="finder__sheet-foot">
            <button type="button" class="btn btn--primary" data-sheet-close data-show>Show degrees</button>
          </div>
        </div>
      </form>
    <div class="shell__bar">
      ${/* What a search or filter found, for screen readers. No total stands here: the site counts no degrees. */''}
      <p class="visually-hidden" id="prog-count" role="status" aria-live="polite"></p>
      ${programmeControls({ subjectSelect: '#f-field', label: 'Find a degree' })}
    </div>
    <div data-lights-bar></div>
    <ul class="shell__active" id="prog-active" aria-label="Active filters"></ul>
    <div class="discover__empty" id="discover-empty" hidden>
      <p class="discover__empty-line" id="discover-empty-line">No degree here matches all of those yet.</p>
      <ul class="discover__empty-ways" id="discover-empty-ways"></ul>
    </div>

    <ul class="grid grid--3 discover__cards" id="discover-results" role="list">
      ${cards.slice(0, FIRST_CARDS)}
    </ul>
    ${/* The rest arrive as the student scrolls (discover.js): this line is where
          the next ones are fetched, and a button for a reader who prefers one. */
      total > FIRST_CARDS
      ? html`<nav class="discover__pager" id="discover-pager" aria-label="Programme pages">
          <button type="button" class="btn btn--ghost" id="discover-prev" disabled>Previous</button>
          <span id="discover-page" role="status" aria-live="polite">Page 1</span>
          <button type="button" class="btn btn--ghost" id="discover-next-page">Next</button>
          <noscript><a class="btn btn--ghost" href="${url('/countries/')}">Every country and its universities</a></noscript>
        </nav>`
      : ''}
    </div>
    ${noDegreeTiles.length
      ? html`<div class="discover__places" id="discover-places" hidden>
          <p class="discover__places-line" id="discover-places-line">More countries to explore, each with its own page.</p>
          <template id="discover-places-tiles"><ul class="tiles" role="list">${noDegreeTiles.map((c) => raw(flagsInHtml(toString(countryTile(site, c))).replace('<li class="tile-box">', `<li class="tile-box" data-scope="${scopeOf(c.code)}">`).replace('<a ', `<a data-code="${c.code}" `)))}</ul></template>
        </div>`
      : ''}
  </div>
</section>

<script type="application/json" id="discover-data">${raw(JSON.stringify({
  // The first cards' facts; discover.js loads the rest (discover/index.json).
  cards: cardData.slice(0, FIRST_CARDS),
  summary,
  total,
  chunk: CHUNK,
  // The lights of Destinations with no mapped degree: how far each is, and how
  // many institutions it has, so a scope can light them and a filter dim them.
  // Its name too, for the chip a choice of it on the globe leaves (#62).
  lights: Object.fromEntries(countryLights.map((l) => [l.id, { n: l.count, t: l.name.replace(/^\p{RI}{2}\s*/u, '') }])),
  // Every Destination on the globe and how far it is, so a distance or a
  // country chosen lights all its universities until a filter asks about degrees.
  scopes: Object.fromEntries(allLights.map((l) => [l.id, scopeOf(l.id)])),
  regions,
  // The site's guides, so a search with no degree can hand over to one.
  guides: (site.topicList || []).map((t) => ({ t: t.navLabel || t.title, h: url(`/guides/${slugify(t.slug || t.title || 'guide')}/`) })).filter((g) => g.t),
}).replace(/</g, '\\u003c'))}</script>
<script type="application/json" id="place-data">${raw(JSON.stringify(placeIndex).replace(/</g, '\\u003c'))}</script>`;
}
