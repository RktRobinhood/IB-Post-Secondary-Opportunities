/**
 * Schools: the institutions in the country profiles (data/countries/), each
 * with its own page on the site (issue #43).
 *
 * An institution in a profile used to be a card that linked to its homepage,
 * which left the student to find the English-taught degrees on a foreign site.
 * Each now has a record in data/schools/<key>.json (schemas/school.schema.json)
 * that says what it offers IB students and where exactly to go next, and a
 * page built from it by the same template as the canonical institutions.
 */
import fs from 'node:fs';
import path from 'node:path';
import { slugify } from './html.mjs';
import { identityWords } from './calendar.mjs';

/** The key a profile institution is known by: `fi-uh`, `gb-oxford`. */
export function schoolKey(countryCode, inst) {
  return typeof inst === 'string' ? inst : inst.id || inst.institution || `${countryCode}-${slugify(inst.shortName || inst.name)}`;
}

/**
 * The programmes of a school record that get a card and a page of their own:
 * every English-taught degree of a `listed` record, and the few flagships a
 * `catalogue` record picks from the university's own strengths pages
 * (`flagshipSource` on each). A `none` record has none. The scope decides
 * what the list means, never whether it gets pages.
 */
export const pagedProgrammes = (rec) => (rec && rec.scope !== 'none' ? rec.programmes || [] : []);

/** Whether a record's programmes are a university's flagships, not its whole list. */
export const isFlagshipList = (rec) => rec?.scope === 'catalogue' && pagedProgrammes(rec).length > 0;

/**
 * Where each programme of a school record has its own page:
 * /universities/<key>/<slug>/, the slug from the programme's name. Two
 * programmes with one name are told apart by their credential, then their
 * city, then their place in the record, so a slug is unique within its school
 * and stays put while the record is edited around it. The build, the school
 * page's cards and the school-pages guard all read it from here.
 */
export function programmePaths(key, programmes = []) {
  const taken = new Set();
  return programmes.map((p, i) => {
    const base = p.slug || slugify(p.name) || 'programme';
    const tries = [base, `${base}-${slugify(p.credential)}`, `${base}-${slugify(p.credential)}-${slugify(p.city)}`];
    let slug = tries.find((s) => !s.endsWith('-') && !taken.has(s)) || `${base}-${i + 1}`;
    while (taken.has(slug)) slug = `${slug}-${i + 1}`;
    taken.add(slug);
    return { ...p, slug, href: `/universities/${key}/${slug}/` };
  });
}

/** Every profile institution by key, read straight from data/countries/. */
export function schoolKeys(countriesDir) {
  const out = new Map();
  for (const f of fs.readdirSync(countriesDir).filter((f) => f.endsWith('.json'))) {
    const c = JSON.parse(fs.readFileSync(path.join(countriesDir, f), 'utf8'));
    for (const inst of c.institutions || []) {
      const key = schoolKey(c.code, inst);
      const file = path.resolve(countriesDir, '..', 'schools', key + '.json');
      out.set(key, typeof inst === 'string' ? JSON.parse(fs.readFileSync(file, 'utf8')) : inst);
    }
  }
  return out;
}

/** The school records in data/schools/, by key. Missing directory: none. */
export function loadSchools(dir) {
  const out = new Map();
  if (!fs.existsSync(dir)) return out;
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.json'))) {
    out.set(f.slice(0, -5), JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));
  }
  return out;
}

/**
 * Whether a country-profile institution belongs in student-facing discovery.
 *
 * A `none` record is useful research evidence: it prevents another researcher
 * from looking for the same non-existent English-taught bachelor's again. It
 * is not a study option for this product's reader, so it must not become a
 * country card, map point, pager neighbour, or public school page.
 *
 * Missing records remain visible until their research is finished. Unknown is
 * not the same claim as confirmed-none; the coverage report keeps that gap
 * visible separately.
 */
