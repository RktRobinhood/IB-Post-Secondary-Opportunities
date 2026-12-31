/**
 * When a student can apply to one programme of a listed school record, as
 * one rule for every country (issue #43, programme pages round 4).
 *
 * The page's "Apply by" tile, its dates panel and every card that stands for
 * the programme read it from here, so a card never says something the page
 * does not:
 *
 *   - **Apply by is an application deadline this reader can use.** The first
 *     closing date (`kind: "closes"`) of the programme or its school that is
 *     for an EU/EEA applicant in their final IB year: not a date only for
 *     applicants outside the EU/EEA, not one only for Diploma holders, not an
 *     earlier chance (`early`: Early Action, an early bird, a priority date, a
 *     discount, an earlier round) and not a housing date (`housing`). The
 *     nearest of those shows as the tile's note ("€2,000 off by 15 Jan").
 *   - **An earlier deadline for everyone else is named under it.** Where the
 *     record gives a closing date only for applicants from outside the EU/EEA a
 *     `short` name, the tile says that too ("Not an EU/EEA citizen: apply by
 *     3 May 2027"), so a student it is for does not take the later date as
 *     theirs. It never leads, and it says when it has passed.
 *   - **A route's general date is the school's only where the route says so.**
 *     A date that governs some kinds of institution (`institutionTypes`) or
 *     some teaching languages (`taughtIn`) reaches no other school at all
 *     (school-dates.mjs); one that is every such school's deadline
 *     (`everySchool`, CAO's 1 February) may be Apply by, unless the school or
 *     the programme runs its own selection (`ownDeadline`).
 *   - **No date is never a dropped tile.** With nothing the reader can use,
 *     the tile says why, and the dates panel opens on the same line:
 *     "After your Diploma" (its only round needs the Diploma in hand), "Not
 *     open yet" (no round for a final-year student is published), "Not
 *     published yet" (its own date is not out; last year's from the record as
 *     the note), "No deadline" (the school sets none for the reader), or "Not
 *     recorded yet".
 *
 * Nothing here names a country, a school or a programme.
 */
import { datesFor, isBinding, leadsFor, forReader } from './school-dates.mjs';
import { programmeDates, NOT_OPEN_YET, AFTER_DIPLOMA, NOT_PUBLISHED, NOT_RECORDED, NO_DEADLINE, CLOSED } from './schools.mjs';
import { FIELD } from '../pages/schools.mjs';
import { acceptsLateIfSpace, inLateApplicationWindow } from './school-application-window.mjs';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** "15 April 2027". */
export function prettyDate(iso) {
  const [y, m, d] = String(iso).split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}
/** "15 Apr". */
export function shortDay(iso) {
  const [, m, d] = String(iso).split('-').map(Number);
  return `${d} ${MONTHS[m - 1].slice(0, 3)}`;
}

/* --- The dates this programme reads ---------------------------------------- */

/**
 * The school, as the dates panel reads it for one programme: its key as its
 * id, its country as its Destination, its programmes by slug (so a date
 * naming a sibling stays on the sibling's page), and the programme's own
 * closing date in place of the school's. A programme's `closes` is, by the
 * schema, where it differs from the institution's, so the school's closing
 * dates give way to it, and it replaces whatever route date they replaced.
 *
 * A programme that runs in one of the school's rounds (`round`) reads that
 * round's dates only, and whether they are for Diploma holders is its own
 * answer.
 */
export function forDates(inst, c, p) {
  const school = inst.school;
  const dates = programmeDates(school, p);
  return {
    inst: {
      ...inst,
      id: inst.id || inst.key,
      destination: c.code,
      school: { ...school, dates },
      programmes: school.programmes.map((q) => ({ id: q.opportunityId || q.slug, slug: q.slug, name: q.name })),
    },
    programme: { id: p.opportunityId || p.slug, opportunityId: p.opportunityId, programmeId: p.programmeId || p.id, slug: p.slug, name: p.name },
    routeIds: new Set(p.applicationRoutes || []),
    ownCloses: dates.some((d) => d.kind === 'closes'),
    ownRound: Boolean(p.round),
    ownDeadline: Boolean(p.ownDeadline || school.ownDeadline),
  };
}

/* Words that name a field of study, from the schema's field list, made when
   first asked for (FIELD lives with the school pages). A date closing
   applications for a field names it ("Medicine and neighbours close").
   "Education" is left out: a deadline for "education finished this spring"
   means schooling, not the field. */
const NOT_A_FIELD = new Set(['education']);
let fieldWords = null;
function fieldWordsOf() {
  fieldWords ||= new Map(
    Object.entries(FIELD)
      .filter(([id]) => id !== 'other' && id !== 'interdisciplinary')
      .map(([id, label]) => [
        id,
        new Set([...id.split('-'), ...label.toLowerCase().split(/\s+/)].filter((w) => w.length > 3 && !NOT_A_FIELD.has(w))),
      ])
  );
  return fieldWords;
}

