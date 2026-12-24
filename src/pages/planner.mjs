import { html, raw, toString } from '../lib/html.mjs';
import { page, url } from '../lib/layout.mjs';
import { hero, note } from '../lib/components.mjs';
import { forBrowser, serialisePolicy } from '../lib/evidence-policy.mjs';
import { backdropData } from './explorer.mjs';
import { srcsetOf } from '../lib/programme-imagery.mjs';
import { studyLocation } from '../lib/delivery.mjs';
import { programmeControls } from '../lib/programme-view.mjs';
import { FIELD_CANON } from './schools.mjs';
import { subjectChoices } from '../lib/grade-data.mjs';
import { gradesForm } from '../assets/js/grades-form.js';

/* "My grades" on a page of its own, with the subject checker's reasons under it. */

export function planner(site) {
  const subjects = subjectChoices(site);

  // The engine runs in the browser against the same canonical records the build
  // uses, so a result shown to a student is never a second implementation.
  const opportunities = [...(site.graph?.opportunities?.values() || [])].map((o) => {
    const prog = site.graph.programmes.get(o.programme) || {};
    const inst = site.graph.institutions.get(o.institution) || {};
    const place = site.graph.places.get(o.place);
    return {
      id: o.id,
      destination: o.destination,
      // Whose own additions to a Recognition Scheme apply (ibEquivalences).
      institution: o.institution,
      intake: o.intake,
      language: o.language,
      deliveryMode: o.deliveryMode || null,
      meta: o.meta,
      evidence: o.evidence || [],
      requirements: o.requirements || [],
      admission: o.admission || {},
      officialRequirementsText: o.officialRequirementsText || [],
      display: {
        name: prog.name || o.id,
        href: prog.href,
        institution: inst.shortName || inst.name || '',
        institutionHref: `/universities/${inst.id}/`,
        campus: studyLocation({ deliveryMode: o.deliveryMode, campus: place?.name }) || '',
        field: FIELD_CANON[prog.field?.primary] || 'Other',
        degree: prog.credential?.title || '',
        official: prog.links?.official || null,
        backdrop: backdropData(site.backdropFor?.(o.programme)),
      },
    };
  });

  /* The Recognition Schemes the catalogue on this page actually needs. A
     requirement written in IB terms consults none of them; one written on a
     local scale names that scale and is translated through the scheme that
     defines it. Where the whole catalogue sits behind a single scheme, its
     grade tables also drive the "your total converts to" panel — with two, that
     panel is asking about a jurisdiction nobody named and is left empty rather
     than guessing one. */
  const destinations = new Set(opportunities.map((o) => o.destination).filter(Boolean));
  /* Institutions that publish their own additions to a scheme, carrying only
     those additions: the engine reads them for their own Opportunities. */
  const institutions = [...(site.graph?.institutions?.values() || [])]
    .filter((i) => (i.ibEquivalences || []).length || (i.admissionRoutes || []).length || i.levelRaise)
    .map((i) => ({ id: i.id, name: i.name, shortName: i.shortName, ibEquivalences: i.ibEquivalences, admissionRoutes: i.admissionRoutes, levelRaise: i.levelRaise }));
  /* What the "eligible, but only through another route" outcome is called:
     the route's own name where every institution names the same one ("Quota
     2 only"), so the filter chip and the count line say one thing (round 4:
     "Another route only" beside "15 quota 2 only"). */
  const routeNames = [...new Set(institutions.flatMap((i) => (i.admissionRoutes || []).map((r) => r.quota)).filter(Boolean))];
  const otherRouteLabel = routeNames.length === 1 ? `${routeNames[0]} only` : 'Another route only';
  const schemes = (site.recognitionSchemes || []).filter((s) => destinations.has(s.destination));
  const soleScheme = schemes.length === 1 ? schemes[0] : null;
  /* What to call the levels the panel fills in. "Your Danish levels" is right
     while one Scheme covers the page and meaningless the moment two do. */
  const schemeAdjective = soleScheme
    ? site.destinations.find((d) => d.code === soleScheme.destination)?.adjective || null
    : null;

  /* Each record ships with its level already decided, and the policy ships
     beside it. The browser used to classify these itself — a second
     implementation of the precedence, in a second language, that could drift
     from the server's without anything failing. It also had to ask "is this
     past its review date", which depends on today's date: a page sitting in a
     student's browser for a week would have answered that with the day they
     opened it, and quietly disagreed with the server-rendered claim beside it. */
  const evidenceIndex = Object.fromEntries(
    [...(site.graph?.evidence?.values() || [])].map((e) => [e.id, forBrowser(e)])
  );
  const evidencePolicy = serialisePolicy();

  const body = html`
${hero({
  variant: 'plain',
  eyebrow: 'Tool',
  title: 'My grades',
  // The conversion step is not universal and this sentence used to say it was.
  // A requirement written in IB terms consults no Recognition Scheme at all,
  // which is most of the world and now most of this catalogue — so the sentence
  // names a Scheme only where one Scheme covers everything on the page, and
  // names the Destinations the catalogue actually holds either way.
  lede: `Enter your six subjects once and the whole site follows them: every country and every degree. Below, see which of the ${site.opportunityScope.label} degrees they open, and why${
      soleScheme ? ` — converted using ${soleScheme.label}` : ''
    }.`,
})}

<section class="section">
  <div class="wrap wrap--wide">
    <div class="layout-aside layout-aside--left">
      <aside class="layout-aside__side">
        <form class="grades" id="picker" aria-label="My grades">${raw(gradesForm(subjects, {
          id: 'picker', title: 'Your six subjects',
          extra: toString(html`<label class="grades__status">Your fee status <select id="p-group" autocomplete="off">
              ${(site.applicantGroups || []).map((g) => html`<option value="${g.id}">${g.label}</option>`)}
              <option value="none">Prefer not to say</option>
            </select></label>`),
        }))}</form>
        <div class="converted" id="p-converted" role="status" aria-live="polite">
          Your ${schemeAdjective ? `${schemeAdjective} levels` : 'converted subject levels'} will appear here.
        </div>
      </aside>

      <div>
        <p class="result-count" id="p-count" role="status" aria-live="polite">
          Choose at least two subjects to see where you stand.
        </p>
        <div class="chips" style="margin-bottom:var(--s5)">
          <button type="button" class="chip" data-show="meets" aria-pressed="true">Meets requirements</button>
          <button type="button" class="chip" data-show="other-route-only" aria-pressed="true">${otherRouteLabel}</button>
          <button type="button" class="chip" data-show="possible-with-action" aria-pressed="true">Possible with action</button>
          <button type="button" class="chip" data-show="needs-review" aria-pressed="true">Needs review</button>
          <button type="button" class="chip" data-show="does-not-currently-meet" aria-pressed="false">Does not currently meet</button>
        </div>
        ${/* What the badges mean, and what no badge can say, one tap under the
             count: on a phone they used to sit below every result, about
             26,000 px down (round 5). */ ''}
        <details class="acc" id="p-meaning" style="margin-bottom:var(--s4)">
          <summary style="font-family:var(--sans);font-size:.9375rem;padding:.35rem 1.6rem .35rem 0">What these results mean, and what they cannot tell you</summary>
          ${note(
            `- **Meets published requirements**: every recorded rule is met — shown as **${otherRouteLabel}** where you are below the floor for the main route, so only that route is open.
- **Possible with action**: every gap has a named step you can finish for this intake — one test, or supplementary courses no more than the university allows after your results, and at most two (our limit).
- **Does not currently meet**: a gap with no recorded step, or steps that do not fit this intake.
- **Needs review**: missing or unverified data, a permission nobody has recorded, or a rule a person must judge.`,
            { title: 'What the four outcomes mean' }
          )}
          ${note(
            `This checks published requirements. It does not predict whether you will be offered a place — for
            programmes with restricted admission, meeting the requirements is where the competition starts, not
            where it ends. Past cut-offs are shown as context and are never used as a rule.`,
            { kind: 'warn', title: 'What this cannot tell you' }
          )}
        </details>
        <details class="acc" id="p-how" hidden style="margin-bottom:var(--s5)"></details>
        <div class="programme-browser" data-programme-browser data-programme-dynamic data-view="cards">
          ${programmeControls({ subjects: opportunities.map((o) => o.display.field), subjectSelect: '#p-field', label: 'Subject checker results' })}
          <select id="p-field" aria-label="Result subject area" hidden><option value="">All subjects</option>${[...new Set(opportunities.map(o => o.display.field))].sort().map(field => html`<option value="${field}">${field}</option>`)}</select>
          <p class="programme-browser__count" data-programme-count aria-live="polite" hidden></p>
          <ul class="prog-list programme-browser__items" id="p-results" data-programme-items></ul>
          <nav class="chips" id="p-pager" aria-label="Result pages" hidden>
            <button class="btn btn--quiet" type="button" id="p-prev">Previous</button>
            <span id="p-page" role="status" aria-live="polite"></span>
            <button class="btn btn--quiet" type="button" id="p-next">Next</button>
          </nav>
        </div>
        <noscript>
          <p class="state state--empty">The subject checker needs JavaScript, because it runs entirely in your
          browser — that is also why nothing you type is sent anywhere. Without it, every programme and its
          exact entry requirements are still listed under
          <a href="${url('/#discover')}">Find a degree</a>, and the conversion tables are on the
          <a href="${url('/denmark/ib-conversion/')}">conversion page</a>.</p>
        </noscript>

      </div>
    </div>
  </div>
</section>

<script type="application/json" id="planner-subjects">${raw(JSON.stringify({ subjects, schemes, institutions, diplomaMinimumPoints: site.ibDiplomaMinimumPoints ?? null }))}</script>
<script type="application/json" id="planner-photo-pools">${raw(JSON.stringify(Object.fromEntries(Object.entries(site.photoPools || {}).map(([field, photos]) => [FIELD_CANON[field] || field, photos.map(photo => ({ ...photo, src: url(photo.src), srcset: srcsetOf(photo, url), sizes: '100vw' }))]))))}</script>
<script type="application/json" id="planner-opportunities">${raw(JSON.stringify(opportunities))}</script>
<script type="application/json" id="planner-evidence">${raw(JSON.stringify(evidenceIndex))}</script>
<script type="application/json" id="planner-groups">${raw(JSON.stringify(site.applicantGroups || []))}</script>
<script type="application/json" id="planner-evidence-policy">${raw(JSON.stringify(evidencePolicy))}</script>
<script type="application/json" id="planner-conversion">${raw(
    JSON.stringify({
      average: soleScheme?.gradeConversion?.average?.table || [],
      single: soleScheme?.gradeConversion?.single?.table || [],
      /* What to call the local scale in browser-written sentences. Null when
         the page spans more than one Scheme; the script then says "local". */
      adjective: schemeAdjective,
    })
  )}</script>`;

  return page({
    title: 'My grades',
    description: `Enter your IB subjects, levels and grades to see which English-taught degrees in ${site.opportunityScope.label} you meet the published requirements for — with the reasoning for every rule.`,
    path: '/planner/',
    section: '/planner/',
    body,
    scripts: ['planner.js', 'programme-view.js'],
  });
}
