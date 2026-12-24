import { html, md, truncate } from '../lib/html.mjs';
import { url } from '../lib/layout.mjs';
import { requirementDetail, facts as factRows, stamp, carriedForwardNote, crumbs } from '../lib/components.mjs';
import { programmeTemplate } from '../templates/programme.mjs';
import { programmeCatalogue, programmeCataloguePanel } from '../lib/studyinfo.mjs';
import { buildSubjectIndex, ibTermsPhrase, entryAward, ENTRY_AWARD } from '../lib/eligibility.mjs';
import { ibOption } from '../lib/records.mjs';
import { identityWords } from '../lib/calendar.mjs';
import { degreeDates } from '../lib/school-dates.mjs';
import { displayName, NOT_OPEN_YET, AFTER_DIPLOMA, NOT_PUBLISHED, NOT_RECORDED } from '../lib/schools.mjs';
import { feeGroup } from '../lib/fee-label.mjs';
import { deadlineOf, startsOf, prettyDate } from '../lib/programme-deadline.mjs';
import { degreeFacts } from '../lib/degree-facts.mjs';
import { studyText, oldNeeds, oldFee, ownNotes } from '../lib/degree-legacy.mjs';
import { decidedIcons, decidedWords } from '../lib/decided-icons.mjs';
import { allUnsure, branch, unsureLine } from '../lib/branch.mjs';
import { feeHtml } from '../lib/currency.mjs';
import { section, splitLook, hasText } from '../lib/tile.mjs';
import { awardText, cutoffSentence } from './programme-facts.mjs';
import { pathsTable } from '../lib/paths.mjs';
import { intakeLanguageWarning } from '../lib/intake-language.mjs';
import { deliveryModeOf, studyLocation } from '../lib/delivery.mjs';
import { FIELD, programmeCard, schoolCards, yearsText, placesText, feeText } from './schools.mjs';
import { onPage } from '../lib/programme-imagery.mjs';
const NUMBER_WORDS = ['', 'one', 'two', 'three', 'four', 'five', 'six'];

/**
 * The page of one degree: the record as tiles (#393). Every fact comes from
 * `degreeFacts()` (src/lib/degree-facts.mjs), and what a record still holds
 * only in an old text field comes through src/lib/degree-legacy.mjs. Six tiles
 * in one order, each a quick look with the rest in its side panel
 * (src/lib/tile.mjs); src/templates/programme.mjs draws the page. Nothing here
 * names a country or a school.
 *
 * It opens on the image its card shows (#67): a photograph that suits the
 * degree, else its subject's emblem (src/lib/programme-imagery.mjs, #398).
 */

/* --- Subjects, named the way every other page names them ------------------- */

const indexes = new WeakMap();
function subjectIndexOf(site) {
  if (!indexes.has(site)) {
    indexes.set(site, buildSubjectIndex({ subjects: site.ibSubjects || [], diplomaMinimumPoints: site.ibDiplomaMinimumPoints ?? null }));
  }
  return indexes.get(site);
}

/**
 * One `needs` entry as a student reads it: "Maths HL (AA or AI)", "Any IB
 * Maths", "Maths AA (SL or HL) or AI HL". The options are built exactly as a
 * structured requirement published in IB terms is (records.mjs ibOption),
 * phrased by the same function (eligibility.mjs ibTermsPhrase).
 *
 * An option is a subject id, at the need's `level`, or "<id>@HL" / "<id>@SL",
 * at that level alone. A subject is never said to be accepted at a level it
 * is not offered at.
 */
export function needPhrase(need, subjectIndex) {
  const options = (need.anyOf || []).map((option) => {
    const [id, at] = String(option).split('@');
    const o = ibOption({ ibSubject: id, ibLevel: at || need.level }, subjectIndex);
    const wanted = at ? [at] : o.levels;
    const offered = subjectIndex.get(id)?.levels;
    const levels = offered ? wanted.filter((l) => offered.includes(l)) : wanted;
    return { ...o, levels: levels.length ? levels : wanted };
  });
  return ibTermsPhrase(options, subjectIndex);
}

/**
 * A cut-off short enough for a fact tile: IB points where an official table
 * converts it, else the first number over the scale's top where it has one
 * ("143.7 of 172.1"), else the value as published when it is short.
 */
function cutoffTile(cut) {
  /* The scale's floor: what a student needs to know is that everyone got in. */
  if (cut.everyoneIn) return { value: 'Everyone eligible', local: String(cut.value) };
  const value = String(cut.value);
  if (cut.anyDiploma) return { value: 'Any IB Diploma', local: value };
  if (cut.ibPoints) return { value: `${cut.ibPoints} IB points`, local: value };
  const first = value.match(/\d+(?:[.,]\d+)?/)?.[0];
  const top = value.match(/(?:\/|\bof\b|\bout of\b)\s*(\d+(?:[.,]\d+)?)\s*$/)?.[1];
  if (first && top) return { value: `${first} of ${top}`, local: String(cut.value) };
  if (value.length <= 18 || !first) return { value, local: null };
  return { value: first, local: String(cut.value) };
}