/**
 * Which dates are this programme's. The school's own (its record's, and a
 * route date tied to it or naming it) always are. A date of the route it is
 * applied through is, unless it is for a subset this programme is not
 * recorded in: numerus fixus only, or a deadline naming another field of
 * study. Where the school's record gives its own closing date, or the school
 * or programme runs its own selection (`ownDeadline`), the route's deadlines
 * are not its own. Dates for applicants outside the EU/EEA never are.
 */
export function keepFor(p, scope) {
  const words = fieldWordsOf();
  const mine = words.get(p.field) || new Set();
  const otherField = (label) => {
    const have = new Set(String(label).toLowerCase().split(/[^a-z]+/));
    return [...words].some(([id, ws]) => id !== p.field && [...ws].some((w) => have.has(w) && !mine.has(w)));
  };
  return (e) => {
    if (!forReader(e)) return false;
    /* A programme with its own selection: a route's deadline is not its own,
       even one naming its school. */
    if (p.ownDeadline && e.origin !== 'school' && isBinding(e)) return false;
    if (e.schoolOwn) return true;
    /* A programme in one named round has all its dates in the record. */
    if (scope.ownRound) return false;
    if (e.numerusFixusOnly && !(p.admission?.numerusFixus === true || p.intakes?.some(i => i.admission?.numerusFixus === true))) return false;
    if (isBinding(e) && (scope.ownCloses || scope.ownDeadline || (!e.everySchool && otherField(e.label)))) return false;
    return true;
  };
}

/* The groups a date can be for that include this site's reader. */
const READER = new Set(['any', 'eu-eea-ch']);

/**
 * The deadline facts of one programme: its Apply-by date (or why there is
 * none), the notes beside it, and the filters its dates panel reads.
 */
const cache = new WeakMap();
export function deadlineOf(site, inst, c, p, today = site.today || new Date().toISOString().slice(0, 10)) {
  /* Asked once per programme and day: its page, its card on its school's
     page, and its card on its neighbours' pages all read the same answer. */
  if (!cache.has(site)) cache.set(site, new Map());
  const memo = cache.get(site);
  const key = `${inst.key}|${p.slug}|${today}`;
  if (!memo.has(key)) memo.set(key, deadlineUncached(site, inst, c, p, today));
  return memo.get(key);
}

