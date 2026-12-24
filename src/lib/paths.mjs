/**
 * What differs between the paths of one programme: the same programme on
 * several campuses, or as a longer or double degree (src/lib/families.mjs).
 * cardGroups() makes one card of them; every member page carries the same
 * Paths table, its admission differences in IB terms from requirementModel(),
 * so it reads exactly as the requirement block does.
 *
 * Nothing here names a programme, an institution or a country; the guard in
 * scripts/test-unique-images.mjs reads this file back for literals.
 */
import { html } from './html.mjs';
import { url, SITE } from './layout.mjs';
import { requirementModel, keepTogether } from './components.mjs';
import { entryAward, ENTRY_AWARD } from './eligibility.mjs';
import { COMPARABLE_LEVEL } from './credentials.mjs';
import { cardKey, families } from './families.mjs';
import { deliveryModeOf, studyLocation } from './delivery.mjs';

/* --- The credential line ------------------------------------------------ */

/**
 * The degree in the fewest plain-English words. An English bachelor-style
 * abbreviation (BSc, BA, BEng, BBA) is what a student already reads; anything
 * else — a PBA, an AP — is spelled out from the record's English title, because
 * an unfamiliar abbreviation is the confusion this line exists to remove. A
 * title made only of English degree names ("Bachelor of Arts or Bachelor of
 * Science") takes their standard abbreviations ("BA or BSc"); any other title
 * is written in sentence case, so "Professional bachelor" and "Academy
 * profession degree" read alike (programme cards round 2, bug 6).
 */
export function degreeShort(credential) {
  const abbr = credential?.abbreviation;
  if (abbr && /^B[A-Z]/.test(abbr)) return abbr;
  const title = credential?.localTitleEn || (!abbr ? credential?.localTitle : null);
  if (title) return abbreviatedTitle(title) || sentenceCase(title);
  if (abbr) return abbr;
  return COMPARABLE_LEVEL[credential?.comparableLevel]?.label || null;
}

/* The standard English abbreviations of English degree names. A convention of
   the language, not of any country. */
const DEGREE_NAMES = {
  'bachelor of arts': 'BA',
  'bachelor of science': 'BSc',
  'bachelor of engineering': 'BEng',
  'bachelor of business administration': 'BBA',
  'bachelor of laws': 'LLB',
  'bachelor of fine arts': 'BFA',
  'bachelor of music': 'BMus',
  'bachelor of education': 'BEd',
};

/** "Bachelor of Arts or Bachelor of Science" → "BA or BSc"; null for any other title. */
function abbreviatedTitle(title) {
  const names = String(title).split(/\s*(?:,|\bor\b|\band\b|\/)\s*/i).filter(Boolean);
  const out = names.map((n) => DEGREE_NAMES[n.trim().toLowerCase()]);
  return names.length && out.every(Boolean) ? [...new Set(out)].join(' or ') : null;
}

/** "Academy Profession degree" → "Academy profession degree"; acronyms kept. */
function sentenceCase(title) {
  return String(title)
    .split(' ')
    .map((w, i) => (i === 0 || /^[A-Z0-9]{2,}$/.test(w) || /[A-Z].*[A-Z]/.test(w.slice(1)) ? w : w.toLowerCase()))
    .join(' ');
}

const FRACTION = { 0.25: '¼', 0.5: '½', 0.75: '¾' };

/** "3 yrs", "3½ yrs", "1 yr". Null when the length is not recorded. */
export function yearsShort(years) {
  const y = Number(years);
  if (!Number.isFinite(y) || y <= 0) return null;
  const whole = Math.floor(y);
  const frac = FRACTION[Math.round((y - whole) * 100) / 100];
  const n = frac ? `${whole || ''}${frac}` : String(Math.round(y * 100) / 100);
  return `${n} ${y === 1 ? 'yr' : 'yrs'}`;
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** "15 March 2027" from an ISO date (or date-time). */
const prettyDay = (iso) => {
  const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number);
  return y && m && d ? `${d} ${MONTHS[m - 1]} ${y}` : null;
};

/** Several values as one fact: the distinct ones, in path order, joined with "or". */
const orList = (list) => [...new Set(list.filter(Boolean))].join(' or ') || null;

/** The raw record behind a programme view model. */
function recordOf(site, p) {
  return site.graph?.programmes?.get(p.programmeId || p.id) || null;
}

/** The three facts a student compares first, each already short. */
export function facetsOf(site, p, { campus = true } = {}) {
  const rec = recordOf(site, p);
  const rawYears = p.years ?? rec?.credential?.years;
  return {
    degree: degreeShort(rec?.credential) || null,
    years: yearsShort(rawYears),
    rawYears: Number.isFinite(Number(rawYears)) && Number(rawYears) > 0 ? Number(rawYears) : null,
    campus: deliveryModeOf(p) === 'online' ? 'Online' : campus ? studyLocation(p) : null,
  };
}

/* --- Admission facts, for comparing paths ------------------------------- */

/* The year this site's students start, from the cycle it is built for
   ("Autumn 2027"), so a cut-off from the year before reads "Last year". */
