/**
 * Everything a page may say about one degree, read through one function (#391).
 *
 *   degreeFacts(site, inst, country, programme)
 *
 * `site` is what load() returns, `inst` one of its schools, `country` its
 * country and `programme` one of `inst.school.programmes`. Without a `site`
 * (a script reading raw records) the dates from national routes and the
 * Danish level translation are missing; everything else works.
 *
 * Each fact is looked for on the degree, then the university, then the
 * country. The closest one wins, one fact at a time. A missing fact is null,
 * never an invented value.
 *
 *   hook          one sentence, up to 25 words
 *   study         up to 60 words
 *   needs         { points, subjects, choices, text, status }
 *                   subjects  [{ subject, level, grade }], every one needed
 *                   choices   [{ pick, from: [{ subject, level, grade }], or }]
 *                   status    'ready': the fields hold everything asked, so a
 *                             light may be green or red. 'unknown': yellow.
 *                   `subject` is an id in data/ib-subjects.json, or 'any'.
 *                   Level 'SL' is met by SL or HL. `grade` is null when none
 *                   is stated. `or` names a way to meet a choice outside the
 *                   IB: missing it is then unknown, not a no.
 *                   Null only when nothing at all is recorded.
 *   guide         { points, year, text, lowest, quota }, what students who got
 *                 in had: a guide beside `needs`, never a requirement. Either
 *                 the recorded guide ("most had 32 or more"), or last year's
 *                 cut-off in IB points; then `lowest` is true, and `quota` names
 *                 the competition it is from
 *   decided       how places are decided, heaviest first: ['grades', …]
 *                 (the `selection` list in schemas/school.schema.json)
 *   years         number
 *   start         'September 2027'. Null when only the season is known
 *   closing       { iso, label, firm, note, provisional }, the date this
 *                 reader applies by
 *   dates         [{ iso, label, side, firm }] in date order. side 'you' is
 *                 something the student does, 'news' is news coming to them.
 *                 firm: a hard deadline. Some also carry `endIso`,
 *                 `provisional`, `forDiplomaHolders` and `kind`
 *   fees          [{ amount, currency, period, year, group, abroad, note,
 *                 perYear, from, sources }]. `perYear` is null where it cannot
 *                 be worked out. `abroad`: the country's own citizens may
 *                 pay less
 *   careers       up to 60 words
 *   official      the degree's own page
 *   kind, title   the kind from the fixed list, and the official title
 *   applyThrough  systems from the fixed list, as an array
 *   gaps          { fact name: date someone looked and did not find it }
 *   from          { fact name: 'degree' | 'university' | 'country' }
 *   sources       { fact name: [{ title, url, retrieved }] }, always there
 *                 for a fact that was inherited
 *   more          { study, needs, dates, cost, careers }, each a list of
 *                 { topic, heading, text, from }
 */
import { buildSubjectIndex, ibTermsFor, floorTerms } from './eligibility.mjs';
import { deadlineOf, startsOf } from './programme-deadline.mjs';
import { datesFor, isBinding } from './school-dates.mjs';
import { eventKind } from './calendar.mjs';

/** The eight facts of a finished degree (docs/DECISIONS.md). */
export const EIGHT_FACTS = ['hook', 'study', 'needs', 'decided', 'length', 'closing', 'fees', 'official'];

/** Whether a degree has one of the eight, as `degreeFacts` returned it. */
export function hasFact(facts, name) {
  if (name === 'needs') return Boolean(facts.needs?.text || hasFields(facts.needs));
  if (name === 'length') return facts.years != null && facts.start != null;
  return facts[name] != null;
}

