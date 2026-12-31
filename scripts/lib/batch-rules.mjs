/**
 * What a research batch must get right before it goes live by itself (#392).
 *
 *   snapshot(site, wanted)     every degree and university, read through degreeFacts()
 *   compareBatch(base, head)   what this batch made wrong. Old gaps are not its fault
 *   shortfalls(head)           everything that still falls short, for the work list
 *
 * The rules come from docs/DECISIONS.md. A problem is
 * { place, degree, fact, kind, what, fix }, in words a researcher can act on.
 */
import { degreeFacts, hasFact, EIGHT_FACTS } from '../../src/lib/degree-facts.mjs';
import { programmePaths, pagedProgrammes, isHomepage, hostOf } from '../../src/lib/schools.mjs';
import { admissionsShare, dateOrFee, clauses } from '../../src/lib/admissions-text.mjs';

/** A degree with more of its eight facts missing than this was not researched. */
export const MOST_GAPS = 4;

/** What each fact is called, where it is stored and where its gap is dated. */
export const FACTS = {
  hook: { say: 'hook', store: '`hook`: one sentence, up to 25 words', gaps: ['hook'] },
  study: { say: "what you'd study", store: '`study`: up to 60 words', gaps: ['study'] },
  needs: { say: 'what the IB needs to look like', store: '`ibNeeds`', gaps: ['needs'] },
  decided: { say: 'how places are decided', store: '`selection`', gaps: ['decided'] },
  length: { say: 'length and start', store: '`years` and `start`', gaps: ['years', 'start'] },
  closing: { say: 'closing date', store: '`closing`', gaps: ['closing'] },
  fees: { say: 'yearly fee', store: '`fees`', gaps: ['fees'] },
  official: { say: 'official page', store: '`url`', gaps: ['official'] },
};

const TEXTS = ['hook', 'study', 'careers', 'about', 'overview', 'description'];
const NEW_TEXTS = new Set(['hook', 'study', 'careers']);
/* Notes on these topics are nearly always true for the whole university. */
const SHARED_TOPICS = new Set(['fees', 'housing', 'english', 'documents']);
const COPIES = 3;

/** More notes than this and a page is hard to read. A guide for the work list, never a failure. */
export const MANY_NOTES = { degree: 6, university: 10 };

/** "Not published" in any of its forms. Students read "Ask the university" (docs/DECISIONS.md). */
const NOT_PUBLISHED = /\b(?:not|never)\s+(?:(?:yet|been|currently|separately|always|publicly)\s+)*publish(?:ed|es)?\b|n[’']t\s+publish(?:ed)?\b|\bunpublished\b|\bno\b[^.;:]{0,60}\bpublished\b/i;
export const saysNotPublished = (text) => NOT_PUBLISHED.test(text || '');

/* --- Reading the records ---------------------------------------------------- */

/** `wanted(school key)` limits the degrees to those of some universities. */
export function snapshot(site, wanted = () => true, factsOf = degreeFacts) {
  const degrees = new Map();
  const schools = new Map();
  for (const country of site.countries) {
    const rules = JSON.stringify({ ...country, institutions: undefined, places: undefined, researchDepth: undefined });
    for (const inst of country.institutions || []) {
      const loaded = inst.school || inst;
      const key = loaded.institution || inst.key;
      /* What the author wrote; load() adds photographs and addresses to its own copy. */
      const school = site.schools?.get(key) || loaded;
      const place = `${school.name} (${key}, ${country.name})`;
      schools.set(key, { key, place, name: school.name, country: country.name, code: country.code, website: school.website || null, school });
      if (!wanted(key)) continue;
      const read = new Map(programmePaths(key, pagedProgrammes(loaded)).map((p) => [p.href, p]));
      const authored = pagedProgrammes(school);
      const above = `${rules}${JSON.stringify(schoolOnly(school))}`;
      for (const [i, { href }] of programmePaths(key, authored).entries()) {
        const p = authored[i];
        let facts = null;
        degrees.set(href, {
          href, key, place, country: country.name, code: country.code,
          name: `${p.name} (${p.credential})`, family: p.family?.name || null, plain: p.name, p,
          /* Everything above the degree that can change one of its facts. */
          above,
          /* Reading the facts is slow, so it waits until someone asks. */
          get facts() { return (facts ||= factsOf(site.graph ? site : null, inst, country, read.get(href) || p)); },
        });
      }
    }
  }
  return { degrees, schools };
}

/* --- One degree --------------------------------------------------------------- */

const isDate = (d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d));