const ENTRY_YEAR = Number((String(SITE.cycle?.intake || '').match(/\d{4}/) || [])[0]) || null;

/**
 * Last year's cut-off as a plain fact, or null. `when` is "Last year" for the
 * round before this site's intake and the year itself otherwise; `value` is
 * "38 IB points", "any Diploma" or "all qualified" — never a local scale, which
 * the programme page keeps (#46). Null for an unrestricted programme and for a
 * restricted one with no published figure: "Restricted admission" said
 * nothing a student can act on (programme cards round 3).
 */
export function cutoffFact(p) {
  if (!p.restrictedAdmission || !p.cutoff?.value) return null;
  const year = Number((String(p.cutoff.intake || '').match(/\d{4}/) || [])[0]) || null;
  const when = year && ENTRY_YEAR && ENTRY_YEAR - year === 1 ? 'Last year' : year ? String(year) : 'Last year';
  const v = String(p.cutoff.value).trim();
  // "All admitted", "All qualified applicants accepted": nobody qualified was turned away.
  if (/^all\b/i.test(v)) return { when, value: 'all qualified', open: true };
  if (!/^\d+([.,]\d+)?$/.test(v)) return null;
  if (p.cutoff.anyDiploma) return { when, value: 'any Diploma' };
  if (p.cutoff.ibPoints) return { when, value: `${p.cutoff.ibPoints} IB points` };
  return null;
}

/**
 * "Last year: 38 IB points" / "Last year: all who qualified got in", for a card's tag.
 * A past result is never "Open entry": this year's places may be limited.
 */
export function cutoffLabel(p) {
  const f = cutoffFact(p);
  if (!f) return null;
  // "All qualified" and "any Diploma" mean one thing to a student (round 10).
  if (f.open || f.value === 'any Diploma') return `${f.when}: all who qualified got in`;
  return `${f.when}: ${f.value}`;
}

const AWARD_TEXT = {
  [ENTRY_AWARD.COURSE_RESULTS_ACCEPTED]: 'DP Course Results accepted',
  [ENTRY_AWARD.DIPLOMA_REQUIRED]: 'Full IB Diploma required',
  [ENTRY_AWARD.NOT_ESTABLISHED]: null,
};

/** What a path asks, as short strings in IB terms, for comparison. */
function admissionOf(site, p) {
  const opp = site.graph?.opportunities?.get(p.opportunityId || p.id);
  const model = requirementModel(p.entryRequirements);
  const withoutFloors = p.entryRequirements ? { ...p.entryRequirements, quotaFloors: [] } : null;
  const award = opp ? entryAward(opp) : entryAward(p);
  const cut = cutoffFact(p);
  return {
    floor: model.floors.map((f) => f.ib).join('; ') || null,
    floorLocal: model.floors.map((f) => f.local).join('; ') || null,
    award: award ? AWARD_TEXT[award] : null,
    cutoff: cutoffLabel(p),
    cutoffValue: cut ? cut.value : null,
    open: p.restrictedAdmission === false,
  };
}

/* --- Cards: one per programme, or one per family ------------------------ */

/**
 * The cards for a list of programme view models, in the order given: each
 * family collapses to its primary member's position, with its members in path
 * order.
 */
export function cardGroups(site, programmes) {
  const recs = programmes.map((p) => recordOf(site, p)).filter(Boolean);
  const fams = families(recs);
  const groups = new Map();
  for (const p of programmes) {
    const rec = recordOf(site, p);
    const key = rec ? cardKey(rec) : p.id;
    if (!groups.has(key)) groups.set(key, { key, family: fams.get(key) || null, members: [] });
    groups.get(key).members.push(p);
  }
  for (const g of groups.values()) {
    if (!g.family) continue;
    const order = (p) => recordOf(site, p)?.family?.order ?? 99;
    g.members.sort((a, b) => order(a) - order(b));
    g.lead = g.members.find((p) => recordOf(site, p)?.family?.primary) || g.members[0];
  }
  for (const g of groups.values()) if (!g.lead) g.lead = g.members[0];
  return [...groups.values()];
}

/* --- Where each path is taught -------------------------------------------- */

const NUMBER_WORDS = ['', 'one', 'two', 'three', 'four', 'five', 'six'];

/* --- The Paths table on a member's page --------------------------------- */

/**
 * On every member page of a family: the same table, the current path marked,
 * and only the columns in which the paths actually differ — so the table is
 * the difference, not a second copy of the page. Below 40rem each row is a
 * stacked block (site.css `.paths__table`): the path, what is different, then
 * one line per fact, each carrying its column's name (`data-label`).
 */