export function degreeFacts(site, inst, country, programme) {
  const school = inst?.school || inst || {};
  const p = programme;
  const from = {};
  const sources = {};
  const levels = [
    ['university', school.forDegrees],
    ['country', country?.forDegrees],
  ];

  /** The degree's own value, else the nearest one stated for all below. */
  const nearest = (name, own, stored = name) => {
    if (own != null && !(Array.isArray(own) && !own.length)) {
      from[name] = 'degree';
      return own;
    }
    for (const [level, facts] of levels) {
      const fact = facts?.[stored];
      if (!fact || !covers(fact, school)) continue;
      from[name] = level;
      sources[name] = fact.sources;
      return fact.value;
    }
    return null;
  };

  const intake = p.intakes?.[0] || null;
  const dl = site && inst?.school && country ? deadlineOf(site, inst, country, p) : null;
  const facts = {
    hook: nearest('hook', p.hook),
    study: nearest('study', p.study),
    needs: needsOf(site, school, p, levels, from, sources),
    guide: nearest('guide', p.guide || cutoffGuide(p.cutoff)),
    decided: nearest('decided', decidedOf(p, intake), 'selection'),
    years: nearest('years', p.years ?? p.qualification?.years),
    start: startOf(school, p, intake, dl, nearest, from),
    closing: null,
    dates: [],
    fees: feesOf(school, p, intake, levels, from, sources),
    careers: nearest('careers', p.careers),
    official: nearest('official', p.url),
    kind: nearest('kind', p.kind),
    title: p.credential || null,
    applyThrough: nearest('applyThrough', p.applyThrough),
    gaps: { ...p.gaps },
  };
  if (dl) Object.assign(facts, datesOf(site, dl, p, from));
  else if (p.closing || p.closes) {
    facts.closing = { iso: p.closing?.date || p.closes, label: 'Applications close', firm: true, note: p.closing?.note || p.closesNote || null, provisional: false };
    facts.dates = [{ iso: facts.closing.iso, label: facts.closing.label, side: 'you', firm: true }];
    from.closing = 'degree';
  }
  return { ...facts, from, sources, more: moreOf(school, p, country) };
}

/** Whether a fact stated for every degree below reaches this university. */
function covers(fact, school) {
  const only = fact.appliesTo || {};
  if (only.ownership && only.ownership !== school.ownership) return false;
  if (only.universityType && !only.universityType.includes(school.universityType)) return false;
  return true;
}

/* --- Fees ------------------------------------------------------------------ */

const GROUPS = { 'eu-eea-ch': 'eu-eea', 'non-eu': 'non-eu', domestic: 'citizens', any: 'all' };

/** What a year costs, or null when the record does not say enough. */
export function perYear(fee, years) {
  if (fee.amount === 0) return 0;
  if (fee.period === 'year') return fee.amount;
  if (fee.period === 'semester') return fee.amount * 2;
  if (fee.period === 'credit') return fee.creditsPerYear ? round(fee.amount * fee.creditsPerYear) : null;
  if (fee.period === 'programme') return years ? round(fee.amount / years) : null;
  return null;
}
const round = (n) => Math.round(n * 100) / 100;

/** An intake's structured cost (Denmark, the Netherlands, …) as fees. */
function intakeFees(intake) {
  const out = [];
  for (const c of intake?.cost || []) {
    const group = GROUPS[c.applicantGroup];
    const t = c.tuition;
    const free = c.feeStatus === 'no-fee';
    if (!group || (!free && !(t?.amount > 0))) continue;
    if (!free && !['year', 'semester', 'programme'].includes(t.period)) continue;
    out.push({
      amount: free ? 0 : t.amount,
      currency: t?.currency || null,
      period: free ? 'year' : t.period,
      year: String(c.priceYear || '').match(/^20\d{2}(\/\d{2})?$/)?.[0],
      group,
      note: t?.approximate ? 'about' : undefined,
      sources: c.sources,
    });
  }
  return out;
}

