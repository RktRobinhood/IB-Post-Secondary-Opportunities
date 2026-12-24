import { html } from '../lib/html.mjs';
import { page } from '../lib/layout.mjs';
import { hero, pager } from '../lib/components.mjs';
import { programmeView } from '../lib/programme-view.mjs';
import { tile, hasText } from '../lib/tile.mjs';

/**
 * The university page: one template for every university in every country (#395).
 *
 * The second of the site's three levels (src/templates/). Its one job is "Why
 * this one?". The adapter (src/pages/schools.mjs) fills the view model below;
 * the page is drawn only here. scripts/test-templates.mjs fails the build if a
 * university page was not drawn here, or its slots moved.
 *
 * Slots, in order. One with nothing to say is not drawn:
 *   degrees  its degrees as cards, and a link to its own full list where the
 *            site features only some
 *   tiles    what is practical about the whole university
 *   pager    previous and next university in the same country
 *
 * @param {object} vm
 * @param {object} vm.hero       hero() options: photo, name, city, why this one
 * @param {string} vm.official   the one official link, at the top
 * @param {object} [vm.degrees]  { cards: [{ field, html }], list: { href, label } }
 * @param {string} [vm.closed]   said in place of the cards when every round has closed
 * @param {Array}  vm.tiles      tile() options (src/lib/tile.mjs)
 * @param {string} vm.sources   sourcesLine() (src/lib/tile.mjs), under the tiles
 * @param {object} [vm.pager]    { prev, next }
 * @param {object} vm.page       { title, description, path, section }
 */
export function universityTemplate(vm) {
  const { degrees, tiles } = vm;
  const body = html`
${hero({
    ...vm.hero,
    variant: vm.hero.image ? 'compact' : 'plain',
    aside: vm.official ? html`<p class="official-link"><a class="btn btn--primary" href="${vm.official}" rel="noopener nofollow">Official page<span aria-hidden="true"> ↗</span></a></p>` : '',
  })}
${degrees || vm.closed ? html`<section class="section university-degrees" data-slot="degrees" aria-labelledby="programmes">
  <div class="wrap">
    <h2 id="programmes">What could I study?</h2>
    ${degrees ? programmeView({ cards: degrees.cards, label: 'What could I study?' }) : html`<p>${vm.closed}</p>`}
    ${degrees?.list ? html`<p class="university-list"><a href="${degrees.list.href}" rel="noopener nofollow">${degrees.list.label}<span aria-hidden="true"> ↗</span></a></p>` : ''}
  </div>
</section>` : ''}
${tiles.length ? html`<section class="section section--tinted" data-slot="tiles">
  <div class="wrap"><div class="peeks">${tiles.map((t, i) => tile({ ...t, wide: tiles.length % 2 === 1 && i === tiles.length - 1 }))}</div>${vm.sources}</div>
</section>` : hasText(vm.sources) ? html`<div class="wrap">${vm.sources}</div>` : ''}
${vm.pager?.prev || vm.pager?.next ? html`<section class="section section--pager" data-slot="pager"><div class="wrap">${pager(vm.pager)}</div></section>` : ''}`;

  return page({
    ...vm.page, body, template: 'university',
    styles: ['tiles.css', 'cards.css', 'university.css'],
    scripts: ['programme-view.js', 'tiles.js'],
  });
}