export function pathsTable(site, p, inst) {
  const rec = recordOf(site, p);
  if (!rec?.family) return '';
  const group = cardGroups(site, inst.programmes).find((g) => g.family?.id === rec.family.id);
  if (!group || group.members.length < 2) return '';
  const members = group.members;
  const recs = members.map((m) => recordOf(site, m));
  const facets = members.map((m) => facetsOf(site, m));
  const adm = members.map((m) => admissionOf(site, m));
  const ects = (m) => recordOf(site, m)?.credential?.ects || m.ects;
  /* The floor's own name ("Quota 1") heads its column, from the record. */
  const quota = requirementModel(p.entryRequirements).floors[0]?.quota;
  /* The table compares paths for an IB student. Name what the figure does,
     not the Danish application-system label (#46 round 4). */
  const floorHead = quota ? 'Grade-based admission needs' : 'Minimum to apply';
  const stripLead = (t) => (t && quota ? t.split(`${quota}: `).join('') : t) || null;
  const explainLocalFloor = (t) => {
    const bare = stripLead(t);
    const scale = (site.recognitionSchemes || []).find((s) => s.destination === (p.destination?.code || p.destination || inst.destination?.code || inst.destination))?.gradeScale?.name;
    return bare ? `Published as ${bare}${scale ? ` on the ${scale}` : ''}` : null;
  };
  // A figure stays on the line of its words: no "7.0" alone on a phone (round 3, bug 9).
  const keep = (t) => (t ? keepTogether(t) : null);

  /* The first hard closing date of each path's Application Route, for the
     reader: the "Apply by" of its own page. */
  const applyBy = (m) => {
    const opp = site.graph?.opportunities?.get(m.opportunityId || m.id);
    const route = site.graph?.applicationRoutes?.get((opp?.applicationRoutes || [])[0]);
    const close = (route?.milestones || []).find((x) => x.type === 'submit' && x.consequence === 'hard');
    return close?.date ? prettyDay(close.date) : null;
  };
  const cols = [
    { head: 'Degree', cell: (i) => facets[i].degree },
    { head: 'Length', cell: (i) => [facets[i].years, ects(members[i]) ? `${ects(members[i])} ECTS` : null].filter(Boolean).join(' · ') || null },
    { head: members.some((m) => ['online', 'hybrid'].includes(deliveryModeOf(m))) ? 'Where' : 'Campus', cell: (i) => facets[i].campus },
    { head: 'Taught in', cell: (i) => members[i].language || null },
    { head: 'Starts', cell: (i) => members[i].startMonth || null },
    { head: 'Apply by', cell: (i) => applyBy(members[i]) },
    { head: floorHead, cell: (i) => keep(stripLead(adm[i].floor)), small: (i) => keep(explainLocalFloor(adm[i].floorLocal)) },
    { head: 'DP Course Results', cell: (i) => (adm[i].award === AWARD_TEXT[ENTRY_AWARD.COURSE_RESULTS_ACCEPTED] ? 'Accepted' : adm[i].award === AWARD_TEXT[ENTRY_AWARD.DIPLOMA_REQUIRED] ? 'Full Diploma needed' : 'Not recorded') },
    { head: 'Last cut-off', cell: (i) => (adm[i].cutoffValue === 'all qualified' ? 'all qualified got in' : adm[i].cutoffValue) },
  ]
    // Only what differs, and not a column that repeats the path's own name
    // (a campus family's paths are already called after their campuses).
    .filter((c) => new Set(members.map((_, i) => c.cell(i) ?? '')).size > 1)
    .filter((c) => !members.every((_, i) => c.cell(i) && String(recs[i]?.family?.path || '').includes(c.cell(i))));
  const cutoffsDiffer = cols.some((c) => c.head === 'Last cut-off');

  const differsAdmission = rec.family.admission === 'differs';
  /* A family of campuses says what it is in plain words: one programme,
     taught in more than one place (#52). */
  const cities = [...new Set(facets.map((f) => f.campus).filter(Boolean))];
  const onlyCampus = !members.some((m) => ['online', 'hybrid'].includes(deliveryModeOf(m))) && rec.family.axis === 'campus' && cities.length > 1;
  /* Whatever the axis, paths on different campuses say so in plain words. */
  return html`<section class="paths" aria-labelledby="paths-title">
    <h2 id="paths-title">${((w) => (onlyCampus ? `Taught on ${w} campuses` : `${w[0].toUpperCase()}${w.slice(1)} ways to take it`))(String(NUMBER_WORDS[members.length] || members.length))}</h2>
    <p class="paths__lede">${
      differsAdmission
        ? 'Entry requirements differ between them.'
        : cutoffsDiffer ? 'Last year’s cut-offs differed.' : ''
    }</p>
    <div class="table-scroll paths__scroll"><table class="data paths__table">
      <thead><tr><th scope="col">Path</th>${cols.map((c) => html`<th scope="col">${c.head}</th>`)}<th scope="col">What is different</th></tr></thead>
      <tbody>${members.map((m, i) => {
        const here = m === p || (m.id === p.id);
        const f = recs[i]?.family || {};
        return html`<tr${here ? html` aria-current="page" class="paths__here"` : ''}>
          <th scope="row">${here
            ? html`<strong>${f.path}</strong>`
            : html`<a href="${url(m.href)}">${f.path}</a>`}</th>
          ${cols.map((c) => html`<td data-label="${c.head}">${c.cell(i) || '—'}${c.small?.(i) ? html`<small class="req-local">${c.small(i)}</small>` : ''}</td>`)}
          <td class="paths__diff" data-label="What is different">${f.differs}</td>
        </tr>`;
      })}</tbody>
    </table></div>
  </section>`;
}