/** One list per payer: the closest level that names a payer speaks for them. */
function feesOf(school, p, intake, levels, from, sources) {
  const out = [];
  const covered = new Set();
  const add = (list, level, inherited = null) => {
    const fresh = (list || []).filter((f) => !covered.has(f.group) && !covered.has('all'));
    for (const f of fresh) {
      const cited = f.source ? [f.source] : f.sources || inherited || [];
      out.push({
        amount: f.amount, currency: f.currency || null, period: f.period, year: f.year || null, group: f.group,
        abroad: f.abroad === true, note: f.note || null, perYear: perYear(f, p.years), from: level, sources: cited,
      });
    }
    for (const f of fresh) covered.add(f.group);
    if (fresh.length) {
      from.fees ||= level;
      sources.fees = [...(sources.fees || []), ...fresh.flatMap((f) => (f.source ? [f.source] : f.sources || inherited || []))];
    }
  };
  const above = levels.filter(([, facts]) => facts?.fees && covers(facts.fees, school));
  /* An intake that only repeats "no tuition" adds nothing to the rule above it. */
  const ruled = new Set(above.flatMap(([, facts]) => facts.fees.value.filter((f) => f.amount === 0).map((f) => f.group)));
  add(p.fees, 'degree');
  add(intakeFees(intake).filter((f) => !(f.amount === 0 && ruled.has(f.group))), 'degree');
  for (const [level, facts] of above) add(facts.fees.value, level, facts.fees.sources);
  if (!sources.fees?.length) delete sources.fees;
  return out.length ? out : null;
}

/* --- What the IB needs to look like ----------------------------------------- */

const hasFields = (n) => Boolean(n && (n.points || n.subjects?.length || n.choices?.length));
const course = (x) => ({ subject: x.subject, level: x.level, grade: x.grade ?? null });

/** Points and subjects are looked for separately: a university may state the one and a degree the other. */
function needsOf(site, school, p, levels, from, sources) {
  const own = p.ibNeeds || intakeNeeds(site, school, p);
  const above = levels.filter(([, facts]) => facts?.ibNeeds && covers(facts.ibNeeds, school)).map(([level, facts]) => [level, facts.ibNeeds.value, facts.ibNeeds.sources]);
  const all = [...(own ? [['degree', own, null]] : []), ...above];
  const subjects = all.find(([, n]) => n.subjects?.length || n.choices?.length);
  const points = all.find(([, n]) => n.points);
  const text = p.ib || school.ib?.text || null;
  const lead = subjects || points;
  if (lead) {
    from.needs = lead[0];
    const cited = [subjects, points].filter(Boolean).flatMap(([, , s]) => s || []);
    if (cited.length) sources.needs = cited;
  } else if (text) {
    from.needs = p.ib ? 'degree' : 'university';
    if (!p.ib) sources.needs = [{ title: 'IB applicants', url: school.ib.url }];
  } else return null;
  return {
    points: points?.[1].points ?? null,
    subjects: (subjects?.[1].subjects || []).map(course),
    choices: (subjects?.[1].choices || []).map((c) => ({ pick: c.pick, from: c.from.map(course), or: c.or || null })),
    text,
    status: lead && all[0][1].complete === true ? 'ready' : 'unknown',
  };
}

/**
 * The last total that got a place, as a guide. Null where everyone eligible got
 * in, or where the figure is not in IB points.
 */
function cutoffGuide(cut) {
  if (!cut?.ibPoints || cut.anyDiploma || cut.everyoneIn) return null;
  const year = Number(String(cut.intake || '').match(/\d{4}/)?.[0]) || null;
  const quota = cut.quota || null;
  return { points: cut.ibPoints, year, text: `${year ? `In ${year} the` : 'The'} lowest total that got a place${quota ? ` in ${quota.toLowerCase()}` : ''} was ${cut.ibPoints} IB points.`, lowest: true, quota };
}

const indexes = new WeakMap();
function subjectIndexOf(site) {
  if (!indexes.has(site)) {
    indexes.set(site, buildSubjectIndex({
      subjects: site.ibSubjects || [], schemes: site.recognitionSchemes || [],
      institutions: [...(site.graph?.institutions?.values() || [])], diplomaMinimumPoints: site.ibDiplomaMinimumPoints ?? null,
    }));
  }
  return indexes.get(site);
}

