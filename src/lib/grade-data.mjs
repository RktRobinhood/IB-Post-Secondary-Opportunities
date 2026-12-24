/**
 * What "My grades" needs to know about every degree, in one small file
 * (assets/data/grades.json, written by src/build.mjs, read by lights.js).
 *
 *   { rules: [entry, …], places: { dk: { 'dk-aau': { more: 3, degrees: { 'energy-engineering': 0 } } } } }
 *
 * `degrees` holds the place in `rules` of each degree with something to check.
 * `more` counts the university's other degrees: those are always yellow.
 * An entry is what light() in src/lib/eligibility.mjs reads.
 *
 * Everything comes from degreeFacts().needs, so a light and the degree page's
 * own tile cannot disagree. A requirement on a national scale (Danish levels
 * and grades) is already in IB terms there, by the engine's own tables, and
 * scripts/test-grades.mjs holds the two against each other.
 *
 * --- When an incomplete record may still show red -------------------------
 *
 * `needs.status` 'unknown' means the fields leave something out. What they do
 * hold can still be certainly unmet: "Maths AA HL and Physics HL; apply by
 * 15 January; online test" is a no without Physics, whatever the test asks.
 * A rule from such a record counts only when all of this is so, and is
 * otherwise marked `maybe`, which can never be red:
 *
 *   1. the record's own words are there, and hold no sign of another way in
 *      or of a figure that is only a guide (NOT_FIRM);
 *   2. those words name the subject, and the grade and the points as numbers;
 *   3. the rule does not contradict itself (one course at one level with two
 *      different grades).
 *
 * Requirements recorded rule by rule from the source (`intakes`) are firm on
 * their own, unless the record leaves a question open on the rule.
 *
 * In any record, an English requirement whose words also name a test is one a
 * student can meet another way, so missing it is yellow. So is a subject in a
 * complete record whose words leave another route open (OTHER_ROUTE).
 *
 * --- What a green says beside grades ---------------------------------------
 *
 * `guide`: what students who got in had (degreeFacts().guide). Below it the
 * light is yellow. It says nothing about a red.
 * `also`: an entrance test, audition, portfolio or interview (degreeFacts()
 * .decided), and `english` where the record speaks of English proof that no
 * rule here covers. None of them is a grade rule, so they change no colour;
 * the light names them.
 */
import { degreeFacts } from './degree-facts.mjs';
import { assess, buildSubjectIndex } from './eligibility.mjs';

const NOT_FIRM = new RegExp([
  // another way in
  '\\bor \\d', '; or\\b', '\\bor (with|pass|an?other|an aggregate|an)\\b', 'alternativ', 'otherwise', 'instead', 'unless', 'waiv', 'foundation', 'provisional', 'case.by.case', 'considered', 'also (lists|names)', '\\blower\\b',
  // a guide, not a rule
  'indicative', 'guarantee', 'typical', 'usual', 'normally', 'expect', 'estimated', 'assumed', 'guide', 'latest', 'recent', 'offers', 'admitted', 'range', 'average', 'competitive', 'was the', 'counts in your favour', 'prefer', 'suit best', 'scoring', 'not a minimum',
  // the record's own doubt
  'confirm', 'check', 'depends', 'not specif', 'consult', 'equivalen', 'via the', '\\bmay\\b', '\\bcan (mean|be)\\b', 'ask (admissions|whether)', 'turns its', 'compares? IB', 'at least \\d+%', 'reached through',
].join('|'), 'i');
/* Another route to the same subject, in a record that is otherwise complete. */
const OTHER_ROUTE = /case.by.case|otherwise|\bwaiv|\binstead\b|\bdirect (mathematics )?entry|OMPT/i;
const TEST = /\b(IELTS|TOEFL|Cambridge|PTE)\b|\bEnglish[\w ]* (tests?|proof|proficiency)\b|\b(accepted|approved) (tests?|proof)\b/i;

const ALSO = ['entrance-exam', 'audition', 'portfolio', 'interview'];
/* English proof is asked, unless the record says the Diploma is that proof. */
const PROOF = /\b(IELTS|TOEFL|English (language )?(test|proof|requirement|proficiency))\b|\b(covers|waives|meets|prove your|as proof of|documenting|proves?) (the |your )?English|\bEnglish(:| at B2)|exempts you from a test/i;
const PROVEN = /no English test|(Diploma|\bIt) (proves English|waives the English test)|Diploma counts as proof of English/i;