/** 'value', 'gap' (looked for and dated) or 'missing'. A gap dated in the future was not checked. */
export function factState(degree, fact, today) {
  if (hasFact(degree.facts, fact)) return 'value';
  const dated = (name) => isDate(degree.facts.gaps?.[name]) && degree.facts.gaps[name] <= today;
  if (fact !== 'length') return dated(fact) ? 'gap' : 'missing';
  return (degree.facts.years != null || dated('years')) && (degree.facts.start != null || dated('start')) ? 'gap' : 'missing';
}

const quote = (s) => `“${s.length > 150 ? `${s.slice(0, 147)}…` : s}”`;
const problem = (d, fact, kind, what, fix) => ({ place: d.place, degree: d.name, href: d.href, country: d.country, code: d.code, key: d.key, fact, kind, what, fix });

function missing(d, fact, was) {
  const { say, store, gaps } = FACTS[fact];
  const wrong = gaps.map((g) => d.facts.gaps?.[g]).find((g) => g !== undefined);
  return problem(d, fact, 'missing',
    was ? `The ${say} was recorded before this batch and is now gone.`
      : wrong ? `The ${say} is a gap dated ${JSON.stringify(wrong)}, which is not a day that has already passed.`
        : `The ${say} is missing.`,
    `Record it in ${store}. If the university does not say, add ${gaps.map((g) => `\`gaps.${g}\``).join(' or ')} with the day you looked.`);
}

/** What is wrong with one text a student reads. */
function textProblems(d, field) {
  const text = d.p[field];
  const out = [];
  const { mostly, share, found } = admissionsShare(text);
  const instead = field === 'careers' ? 'Say what the university says about its own graduates.' : 'Say what a student would study, or leave the text out.';
  const move = 'Move dates to `closing`, fees to `fees`, IB rules to `ibNeeds` and how places are decided to `selection`.';
  if (mostly) {
    const show = found.slice(0, 2).map((x) => `${quote(x.clause)} (${x.reason})`).join(' and ');
    out.push(problem(d, field, 'admissions', `${share > 0.5 ? 'Most of this text is' : 'This text opens with'} how to get in, dates or fees, not the degree: ${show}.`, `${instead} ${move}`));
  } else if (NEW_TEXTS.has(field) && dateOrFee(text)) {
    out.push(problem(d, field, 'admissions', `One sentence is an application date or a fee: ${quote(dateOrFee(text))}.`, `Take that sentence out. ${move}`));
  }
  if (field === 'hook' && sentences(text) > 1) out.push(problem(d, 'hook', 'length', `The hook has ${sentences(text)} sentences.`, 'Keep one sentence of up to 25 words. The rest belongs in `study`.'));
  return out;
}

/* "U.S. degree", "St. John's" and "e.g. Berlin" do not end a sentence. */
const sentences = (text) => text.trim().replace(/\b(?:[A-Z]|St|Dr|Mr|Ms|Prof|No|e\.g|i\.e|vs|approx)\./g, '$&\u0000')
  .split(/[.!?]["”’)]?\s+(?=["“‘(]?[\p{Lu}\d])/u).length;

/** What the schema says about one degree, named by field: limits and fixed lists. */
function schemaProblems(d, base, schema) {
  if (!schema) return [];
  const before = new Set((base ? schema.degree(base.p) : []).map((e) => `${e.path} ${e.message}`));
  return schema.degree(d.p).filter((e) => !before.has(`${e.path} ${e.message}`)).map((e) => fromSchema(d, e));
}
function fromSchema(d, e) {
  const field = e.path.split(/[.[]/)[0];
  if (/^longer than/.test(e.message)) return problem(d, field, 'length', `\`${e.path}\` is ${e.message}.`, 'Shorten it. Keep what is particular to this degree.');
  if (/^expected one of/.test(e.message)) return problem(d, field, 'list', `\`${e.path}\`: ${e.message}.`, 'Use a value from the list. Only the owner can add one (docs/DECISIONS.md, "Fixed lists").');
  return problem(d, field, 'format', `\`${e.path}\`: ${e.message}.`, 'Fix the field as schemas/school.schema.json describes it.');
}

const gapCount = (d, today) => EIGHT_FACTS.filter((f) => factState(d, f, today) === 'gap').length;

/* --- What a student is told to do ---------------------------------------------- */

