import { html, raw } from './html.mjs';

/**
 * The branch: a student's dates from left to right, true to scale, bare in
 * winter and in leaf by summer. Green above is news coming to them, red below
 * is something they do, and a solid stop is a hard deadline.
 *
 *   branch(dates, { today })
 *
 * `dates` is `degreeFacts(…).dates`: [{ iso, endIso, label, side, firm,
 * provisional }]. Prints a numbered list of the dates still ahead. With
 * JavaScript, src/assets/js/branch.js draws the branch above it from that same
 * list and leaves the list for screen readers; without, the list is what shows.
 * Returns '' with no date ahead.
 *
 * A page asks for `styles: ['branch.css']` and `scripts: ['branch.js']`.
 */
const DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const day = (iso) => DAY.format(new Date(`${iso}T12:00:00Z`));

/** A label short enough to hang on a branch: no "AU:" in front, no aside behind. */
export const branchLabel = (label) => {
  const s = String(label).replace(/^[A-ZÆØÅ][\w&-]{1,9}:\s+/, '').replace(/\s*\([^)]*\)\s*$/, '').split(/;\s/)[0].trim();
  return s ? s[0].toUpperCase() + s.slice(1) : String(label);
};

/** What a stop is, in words, for anyone who cannot go by colour or place. */
export const stopKind = (d) => (d.side === 'you' ? (d.firm ? 'You do, hard deadline' : 'You do') : 'News');

export function branch(dates, { today = new Date().toISOString().slice(0, 10) } = {}) {
  const ahead = (dates || []).filter((d) => (d.endIso || d.iso) >= today);
  if (!ahead.length) return '';
  return html`<div class="branch" data-branch data-today="${today}">
    <ol class="branch__list">${ahead.map((d) => html`<li data-date="${d.iso}"${d.endIso ? html` data-end="${d.endIso}"` : ''} data-side="${d.side}"${d.firm ? raw(' data-firm') : ''}${d.provisional ? raw(' data-provisional') : ''} data-label="${branchLabel(d.label)}"><b>${d.endIso ? `${day(d.iso)} to ${day(d.endIso)}` : day(d.iso)}${d.provisional ? '*' : ''}</b> ${branchLabel(d.label)}<span class="branch__kind">, ${stopKind(d)}</span></li>`)}</ol>
    ${ahead.some((d) => d.provisional) ? html`<p class="branch__key">* Not confirmed yet</p>` : ''}
  </div>`;
}
