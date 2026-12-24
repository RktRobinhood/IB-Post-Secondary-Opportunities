import { html } from './html.mjs';
import { url } from './layout.mjs';
import { backdropImg } from './components.mjs';
import { CARD_SIZES } from './programme-imagery.mjs';
import { photoCredit } from './photo-credit.mjs';
import { decidedIcons, decidedShown } from './decided-icons.mjs';
import { degreeFacts } from './degree-facts.mjs';
import { studyLocation } from './delivery.mjs';
import { displayName } from './schools.mjs';
import { intakeLanguageWarning } from './intake-language.mjs';
import { programmeSummary } from './summary.mjs';

/**
 * The degree card: the one card for a degree, on the home list, a university's
 * page and under "other degrees" (#399).
 *
 *   degreeCard(site, inst, country, group, { at, backdrop }) -> html
 *
 * It shows the photo with its small "i", the name, where it is, the hook, how
 * places are decided, and the light for the student's grades (lights.js).
 * `group` comes from schoolCards(): one degree, or the ways to take one, which
 * the degree's own page sets side by side. `at` is the line that says where:
 * the city on the university's own page, more away from it.
 *
 * Load `cards.css` and `tiles.css` on the page.
 */
export function degreeCard(site, inst, country, group, { at = null, backdrop = group.lead.backdrop } = {}) {
  const { lead, members } = group;
  const { decided, hook } = groupFacts(site, inst, country, group);
  const warning = [...new Set(members.map(intakeLanguageWarning).filter(Boolean))].join(', ');
  return html`<article class="degree-card">
    <div class="degree-card__photo">${backdrop ? backdropImg(backdrop, CARD_SIZES, 'degree-card__img') : ''}${photoCredit(backdrop?.credit)}</div>
    <h3 class="degree-card__title"><a href="${url(lead.href)}">${displayName(group.family?.name || lead.name)}</a></h3>
    <p class="degree-card__place">${at || placesOf(inst, members) || country.name}</p>
    ${warning ? html`<p class="degree-card__warning">${/^unconfirmed/.test(warning) ? `Teaching language ${warning}` : warning}</p>` : ''}
    ${hook ? html`<p class="degree-card__hook">${hook}</p>` : ''}
    ${decidedIcons(decided, { small: true }) || html`<p class="degree-card__ask">Ask the university how places are decided</p>`}
    <p class="degree-card__light" data-light="${members.map((m) => `${inst.key}/${m.slug}`).join(' ')}"></p>
  </article>`;
}

/** What the card says about a degree and the ways to take it, for the card and the search. */
export function groupFacts(site, inst, country, { lead, members }) {
  const all = members.map((m) => degreeFacts(site, inst, country, m));
  const own = all[members.indexOf(lead)] || all[0];
  return {
    hook: own.hook || programmeSummary(lead),
    decided: decidedShown([...new Set(all.flatMap((f) => f.decided || []))]),
    all,
  };
}

/** "Aarhus", "Aarhus or Herning", "4 campuses". */
export function placesOf(inst, members) {
  const places = [...new Set(members.map((m) => studyLocation(m, inst.city)?.replace(/^Hybrid · (.+)/, '$1, partly online').replace(/^Hybrid$/, [inst.city, 'partly online'].filter(Boolean).join(', '))).filter(Boolean))];
  return places.length > 2 ? `${places.length} campuses` : places.join(' or ') || inst.city || '';
}