const WORDS = [
  [/^mathematics-/, /math|calculus/i], [/^english-/, /english/i], [/^danish-/, /danish/i], [/^computer-science$/, /comput/i],
  [/^business-management$/, /business/i], [/^sports-science$/, /sports?\b/i], [/^ess$/, /\bESS\b|environmental/i], [/^any$/, /./],
];
const named = (id, text) => (WORDS.find(([test]) => test.test(id))?.[1] || new RegExp(id.replaceAll('-', ' '), 'i')).test(text);
const says = (n, text) => n == null || new RegExp(`(^|\\D)${n}(\\D|$)`).test(text);

/** Is a rule from an incomplete record firm enough for a red? See the top. */
export function isFirm(rule, text) {
  if (!text || NOT_FIRM.test(text)) return false;
  if (rule.points) return says(rule.points, text);
  // "Maths AA HL strongly recommended": which course is a must is then unclear.
  if (/recommend/i.test(text) || OTHER_ROUTE.test(text)) return false;
  const grades = new Map();
  for (const x of rule.from) {
    if (!says(x.grade, text)) return false;
    const key = `${x.subject}@${x.level}`;
    if (grades.has(key) && grades.get(key) !== x.grade) return false;
    grades.set(key, x.grade);
  }
  return rule.from.some((x) => named(x.subject, text));
}

const rulesOf = (needs) => [
  ...(needs?.points ? [{ points: needs.points }] : []),
  ...(needs?.subjects || []).map((x) => ({ pick: 1, from: [x] })),
  ...(needs?.choices || []).map(({ pick, from, or }) => ({ pick, from, ...(or ? { or } : {}) })),
];
/* Without empty values: the file is fetched by phones. */
const slim = (rule) => (rule.points ? rule : { ...rule, from: rule.from.map((x) => Object.fromEntries(Object.entries(x).filter(([, v]) => v != null))) });

/** "One of four IB English routes, or an English test", when it is the only English rule there is. */
function testLabel(published) {
  const english = published.filter((r) => !r.quota && /english/i.test(r.label || '') && !/^quota/i.test(r.label));
  return english.length === 1 && /or an? [\w ]*English test/i.test(english[0].label) ? english[0].label : '';
}

/** One degree's entry, or null when there is nothing to check. */
export function gradeEntry(site, inst, country, p) {
  const { needs, more, guide, decided } = degreeFacts(site, inst, country, p);
  const rules = rulesOf(needs);
  if (!rules.length) return null;
  const published = p.intakes?.[0]?.requirements?.filter((r) => r.mandatory !== false) || [];
  const byRule = !p.ibNeeds && published.length > 0;
  const words = byRule ? testLabel(published) : [needs.text, ...more.needs.filter((n) => n.from !== 'country').map((n) => n.text)].filter(Boolean).join(' ');
  /* A teaching language nobody has settled can change what is asked. */
  const settled = p.intakes?.[0]?.language?.intakeStatus !== 'unconfirmed';
  const ready = needs.status === 'ready' && settled;
  for (const rule of rules) {
    if (rule.points || !rule.or) {
      const open = byRule ? published.some((r) => r.openQuestion) : !isFirm(rule, needs.text);
      if (!ready && (open || !settled)) rule.maybe = 1;
    }
    if (!rule.points && ready && !rule.or && OTHER_ROUTE.test(needs.text || '')) rule.or = 'the university names other routes on its page';
    if (!rule.points && !rule.or && rule.from.every((x) => x.subject.startsWith('english-')) && TEST.test(words)) rule.or = 'an accepted English test';
  }
  if (byRule) askTheEngine(site, inst, published, rules);
  const floor = ready && byRule ? floorOf(site, inst, country, p, published) : null;
  const also = ready ? alsoAsked(rules, decided, published, [needs.text, inst.school.ib?.text, ...more.needs.filter((n) => n.from !== 'country').map((n) => n.text)].filter(Boolean).join(' ')) : [];
  return {
    rules: rules.map(slim),
    ...(ready ? { ready: 1 } : {}),
    ...(floor ? { floor } : {}),
    ...(ready && guide ? { guide: { points: guide.points, ...(guide.year ? { year: guide.year } : {}), ...(guide.lowest ? { lowest: 1 } : {}), ...(guide.quota ? { quota: guide.quota } : {}) } } : {}),
    ...(also.length ? { also } : {}),
  };
}