/* Steps in choosing between applicants, not something an IB subject meets. */
const DECIDES = new Set(['interview', 'essay', 'portfolio', 'audition', 'test', 'work-sample', 'activity', 'quota']);

/**
 * The structured requirements of an intake, in the same fields. A rule on a
 * national scale (Danish levels) is put in IB terms by the same table the
 * planner grades with. A rule that does not fit is left out, and the needs are
 * then not complete.
 */
function intakeNeeds(site, school, p) {
  const rules = (p.intakes?.[0]?.requirements || []).filter((r) => r.mandatory !== false);
  if (!site || !rules.length) return null;
  const ix = subjectIndexOf(site);
  const out = { points: undefined, subjects: [], choices: [], complete: true };
  const skip = () => { out.complete = false; };
  const any = (from, or) => {
    if (from.length === 1 && !or) out.subjects.push(from[0]);
    else out.choices.push({ pick: 1, from, ...(or ? { or } : {}) });
  };
  for (const r of rules) {
    if ((r.satisfiedBy || []).includes('ib-diploma')) continue;
    if (['ib-diploma', 'ib-course-results'].includes(r.kind)) continue; // a Diploma meets both
    if (DECIDES.has(r.kind) || r.kind === 'language-general' || /^English test\b/.test(r.label || '')) continue;
    if (r.applicability?.applicantGroup === 'non-eu' || r.quota || /^Quota \d/.test(r.label || '')) continue;
    if (r.openQuestion) skip();
    const one = r.averageOf?.length === 1 ? r.averageOf[0] : null;
    if (r.kind === 'ib-total-points' && r.minPoints) out.points = Math.max(out.points || 24, r.minPoints);
    else if (r.kind === 'minimum-average' && !r.averageOf?.length) {
      const pts = floorTerms(r, ix)?.ibPoints;
      if (pts) out.points = Math.max(out.points || 24, pts);
      else skip();
    } else if (['ib-subject', 'local-equivalency'].includes(r.kind) || one?.level) {
      const from = coursesFor(one ? { ...one, kind: 'local-equivalency', minGrade: r.minAverage, gradeScale: r.gradeScale } : r, ix, school.institution);
      if (from?.length) any(from, otherWay(r));
      else skip();
    } else if (r.kind === 'subject-combination') {
      /* A full Diploma is one of the ways in: nothing more to meet. */
      if ((r.alternatives || []).some((g) => g.length && g.every((x) => x.kind === 'ib-diploma'))) continue;
      const groups = possible(r.alternatives || [], ix, school.institution);
      if (groups.length === 1 && groups[0].length > 1) {
        /* One set of subjects is left that an IB student can hold: all of it. */
        for (const x of groups[0]) {
          const from = coursesFor(x, ix, school.institution);
          if (from) any(from, otherWay(x));
          else skip();
        }
        continue;
      }
      const ways = [];
      const from = [];
      let whole = true;
      for (const group of groups) {
        const only = group.length === 1 ? group[0] : null;
        const courses = only && coursesFor(only, ix, school.institution);
        if (courses) {
          from.push(...courses);
          if (otherWay(only)) ways.push(otherWay(only));
        } else if (only && !only.subject && !only.averageOf && only.label) ways.push(only.shortLabel || only.label);
        else whole = false;
      }
      if (otherWay(r)) ways.push(otherWay(r));
      if (from.length && whole) any(unique(from), short([...new Set(ways)].join(' or ')));
      else skip();
    } else skip();
  }
  return out;
}

/** A test or course the source accepts in place of the IB subject. */
const otherWay = (r) => short([...(r.satisfiedBy || []).filter((x) => x !== 'ib-diploma'), r.alternativeTest?.shortLabel || r.alternativeTest?.label].filter(Boolean).join(' or '));
const short = (text) => (text.length > 120 ? 'Another accepted course or test' : text || null);