/**
 * The school's general IB rule, less any sentence about a sibling programme
 * and not this one ("Product and Interaction Design add Maths SL 4"). A
 * sibling is named when every identifying word of its name (two or more) is
 * in the sentence; a one-word name is too easily a subject.
 */
function generalRule(text, p, programmes) {
  const words = (s) => identityWords(s);
  const names = (sentence, q) => {
    const want = words(q.name);
    if (want.size < 2) return false;
    const have = words(sentence);
    return [...want].every((w) => have.has(w));
  };
  const siblings = programmes.filter((q) => q.slug !== p.slug);
  const kept = String(text)
    .split(/(?<=[.!?])\s+(?=[A-Z])/)
    .filter((sentence) => names(sentence, p) || !siblings.some((q) => names(sentence, q)));
  return kept.join(' ') || text;
}

/* --- Names, towns and neighbours --------------------------------------------- */

/**
 * Whether a programme's `city` is (one of) the school's towns, however the
 * record spells its accents or lists several ("Joensuu or Kuopio"). A
 * programme taught online is at no other town.
 */
const fold = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const towns = (s) => fold(s).split(/,|\(|\band\b|\bor\b/).map((t) => t.trim()).filter(Boolean);
function sameTown(a, b) {
  if (/\b(online|distance)\b/i.test(a)) return true;
  const x = fold(a);
  const y = fold(b);
  if (x === y || x.includes(y) || y.includes(x)) return true;
  const theirs = new Set(towns(b));
  return towns(a).some((t) => theirs.has(t));
}

/** Related degree cards keep their existing facts and distinct page photos. */
function sameFieldElsewhere(site,c,inst,p,n,today,used=new Set()) {
  const schools=[];
  for(const s of c.institutions || []) {
    if(s.key===inst.key)continue;
    const cards=schoolCards(s.school?.programmes||[]).filter(g=>g.lead.field===p.field)
      .map(group=>({school:s,group,open:deadlineOf(site,s,c,group.lead,today).open}));
    if(cards.length)schools.push([...cards.filter(x=>x.open),...cards.filter(x=>!x.open)]);
  }
  const out=[];
  for(const cards of [...schools.filter(cs=>cs[0].open),...schools.filter(cs=>!cs[0].open)]) {
    const [pick]=cards, lead=pick.group.lead;
    out.push({...pick,group:{...pick.group,lead:{...lead,backdrop:onPage(lead.backdrop,used)}}});
    if(out.length>=n)break;
  }
  return out;
}

/* --- The paths of a family ------------------------------------------------- */

/**
 * On every path's page of a family (issues #46 and #52): the same small
 * table, the current path marked, and only the facts in which the paths
 * actually differ — campus, start, deadline, places, the minimum, the
 * subjects, how places are decided, the last cut-off, the fee. A family whose
 * paths differ only in where they are taught says so in plain words first:
 * "The same programme is offered at the X campus and the Y campus." The markup
 * and its phone layout are shared with every paths table (site.css `.paths`).
 */
function schoolPathsTable(site, inst, c, p, { starts: startsOfPath, applyByOf }) {
  const group = schoolCards(inst.school.programmes).find((g) => g.members.some((m) => m.slug === p.slug));
  if (!group?.family || group.members.length < 2) return '';
  const members = group.members;
  const short = inst.shortName || inst.name;
  const sx = subjectIndexOf(site);
  const needsOf = (m) => (m.needs || []).map((n) => `${needPhrase(n, sx)}${n.grade ? ` (${n.grade}+)` : ''}`).join('; ') || null;
  const remote = members.some((m) => ['online', 'hybrid'].includes(deliveryModeOf(m)));
  const cities = [...new Set(members.map((m) => studyLocation(m, inst.city)).filter(Boolean))];
  const cols = [
    { head: 'Degree', cell: (m) => m.credential },
    { head: 'Length', cell: (m) => yearsText(m.years) },
    { head: remote ? 'Where' : 'Campus', cell: (m) => studyLocation(m, inst.city) },
    { head: 'Starts', cell: (m) => startsOfPath(m) },
    { head: 'Apply by', cell: (m) => applyByOf(m) },
    { head: 'Places', cell: (m) => placesText(m) },
    { head: 'Minimum', cell: (m) => (m.points ? `${m.points} IB points` : null) },
    { head: 'Subjects', cell: needsOf },
    { head: 'Places decided by', cell: (m) => decidedWords(m.selection).join(', ') || null },
    { head: 'Last cut-off', cell: (m) => (m.cutoff ? cutoffTile(m.cutoff).value : null) },
    { head: `${feeGroup(c)} fee`, cell: (m) => feeText({ ...m, tuitionEuEea: oldFee(m, c)?.value }) },
  ]
    // Only what differs, and not a fact every path's own label already says.
    .filter((c) => new Set(members.map((m) => c.cell(m) ?? '')).size > 1)
    .filter((c) => !members.every((m) => c.cell(m) && String(m.family.path).includes(c.cell(m))));
  const heads = new Set(cols.map((c) => c.head));
  const admissionDiffers = ['Minimum', 'Subjects', 'Places decided by'].some((h) => heads.has(h));
  /* "Taught on two campuses" only when each path is a place, not a path
     named for one (IE's "Segovia or Madrid" beside a Global BBA). */
  const onlyCampus = !remote && cities.length > 1 && group.family.axis === 'campus';
  /* Whatever the axis, paths on different campuses say so in plain words (#52). */
  const lede = admissionDiffers
    ? 'Entry requirements differ between them.'
    : heads.has('Last cut-off') ? 'Last year’s cut-offs differed.' : '';
  return html`<section class="paths" aria-labelledby="paths-title">
    <h2 id="paths-title">${((w) => (onlyCampus ? `Taught on ${w} campuses` : `${w[0].toUpperCase()}${w.slice(1)} ways to take it`))(String(NUMBER_WORDS[members.length] || members.length))}</h2>
    ${lede ? html`<p class="paths__lede">${lede}</p>` : ''}
    <div class="table-scroll paths__scroll"><table class="data paths__table">
      <thead><tr><th scope="col">Path</th>${cols.map((c) => html`<th scope="col">${c.head}</th>`)}<th scope="col">What is different</th></tr></thead>
      <tbody>${members.map((m) => {
        const here = m.slug === p.slug;
        return html`<tr${here ? html` aria-current="page" class="paths__here"` : ''}>
          <th scope="row">${here
            ? html`<strong>${m.family.path}</strong>`
            : html`<a href="${url(m.href)}">${m.family.path}</a>`}</th>
          ${/* A cell that repeats the path's own name says nothing more (round 8). */
            cols.map((c) => (c.cell(m) && String(c.cell(m)) !== String(m.family.path) ? html`<td data-label="${c.head}">${c.cell(m)}</td>` : html`<td class="is-empty" data-label="${c.head}">—</td>`))}
          <td class="paths__diff" data-label="What is different">${m.family.differs}</td>
        </tr>`;
      })}</tbody>
    </table></div>
  </section>`;
}

/* --- What the IB needs to look like ----------------------------------------- */

const lowerFirst = (s) => (/^(Any|One|Two|Three|Four|An?)\b/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);
const yearIn = (text) => String(text || '').match(/20\d{2}/)?.[0] || null;

/** Each needed subject, or choice of subjects, as { phrase, grade, why }. */
function subjectRows(needs, old, index) {
  const phrase = (list) => {
    if (list.every((x) => x.subject === 'any')) return `Any subject${list[0].level === 'HL' ? ' at HL' : ''}`;
    return needPhrase({ level: 'SL', anyOf: list.map((x) => (x.level === 'HL' ? `${x.subject}@HL` : x.subject)) }, index);
  };
  const rows = [
    ...(needs?.subjects || []).map((x) => ({ phrase: phrase([x]), grade: x.grade })),
    ...(needs?.choices || []).map((c) => {
      const grades = [...new Set(c.from.map((x) => x.grade ?? null))];
      return {
        phrase: `${c.pick > 1 ? `${NUMBER_WORDS[c.pick][0].toUpperCase()}${NUMBER_WORDS[c.pick].slice(1)} of: ` : ''}${phrase(c.from)}${c.or ? `, or ${lowerFirst(c.or)}` : ''}`,
        grade: grades.length === 1 ? grades[0] : null,
        why: grades.length > 1 ? 'The grade depends on the subject.' : null,
      };
    }),
  ];
  return rows.length ? rows : old.needs.map((n) => ({ phrase: needPhrase(n, index), grade: n.grade ?? null, why: n.note || null }));
}

const pips = (rows) => html`<ul class="pips" role="list">${rows.map((r) => html`<li><span class="pips__name">${r.phrase}</span><span class="pips__bar" aria-hidden="true">${[1, 2, 3, 4, 5, 6, 7].map((n) => html`<i${n <= r.grade ? html` class="is-on"` : ''}></i>`)}</span><span>${r.grade}${r.grade < 7 ? '+' : ''}<span class="visually-hidden"> out of 7</span></span></li>`)}</ul>`;

const pointsBar = (points, floor = null) => html`<div class="points" aria-hidden="true"><i style="width:${(points / 45 * 100).toFixed(1)}%"></i>${floor ? html`<b style="left:${(floor.points / 45 * 100).toFixed(1)}%"></b>` : ''}</div>
  ${floor ? html`<p class="points__key"><span style="--at:${(floor.points / 45 * 100).toFixed(1)}%">${floor.points}: minimum in ${floor.quota}</span></p>` : ''}`;

/** "What would get me in", at a glance: the figure, the subjects, how it is decided. */
function needsLook({ p, facts, cut, rows, points, text, questions }) {
  const parts = [];
  const quota = (p.entryRequirements?.quotaFloors || []).map((f) => ({ quota: String(f.quota).toLowerCase(), points: Number(String(f.ibText).match(/(\d+) IB points/)?.[1]) })).find((f) => f.points);
  const year = cut && yearIn(cut.intake);
  if (cut?.everyoneIn) parts.push(html`<p>Everyone who met the requirements got a place${year ? ` in ${year}` : ''}.</p>`);
  else if (cut?.ibPoints && !cut.anyDiploma) {
    parts.push(html`<p class="peek__big">${cut.ibPoints} points</p><p>got the last place${year ? ` in ${year}` : ''}.</p>${pointsBar(cut.ibPoints, quota && quota.points < cut.ibPoints ? quota : null)}`);
  } else if (cut) {
    const shown = cutoffTile(cut).value;
    parts.push(/^\d/.test(shown)
      ? html`<p class="peek__big">${shown}</p><p>was the last cut-off${year ? `, in ${year}` : ''}.</p>`
      : html`<p>${cut.anyDiploma ? `Any IB Diploma was enough${year ? ` in ${year}` : ''}.` : `Last intake: ${shown}.`}</p>`);
  } else if (quota) parts.push(html`<p class="peek__big">${quota.points} points</p><p>is the minimum in ${quota.quota}.</p>${pointsBar(quota.points)}`);
  if (points && !parts.length) parts.push(html`<p class="peek__big">${points} points</p><p>at least, from your IB Diploma.</p>${pointsBar(points)}`);
  else if (points) parts.push(html`<p>You need at least ${points} points.</p>`);

  const graded = rows.filter((r) => r.grade).slice(0, 3);
  const named = rows.filter((r) => !r.grade).slice(0, graded.length ? 1 : 3);
  const left = rows.length - graded.length - named.length;
  if (graded.length) parts.push(pips(graded));
  const need = parts.length ? 'You also need' : 'You need';
  if (named.length === 1) parts.push(html`<p>${need} ${lowerFirst(named[0].phrase)}.</p>`);
  else if (named.length) parts.push(html`<p>${need}:</p><ul class="peek__lines" role="list">${named.map((r) => html`<li>${r.phrase}</li>`)}</ul>`);
  if (left > 0) parts.push(html`<p class="peek__small">And ${NUMBER_WORDS[left] || left} more ${left === 1 ? 'subject' : 'subjects'}.</p>`);

  const said = !parts.length && text ? splitLook(text) : null;
  if (said) parts.push(html`<p>${said.look}</p>`);
  if (!parts.length) parts.push(html`<p>Ask the university</p>`);
  /* What the planner shows as a "?" is said here, not one step away. */
  for (const r of questions) parts.push(html`<p class="peek__small"><strong>${(r.satisfiedBy || []).includes('ib-diploma') ? 'With DP Course Results:' : 'Not settled:'}</strong> ${r.label ? `${r.label}. ` : ''}${r.openQuestion}</p>`);
  parts.push(decidedIcons(facts.decided) || '');
  return { look: parts, said };
}

/* --- The page ------------------------------------------------------------- */

const TOPIC = { fees: 'Fees', housing: 'Housing', english: 'English', documents: 'Documents', study: 'More about the degree', needs: 'Good to know', dates: 'Good to know', cost: 'Good to know', careers: 'After the degree' };
/** The notes of one tile, each topic under its own heading. */
function notes(list, own, heading) {
  const groups = new Map();
  for (const n of [...list, ...own.map((text) => ({ heading, text }))]) {
    const h = n.heading || TOPIC[n.topic];
    groups.set(h, [...(groups.get(h) || []), n.text]);
  }
  return [...groups].map(([h, texts]) => section(h, texts.map((t) => html`<p>${t}</p>`)));
}

/* The payer named first: a rate of one's own country or region, then everyone else's. */
const PAYERS = ['citizens', 'eu-eea', 'all', 'non-eu'];

const outside = (href, label) => html`<p><a href="${href}" rel="noopener nofollow">${label}<span aria-hidden="true"> ↗</span></a></p>`;

export function schoolProgrammePage(site, inst, c, p, { prev, next } = {}) {
  const school = inst.school;
  const opp = site.graph?.opportunities?.get(p.opportunityId || p.intakes?.[0]?.id);
  const route = site.graph?.applicationRoutes?.get(opp?.applicationRoutes?.[0]);
  const system = site.graph?.applicationSystems?.get(route?.applicationSystem);
  const apply = school.apply || (route?.portalUrl ? { url: route.portalUrl, via: system?.name || 'Application portal' } : null);
  const rules = opp || (p.requirements?.length ? p : null);
  const award = rules ? entryAward(rules) : null;
  const questions = (rules?.requirements || []).filter((r) => r.mandatory !== false && r.openQuestion);
  const scheme = (site.recognitionSchemes || []).find((x) => x.destination === c.code);
  const cutoffScale = p.cutoff?.scale && p.cutoff.scale === scheme?.gradeScale?.id ? scheme.gradeScale.name : null;
  const languageWarning = intakeLanguageWarning(p);
  const short = inst.shortName || inst.name;
  const today = new Date().toISOString().slice(0, 10);
  const facts = degreeFacts(site, inst, c, p);
  const own = ownNotes(school, p);
  const official = facts.official || p.url;
  const title = displayName(p.name);
  /* The one official link is at the top. Anywhere else that address is only named. */
  const isOfficial = (href) => String(href || '').replace(/\/$/, '') === String(official).replace(/\/$/, '');

  /* The page opens on the picture its card shows (#67). */
  const card = schoolCards(school.programmes).find((g) => g.members.some((m) => m.slug === p.slug));
  const photo = p.backdrop;
  const image = photo ? { ...photo, alt: photo.emblem ? '' : truncate(photo.alt || title, 120), credit: photo.credit, focal: photo.focus || '50% 50%' } : null;

  /* --- What would I study? --- */
  const { opening, text: studyWords, left } = studyText(facts, p);
  const study = splitLook(studyWords);
  const studyMore = html`${study.rest ? html`<p>${study.rest}</p>` : ''}
    ${left ? html`<p>${left}</p>` : ''}
    ${notes(facts.more.study, own.study, 'About this degree')}
    ${/* With no careers tile, what comes after the degree is said here. */ facts.careers ? '' : notes(facts.more.careers, [], '')}`;

  /* --- Where could this lead? --- */
  const careers = facts.careers ? splitLook(facts.careers) : null;
  const after = notes(facts.more.careers, [], '');

  /* --- Can I get in? --- */
  const old = oldNeeds(p);
  const rows = subjectRows(facts.needs, old, subjectIndexOf(site));
  const points = facts.needs?.points || old.points;
  const cut = p.cutoff;
  const fields = rows.length > 0 || !!points;
  const general = school.ib ? generalRule(school.ib.text, p, school.programmes) : null;
  const text = facts.needs?.text && facts.needs.text === school.ib?.text ? general : facts.needs?.text;
  const needs = needsLook({ p, facts, cut, rows, points, text, questions });
  const ranking = (opp?.admission?.selection || []).map((r) => [r.description, r.weight ? `(${r.weight})` : null].filter(Boolean).join(' ')).filter(Boolean);
  const factors = p.selectionFactors || [];
  const placed = [...ranking, p.selectionNote].filter((x, i, all) => x && all.indexOf(x) === i && !factors.some((f) => f.includes(x)));
  const asides = old.asides.filter((x) => !rows.some((r) => r.why === x) && !text?.includes(x));
  const everyRow = rows.length > 3 || asides.length > 0 || rows.some((r) => r.why || (r.grade == null && rows.some((x) => x.grade)));
  const needsMore = html`
    ${needs.said?.rest ? html`<p>${needs.said.rest}</p>` : ''}
    ${p.entryRequirements
      ? section('Subjects and grades', requirementDetail(p.entryRequirements))
      : everyRow ? section('Every subject', html`<ul>${rows.map((r) => html`<li>${r.phrase}${r.grade ? `, grade ${r.grade} or better` : ''}${r.why ? `. ${r.why}` : ''}</li>`)}</ul>${asides.map((x) => html`<p>${x[0].toUpperCase()}${x.slice(1)}</p>`)}`) : ''}
    ${(p.extraRequirements || []).length ? section('On top of the subjects', html`<ul>${p.extraRequirements.map((x) => html`<li>${x}</li>`)}</ul>`) : ''}
    ${text && !needs.said ? section('In full', html`<p>${text}</p>`) : ''}
    ${p.requirementsText && p.requirementsOfficial ? html`<section class="peek__part"><details class="peek__fold"><summary><h3>In the university’s own words</h3></summary>${md(p.requirementsText)}</details></section>` : ''}
    ${p.requirementsText && !p.requirementsOfficial ? section('Requirements summary', md(p.requirementsText)) : ''}
    ${section('How places are decided', html`
      ${placed.map((x) => md(x))}
      ${!placed.length && !factors.length ? html`<p>${facts.decided ? `${decidedWords(facts.decided).join(', ')}.` : 'Ask the university.'}</p>` : ''}
      ${factors.length ? html`<ul>${factors.map((x) => html`<li>${x}</li>`)}</ul>` : ''}
      ${p.restrictedAdmission === true ? html`<p>Places are limited, so meeting the requirements does not guarantee one.</p>`
        : p.restrictedAdmission === false ? html`<p>Everyone who meets the requirements gets a place.</p>`
          : p.restrictedAdmission === null ? html`<p>Whether places are limited is not confirmed. Ask the university.</p>` : ''}
      ${placesText(p) ? html`<p>${placesText(p)}.</p>` : ''}`, { id: 'selection' })}
    ${cut ? section('The last cut-off', html`${cut.scale
      ? md(cutoffSentence(cut, cutoffScale, scheme?.display?.averageExplainedAt ? url(scheme.display.averageExplainedAt) : null))
      : html`<p>Last admitted in ${cut.intake}: ${cut.value}${cut.ibPoints && !/\bIB\b/.test(String(cut.value)) ? ` (${cut.ibPoints} IB points)` : ''}.</p>`}
      <p>A past result, not a prediction.</p>
      ${cut.url && !isOfficial(cut.url) ? outside(cut.url, 'Where it is published') : ''}`) : ''}
    ${rules ? section(award === ENTRY_AWARD.COURSE_RESULTS_ACCEPTED ? 'No full Diploma?' : 'Full Diploma or Course Results?', awardText(rules)) : ''}
    ${notes(facts.more.needs, own.needs, 'Good to know')}
    ${general && general !== text ? section(`Every IB applicant at ${inst.shortName && inst.shortName.length > 4 ? inst.shortName : inst.name}`, html`<p>${general}</p>`) : ''}
    ${[
      school.ib && !isOfficial(school.ib.url) ? outside(school.ib.url, `${short} on the IB`) : '',
      p.requirementsUrl && !isOfficial(p.requirementsUrl) && p.requirementsUrl !== school.ib?.url ? outside(p.requirementsUrl, 'Its entry requirements') : '',
    ]}
    ${p.requirements?.length ? html`<p class="need__cta"><a href="${url('/planner/')}" data-open-grades>Check my grades against it</a></p>` : ''}`;

  /* --- What does it cost? --- */
  const fee = facts.fees ? null : oldFee(p, c);
  const feeYears = [...new Set((facts.fees || []).map((f) => f.year).filter(Boolean))].sort();
  const costLook = facts.fees
    ? html`<p>${feeHtml([...facts.fees].sort((a, b) => PAYERS.indexOf(a.group) - PAYERS.indexOf(b.group)), { country: c.code, countryName: c.name })}</p>${feeYears.length ? html`<p class="peek__small">${feeYears.join(' and ')} fees.</p>` : ''}`
    : fee
      ? html`<p class="${fee.value.length <= 26 ? 'peek__big' : ''}">${fee.value}</p><p>${fee.who}${fee.note && fee.note.length <= 60 ? ` ${fee.note[0].toUpperCase()}${fee.note.slice(1)}.` : ''}</p>`
      : html`<p>Ask the university</p>`;
  const costMore = html`
    ${fee?.note && fee.note.length > 60 ? section('About this fee', fee.note) : ''}
    ${notes([...facts.more.cost], own.cost, 'Good to know')}
    ${(facts.sources.fees || []).length ? section('Where the fee comes from', sourceList(unique(facts.sources.fees), isOfficial, { quotes: false })) : ''}`;

  /* --- When do I act? --- */
  const dl = deadlineOf(site, inst, c, p, today);
  /* With no round open to the reader, the route's steps are not theirs either:
     the school's own dates and the IB calendar stay. */
  const noRound = dl.status && (dl.status.value === NOT_OPEN_YET || dl.status.value === AFTER_DIPLOMA);
  const full = degreeDates(site, dl.scope.inst, {
    programme: dl.scope.programme, today, official,
    keep: noRound ? (e) => dl.keep(e) && (e.schoolOwn || Boolean(e.ibCalendar)) : dl.keep,
  });
  /* "Not yet confirmed" is what the * says. */
  const known = facts.closing && { ...facts.closing, note: facts.closing.provisional && /^not yet confirmed(?: for (?:this year|\d{4}))?\.?$/i.test(facts.closing.note || '') ? null : facts.closing.note };
  const dates = facts.dates.filter((d) => full.keys.has(`${d.iso}|${d.label}`));
  const ahead = dates.filter((d) => (d.endIso || d.iso) >= today);
  /* A gap is said one way (docs/DECISIONS.md): never "not published". */
  const why = dl.status && ([NOT_RECORDED, NOT_PUBLISHED].includes(dl.status.value) ? 'Ask the university' : dl.status.value);
  const datesLook = html`
    <p data-apply-by="${known?.iso || dl.status?.value || ''}">${known ? html`Apply by <strong>${prettyDate(known.iso)}</strong>${known.provisional && !allUnsure(ahead) ? '*' : ''}` : html`<strong>${why}</strong>`}</p>
    ${!known && dl.status?.note && dl.status.value !== NOT_PUBLISHED ? html`<p class="peek__small">${dl.status.note}</p>` : ''}
    ${branch(dates, { today })}`;
  const through = (facts.applyThrough || []).filter((x) => !apply?.via.includes(x));
  const datesMore = html`
    ${known?.note || (dl.status?.value === NOT_PUBLISHED && dl.status.note) ? section(known ? 'About the closing date' : 'Last time', known ? known.note : dl.status.note) : ''}
    ${full.dates ? section('Every date', html`${full.dates}<p class="peek__small">A filled red stop is a hard deadline. An open one is softer. Green is news coming to you. ${full.unsure ? unsureLine([...full.keys]) : 'A date with * is not confirmed yet.'}</p>`) : ''}
    ${full.sessions ? section('Open days and sessions', full.sessions) : ''}
    ${apply || facts.applyThrough ? section('Where to apply', html`${through.length ? html`<p>${through.join(' or ')}</p>` : ''}${apply ? (isOfficial(apply.url) ? html`<p>${apply.via.split(' (')[0]}</p>` : outside(apply.url, apply.via.split(' (')[0])) : ''}`) : ''}
    ${notes(facts.more.dates, own.dates, 'Good to know')}
    ${full.everyDate}`;

  /* --- The basics --- */
  const starts = facts.start || p.startMonth || startsOf(school, p, dl);
  const where = studyLocation(p, inst.city);
  const online = deliveryModeOf(p) === 'online';
  const language = languageWarning ? 'Unconfirmed for this intake' : p.language || 'English';
  const degreeName = p.degree || p.credential;
  const paths = pathsTable(site, p, { ...inst, programmes: school.programmes }) || schoolPathsTable(site, inst, c, p, {
    starts: (m) => (m.slug === p.slug ? starts : startsOf(school, m, deadlineOf(site, inst, c, m, today))),
    applyByOf: (m) => (m.slug === p.slug ? dl.tile.value : deadlineOf(site, inst, c, m, today).tile.value),
  });
  const basicsLook = html`<ul class="peek__lines" role="list">
      <li>${[facts.years ? yearsText(facts.years) : null, degreeName].filter(Boolean).join(', ')}</li>
      <li>${languageWarning ? languageWarning : `Taught in ${language}`}${where ? `, ${online ? 'online' : where.startsWith('Hybrid') ? where.replace(/^Hybrid(?: · )?/, 'partly online, in ').replace(/, in $/, '') : `in ${where}`}` : ''}</li>
      <li>Starts ${String(starts).replace(/^(Autumn|Spring|Summer|Winter)\b/, (x) => x.toLowerCase())}</li>
      ${hasText(paths) ? html`<li>${`${card?.members?.length ? NUMBER_WORDS[card.members.length] || card.members.length : 'several'} ways to take it`.replace(/^./, (x) => x.toUpperCase())}</li>` : ''}
    </ul>`;
  const checked = p.verified || school.retrieved;
  const pageSources = unique([
    ...(p.sources || []), ...(opp?.sources || []), ...Object.values(facts.sources).flat(),
    { title: `${p.name} at ${short}`, url: official, retrieved: checked },
    p.requirementsUrl ? { title: 'Entry requirements', url: p.requirementsUrl } : null,
    p.flagshipSource ? { title: p.flagshipSource.title, url: p.flagshipSource.url } : null,
    cut?.url ? { title: `Cut-off, ${cut.intake}`, url: cut.url, retrieved: checked } : null,
    school.ib ? { title: `IB applicants at ${short}`, url: school.ib.url } : null,
  ]);
  const catalogue = programmeCatalogue(site.externalCatalogues?.studyinfo, inst.key, p);
  const basicsMore = html`
    ${paths}
    ${languageWarning && p.languageNote ? section('Teaching language', p.languageNote) : ''}
    ${section('On paper', factRows([
      { label: 'Official name', value: title !== p.name ? p.name : null },
      { label: 'Degree', value: [...new Set([p.degree, facts.kind, p.credential].filter(Boolean))].join(', ') + (/not a bachelor/i.test(p.degree || '') ? '. An academy profession degree, not a bachelor’s' : '') },
      { label: 'Taught in', value: language },
      { label: 'Where', value: online ? 'Online' : [where, c.name].filter(Boolean).join(', ') },
      { label: 'Credits', value: p.ects ? `${p.ects} ECTS` : null },
      { label: 'Course code', value: p.code || null },
    ]))}
    ${programmeCataloguePanel(catalogue, { linked: !isOfficial(catalogue?.url) })}
    ${section('Where this comes from', html`<p>${stamp(checked)}</p>${carriedForwardNote(school.carryForward)}<details class="peek__fold"><summary>${pageSources.length} ${pageSources.length === 1 ? 'source' : 'sources'}</summary>${sourceList(pageSources, isOfficial)}</details>`)}`;

  /* Siblings are cards, never the page's own family: its paths are in the
     basics (#52). A school with one programme: the same field elsewhere. */
  const statusOf = (owner, q) => deadlineOf(site, owner, c, q, today).chip;
  const groups = schoolCards(school.programmes);
  const at = groups.findIndex((g) => g.members.some((q) => q.slug === p.slug));
  const usedPhotos = new Set(image ? [image.src, image.identity] : []);
  const siblings = groups.length > 1
    ? [1, 2, 3].map((k) => groups[(at + k) % groups.length]).filter((g, i, all) => g !== groups[at] && all.indexOf(g) === i)
      .map((g) => ({ ...g, lead: { ...g.lead, backdrop: onPage(g.lead.backdrop, usedPhotos) } }))
    : [];
  const nearby = siblings.length ? [] : sameFieldElsewhere(site, c, inst, p, 3, today, usedPhotos);
  const cardFor = (owner, g, extra = {}) => ({ field: FIELD[g.lead.field], html: programmeCard(owner, g, { tuitionOnCard: false, headed: false, brief: true, statusOf: (q) => statusOf(owner, q), ...extra }) });

  return programmeTemplate({
    hero: {
      crumbs: crumbs([{ href: `${c.href}#institutions`, label: c.name }, { href: inst.href, label: inst.shortName && inst.name.length > 32 ? inst.shortName : inst.name }, { label: title }]),
      title,
      lede: opening,
      image,
    },
    official,
    light: p.href.split('/').filter(Boolean).slice(1).join('/'),
    tiles: {
      study: { look: html`<p>${study.look || 'Ask the university'}</p>`, more: studyMore },
      careers: careers && { look: careers.look, more: html`${careers.rest ? html`<p>${careers.rest}</p>` : ''}${after}` },
      needs: { look: needs.look, more: needsMore },
      cost: { look: costLook, more: costMore },
      dates: { look: datesLook, more: datesMore },
      basics: { look: basicsLook, more: basicsMore },
    },
    trail: { country: { href: `${c.href}#institutions`, label: c.name }, university: { href: inst.href, label: short, name: inst.name } },
    more: siblings.length
      ? { title: `Other degrees at ${short}`, cards: siblings.map((g) => cardFor(inst, g)) }
      : nearby.length
        ? { title: `More ${FIELD[p.field].toLowerCase()} degrees in ${c.name}`, cards: nearby.map(({ school: s, group: g }) => cardFor(s, g, { at: s.shortName || s.name })) }
        : null,
    pager: { prev, next },
    page: {
      title: `${p.name} — ${short}`,
      description: truncate(facts.hook || p.about || `${p.name} (${p.credential}) at ${inst.name}, ${c.name}: what it asks of IB students, and when to apply.`, 155),
      path: p.href,
      section: '/countries/',
    },
  });
}

const unique = (list) => list.filter((s, i, all) => s?.url && all.findIndex((t) => t && t.url === s.url && t.title === s.title && t.retrieved === s.retrieved && t.quote === s.quote) === i);

/** Sources with the day each was checked. The official page is named without a second link to it. */
function sourceList(list, isOfficial, { quotes = true } = {}) {
  return html`<ol class="degree-sources">${list.map((s) => html`<li>${isOfficial(s.url) ? `${s.title || 'The official page'} (the official page)` : html`<a href="${s.url}" rel="noopener nofollow">${s.title || s.url}</a>`}${s.retrieved ? `, checked ${prettyDate(s.retrieved)}` : ''}${quotes && s.quote ? html`<details><summary>Quoted wording</summary><blockquote>${s.quote}</blockquote></details>` : ''}</li>`)}</ol>`;
}