/** Every text on a degree, or shared by a university's degrees, that can say "not published". */
function said(p) {
  const texts = ['hook', 'study', 'careers', 'ib', 'selectionNote', 'closesNote'].filter((f) => typeof p?.[f] === 'string').map((f) => [f, p[f]]);
  for (const n of p?.more || []) texts.push(['more', n.heading], ['more', n.text]);
  for (const f of Array.isArray(p?.fees) ? p.fees : []) texts.push(['fees', f.note]);
  return texts.filter(([, text]) => text);
}
function wordingProblems(at, p, old) {
  const before = new Set(said(old).map(([, text]) => text));
  return said(p).filter(([, text]) => saysNotPublished(text) && !before.has(text))
    .map(([field, text]) => problem(at, field, 'wording', `It tells students something is not published: ${quote(text)}`,
      'Say what to do instead: “Ask which IB score it expects.” For an older year, name it: “From 2026. Ask about 2027.” If the note says nothing else, take it out and date the gap in `gaps`.'));
}

/** A closing date only for students from outside the EU stays hidden until it has a short name. */
const unnamed = (s) => (s?.dates || []).filter((d) => d.kind === 'closes' && d.who === 'non-eu' && !d.short);
function hiddenDates(at, s, old) {
  const before = new Set(unnamed(old).map((d) => JSON.stringify(d)));
  return unnamed(s).filter((d) => !before.has(JSON.stringify(d))).map((d) => problem(at, 'dates', 'hidden',
    `The closing date ${d.date} for students from outside the EU has no \`short\` name, so no degree page shows it.`,
    'Add `short`: who it is for, up to 40 characters, such as “Not an EU/EEA citizen” or “Need a visa”. Name the degrees in `programmes` when it is not for all of them.'));
}

/* --- Copied notes ------------------------------------------------------------- */

const plain = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/**
 * The same words on several degrees. A note a few degrees really share stays
 * on them, so a group counts only when its topic is one for the whole
 * university, or when it reaches at least half of the university's degrees.
 */
export function copies(degrees) {
  const groups = new Map();
  const totals = new Map();
  const add = (d, field, topic, text) => {
    const id = `${d.key}|${field}|${topic}|${plain(text)}`;
    if (!groups.has(id)) groups.set(id, { id, field, topic, text, degrees: new Map() });
    groups.get(id).degrees.set(d.href, d);
  };
  for (const d of degrees.values()) {
    totals.set(d.key, (totals.get(d.key) || 0) + 1);
    for (const n of d.p.more || []) if (n.text) add(d, 'more', n.topic, n.text);
    if (d.p.careers) add(d, 'careers', 'careers', d.p.careers);
    for (const f of ['hook', 'study']) if (d.p[f]) add(d, f, f, d.p[f]);
  }
  return [...groups.values()].filter((g) => {
    const list = [...g.degrees.values()];
    const total = totals.get(list[0].key);
    if (g.field === 'hook' || g.field === 'study') {
      /* Paths of one degree, or one name on two campuses, may share their words. */
      return new Set(list.map((d) => d.family || d.plain)).size > 1;
    }
    if (list.length === total && total > 1) return true;
    return list.length >= COPIES && (SHARED_TOPICS.has(g.topic) || list.length >= total / 2);
  });
}

function copyProblem(g, newly) {
  const [first] = newly;
  const all = [...g.degrees.values()];
  const names = all.slice(0, 4).map((d) => d.name).join(', ') + (all.length > 4 ? ` and ${all.length - 4} more` : '');
  const own = g.field === 'hook' || g.field === 'study';
  return problem({ ...first, name: names }, g.field, 'copied',
    `The same ${own ? 'words are' : 'note is'} on ${all.length} degrees: ${quote(g.text)}`,
    own ? 'Say what is particular to each degree.'
      : `Store it once on the university, in \`forDegrees.${g.field}\`, and take it off the degrees${g.field === 'more' ? ' (name them in `only` when it is not for all of them)' : ''}. If every university in the country shares it, store it on the country.`);
}

/* --- New universities ------------------------------------------------------------ */

/** The four conditions in docs/DECISIONS.md, and what the record must hold besides the evidence. */
export const BELONGS = {
  englishDegree: 'a full first degree taught in English',
  internationalPlaces: 'places for international students',
  ibDiploma: 'the IB Diploma accepted',
  feeAndApplication: 'a published fee and way to apply',
};

/**
 * The switch is the sentence in docs/DECISIONS.md itself. It must say "open"
 * on main already, so a batch cannot lift the pause for itself. A page
 * that says neither counts as paused.
 */
export const newUniversitiesOpen = (decisions) => /\*\*New universities are open\.\*\*/.test(decisions || '') && !/\*\*New universities are paused\.\*\*/.test(decisions || '');