function deadlineUncached(site, inst, c, p, today) {
  const school = inst.school;
  const year = Number(String(school.intake || '').match(/\d{4}/)?.[0]) || null;
  const scope = forDates(inst, c, p);
  const keep = keepFor(p, scope);
  const recorded = new Set(scope.inst.school.dates.map((d) => d.date));
  const all = datesFor(site, scope.inst, { programme: scope.programme });
  const ahead = (x) => (x.endDate || x.date) >= today;
  const forYou = (x) => keep(x) && READER.has(x.audience || 'any') && ahead(x);
  const allClosing = all.filter(
    (x) =>
      keep(x) && READER.has(x.audience || 'any') && isBinding(x) &&
      (x.kind ? x.kind === 'closes' : x.type === 'submit' || /\b(clos|deadline)/i.test(x.label)) &&
      ((x.schoolOwn && (recorded.has(x.endDate || x.date) || (x.institutions || []).includes(scope.inst.key))) ||
        ((x.everySchool || scope.routeIds.has(x.routeId)) && !scope.ownDeadline)) &&
      /* A programme with its own selection reads only its own dates: its
         `closes`, or a date the record scopes to it. */
      (!p.ownDeadline || (p.closes && x.date === p.closes) || (x.programmes || []).includes(p.slug)) &&
      /* A programme's own `closes` is its deadline: a school-wide date that
         another programme's round set (Semmelweis's medicine date) is not. */
      (!p.closes || (x.endDate || x.date) === p.closes || (x.programmes || []).includes(p.slug))
  );
  /* A school that sets no deadline for this reader ("with an IB you skip the
     admission application") decides before any date meant for others. */
  const noneNeeded = Boolean(school.noDeadline && !p.ownDeadline && !p.closes);
  const closing = allClosing.filter(ahead);
  const e = noneNeeded ? null : closing.find(leadsFor);
  const late = !e && !noneNeeded ? allClosing.findLast((x) => !ahead(x) && !x.forDiplomaHolders) : null;
  const closes = e ? e.endDate || e.date : null;
  /* Earlier chances and housing, before the deadline (or at all, with none). */
  const before = (x) => forYou(x) && (!closes || x.date <= closes);
  const early = all.find((x) => x.kind === 'early' && before(x)) || null;
  const housing = all.find((x) => x.kind === 'housing' && before(x)) || null;
  /* A later closing date for some readers that the record names in a few
     words (`short`): a rolling route, or the Samordna route for students
     with a Nordic language A. The tile's note carries it. */
  const later = e ? closing.find((x) => x !== e && x.short && (x.endDate || x.date) > closes && !x.forDiplomaHolders) : null;
  /* Read from the record itself: the programme's own `closes` has replaced
     the school's closing dates in `scope`. */
  const nonEuDates = (school.dates || []).filter((d) => d.kind === 'closes' && d.who === 'non-eu' && d.short);
  /* A date that names this degree comes before the university's general one,
     which is not for a degree with its own selection. */
  const nonEuDate = nonEuDates.find((d) => d.programmes?.includes(p.slug)) || (p.ownDeadline ? null : nonEuDates.find((d) => !d.programmes));

  let status = null;
  if (!e) {
    const lastYear = p.lastYear || school.lastYear;
    if (school.noDeadline && !p.ownDeadline && !p.closes) {
      /* The school sets none for this reader, whatever it asks of others. */
      status = { value: NO_DEADLINE, note: school.noDeadline };
    } else if (acceptsLateIfSpace(late)) {
      status = inLateApplicationWindow(late, school, p, today)
        ? { value: 'Later if places remain', note: late.provisional ? 'Confirm dates and availability' : 'Confirm availability with the university' }
        : { value: 'Ask the university', note: 'Check application dates for the current intake' };
    } else if (closing.some((x) => x.forDiplomaHolders)) {
      status = p.closesForDiplomaHolders
        ? { value: AFTER_DIPLOMA, note: p.round ? `Runs only in the ${p.round}, which needs the Diploma in hand` : 'Its only round needs the Diploma in hand' }
        : { value: NOT_OPEN_YET, note: `No ${year ? `${year} ` : ''}round for final-year IB students published yet` };
    } else if (school.noDeadline && !p.ownDeadline) {
      status = { value: NO_DEADLINE, note: school.noDeadline };
    } else if (lastYear || scope.ownDeadline) {
      status = { value: NOT_PUBLISHED, note: lastYear ? `${lastYear.year}: ${lastYear.text}` : `No ${year ? `${year} ` : ''}date out yet` };
    } else {
      /* A closing date that was this reader's and has passed is said as
         closed, never as unknown (#39). */
      const passed = all
        .filter((x) => keep(x) && READER.has(x.audience || 'any') && Boolean(x.endDate || x.date) && !ahead(x) && isBinding(x) && !x.forDiplomaHolders &&
          (x.kind ? x.kind === 'closes' : x.type === 'submit' || /\b(clos|deadline)/i.test(x.label)))
        .map((x) => x.endDate || x.date)
        .sort();
      status = passed.length
        ? { value: CLOSED, note: `Closed ${shortDay(passed.at(-1))}${year ? ` for ${year}` : ''}; ask about later rounds` }
        : { value: NOT_RECORDED, note: null };
    }
  }
  /* With no date for this reader ("No deadline", or none known), theirs is
     still a date to meet. */
  const nonEu = nonEuDate && (closes ? nonEuDate.date < closes : [NO_DEADLINE, NOT_PUBLISHED, NOT_RECORDED].includes(status.value)) ? nonEuDate : null;
  const earlyNote = early ? `${early.short || 'Earlier round'} by ${shortDay(early.date)}${early.provisional ? ' (provisional)' : ''}` : null;
  const note = [
    e?.carriedForwardFrom ? `Date from the ${e.carriedForwardFrom.slice(0, 4)} intake — confirm with the university.` : e?.provisional ? `Not yet confirmed for ${year || 'this year'}` : null,
    status?.note || null,
    acceptsLateIfSpace(e) ? 'Later applications depend on places' : null,
    closes && p.closesNote ? p.closesNote : null,
    later ? `${later.short}: by ${shortDay(later.endDate || later.date)}` : null,
    earlyNote,
    housing ? `Housing by ${shortDay(housing.date)}` : null,
  ].filter(Boolean).join(' · ') || null;

  return {
    scope,
    keep,
    closes,
    provisional: Boolean(e?.provisional),
    early,
    housing,
    nonEu: nonEu ? { iso: nonEu.date, short: nonEu.short, passed: nonEu.date < today, provisional: Boolean(nonEu.provisional) } : null,
    status,
    year,
    tile: { label: 'Apply by', value: closes ? prettyDate(closes) : status.value, note },
    /* The same answer, as a card's chip. */
    chip: closes ? `Apply by ${shortDay(closes)}` : status.value,
    /* Open to a final-year student now: a date to act on. */
    open: Boolean(closes),
  };
}

/**
 * When the first year starts, only as a record says it: the programme's
 * month, else its school's, else just the season of the intake. A programme
 * the reader can join only after their Diploma starts a year later at the
 * earliest.
 */
export function startsOf(school, p, deadline) {
  const year = Number(String(school.intake || '').match(/\d{4}/)?.[0]) || null;
  const season = /spring/.test(school.intake || '') ? 'Spring' : 'Autumn';
  if (deadline?.status?.value === AFTER_DIPLOMA) return year ? `${season} ${year + 1} at the earliest` : `${season}, a year later`;
  const month = p.starts || school.starts;
  // A record that already names its year ("September 2027", "28 February 2028") is whole.
  if (month) return year && !/\b20\d{2}\b/.test(month) ? `${month} ${year}` : month;
  return year ? `${season} ${year}` : season;
}