/** What is asked beside grades. See the top. */
function alsoAsked(rules, decided, published, words) {
  const ruled = rules.some((r) => r.from?.length && r.from.every((x) => x.subject.startsWith('english-')));
  const proof = published.some((r) => r.kind === 'language-general') || (PROOF.test(words) && !PROVEN.test(words));
  return [...ALSO.filter((x) => decided?.includes(x)), ...(proof && !ruled ? ['english'] : [])];
}

const indexes = new WeakMap();
const indexOf = (site) => {
  if (!indexes.has(site)) indexes.set(site, buildSubjectIndex({ subjects: site.ibSubjects, schemes: site.recognitionSchemes, institutions: [...site.graph.institutions.values()] }));
  return indexes.get(site);
};

/**
 * Two things the fixed fields cannot say about a rule on a national scale,
 * asked of the engine itself with one subject at a time:
 *
 *   - this subject counts only if the university agrees ("the handbook names
 *     Danish A Literature, not Language and Literature")      -> `ask`
 *   - so may a subject the table has no line for ("ask whether another social
 *     science subject counts")                                -> `or`
 */
function askTheEngine(site, inst, published, rules) {
  const ix = indexOf(site);
  const status = (subjects) => {
    const a = assess({ subjects, totalPoints: 45, holdsDiploma: true }, { institution: inst.key, requirements: published }, { subjectIndex: ix });
    return new Map([...a.matched.map((r) => [r.id, 'met']), ...a.gaps.map((r) => [r.id, 'unmet']), ...a.unknowns.map((r) => [r.id, 'unknown'])]);
  };
  const none = status([]);
  for (const rule of rules) {
    if (rule.points) continue;
    const tried = rule.from.flatMap((x) => {
      const levels = x.level === 'SL' ? site.ibSubjects.find((s) => s.id === x.subject).levels : ['HL'];
      return levels.map((level) => ({ x, level, got: status([{ subject: x.subject, level, grade: 7 }]) }));
    });
    const own = [...none.keys()].find((id) => none.get(id) !== 'met' && tried.some((q) => q.got.get(id) === 'met'));
    if (!own) continue;
    const doubt = tried.filter((q) => q.got.get(own) === 'unknown');
    if (doubt.length) {
      rule.from = tried.map((q) => ({ ...q.x, level: q.level, ...(doubt.includes(q) ? { ask: 1 } : {}) }))
        .filter((x, i, all) => x.level === 'SL' || x.ask || !all.some((y) => y.subject === x.subject && y.level === 'SL' && !y.ask));
    }
    if (none.get(own) === 'unknown' && !rule.or) rule.or = 'another subject the university agrees to';
  }
}

/**
 * A minimum that decides one admission route only ("28 points to be assessed
 * in quota 1"). It is put in IB terms like every other rule, by reading it as
 * if it were an ordinary one.
 */
function floorOf(site, inst, country, p, published) {
  const scoped = published.filter((r) => r.kind === 'minimum-average' && r.quota);
  if (!scoped.length) return null;
  const alone = { ...p, ibNeeds: undefined, intakes: [{ ...p.intakes[0], requirements: scoped.map(({ quota, ...r }) => ({ ...r, label: '' })) }] };
  const { needs } = degreeFacts(site, { ...inst, school: { ...inst.school, forDegrees: undefined } }, { ...country, forDegrees: undefined }, alone);
  const { quota } = scoped[0];
  const other = (inst.school.admissionRoutes || []).find((r) => r.quota !== quota);
  const rules = rulesOf(needs).map(slim);
  return rules.length ? { rules, quota, ...(other ? { way: { quota: other.quota, short: other.short } } : {}) } : null;
}

/** The IB subjects for the form, each with a label short enough for its box. */
export const subjectChoices = (site) => site.ibSubjects.map((s) => ({
  ...s,
  label: s.course ? `${s.family} ${s.course}` : s.name.replace(' (Literature or Language and Literature)', '').replace(/ \(formerly .*\)$/, ''),
}));

export function gradeData(site) {
  const rules = [];
  const at = new Map();
  const places = {};
  for (const country of site.countries) {
    for (const inst of country.institutions || []) {
      const all = inst.school?.programmes || [];
      if (!all.length) continue;
      const degrees = {};
      for (const p of all) {
        const entry = gradeEntry(site, inst, country, p);
        if (!entry) continue;
        const key = JSON.stringify(entry);
        if (!at.has(key)) at.set(key, rules.push(entry) - 1);
        degrees[p.slug] = at.get(key);
      }
      (places[country.code] ||= {})[inst.key] = { more: all.length - Object.keys(degrees).length, degrees };
    }
  }
  return { rules, places };
}
