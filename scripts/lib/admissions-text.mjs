/**
 * Tells admissions text from a description of a degree (#392).
 *
 * A text is cut into clauses. A clause is about getting in when it uses one
 * SURE sign, or two different HINTS. A text fails when more than MOSTLY of its
 * words sit in such clauses, or OPENS_WITH of them when it also starts with a SURE one.
 * That is the whole method, so a failure can always show the words that caused it.
 *
 * Words with an innocent use are matched only in their admissions sense:
 * "apply by 1 May" but not "apply chemistry", "applications close" but not
 * "applications of mathematics".
 *
 * scripts/fixtures/description-examples.json holds texts read and labelled by
 * hand. `node scripts/lib/batch-test.mjs --measure` prints how well this does on
 * them. Run it before and after changing a rule.
 */
export const MOSTLY = 0.5;
/** A text that opens with how to get in fails sooner: the first words are what a student reads. */
export const OPENS_WITH = 0.2;

const MONTH = '(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sept?(?:ember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)';
const DAY = `(?:\\d{1,2}(?:st|nd|rd|th)?(?:\\s*[–-]\\s*\\d{1,2})? ${MONTH}\\b|${MONTH} \\d{1,2}\\b(?!\\d))`;
const MONEY = '(?:(?:[€£¥₩]|[A-Z]{0,3}\\$|\\b(?:EUR|USD|GBP|SGD|HKD|MYR|AUD|CAD|NZD|CHF|DKK|SEK|NOK|PLN|CZK|HUF|RON|JPY|KRW|CNY|AED)) ?\\d)';

/** One of these is enough. */
const SURE = [
  ['how to apply', /\bappl(?:y|ying) (?:(?:only|directly|early|well|now|once|online|separately) )?(?:by|before|via|through|with (?:your|the|current|predict|school|pending|two|latest)|until|from \d|in studielink|directly|once|early|online|to this major|for (?:admission|a place))/i],
  ['a warning before applying', /\bbefore (?:accepting|paying|committing|applying|enrolling|relying|uploading)\b/i],
  ['applicants', /\b(?:applicants?|candidates?)\b/i],
  ['applications', /\bapplications?[ -](?:close|open|deadline|fee|form|portal|period|round|date|route|process|is|are|must|may|through|via|by|field)|\b(?:rolling|submit(?:ting)? (?:an?|the)|your|early|ordinary|regular) applications?\b|\bpreparing the application\b/i],
  ['admission', /\badmissions?\b|\bentry requirements?\b/i],
  ['a deadline', new RegExp(`\\bdeadlines?\\b|\\bclosing date\\b|\\bcloses (?:on |at )?(?:${DAY}|\\d)|\\b(?:applications?|call|round|intake|portal|entry)\\b.{0,30}\\bcloses?\\b`, 'i')],
  ['a day to act by', new RegExp(`\\b(?:by|before|until|from|closed on|through) ${DAY}`, 'i')],
  ['fees', /(?<!\b(?:individual|one-to-one|principal-study|group|personal) )\btuition\b(?! (?:with|from|in|by)\b)|\b(?:semester|application|annual|student union|ÖH) (?:fee|contribution)|\bfees?\b.{0,30}\b(?:20\d\d|pay|confirm)|\b(?:pay|paying|confirm|exact)\b.{0,30}\bfees?\b|\bscholarships?\b|\bnon-refundable\b/i],
  ['a price', new RegExp(MONEY)],
  ['IB rules', /\bIB(?:\b| ?\d)|\bIBO\b|\b(?:HL|SL) ?\d|\b(?:AA|AI|English [AB]) (?:HL|SL)\b|\b(?:HL|SL)\/(?:HL|SL)\b|\bpredicted (?:grades?|results?)|\b(?:IB|school|attested|with|and|pending|sealed|declared|for) predictions\b/],
  ['language proof', /\bIELTS|\bTOEFL|\bEnglish (?:proof|test|proficiency)\b/i],
  ['selection', /\bshort-?listed\b|\bmotivation letter\b|\b(?:submit|upload) (?:a|an|the|your) (?:essay|portfolio|video)|\bportfolio (?:is )?(?:mandatory|required|by)\b|\bcut-?offs?\b|\bconditional offers?\b|\brequire\b.{0,20}\b\d+(?:\.\d)?\b.{0,20}\b(?:grading )?scale\b/i],
  ['visa or student grant', /\bvisa\b|\bstudent pass\b|\bminSU\b|\bDanish SU\b/i],
];

