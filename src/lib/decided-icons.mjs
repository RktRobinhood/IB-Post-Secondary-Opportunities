import { html, raw } from './html.mjs';

/**
 * How places are decided: an icon with a word for each thing that counts
 * (docs/DECISIONS.md). Shared by the degree page, degree cards and
 * university pages.
 *
 *   decidedIcons(decided, { small }) -> html, or '' with nothing recorded
 *   decidedWords(decided)            -> ['Grades', 'Interview'], for plain text
 *   decidedShown(decided)            -> the ids that are shown, for a filter
 *   DECIDED_WORDS                    -> [[id, word], …], every choice there is
 *
 * `decided` is `degreeFacts(…).decided`: ids from the `selection` list in
 * schemas/school.schema.json, heaviest first. "Open" beside something else
 * that decides is left out, since it would not be true.
 *
 * Load `tiles.css` on the page (`styles: ['tiles.css']` in `page()`).
 */
const DECIDED = {
  grades: ['Grades', 'M4 19V11M10 19V5M16 19V13M22 19V8'],
  'entrance-exam': ['Entrance exam', 'M6 4h12v17H6zM9 9h6M9 13h6M9 17h3'],
  interview: ['Interview', 'M4 5h16v11H11l-5 4v-4H4z'],
  portfolio: ['Portfolio', 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4'],
  audition: ['Audition', 'M9 18a2.5 2.5 0 1 1-2-2.4V6l11-2v11.5M18 16a2.5 2.5 0 1 1-2-2.4'],
  assignment: ['Task', 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3M12 20h8'],
  motivation: ['Motivation letter', 'M3 6h18v12H3zM3 7l9 6 9-6'],
  'test-score': ['Test score', 'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM8 12l3 3 5-6'],
  'first-come': ['First come, first served', 'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM12 7v5l3 2'],
  lottery: ['Lottery', 'M5 4h14v16H5zM9 8v.5M15 8v.5M12 12v.5M9 16v.5M15 16v.5'],
  open: ['Meet the requirements', 'M6 21V4h9v17M3 21h18M12 12.5v.5M15 6l4 1v14'],
};

export const DECIDED_WORDS = Object.entries(DECIDED).map(([id, [word]]) => [id, word]);

export const decidedShown = (decided) => {
  const known = (decided || []).filter((id) => DECIDED[id]);
  return known.length > 1 ? known.filter((id) => id !== 'open') : known;
};

export const decidedWords = (decided) => decidedShown(decided).map((id) => DECIDED[id][0]);

export function decidedIcons(decided, { small = false } = {}) {
  const ids = decidedShown(decided);
  if (!ids.length) return '';
  return html`<ul class="decided${small ? ' decided--small' : ''}" role="list" aria-label="How places are decided">${ids.map(
    (id) => html`<li>${raw(`<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${DECIDED[id][1]}"/></svg>`)}${DECIDED[id][0]}</li>`
  )}</ul>`;
}
