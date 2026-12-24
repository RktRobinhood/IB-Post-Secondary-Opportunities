import { html, raw, plural } from '../lib/html.mjs';
import { page, url } from '../lib/layout.mjs';
import { crumbs, stats, topic, topicHasContent, pager, stamp } from '../lib/components.mjs';
import { nationalSourcesPanel } from '../lib/national-sources.mjs';
import { countryShortAnswer } from '../lib/summary.mjs';

/**
 * The country page: one template for every country, Denmark included.
 *
 * It answers one question, "What is it like to live, learn and apply there?"
 * (docs/DECISIONS.md). The country is split into one to five regions; a
 * student picks one and its universities appear underneath. Then how you
 * learn, how you apply, and one quiet link to the practical page, which holds
 * the dates, fees and everything else the record says.
 *
 * Without JavaScript the pictures are links down to the regions, and every
 * region is there to read. src/assets/js/country.js shows one at a time.
 *
 * Slots, in order; `learn` and `apply` are left out when there is nothing to say:
 *   regions, learn, apply, practical, pager
 *
 * @param {object} vm
 * @param {string} vm.name
 * @param {Array}  vm.crumbs   crumbs() trail, without Home
 * @param {Array}  vm.regions  [{ id, name, sentence, photo: { src, shows, credit } | null,
 *                               cards: [{ href, name, city, photo }], rest: [{ href, name }] }]
 * @param {Array}  [vm.learn]  [{ title, text }]
 * @param {object} [vm.apply]  { title, text, choices }
 * @param {object} [vm.practical] { href, label }
 * @param {object} [vm.pager]  { prev, next }
 * @param {object} vm.page     { title, description, path, section, scripts, styles }
 */
const COUNT = ['', '', 'Two', 'Three', 'Four', 'Five'];

/** A photograph's credit behind a small icon: open it by tap, click or keyboard. */
const credit = (photo) => photo?.credit
  ? html`<details class="snap__credit"><summary aria-label="Photo credit" title="${photo.credit.text}"><span aria-hidden="true">i</span></summary>
      <a href="${photo.credit.url}" rel="noopener nofollow">${photo.shows ? `${photo.shows}. ` : ''}${photo.credit.text}</a></details>`
  : '';

/** Drawn hills for a region with no stored photograph of the place: never a photo of somewhere else. */
const hills = html`<svg class="snap__drawn" viewBox="0 0 400 500" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
  <path class="hill-sky" d="M0 0h400v500H0z"/><circle class="hill-sun" cx="285" cy="150" r="44"/>
  <path class="hill-far" d="M0 270c70-60 130-60 200-10s130 40 200-20v260H0z"/>
  <path class="hill-mid" d="M0 340c90-50 150-10 220 10s120 10 180-30v180H0z"/>
  <path class="hill-near" d="M0 420c110-40 240-30 400 10v70H0z"/></svg>`;

const picture = (photo, { eager = false } = {}) => photo
  ? html`<img src="${url(photo.src)}" alt="" width="1600" height="1000" decoding="async"${raw(eager ? ' fetchpriority="high"' : '')}>`
  : hills;

/** Its key in the grades file: src/assets/js/country.js puts its light here. */
const keyOf = (u) => u.href.split('/').filter(Boolean).at(-1);

const university = (u) => html`<article class="uni" data-university="${keyOf(u)}">
    <div class="uni__photo">${u.photo
      ? html`<img src="${url(u.photo.src)}" alt="" width="600" height="400" loading="lazy" decoding="async">`
      : html`<span class="uni__blank" aria-hidden="true">${u.name.replace(/^(the|university of)\s+/i, '').charAt(0)}</span>`}</div>
    <h3 class="card__title"><a href="${url(u.href)}">${u.name}</a></h3>
    ${u.city ? html`<p class="uni__city">${u.city}</p>` : ''}
    ${credit(u.photo)}
  </article>`;