function newUniversity(s, degrees, { open, today }) {
  const at = { place: s.place, name: null, country: s.country, code: s.code, key: s.key, href: `/universities/${s.key}/` };
  if (!open) {
    return [problem(at, 'new university', 'paused', 'New universities are paused, so this one cannot go live.',
      'Take it out of this batch. Only the owner lifts the pause: in docs/DECISIONS.md, change "**New universities are paused.**" to "**New universities are open.**" in a change of its own.')];
  }
  const out = [];
  for (const [name, say] of Object.entries(BELONGS)) {
    const e = s.school.belongs?.[name];
    const wrong = !e ? 'No evidence is recorded'
      : !e.url || isHomepage(e.url, s.website) ? 'The evidence does not link to the page that says so'
        : clauses(e.quote).join(' ').split(/\s+/).length < 4 ? 'The evidence does not quote the page'
          : !isDate(e.retrieved) || e.retrieved > today ? 'The evidence has no day it was checked' : null;
    if (wrong) out.push(problem(at, `belongs.${name}`, 'belongs', `${wrong} for: ${say}.`, `Add \`belongs.${name}\` with \`title\`, \`url\`, \`quote\` (the university's own words) and \`retrieved\`. If you cannot find it, the university does not belong yet.`));
  }
  const own = [...degrees.values()].filter((d) => d.key === s.key);
  const need = (ok, name, what, fix) => { if (!ok) out.push(problem(at, name, 'belongs', what, fix)); };
  need(own.length, 'degrees', 'It has no degree a student could choose.', 'Add its English-taught first degrees.');
  need(!own.length || own.some((d) => d.facts.fees), 'fees', 'No degree has a fee, so the published fee is not recorded.', 'Record it in `fees`, or once in `forDegrees.fees`.');
  need(s.school.apply?.url || own.some((d) => d.facts.applyThrough), 'apply', 'No way to apply is recorded.', 'Record `apply` or `applyThrough`.');
  return out;
}

/* --- The comparison --------------------------------------------------------------- */

const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** Which old degree each degree is, so a corrected name or address is not taken for a new degree. */
function pairs(base, head) {
  const gone = new Map([...base.degrees].filter(([href]) => !head.degrees.has(href)));
  const out = new Map();
  for (const [href, d] of head.degrees) if (base.degrees.has(href)) out.set(href, { old: base.degrees.get(href) });
  for (const [href, d] of head.degrees) {
    if (out.has(href)) continue;
    const moved = gone.get(d.p.movedFrom);
    const twins = [...gone.values()].filter((x) => x.key === d.key && x.p.url === d.p.url);
    const old = moved || (twins.length === 1 ? twins[0] : null);
    if (old) gone.delete(old.href);
    out.set(href, { old, lostAddress: Boolean(old && !moved) });
  }
  return { of: out, gone };
}

export function compareBatch(base, head, { today, open = false, schema = null } = {}) {
  const problems = [];
  const { of, gone } = pairs(base, head);
  const changed = [];

  for (const [href, d] of head.degrees) {
    const { old, lostAddress } = of.get(href);
    if (old && !lostAddress && d.above === old.above && same(old.p, d.p)) continue;
    const editedFacts = !old || EIGHT_FACTS.some((f) => factState(old, f, today) !== factState(d, f, today));
    if (old && !editedFacts && !lostAddress && same(old.p, d.p)) continue;
    changed.push(d);
    if (lostAddress) problems.push(problem(d, 'address', 'moved', `Its page moved from ${old.href} and the old address leads nowhere.`, `Add "movedFrom": "${old.href}".`));
    for (const fact of EIGHT_FACTS) {
      if (factState(d, fact, today) !== 'missing') continue;
      const was = old && factState(old, fact, today) !== 'missing';
      if (!old || was) problems.push(missing(d, fact, was));
    }
    const gaps = gapCount(d, today);
    if (gaps > MOST_GAPS && (!old || gaps > gapCount(old, today))) {
      problems.push(problem(d, 'gaps', 'gaps', `${gaps} of its eight facts are recorded as gaps.`, 'Look again on the degree page, the admissions page and the fee page. If they really say so little, leave this degree out.'));
    }
    for (const field of TEXTS) {
      if (d.p[field] && !same(d.p[field], old?.p[field])) problems.push(...textProblems(d, field));
    }
    problems.push(...wordingProblems(d, d.p, old?.p));
    problems.push(...schemaProblems(d, old, schema));
  }

  const before = new Map([...of].map(([href, { old }]) => [href, old]));
  const had = (d, g) => {
    const old = before.get(d.href);
    if (!old) return false;
    if (g.field === 'more') return (old.p.more || []).some((n) => n.topic === g.topic && plain(n.text || '') === plain(g.text));
    return plain(old.p[g.field] || '') === plain(g.text);
  };
  for (const g of copies(head.degrees)) {
    const newly = [...g.degrees.values()].filter((d) => !had(d, g));
    if (newly.length) problems.push(copyProblem(g, newly));
  }

  /* A record of "nothing for our readers here" is a note to researchers, not a university on the site. */
  const offered = (s) => s && s.school.scope !== 'none';
  const newSchools = [];
  for (const [key, s] of head.schools) {
    const old = base.schools.get(key);
    if (offered(s) && !offered(old) && !renamed(s, base, head)) {
      newSchools.push(s);
      problems.push(...newUniversity(s, head.degrees, { open, today }));
    }
    if (same(schoolOnly(old?.school), schoolOnly(s.school))) continue;
    const at = { place: s.place, name: null, country: s.country, code: s.code, key, href: `/universities/${key}/` };
    if (offered(s)) problems.push(...wordingProblems(at, s.school.forDegrees, old?.school.forDegrees), ...hiddenDates(at, s.school, old?.school));
    if (schema) {
      const prior = new Set((old ? schema.school(old.school) : []).map((e) => `${e.path} ${e.message}`));
      for (const e of schema.school(s.school)) if (!prior.has(`${e.path} ${e.message}`)) problems.push(fromSchema(at, e));
    }
  }
  return { problems, changed, newSchools, removed: [...gone.values()] };
}

