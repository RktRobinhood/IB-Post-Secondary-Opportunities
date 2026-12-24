/**
 * Stand-ins for facts whose records are still being converted (#391).
 *
 * Everything the degree page shows from an old free-text field comes through
 * here and nowhere else, so when the data is done this file and its callers in
 * src/pages/school-programme.mjs can go. Each stand-in is used only while
 * `degreeFacts()` has nothing for that fact.
 */
import { notesFor } from './schools.mjs';
import { firstSentence } from './html.mjs';
import { feeGroup } from './fee-label.mjs';
import { admissionsReason, clauses } from './admissions-text.mjs';

/* How to get in, inside an old description. Loose signs are left alone: they also catch a required internship. */
const gettingIn = (clause) => ![null, 'conditions'].includes(admissionsReason(clause)) && !/^(?:Study|Learn)\b/.test(clause);
const aboutDegree = (text) => clauses(text).filter((x) => !gettingIn(x)).join(' ').replace(/;$/, '.');

/**
 * The opening line and the study text. Without a `hook`, the one-line `about`
 * opens the page only where a fuller `overview` fills the tile, so the same
 * sentence is never printed twice. `left` is what the old overview says beyond
 * a converted study text (an accreditation, a term away), so nothing goes missing.
 */
export function studyText(facts, p) {
  const overview = aboutDegree(p.overview);
  const about = p.about?.trim() || '';
  const text = facts.study || overview || about;
  const opening = facts.hook || (text !== about && about ? firstSentence(about, Infinity, 1) : null);
  const left = facts.study ? overview.split(/(?<=[.!?])\s+(?=[A-Z])/).filter((x) => x && !facts.study.includes(x) && !facts.hook?.includes(x)).join(' ') : '';
  return { left, opening: opening && !text.startsWith(opening) ? opening : null, text };
}

/** Points and subjects from the old `points` and `needs` fields, and what each subject's note adds. */
export const oldNeeds = (p) => ({ points: p.points || null, needs: p.needs || [], asides: [...new Set((p.needs || []).map((n) => n.note).filter(Boolean))] });

/** "€2,771 (2027/28 statutory fee)" as an amount and its note. */
export function oldFee(p, country) {
  const text = p.tuitionEuEea?.trim();
  if (!text) return null;
  const m = text.match(/^(.*?)\s*\((.+)\)\s*$/);
  return { value: m?.[1] || text, note: m?.[1] ? m[2] : null, who: feeGroup(country) === 'EU/EEA' ? 'For EU and EEA citizens.' : 'The international fee.' };
}

/* The first that fits says where a note belongs. */
const TOPICS = [
  ['cost', /\b(fees?|tuition|scholarships?|housing|rent|deposits?|paying)\b|[€£$]\s?\d/i],
  ['dates', /\b(deadlines?|close[sd]?|closing|by \d{1,2} [A-Z]|noon|opens?|register by)\b/],
  ['needs', /\b(IB|HL|SL|grades?|points|subjects?|diploma|english|ielts|applicants?|admission|admitted|entry|select(ed|ion|s)?|interview|portfolio|test|documents?|places|quota|GPA|minimum|require[sd]?)\b/i],
];

/**
 * The university's notes that name this degree, by the tile they belong to.
 * A note about the whole university stays on the university's page: repeated on
 * every degree, it was the wall of cautions the owner asked to remove.
 */
export function ownNotes(school, p) {
  const out = { study: [], needs: [], dates: [], cost: [] };
  /* What an old description says about getting in belongs with these, by tile. */
  for (const x of clauses(p.overview).filter(gettingIn)) {
    const topic = noteTopic(x, 'needs');
    const said = `${x[0].toUpperCase()}${x.slice(1)}`.replace(/;$/, '.');
    out[topic] = [[...out[topic], said].join(' ')];
  }
  /* `p.more` is converted: degreeFacts() has it, with its topic. */
  const converted = new Set((p.more || []).map((m) => m.text));
  for (const n of notesFor(school, p).filter((x) => x.mine && !converted.has(x.text))) out[noteTopic(n.text)].push(n.text);
  return out;
}

/** The tile an old note belongs to: 'cost', 'dates' or 'needs', and `otherwise` where it names none of them. */
export const noteTopic = (text, otherwise = 'study') => TOPICS.find(([, re]) => re.test(text))?.[0] || otherwise;

/** The notes that name none of the university's degrees here: its own page has them. */
export function generalNotes(school) {
  const named = new Set((school.programmes || []).flatMap((p) => notesFor(school, p).filter((n) => n.mine).map((n) => n.text)));
  return [...new Set(school.notes || [])].filter((text) => !named.has(text));
}