export function countryTemplate(vm) {
  const one = vm.regions.length === 1;
  const total = (r) => r.cards.length + r.rest.length;

  const top = one
    ? html`<div class="wrap wrap--wide">
        <div class="postcard" id="institutions">
          ${picture(vm.regions[0].photo, { eager: true })}
          <div class="postcard__text"><h1>${vm.name}</h1><p>${vm.regions[0].sentence}</p></div>
          ${credit(vm.regions[0].photo)}
        </div>
      </div>`
    : html`<div class="wrap wrap--wide">
        <h1 class="corner-title">${vm.name}</h1>
        <p class="corner-line">${COUNT[vm.regions.length]} corners. Which one feels like you?</p>
        <ul class="corners" id="institutions" role="list" aria-label="Regions">
          ${vm.regions.map((r, i) => html`<li class="corner${i ? '' : ' is-on'}">
            ${picture(r.photo, { eager: !i })}
            <a class="corner__pick" href="#${r.id}"><span class="corner__name">${r.name}</span><span class="corner__line" aria-hidden="true">${r.sentence}</span></a>
            ${credit(r.photo)}
          </li>`)}
        </ul>
        <p class="visually-hidden" role="status" data-corner-status></p>
      </div>`;

  const body = html`
<section class="country" data-slot="regions">
  <div class="wrap wrap--wide country__trail">${crumbs(vm.crumbs)}</div>
  ${top}
  <div class="wrap wrap--wide">
    <div data-lights-bar></div>
    <div class="fits" data-fits data-country-name="${vm.name}" role="status"></div>
    ${vm.regions.map((r, i) => html`<section class="region${i ? '' : ' is-on'}" id="${r.id}" data-region aria-labelledby="${r.id}-title">
      <h2 id="${r.id}-title">${r.name}: ${plural(total(r), 'university', 'universities')}</h2>
      ${one ? '' : html`<p class="region__line">${r.sentence}</p>`}
      <div class="unis">${r.cards.map(university)}</div>
      ${r.rest.length ? html`<div class="also"><h3>Also here</h3><ul role="list">${r.rest.map((u) => html`<li data-university="${keyOf(u)}"><a href="${url(u.href)}">${u.name}</a></li>`)}</ul></div>` : ''}
    </section>`)}
  </div>
</section>

${vm.learn?.length ? html`<section class="country-band" data-slot="learn">
  <div class="wrap wrap--wide">
    <h2 id="learn">How you learn here</h2>
    <div class="ways">${vm.learn.map((w) => html`<div><h3>${w.title}</h3><p>${w.text}</p></div>`)}</div>
  </div>
</section>` : ''}

${vm.apply ? html`<section class="country-apply" data-slot="apply">
  <div class="wrap wrap--wide country-apply__in${vm.apply.choices ? ' has-doors' : ''}">
    <div><p class="country-apply__eyebrow">How you apply</p><h2 id="apply">${vm.apply.title}</h2><p>${vm.apply.text}</p></div>
    ${vm.apply.choices ? html`<div class="choice-doors" aria-hidden="true">${raw('<i></i>'.repeat(vm.apply.choices))}</div>` : ''}
  </div>
</section>` : ''}

${vm.practical ? html`<section class="country-more" data-slot="practical">
  <div class="wrap wrap--wide"><a href="${url(vm.practical.href)}">${vm.practical.label}</a></div>
</section>` : ''}

${vm.pager?.prev || vm.pager?.next ? html`<section class="section section--pager" data-slot="pager"><div class="wrap">${pager(vm.pager)}</div></section>` : ''}`;

  return page({ ...vm.page, body, template: 'country' });
}

/**
 * The practical page behind the country page's one quiet link: every sourced
 * fact about dates, fees, housing, visas and the IB, as short answers with the
 * full text one tap down. A question the record cannot answer is left out.
 *
 * Slots, in order: stats, answers.
 */