const schoolOnly = (s) => (s ? { ...s, programmes: undefined } : null);

/** A university under a new key: the old key is gone and its website is the same. */
function renamed(s, base, head) {
  return Boolean(s.website) && [...base.schools.values()].some((b) => !head.schools.has(b.key) && b.website && hostOf(b.website) === hostOf(s.website));
}

/* --- The work list ------------------------------------------------------------------ */

/** Until this day gaps were dated while old text was sorted, without opening the university's page. */
const SORTED_ON = '2026-12-24';

/** Facts marked as not found that nobody has looked for on the page itself. */
export function unreadGaps(schools, wanted = () => true) {
  return schools.filter((s) => wanted(s.institution)).flatMap((s) => (s.programmes || []).flatMap((p) => {
    const facts = Object.entries(FACTS).filter(([, x]) => x.gaps.some((g) => p.gaps?.[g] && p.gaps[g] <= SORTED_ON)).map(([f]) => f);
    return facts.length ? [{ key: s.institution, degree: p.name, facts }] : [];
  }));
}

/** Universities whose pages say "not published" or carry too many notes to read. */
export function unclearPages(schools, wanted = () => true) {
  return schools.filter((s) => wanted(s.institution) && s.scope !== 'none' && s.programmes?.length).map((s) => {
    const says = (p) => said(p).filter(([, text]) => saysNotPublished(text)).length;
    return {
      key: s.institution,
      shared: says(s.forDegrees),
      degrees: s.programmes.filter((p) => says(p)).map((p) => p.name),
      everywhere: (s.forDegrees?.more || []).filter((n) => !n.only).length,
      crowded: s.programmes.filter((p) => (p.more || []).length > MANY_NOTES.degree).map((p) => ({ name: p.name, notes: p.more.length })),
    };
  }).filter((s) => s.shared || s.degrees.length || s.crowded.length || s.everywhere > MANY_NOTES.university);
}

/** Countries whose page lacks a band, and listed universities nobody has given a degree. */
export function unfinishedPlaces(countries, only = null) {
  const shown = countries.filter((c) => c.institutions.length && (!only || only.includes(c.code)));
  return {
    thin: shown.map((c) => ({ code: c.code, name: c.name, lacks: [...(c.learn?.length ? [] : ['learn']), ...(c.apply ? [] : ['apply'])] })).filter((c) => c.lacks.length),
    empty: shown.flatMap((c) => c.institutions.filter((i) => !i.scope && !i.programmes?.length).map((i) => ({ key: i.key, name: i.name }))),
  };
}

/** Everything in the live records that falls short, degree by degree. Not a failure. */
export function shortfalls(head, { today }) {
  const out = [];
  for (const d of head.degrees.values()) {
    /* Once the new texts are written, no page needs the old ones. */
    const texts = TEXTS.filter((f) => d.p[f] && (NEW_TEXTS.has(f) || !(d.p.hook && d.p.study)));
    out.push(...texts.flatMap((f) => textProblems(d, f)));
    out.push(...EIGHT_FACTS.filter((f) => factState(d, f, today) === 'missing').map((f) => missing(d, f, false)));
  }
  for (const g of copies(head.degrees)) out.push(copyProblem(g, [...g.degrees.values()]));
  return out;
}