/** Two different ones are needed: each has an innocent use. */
const HINTS = [
  /\b(?:confirm|verify|ask|check|review|authori[sz]ation|permission|recognition)\b/i,
  /\b[ABC][12] English\b|\bEnglish [ABC][12]\b/i,
  /\bentrance (?:tests?|exams?|examination|qualification)\b|\badmission test\b/i,
  /\bguaranteed?\b/i,
  /\b(?:minimum|at least|or better|equivalent)\b/i,
  /\b(?:grades?|points|score|test scores|ranked|ranking)\b/i,
  /\b(?:transcripts?|certificates?|documents?|results|evidence|diploma)\b/i,
  /\binterviews? (?:is|are|may|for|round|on|required|compulsory|possible)\b|\b(?:an|online|selective|compulsory|specific|group|motivation|minute|admissions?|test,|and|mini-?)[ -]?interviews?\b/i,
  /\bportfolio\b/i,
  /\b(?:merit|grant|bond|waiver|budget|pay|paying)\b/i,
  /\b(?:intake|round|entry|enrolment|enrolling|requirements?|required|accepted|submit(?:ted|ting)?|(?<!\bmajor )selection)\b/i,
  /\bnot (?:yet )?(?:been )?(?:published|confirmed)\b/i,
  new RegExp(`\\b202\\d\\b|\\b${DAY}|\\bplaces\\b`),
  /\b(?:major|programme|preference)\b.{0,25}\b(?:later|selection|select|declare|choosing|preferred)\b|\bdeclare your major\b|\bseparate rules\b/i,
];

const words = (s) => (s.match(/[\p{L}\p{N}][\p{L}\p{N}'’.-]*/gu) || []).length;

/** The clauses of a text. A point inside a number or address does not end one. */
export const clauses = (text) => String(text || '').split(/(?<=[.;!?])\s+/).map((s) => s.trim()).filter(Boolean);

/** Why a clause is about getting in, or null when it is not. */
export function admissionsReason(clause) {
  const sure = SURE.find(([, re]) => re.test(clause));
  if (sure) return sure[0];
  return HINTS.filter((re) => re.test(clause)).length >= 2 ? 'conditions' : null;
}

/** { share, mostly, found: [{ clause, reason }] }: how much of a text is about getting in. */
export function admissionsShare(text) {
  const all = clauses(text);
  const found = all.map((clause) => ({ clause, reason: admissionsReason(clause) })).filter((x) => x.reason);
  const total = all.reduce((n, c) => n + words(c), 0);
  const share = total ? found.reduce((n, x) => n + words(x.clause), 0) / total : 0;
  const opens = Boolean(found.length) && found[0].clause === all[0] && found[0].reason !== 'conditions';
  return { share, mostly: share > MOSTLY || (opens && share >= OPENS_WITH), found };
}

const ACT_BY = new RegExp(`\\b(?:appl(?:y|ications?)|deadlines?|clos(?:es?|ing))\\b.{0,60}\\b${DAY}`, 'i');
const COSTS = new RegExp(`\\b(?:tuition|fees?)\\b.{0,60}${MONEY}|${MONEY}.{0,60}\\b(?:tuition|fees?)\\b`, 'i');

/** The first clause that states an application date or a fee outright. Even one is misplaced in `hook` or `study`. */
export const dateOrFee = (text) => clauses(text).find((c) => ACT_BY.test(c) || COSTS.test(c)) || null;