export const TOPICS = [
  ['dates', 'Dates', 'apply'],
  ['apply', 'How to apply', 'apply'],
  ['ib', 'How your IB is read', 'apply'],
  ['subjects', 'How your subjects count', 'apply'],
  ['selection', 'How places are decided', 'apply'],
  ['money', 'Money', 'life'],
  ['living', 'Living there', 'life'],
  ['language', 'Language', 'life'],
  ['citizens', 'If you are a citizen', 'life'],
  ['system', 'Kinds of university', 'know'],
  ['why', 'Why it might suit you', 'know'],
  ['watch', 'What to watch for', 'know'],
  ['context', 'Good to know', 'know'],
  ['sources', 'Sources', 'end'],
];
const BANDS = { apply: 'Getting in', life: 'Money and life', know: 'Good to know' };

/** Does the record answer any question on the practical page, beyond its list of sources? */
export const hasPracticalAnswers = (topics) => TOPICS.some(([slot]) => slot !== 'sources' && topicHasContent(topics[slot]));

export function countryPracticalTemplate(vm) {
  const topics = TOPICS.filter(([slot]) => topicHasContent(vm.topics[slot])).map(([slot, title, band]) => ({
    ...vm.topics[slot],
    short: typeof vm.topics[slot].short === 'string' ? countryShortAnswer(vm.topics[slot].short) : vm.topics[slot].short,
    id: slot,
    band,
    title: slot === 'citizens' && vm.adjective ? `If you are ${vm.adjective}` : title,
  }));
  const bands = Object.keys(BANDS).filter((b) => topics.filter((t) => t.band === b).length > 1);
  const body = html`
<section class="section practical-head">
  <div class="wrap">
    ${crumbs(vm.crumbs)}
    <h1>${vm.title}</h1>
    ${vm.lede ? html`<p class="lede">${vm.lede}</p>` : ''}
    ${vm.counts ? html`<p>${vm.counts}</p>` : ''}
    ${vm.more ? html`<details class="topic__more"><summary>In full</summary><div class="topic__body"><p>${vm.more}</p></div></details>` : ''}
    ${stamp(vm.checked)}
  </div>
</section>
${vm.stats.length >= 2 ? html`<section class="section section--tinted section--tight" data-slot="stats"><div class="wrap">${stats(vm.stats.slice(0, 4))}</div></section>` : ''}
<section class="section" data-slot="answers">
  <div class="wrap layout-aside">
    <div class="prose">
      ${topics.map((t, i) => html`${bands.includes(t.band) && t.band !== topics[i - 1]?.band ? html`<h2 class="topic-band" id="band-${t.band}">${BANDS[t.band]}</h2>` : ''}${topic(t)}`)}
      ${vm.groups.map((g) => html`<details class="jgroup__more"><summary>How to apply: ${g.name}</summary>
        ${g.route ? html`<p>${g.routeHref ? html`<a href="${g.routeHref}" rel="noopener nofollow">${g.route}</a>` : g.route}</p>` : ''}${g.more || ''}</details>`)}
      ${vm.footnote || ''}
      ${nationalSourcesPanel(vm.nationalSources)}
    </div>
    <aside class="layout-aside__side stack">
      ${bands.length > 1 ? html`<nav aria-label="On this page"><p class="eyebrow eyebrow--plain">On this page</p>
        <ul class="side-links">${bands.map((b) => html`<li><a href="#band-${b}">${BANDS[b]}</a></li>`)}</ul></nav>` : ''}
      <nav aria-label="Go deeper"><p class="eyebrow eyebrow--plain">Go deeper</p>
        <ul class="side-links">${vm.deeper.map((l) => html`<li><a href="${url(l.href)}">${l.label}</a></li>`)}</ul></nav>
    </aside>
  </div>
</section>`;
  return page({ ...vm.page, body, template: 'country-practical' });
}
