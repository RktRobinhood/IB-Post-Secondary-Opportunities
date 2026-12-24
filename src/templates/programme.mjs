import { html } from '../lib/html.mjs';
import { page, url } from '../lib/layout.mjs';
import { hero, pager, panelHue } from '../lib/components.mjs';
import { programmeView } from '../lib/programme-view.mjs';
import { tile } from '../lib/tile.mjs';

/**
 * The degree page: one template for every degree in every country (#393).
 *
 * The third of the site's three levels (src/templates/). The adapter
 * (src/pages/school-programme.mjs) fills the view model below; the page is
 * drawn only here. scripts/test-templates.mjs fails the build if a degree page
 * was not drawn here, or its slots or tiles moved.
 *
 * Slots, in order:
 *   tiles   What would I study? Where could this lead? Can I get in? What does
 *           it cost? When do I act? The basics. A missing fact says "Ask the
 *           university". Only the careers tile goes when there is nothing to
 *           say, and the basics then take its place
 *   more    other degrees
 *   pager   previous and next degree at the same university
 *
 * @param {object} vm
 * @param {object} vm.hero      hero() options (drawn compact)
 * @param {string} vm.official  the degree's own page: the one link to it, at the top
 * @param {string} vm.light     'university/slug', whose light "Can I get in?" shows
 * @param {object} vm.tiles     { study, careers, needs, cost, dates, basics }, each { look, more } (src/lib/tile.mjs)
 * @param {string} vm.sources   sourcesLine() (src/lib/tile.mjs), under the tiles
 * @param {object} vm.trail     { country: { href, label }, university: { href, label, name } }
 * @param {object} [vm.more]    { title, cards } other degrees to look at
 * @param {object} [vm.pager]   { prev, next }
 * @param {object} vm.page      { title, description, path, section }
 */
const fork = html`<svg class="fork" viewBox="0 0 240 56" aria-hidden="true"><path d="M4 30h70c30 0 36-20 70-20h84M74 30c30 0 36 18 70 18h60"/><path d="M228 10c5-9 9-8 10-7 1 5-3 8-10 7zM204 48c5-9 9-8 10-7 1 5-3 8-10 7zM150 10c-2-9 2-10 4-9 4 3 1 8-4 9z"/></svg>`;

export function programmeTemplate(vm) {
  const t = vm.tiles;
  const { university, country } = vm.trail;
  /* The basics fill the place beside the first tile when nothing is known about careers. */
  const basics = tile({ id: 'basics', title: 'The basics', wide: Boolean(t.careers), ...t.basics });
  const body = html`
${hero({
    ...vm.hero,
    variant: 'compact',
    aside: html`<p class="official-link"><a class="btn btn--primary" href="${vm.official}" rel="noopener nofollow">Official page<span aria-hidden="true"> ↗</span></a></p>`,
  })}

<section class="section section--tinted" data-slot="tiles">
  <div class="wrap"><div class="peeks">
    ${tile({ id: 'what', title: 'What would I study?', ...t.study })}
    ${t.careers ? '' : basics}
    ${t.careers ? tile({ id: 'careers', title: 'Where could this lead?', more: t.careers.more, look: html`${fork}<p>${t.careers.look}</p><p class="peek__small">Examples, not promises.</p>` }) : ''}
    ${tile({
      id: 'requirements', title: 'Can I get in?', more: t.needs.more,
      /* The light for the student's own grades (src/assets/js/lights.js). Empty
         until they enter them. A guide to usual scores belongs beside it. */
      look: html`<div data-light="${vm.light}" data-light-full></div>${t.needs.look}`,
    })}
    ${tile({ id: 'cost', title: 'What does it cost?', ...t.cost })}
    ${tile({ id: 'dates', title: 'When do I act?', wide: true, ...t.dates })}
    ${t.careers ? basics : ''}
  </div>${vm.sources}</div>
</section>

<section class="section section--more" data-slot="more" aria-labelledby="more-here">
  <div class="wrap">
    <h2 class="more__title" id="more-here">${vm.more?.cards?.length ? vm.more.title : 'Keep exploring'}</h2>
    ${vm.more?.cards?.length
      ? programmeView({ cards: vm.more.cards, label: vm.more.title })
      : html`<div class="more__way">
          <a class="more__card" href="${url(university.href)}" style="--ph:${panelHue(university.name)}"><strong>${university.name}</strong><span>${country.label}</span></a>
          <a class="more__card" href="${url(country.href)}" style="--ph:${panelHue(country.label)}"><strong>${country.label}</strong><span>All its universities</span></a>
        </div>`}
  </div>
</section>
<section class="section section--pager" data-slot="pager">
  <div class="wrap">${pager({ prev: vm.pager?.prev || university, next: vm.pager?.next || country })}</div>
</section>`;

  return page({
    ...vm.page, body, template: 'programme',
    styles: ['tiles.css', 'cards.css', 'branch.css', 'degree.css'],
    scripts: ['programme-view.js', 'branch.js', 'tiles.js'],
  });
}
