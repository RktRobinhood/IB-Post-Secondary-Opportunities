/**
 * A photo's credit: a small "i" on the picture. Hover, tap or the keyboard
 * opens the name, the licence and a link to the source
 * (src/assets/css/photo-credit.css; src/assets/js/photo-credit.js closes it
 * with Escape). It holds a button and a link, so it goes beside a card's
 * link, never inside it.
 */
import { html } from './html.mjs';

export function photoCredit(credit, corner = 'top') {
  if (!credit?.text) return '';
  return html`<span class="photo-i photo-i--${corner}"><button class="photo-i__btn" type="button" aria-label="Photo credit"><span aria-hidden="true">i</span></button><span class="photo-i__note">Photo: ${
    credit.url ? html`<a class="photo-credit" href="${credit.url}" rel="noopener nofollow">${credit.text}</a>` : html`<span class="photo-credit">${credit.text}</span>`}</span></span>`;
}