export function isEnglishStudyOption(inst) {
  if (inst?.school?.scope === 'none') return false;
  // A canonical institution whose records list no English-taught programme
  // (the University of Copenhagen) is not one either; it keeps its page.
  if (!inst?.school && Array.isArray(inst?.programmes) && !inst.programmes.length) return false;
  return true;
}

/**
 * Is this link a homepage — the thing #43 forbids handing a student to?
 *
 * The root of the institution's own site is (`/`, `/en/`, `/en/home/`), and so
 * is the recorded website itself. The root of a different host is not: a
 * dedicated admissions site (admission.snu.ac.kr, future.utoronto.ca) or a
 * national portal is exactly the targeted page a student should land on.
 * Without a website to compare, any root counts, to be safe.
 */
export function isHomepage(link, website) {
  let u;
  try {
    u = new URL(link);
  } catch {
    return false;
  }
  const bare = u.pathname.replace(/\/+$/, '').replace(/\/index\.[a-z]+$/, '');
  /* A front page, or a front page in one of its languages ("/en", "/de-de/home").
     A word that happens to be two letters ("/om", Norwegian for "about") is a page. */
  const lang = bare.match(/^\/([a-z]{2})(?:-[a-z]{2})?(?:\/home)?$/i)?.[1]?.toLowerCase();
  const root = !bare || bare === '/home' || (lang && SITE_LANGUAGES.has(lang));
  if (!root || u.search || u.hash) return false;
  return website ? hostOf(link) === hostOf(website) : true;
}

/** Language codes universities put at the root of their sites. */
const SITE_LANGUAGES = new Set(['en', 'da', 'de', 'fr', 'nl', 'sv', 'se', 'no', 'nb', 'nn', 'fi', 'is', 'es', 'ca', 'eu', 'it', 'pt', 'pl', 'cs', 'cz', 'sk', 'hu', 'et', 'ee', 'lv', 'lt', 'sl', 'hr', 'el', 'gr', 'ro', 'bg', 'ga', 'mt', 'ja', 'jp', 'ko', 'kr', 'zh', 'cn', 'ar', 'tr', 'ru', 'uk', 'int']);

/** A host name for the words beside a link: "helsinki.fi". */
export function hostOf(link) {
  try {
    return new URL(link).hostname.replace(/^www\./, '');
  } catch {
    return null;
  }
}

/* --- Dates only for Diploma holders ------------------------------------------ */

/**
 * Whether a date's words say it is only for applicants who already hold their
 * IB Diploma: "only if you already hold your IB Diploma", "not for final-year
 * IB students", "diploma already in hand". Such a date carries
 * `forDiplomaHolders` (schemas/common.schema.json); scripts/check-schools.mjs
 * and scripts/test-school-pages.mjs hold the words and the flag together.
 * "IB Diploma holders" alone is not it: that names the qualification (Helsinki's
 * admission group for the IB), not a round a final-year student may not use.
 */
const HOLDERS_WORDING =
  /\balready holds?\b|\bdiploma already in hand\b|\bnot for final-year\b|\bincluding your diploma\b|\bdiploma holders only\b|\bhave not finished the diploma\b/i;
export const saysForDiplomaHolders = (text) => HOLDERS_WORDING.test(String(text || ''));

/**
 * The round a school date belongs to, read off its label: the words before
 * what happens in it ("January round opens (…)", "January round: documents",
 * "January round results" are all "january round"). A round that is for
 * Diploma holders is so on every one of its dates.
 */