/**
 * Every IB course that meets a rule, at the lowest level that does. Empty when
 * the national table says no IB subject does, null when the rule cannot be
 * put in these fields.
 */
function coursesFor(r, ix, key) {
  if (r.kind === 'ib-subject' && r.ibSubject) {
    return [{ subject: r.ibSubject, level: r.ibLevel === 'HL' ? 'HL' : 'SL', grade: r.minGrade }];
  }
  const t = ibTermsFor(r, ix, key);
  if (!t || (!t.phrase && t.levelRank == null)) return null;
  if (r.minGrade != null && t.phrase && t.minIbGrade == null) return null;
  /* A combination of two subjects cannot be one line of a choice. */
  const routes = t.institution?.routes || [];
  if (routes.some((g) => g.length !== 1)) return null;
  const grade = t.minIbGrade ?? undefined;
  /* "No minimum grade if you passed it at the higher level." */
  const free = t.waiver ? coursesFor({ ...r, level: r.minGradeWaivedAtLevel, minGrade: undefined, minGradeWaivedAtLevel: undefined }, ix, key) || [] : [];
  return unique([
    ...t.options.map((o) => ({ subject: o.id, level: o.levels.includes('SL') ? 'SL' : 'HL', grade })),
    ...routes.map(([x]) => ({ subject: x.id, level: x.level === 'HL' ? 'HL' : 'SL', grade })),
    ...free,
  ]);
}
/**
 * The sets of subjects an IB student could hold. A set with a subject the
 * national table has no IB course for is out, and so is one that only asks for
 * more than another set does.
 */
function possible(groups, ix, key) {
  const live = groups.filter((g) => g.length === 1 || !g.some((x) => coursesFor(x, ix, key)?.length === 0));
  const rank = (x) => ix.schemes?.get(x.levelScale)?.rank.get(x.level) ?? null;
  const asksMore = (a, b) => a.length === b.length && a.length > 1 && a.every((x, i) => x.subject === b[i].subject && rank(x) != null && rank(x) >= rank(b[i])) && a.some((x, i) => rank(x) > rank(b[i]));
  return live.filter((a) => !live.some((b) => b !== a && asksMore(a, b)));
}
const unique = (list) => [...new Map(list.map((x) => [`${x.subject}|${x.level}|${x.grade}`, x])).values()];

/* --- How places are decided -------------------------------------------------- */

const DECIDED = { gpa: 'grades', 'subject-grades': 'grades', essay: 'motivation', interview: 'interview', portfolio: 'portfolio', 'work-sample': 'portfolio', audition: 'audition', test: 'entrance-exam', lottery: 'lottery' };

function decidedOf(p, intake) {
  if (p.selection?.length) return p.selection;
  if (!intake) return null;
  if (intake.admission?.restricted === false) return ['open'];
  const cutoff = (intake.admission?.historicalCutoffs || []).some((c) => c.scale && /^\d/.test(c.value));
  const out = [
    ...(cutoff ? ['grades'] : []),
    ...(intake.admission?.selection || []).map((x) => DECIDED[x.type]),
    ...(intake.requirements || []).map((r) => (r.kind === 'test' && r.levelScale ? null : DECIDED[r.kind])),
  ].filter(Boolean);
  return out.length ? [...new Set(out)] : null;
}

/* --- Start and dates ---------------------------------------------------------- */

function startOf(school, p, intake, dl, nearest, from) {
  const own = nearest('start', p.start || p.starts || intake?.startMonth);
  const month = own || school.starts;
  if (!month) return null;
  if (!own) from.start = 'university';
  return startsOf({ ...school, intake: school.intake || intake?.intake }, { ...p, starts: month }, dl);
}

