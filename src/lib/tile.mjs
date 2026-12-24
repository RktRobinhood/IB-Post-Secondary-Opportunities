import { html, toString } from './html.mjs';

/**
 * A tile (`.peek` in the styles): a quick look, with the rest one step away.
 *
 *   tile({ id, title, look, more, wide })
 *   section(heading, body, { id })
 *   splitLook(text) -> { look, rest }
 *
 * `look` is what the tile says, about 25 words. `more` is what the side panel
 * adds, built from `section()`s: short, each under its own heading. A tile
 * with an empty `more` is plain: no corner, nothing to click. Sources are not a
 * reason to open one: they go in the page's `sourcesLine()`, under the tiles. Nor
 * is saying the tile again, or a lone link, which goes on the tile.
 *
 * On the page `more` sits under `look`, so everything can be read without
 * JavaScript. src/assets/js/tiles.js turns the tile into one that opens: the
 * panel shows a copy of the heading and `look`, then a thin line, then `more`
 * itself. That is why the panel can never say something different from the
 * tile. A link to an id inside `more` opens that tile's panel.
 *
 * A page that uses it asks for `styles: ['tiles.css']` and
 * `scripts: ['tiles.js']` in `page()`, and puts its tiles in a
 * `<div class="peeks">`.
 *
 * tiles.js fires `tile:open` on the open panel (it bubbles) once the copy is
 * in place, for anything that has to be drawn at the panel's width.
 */
export const hasText = (node) => {
  const s = node == null || node === false ? '' : typeof node === 'object' ? toString(html`${node}`) : String(node);
  return /\S/.test(s.replace(/<[^>]*>/g, ''));
};

export function tile({ id, title, look, more = null, wide = false }) {
  const opens = hasText(more);
  return html`<article class="peek${wide ? ' peek--wide' : ''}" data-tile="${id}"${opens ? html` data-opens` : ''}>
    <div class="peek__look"><h2 id="${id}">${title}</h2>${look}</div>
    ${opens ? html`<div class="peek__more">${more}</div>` : ''}
  </article>`;
}

/** Where the page's facts come from: one quiet line under its tiles, which unfolds. */
export function sourcesLine({ checked, note = '', count, list }) {
  if (!count) return '';
  return html`<details class="page-sources"><summary><span>${checked}</span> <b>${count} ${count === 1 ? 'source' : 'sources'}</b></summary>${note}${list}</details>`;
}

/** One headed part of a panel, or nothing when it has nothing to say. */
export function section(heading, body, { id } = {}) {
  if (!hasText(body)) return '';
  return html`<section class="peek__part"${id ? html` id="${id}"` : ''}><h3>${heading}</h3>${typeof body === 'string' ? html`<p>${body}</p>` : body}</section>`;
}

const LOOK_WORDS = 32;
const words = (s) => s.split(/\s+/).filter(Boolean).length;

/**
 * The first sentence or two of a text for the tile, and the rest for the panel,
 * which carries straight on. A first sentence too long for a tile stops at a
 * comma or another pause, never in the middle of a bracket. A last few words
 * are not worth a panel, so they stay on the tile.
 */
export function splitLook(text, limit = LOOK_WORDS) {
  const s = String(text || '').replace(/\s+/g, ' ').trim();
  if (!s || words(s) <= limit + 6) return { look: s, rest: '' };
  const balanced = (head) => (head.match(/[[(]/g) || []).length === (head.match(/[\])]/g) || []).length;
  const best = (re) => {
    let at = 0;
    for (const m of s.matchAll(re)) {
      const head = s.slice(0, m.index + m[1].length);
      if (words(head) > limit) break;
      if (words(head) >= 6 && balanced(head)) at = head.length;
    }
    return at;
  };
  const sentence = best(/([.!?]["”’)]?)(?=\s+["“(]?[A-Z0-9])(?<!\b(?:St|Dr|Mr|Ms|vs|approx|incl|e\.g|i\.e|[A-Z])\.)/g);
  if (sentence) return { look: s.slice(0, sentence), rest: s.slice(sentence).trim() };
  const pause = best(/(?:\b)([,;:]| –| —)(?=\s)/g);
  const at = pause || s.split(' ').slice(0, limit - 6).join(' ').length;
  return { look: `${s.slice(0, at).replace(/[,;:–—\s]+$/, '')} …`, rest: `… ${s.slice(at).replace(/^[,;:–—\s]+/, '')}` };
}