export const roundOf = (label) =>
  String(label || '')
    .split(/[:(,;]| (?:opens|closes|deadline|results)\b/i)[0]
    .trim()
    .toLowerCase();

/** Programme overrides apply both to its displayed deadline and its retirement. */
export function programmeDates(school, programme) {
  let dates = school.dates || [];
  if (programme.round) {
    const mine = roundOf(programme.round);
    const rounds = new Set(dates.filter(d => d.kind === 'closes').map(d => roundOf(d.label)));
    dates = dates.filter(d => !rounds.has(roundOf(d.label)) || roundOf(d.label) === mine)
      .map(d => {
        if (roundOf(d.label) !== mine || !programme.closes) return d;
        const { forDiplomaHolders, ...rest } = d;
        return programme.closesForDiplomaHolders ? { ...rest, forDiplomaHolders: true } : rest;
      });
  }
  if (programme.ownDeadline) dates = dates.filter(d => d.kind !== 'closes' || d.programmes?.includes(programme.slug));
  if (programme.closes) {
    const supersedes = dates.find(d => d.kind === 'closes' && d.supersedes)?.supersedes;
    dates = [...dates.filter(d => d.kind !== 'closes'), {
      label: programme.closesForDiplomaHolders ? 'Applications close (only if you already hold your IB Diploma)' : 'Applications close',
      date: programme.closes, kind: 'closes', who: 'any', url: programme.requirementsUrl || programme.url,
      ...(supersedes ? { supersedes } : {}),
      ...(programme.carriedForwardFrom ? { carriedForwardFrom: programme.carriedForwardFrom, provisional: true } : {}),
      ...(programme.closesForDiplomaHolders ? { forDiplomaHolders: true } : {}),
    }];
  }
  return dates;
}

/** The badge on a date only for Diploma holders. */
export const HOLDERS_ONLY = 'Diploma holders only';

/**
 * A programme page's "Apply by" when every closing date is for Diploma
 * holders: no round for a final-year student is published yet, or the
 * programme's only round needs the Diploma in hand (a gap-year option).
 */
export const NOT_OPEN_YET = 'Not open yet';
export const AFTER_DIPLOMA = 'After your Diploma';
/** Its own date is not out yet (last year's, where recorded, is the note). */
export const NOT_PUBLISHED = 'Not published yet';
/** No date is recorded for it at all. */
export const NOT_RECORDED = 'Not recorded yet';
/** Its closing date for this intake has passed (#39: a passed date is not a missing one). */
export const CLOSED = 'Closed';
/** The school sets no application deadline for the reader. */
export const NO_DEADLINE = 'No deadline';

/**
 * The programme's name without the degree type the eyebrow and the card's
 * degree line already carry: "Bachelor´s Programme in Experimental and
 * Industrial Biomedicine" is set as "Experimental and Industrial
 * Biomedicine", "Degree Programme in Information and Communication
 * Technology" as "Information and Communication Technology", "BBA in Tourism
 * and Hospitality Management" as "Tourism and Hospitality Management". The
 * official name stays on the programme's page, in its aside.
 */
export function displayName(name) {
  const n = String(name || '').trim();
  const shorter = n
    .replace(
      /^(?:International\s+)?(?:Bachelor(?:['´’]?s)?(?:\s+and\s+Master(?:['´’]?s)?)?|BFA|BBA|BSc|BA|BEng|BMus)(?:\s+of\s+(?:Fine\s+Arts|Science|Arts|Business\s+Administration|Engineering))?(?:\s+(?:Degree\s+)?(?:Programme|Program))?(?:\s+degree)?\s+(?:in|of)\s+/i,
      ''
    )
    .replace(/^Degree\s+(?:Programme|Program)\s+in\s+/i, '')
    .replace(/,?\s+(?:Bachelor(?:['´’]?s)?\s+)?(?:Degree\s+)?(?:Programme|Program)$/i, '')
    .trim();
  return shorter.length >= 3 && shorter !== n ? shorter.charAt(0).toUpperCase() + shorter.slice(1) : n;
}

/* --- A school's notes, for one of its programmes ------------------------------ */

/**
 * Whether a sentence names a programme: every identifying word of its name
 * (two or fewer), or at least half of them (more), leaving out the school's
 * own name.
 */
function namesProgramme(sentence, q, schoolWords) {
  /* The school's own name is left out, unless it is all the programme's name
     has ("Medicine" at a University of Medicine). */
  const all = [...identityWords(q.name)];
  const own = all.filter((w) => !schoolWords.has(w));
  const want = own.length ? own : all;
  if (!want.length) return false;
  const have = identityWords(sentence);
  const hit = want.filter((w) => have.has(w)).length;
  return want.length <= 2 ? hit === want.length : hit / want.length >= 0.5;
}

/**
 * The school record's notes that are one programme's to read, the ones that
 * name it first, then the ones that name no programme: the caveats the
 * researchers wrote next to the dates ("ask UmU first", "you cannot apply
 * yet", "late applications are not accepted"). A note only about another
 * programme is left to that programme's page, and so is one about a degree the
 * school's list leaves out. The programme's own notes (`more`) come first.
 * `p` and the school's programmes carry their `slug` (programmePaths).
 */
export function notesFor(school, p) {
  const schoolWords = new Set([...identityWords(school.name || '')]);
  const others = (school.programmes || []).filter((q) => q.slug !== p.slug);
  const notes = (school.notes || []).map((text) => ({
    text,
    mine: namesProgramme(text, p, schoolWords),
    theirs: others.some((q) => namesProgramme(text, q, schoolWords)) || aboutOtherUnit(text, school, p) || aboutUnlistedField(text, school) || UNLISTED.test(text),
  }));
  const unlisted = (n) => UNLISTED.test(n.text);
  const own = (p.more || []).map(({ text }) => ({ text, mine: true, theirs: false }));
  return [...own, ...notes.filter((n) => n.mine && !unlisted(n)), ...notes.filter((n) => !n.mine && !n.theirs)];
}

/* A note about degrees the school's list leaves out — taught mostly in
   another language, or listed under another university — is the school
   page's to say, not every listed programme's (template review, Oct 2026). */
const UNLISTED = /\b(most of (the|each|their) degrees? (is|are) (taught )?in|teach(es)? (only )?part of their courses|is listed under|are listed under|(is|are) (therefore )?not (listed|included)|(is|are) excluded from)\b/i;

/* Fields a note can be about without the school's list holding such a degree:
   Lapland's Nursing note is not for its Tourism page. */
const FIELDS = ['nursing', 'medicine', 'dentistry', 'veterinary', 'pharmacy', 'midwifery', 'law', 'music therapy', 'physiotherapy'];

/** Whether a note opens with one of those fields and no listed degree is in it. */
function aboutUnlistedField(text, school) {
  const opening = String(text).split(/\s+/).slice(0, 7).join(' ').toLowerCase();
  const names = (school.programmes || []).map((q) => q.name.toLowerCase());
  return FIELDS.some((f) => new RegExp(`(?<!non-)\\b${f}\\b`).test(opening) && !names.some((x) => x.includes(f)));
}

/* A part of a school with a name of its own: "Prince Claus Conservatoire",
   "Leiden University College", "Campus Steneby". */
const UNIT = /\b(?:[A-Z][\w'’-]+\s+){1,3}(?:College|Academy|Conservatoire|Conservatory|Campus|Institute)\b|\bCampus\s+[A-Z][\w'’-]+/g;

/**
 * Whether a note is about another part of the school: it names such a part,
 * and none of the parts it names is this programme's (in the school's name,
 * or in the programme's own name or line). A Conservatoire note is Classical
 * Music's, not Physiotherapy's.
 */
function aboutOtherUnit(text, school, p) {
  const units = [...String(text).matchAll(UNIT)].map((m) => m[0].toLowerCase());
  if (!units.length) return false;
  const own = `${school.name || ''} ${p.name} ${p.ib || ''} ${p.about || ''}`.toLowerCase();
  return !units.some((u) => own.includes(u) || own.includes(u.replace(/^the\s+/, '')));
}