/* What reaches a student (news), as against what they do (you). The label
   decides, because `kind` files "Accept your offer" under decisions and many
   country dates have no kind. Read in this order; scripts/test-degree-facts.mjs
   holds real labels to it. */
const ASKED = /^(accept|answer|apply|arrange|ask|attach|confirm|decline|have|hold|pay|reply|send|sign|sit|start the|submit|upload)\b|\b(accept (your|the|or)|reply|response to|instalment)\b/i;
const ARRIVES = /\b(results?|cut-offs|admission letters|outcomes?|ranking numbers|(admission|selection|waiting-list) decisions?) .*?\b(released?|published|announced|issued|confirmed|for|in)\b|\bresults?$|\binvitation reaches you\b|\b(outcomes?|admission letters|(selection|admission) decisions?)$|\boutcomes? for\b/i;
const HAND_IN = /\b(due|deadline|clos(e|es|ing)|ends?|last day|documents?|evidence|transcript|exams?|tests?|interviews?)\b/i;
const BEGINS = /\b(opens?|opened|may not begin before|first day of classes|semester begins|orientation week|joint call expected)\b|\bstarts$/i;

export function sideOf(e) {
  const label = String(e.label || '').replace(/\s*\([^)]*\)/g, '').split(/;\s/)[0].replace(/^[A-ZÆØÅ][\w&-]{1,9}:\s+/, '').trim();
  if (isBinding(e) || ASKED.test(label)) return 'you';
  if (e.kind) return ['opens', 'decision', 'open-day'].includes(e.kind) ? 'news' : 'you';
  if (ARRIVES.test(label) && !/\b(due|deadline)\b/i.test(label)) return 'news';
  if (HAND_IN.test(label)) return 'you';
  return BEGINS.test(label) || ['open', 'result'].includes(eventKind(e)) ? 'news' : 'you';
}

function datesOf(site, dl, p, from) {
  const { scope, keep } = dl;
  const events = datesFor(site, scope.inst, { programme: scope.programme }).filter(keep).filter((e) => e.date);
  const dates = events.map((e) => {
    const side = sideOf(e);
    return {
      iso: e.date,
      ...(e.endDate && e.endDate !== e.date ? { endIso: e.endDate } : {}),
      label: e.short || e.label,
      side,
      firm: side === 'you' && isBinding(e),
      ...(e.provisional || e.carriedForwardFrom ? { provisional: true } : {}),
      ...(e.forDiplomaHolders ? { forDiplomaHolders: true } : {}),
      ...(e.kind ? { kind: e.kind } : {}),
    };
  });
  if (!dl.closes) return { dates, closing: null };
  from.closing = p.closing || p.closes ? 'degree' : events.some((e) => e.schoolOwn && (e.endDate || e.date) === dl.closes) ? 'university' : 'country';
  return { dates, closing: { iso: dl.closes, label: 'Applications close', firm: true, note: dl.tile.note, provisional: dl.provisional } };
}

/* --- More: what a tile's side panel holds -------------------------------------- */

/** The tile each note topic opens from. */
export const TILE = { study: 'study', needs: 'needs', dates: 'dates', cost: 'cost', careers: 'careers', fees: 'cost', housing: 'cost', english: 'needs', documents: 'needs' };

function moreOf(school, p, country) {
  const out = { study: [], needs: [], dates: [], cost: [], careers: [] };
  const add = (list, from) => {
    for (const n of list || []) {
      if (n.only && !n.only.includes(p.name)) continue;
      const tile = out[TILE[n.topic]];
      /* The closest level wins, as it does for every fact: a degree's own
         "English proof" replaces the university's general one. */
      if (!tile || (n.heading && tile.some((o) => o.from !== from && o.topic === n.topic && o.heading === n.heading))) continue;
      tile.push({ topic: n.topic, heading: n.heading || null, text: n.text, from });
    }
  };
  add(p.more, 'degree');
  add(school.forDegrees?.more, 'university');
  add(country?.forDegrees?.more, 'country');
  return out;
}
