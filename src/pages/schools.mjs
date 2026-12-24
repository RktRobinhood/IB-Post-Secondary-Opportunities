import { html, md, plural, truncate, firstSentence } from '../lib/html.mjs';
import { page, url } from '../lib/layout.mjs';
import { universityTemplate, statementShort } from '../templates/university.mjs';
import { picture } from '../lib/data.mjs';
import { card, hero, crumbs, sectionHead, emptyState, requirementSummary } from '../lib/components.mjs';
import { institutionPicture } from './programme-facts.mjs';
import { englishProgrammeCounts, englishProgrammeCountText } from '../lib/intake-language.mjs';
import { hostOf, isHomepage, displayName, AFTER_DIPLOMA, isEnglishStudyOption } from '../lib/schools.mjs';
import { datesPanel, isBinding, nextDeadlineEvent, notPublished } from '../lib/school-dates.mjs';
import { feeGroup } from '../lib/fee-label.mjs';
import { deadlineOf } from '../lib/programme-deadline.mjs';
import { schoolCardGroups } from '../lib/families.mjs';
import { pathsBlock, programmeCard as structuredProgrammeCard } from '../lib/paths.mjs';
import { renderProgrammeCard } from '../lib/programme-card.mjs';
import { cataloguePanel } from '../lib/studyinfo.mjs';
import { deliveryModeOf, studyLocation } from '../lib/delivery.mjs';
import { intakeLanguageWarning } from '../lib/intake-language.mjs';
import { programmeSummary } from '../lib/summary.mjs';
import { programmeView } from '../lib/programme-view.mjs';
import { choosePhoto } from '../lib/programme-imagery.mjs';

/** Silence about selection is a gap, never evidence of open entry. */
function entryTag(members) {
  if (members.every((p) => (p.selection || []).includes('open') || p.restrictedAdmission === false)) return { label: 'Open entry', mod: 'ok' };
  if (members.some((p) => p.restrictedAdmission || p.places || (p.selection || []).some((s) => ['first-come', 'lottery'].includes(s)))) return { label: 'Limited places', mod: 'sand' };
  if (members.some((p) => (p.selection || []).some((s) => s !== 'open') || p.cutoff || p.selectionFactors?.length)) return { label: 'Selective', mod: 'brand' };
  return { label: 'Ask the university', mod: 'quiet' };
}

/**
 * A school page: one institution from a country profile (issue #43).
 *
 * The institution page in every country uses the same order: the place, then what you could study there, then when and what
 * it asks of you, then one targeted link on to the institution's own site.
 *
 * What is in the programme section depends only on the record's `scope`
 * (schemas/school.schema.json), never on the country:
 *   - listed: a card per English-taught degree, each linking to its page here
 *     (school-programme.mjs), which hands on to the programme's own page;
 *   - catalogue: every degree is taught in English, said in one line; then
 *     the few flagships the university's own pages present as its strengths
 *     (researched ones: `flagshipSource` on each), drawn by the same card
 *     and page as a listed degree; then the course search as the action
 *     ("Search all its degrees"), and its faculties, if recorded, one tap
 *     down;
 *   - none: nothing in English, said plainly;
 *   - no record yet: the profile's one-line answer, and the admissions page.
 *
 * Every sentence written here is under twelve words: it appears on hundreds
 * of pages, and the text-walls guard counts repeated sentences of twelve or
 * more as boilerplate.
 */

export const FIELD = {
  engineering: 'Engineering', computing: 'Computing', 'natural-sciences': 'Sciences', mathematics: 'Maths',
  business: 'Business', economics: 'Economics', 'social-sciences': 'Social sciences', law: 'Law',
  humanities: 'Humanities', languages: 'Languages', education: 'Education', health: 'Health',
  medicine: 'Medicine', veterinary: 'Veterinary', 'agriculture-environment': 'Environment',
  'design-architecture': 'Design', 'arts-music': 'Arts', sport: 'Sport', 'hospitality-tourism': 'Hospitality',
  interdisciplinary: 'Interdisciplinary', other: 'Other',
};
/** Field labels shared with the explorer filters. */
export const FIELD_CANON = {
  engineering: 'Engineering', computing: 'Computing and IT', 'natural-sciences': 'Natural sciences', mathematics: 'Mathematics',
  business: 'Business', economics: 'Economics', 'social-sciences': 'Social sciences', law: 'Law',
  humanities: 'Humanities', languages: 'Languages', education: 'Education', health: 'Health',
  medicine: 'Medicine', veterinary: 'Veterinary', 'agriculture-environment': 'Agriculture and environment',
  'design-architecture': 'Design and architecture', 'arts-music': 'Arts and music', sport: 'Sport',
  'hospitality-tourism': 'Hospitality and tourism', interdisciplinary: 'Interdisciplinary', other: 'Other',
};
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const shortDate = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
};

/** A profile's free-text answer, down to its first clause: "None", "Limited". */
const firstClause = (text, words = 12) =>
  truncate(
    String(text || '')
      .replace(/,?\s*(checked|as of|on)\s+\d{4}-\d{2}-\d{2}/gi, '')
      .split(/[.;:(]| — /)[0]
      .trim()
      .split(/\s+/)
      .slice(0, words)
      .join(' '),
    80
  );

/**
 * The "In English:" answer, whole or not at all. `firstClause` cut at twelve
 * words and at every full stop, so sixteen answers stopped mid-sentence ("…and
 * unusually.", "In English: BA.", "…BA in Game Design,."; #41). This keeps the
 * first clause entire — a full stop only ends it when a space or the end
 * follows and it is not an initial ("B.A."), and a bracket ("BA (Hons) in…")
 * never does — and drops the line rather than cut a clause longer than 30
 * words.
 */
const wholeAnswer = (text) => {
  const clause = String(text || '')
    .replace(/,?\s*(checked|as of|on)\s+\d{4}-\d{2}-\d{2}/gi, '')
    .split(/(?<!\b[A-Z])\.(?=\s|$)|[;:]|\s—\s/)[0]
    .trim()
    .replace(/[\s,.]+$/, '');
  return clause && clause.split(/\s+/).length <= 30 ? clause : null;
};

/**
 * A profile's answer for a fact tile, whole or not at all: its first clause
 * when that is six words or fewer ("All courses in English"), never a clause
 * cut short ("All courses in"). A longer answer is left to the page's text.
 */
const shortClause = (text) => {
  const clause = firstClause(text, 99);
  return clause && clause.split(/\s+/).length <= 6 ? clause : null;
};

/** The one page a student goes on to: the record's hand-off, else admissions. */
/* "Taught in English." under the label "In English" says nothing twice. */
const TAUTOLOGY = /^(all )?(taught|teaching) (entirely |fully )?in english\.?$/i;

function handoffOf(inst) {
  if (inst.school?.handoff) return inst.school.handoff;
  if (inst.admissionsUrl && !isHomepage(inst.admissionsUrl, inst.website)) {
    return { label: 'Its admissions page', url: inst.admissionsUrl };
  }
  return null;
}

/** The EU/EEA fee when every programme shares it, said once instead of per card. */
function sharedTuition(programmes) {
  const fees = new Set(programmes.map((p) => p.tuitionEuEea || null));
  return fees.size === 1 ? [...fees][0] : null;
}

/** A listed school's programmes in the order its page shows them; their own
    pages page through them in the same order. The ones a final-year student
    can apply to come first; a programme whose only round needs the Diploma
    in hand (`closesForDiplomaHolders`) waits after them. */
export const inCardOrder = (programmes) =>
  [...programmes].sort(
    (a, b) =>
      Number(Boolean(a.closesForDiplomaHolders)) - Number(Boolean(b.closesForDiplomaHolders)) ||
      a.field.localeCompare(b.field) ||
      a.name.localeCompare(b.name)
  );

/**
 * A listed school's cards, in card order: one per programme, or one per
 * family of paths — the same programme on several campuses, or as a double
 * degree or a longer version (issues #46 and #52; src/lib/families.mjs).
 */
export const schoolCards = (programmes) => schoolCardGroups(inCardOrder(programmes));

/** "3 years", "3½ years": a length as a path's fact. */
export const yearsText = (y) => `${String(y).replace(/\.5$/, '½')} ${Number(y) === 1 ? 'year' : 'years'}`;
const yrs = (y) => `${String(y).replace(/\.5$/, '½')} yrs`;

/** A credential without the programme name the card's title already says:
    "Bachelor in Architectural Studies" under "Architectural Studies" is "Bachelor". */
const credentialShort = (cred, title) => {
  const at = cred && title ? cred.toLowerCase().indexOf(title.toLowerCase()) : -1;
  if (at < 0) return cred;
  const rest = (cred.slice(0, at) + cred.slice(at + title.length))
    .replace(/\s+(in|of|en)\s*$/i, '').replace(/[\s,(]+$/, '').trim();
  /* "BSc (Economist in )", "Bachelor of (Honours)": a hole inside brackets
     reads as a fault, so the credential stays whole (round 7). */
  const broken = /\(\s*\)|\(\s*$|^\s*\)|\b(?:in|of|en)\s*\)|\b(?:of|in)\s*\(/i.test(rest) || (rest.match(/\(/g) || []).length !== (rest.match(/\)/g) || []).length;
  return broken ? cred : rest || cred;
};


/**
 * What differs between the paths of a family, fact by fact, for the card's
 * rows: only a fact whose value is not the same on every path, and not one
 * every path's own label already says ("Lahti" in "LUT + HEBUT double
 * degree, Lahti"). Each row is short: "60 places · €8,700 a semester".
 */
function pathRows(inst, members, chipOf) {
  const facts = [
    (p) => p.credential,
    (p) => yearsText(p.years),
    (p) => studyLocation(p, inst.city),
    (p) => placesText(p),
    (p) => chipOf(p),
    (p) => feeText(p),
  ].filter((f) => new Set(members.map((p) => f(p) ?? '')).size > 1)
    .filter((f) => !members.every((p) => f(p) && String(p.family.path).includes(f(p))));
  return members.map((p) => {
    // The record's own short line first (`cardLine`), then the facts that differ.
    const detail = [p.family.cardLine, ...facts.map((f) => f(p))].filter(Boolean);
    return { href: p.href, label: p.family.path, detail, full: detail };
  });
}

/**
 * Places as this reader meets them: the ones in their route where the record
 * splits them ("35 of 50 places in your route"), else all of them.
 */
export const placesText = (p) =>
  p.routePlaces && p.places ? `${p.routePlaces} of ${p.places} places in your route` : p.places ? plural(p.places, 'place') : null;

/**
 * A fee as a path's fact. A fee by the semester carries the path's number of
 * semesters beside it ("€8,700 a semester · 7 semesters"), because paths of
 * different lengths are not compared on the rate alone; no total is printed,
 * because whether every semester is charged is not recorded.
 */
export const feeText = (p) => {
  const fee = p.tuitionEuEea || null;
  if (!fee || !/\ba semester\b/i.test(fee) || !p.years) return fee;
  return `${fee} · ${Math.round(p.years * 2)} semesters`;
};

/** The sentences every path's `ib` line shares, in the lead's order: said once on the card. */
function sharedSentences(members) {
  const split = (t) => String(t || '').split(/(?<=[.!?])\s+(?=[A-Z])/).filter(Boolean);
  const [first, ...rest] = members.map((p) => split(p.ib));
  return (first || []).filter((sn) => rest.every((r) => r.includes(sn))).join(' ') || null;
}

/**
 * One programme card: a single programme's, or a family's (`group` from
 * schoolCards). A family card carries the family's name, its facts once
 * where every path shares them ("BSc (Tech) · 3 yrs · 2 campuses"), and a
 * short row per path linking to its page, with what differs about it.
 */
export function programmeCard(inst, group, { tuitionOnCard, headed, brief = false, at = null, statusOf = null, country = null, site = null, compactMeta = null }) {
  const g = group.members ? group : { family: null, members: [group], lead: group };
  const p = g.lead;
  const members = g.members;
  if (site && members.some((q) => q.entryRequirements || q.requirements?.length)) {
    const model = structuredProgrammeCard(site, g, { meta: [at || (headed ? null : FIELD[p.field]), country].filter(Boolean) });
    const past = model.tags?.find((tag) => tag.mod === 'sand');
    return renderProgrammeCard({ ...model, compactMeta, text: programmeSummary(p), req: brief ? false : html`${model.req}${past ? html`<p class="card__history">${past.label}</p>` : ''}`, tags: [entryTag(members)] });
  }
  const fam = g.family && members.length > 1;
  const same = (f) => new Set(members.map((q) => f(q) ?? '')).size === 1;
  const cities = [...new Set(members.map((q) => studyLocation(q, inst.city) || ''))];
  /* On its school's page a card names only a campus that is not the school's
     own city; away from it (the home page, with `country`) it always says where. */
  const where = cities.length > 1 ? (fam ? null : `${cities.filter(Boolean)[0]} +${cities.length - 1}`)
    : deliveryModeOf(p) ? studyLocation(p, inst.city)
    : country ? p.city || inst.city || null : p.city && p.city !== inst.city ? p.city : null;
  const years = same((q) => q.years)
    ? yrs(p.years)
    : `${String(Math.min(...members.map((q) => q.years))).replace(/\.5$/, '½')}–${yrs(Math.max(...members.map((q) => q.years)))}`;
  /* The same answer as the programme's own page ("Apply by 15 Apr", "Not
     open yet", "After your Diploma"), from programme-deadline.mjs when the
     caller has the site to ask; else only what the record's own `closes` says. */
  const chipOf = (q) =>
    statusOf ? statusOf(q) : q.closes ? (q.closesForDiplomaHolders ? AFTER_DIPLOMA : `Apply by ${shortDate(q.closes)}`) : null;
  const requirement = brief ? '' : fam ? sharedSentences(members) : p.ib || null;
  const structured = !brief && p.entryRequirements ? requirementSummary(p.entryRequirements) : null;
  return renderProgrammeCard({
    // Its own page on this site (school-programme.mjs), where the link to the
    // programme's page on the institution's site now lives. A family's card
    // opens its primary path; each row opens its own.
    href: p.href,
    /* Its own photograph (#54), when one was chosen for it: a family's card
       shows its lead path's, else the first path's that has one. */
    backdrop: p.backdrop || members.find((q) => q.backdrop)?.backdrop || null,
    // The name without the degree type the line under it already says.
    title: displayName(fam ? g.family.name : p.name),
    text: programmeSummary(p),
    // "BSc · 3 yrs · Vaasa": the degree type straight under the name.
    // `at`: the school, on a card that stands for another school's programme.
    // A family whose paths are different degrees (a single degree and a
    // dual one) leaves the credential to each path's row: joined with "or"
    // it read "BBA + Bachelor in or Bachelor in Economics + …".
    line: [same((q) => q.credential) ? credentialShort(p.credential, displayName(fam ? g.family.name : p.name)) : `${members.length} degree paths`, years, where].filter(Boolean).join(' · '),
    // School records currently carry their concise IB answer as prose. Put it
    // in the shared requirement slot rather than selecting a different card
    // layout; structured `needs` can deepen this adapter later.
    // A brief card (a sibling on a programme page) has no requirement slot.
    req: brief ? false : html`${structured || (requirement ? html`<div class="req" data-req><p class="req__ib">${firstSentence(requirement.replace(/^Requires\b/, 'Needs'), 22)}</p></div>` : '')}${p.cutoff ? html`<p class="card__history">${p.cutoff.intake || 'Previous intake'} cut-off: ${p.cutoff.value}${p.cutoff.url ? html` · <a href="${p.cutoff.url}">Source ↗</a>` : ''}</p>` : ''}`,
    paths: fam ? pathsBlock({ head: `${members.length} ${g.family?.axis === 'campus' && cities.length > 1 && !members.some((q) => ['online', 'hybrid'].includes(deliveryModeOf(q))) ? 'campuses' : 'paths'}`, rows: pathRows(inst, members, chipOf) }) : '',
    /* The card uses its single chip for admission, not for
       a deadline or a fee. Those facts remain in the adjacent dates panel,
       the section lede and the programme page. Only claim open entry when
       every path explicitly records it. */
    warning: [...new Set(members.map(intakeLanguageWarning).filter(Boolean))].join(' · ') || null,
    tags: [entryTag(members)],
    // At rest, the card says it opens a page.
    meta: [at || (headed ? null : FIELD[p.field]), country].filter(Boolean),
    compactMeta,
  });
}



/**
 * A school's programme cards, in card order: one per programme, or one per
 * family of paths (#52). Each carries its programme page's Apply-by answer.
 * A listed school's every degree and a catalogue school's flagships are
 * drawn here alike, so a flagship is a card like any other.
 */
function cardsOf(site, inst, c, { tuitionOnCard }) {
  const statusOf = (q) => deadlineOf(site, inst, c, q).chip;
  return schoolCards(inst.school.programmes).map((g) => ({
    field: FIELD[g.lead.field],
    html: programmeCard(inst, g, { tuitionOnCard, headed: false, statusOf, site }),
    headedHtml: programmeCard(inst, g, { tuitionOnCard, headed: true, statusOf, site }),
  }));
}

/**
 * A catalogue school's faculties, one tap down: each with its one line on
 * what it looks for, linking to its own admissions page (BRIEF.md,
 * "Catalogue schools").
 */
function facultyList(faculties = []) {
  if (!faculties.length) return '';
  return html`<details class="topic__more" data-faculties>
    <summary>${plural(faculties.length, 'faculty', 'faculties')}: what each looks for</summary>
    <ul class="plain-list">${faculties.map(
      (f) => html`<li><a href="${f.url}" rel="noopener nofollow">${f.name}</a>: ${f.line}</li>`
    )}</ul>
  </details>`;
}

// Respect explicit evidence that the institution does not teach every degree in English.
function catalogueEnglish(school) {
  const availability = school.languageOfInstruction?.englishTaughtUndergraduate;
  if (availability === 'many') return { glance: 'Many degrees', study: 'Many degrees are taught in English. Check the language of your degree.' };
  if (availability === 'some' || availability === 'few') return { glance: 'Some degrees', study: 'Some degrees are taught in English. Check the language of your degree.' };
  if (availability === 'unknown' || availability === 'none') return { glance: 'Check each degree', study: 'Check with the university which degrees are taught in English.' };
  return {
    glance: school.courses ? `All ${school.courses} degrees` : 'Every degree',
    study: school.courses ? `All ${school.courses} of its undergraduate degrees are taught in English.` : 'Every degree here is taught in English.',
  };
}

/** What you could study here, as the university template's `study` slot. */
function programmeSection(site, inst, c) {
  const school = inst.school;

  if (school?.scope === 'listed') {
    const fee = sharedTuition(school.programmes);
    const cards = cardsOf(site, inst, c, { tuitionOnCard: !fee });
    const lede = fee ? (fee === 'Free' ? 'Free for EU/EEA citizens.' : `${feeGroup(c)} tuition: ${fee}.`) : null;
    return {
      title: 'What you could study here', lede, cards,
      handoff: !cards.length && school.retiredProgrammes
        ? html`<p class="handoff__line">Applications for the recorded intake have closed. Ask the university about later rounds.</p>`
        : null,
    };
  }

  if (school?.scope === 'catalogue') {
    const english = catalogueEnglish(school).study;
    // Subject cards always reach the school's own listing; researched flagship
    // programme pages remain available below, without pretending to be the list.
    const subjects = school.faculties?.length ? school.faculties.map((f) => ({ name: f.name, url: school.handoff?.url, detailUrl: f.url, line: f.line }))
      : (inst.knownFor?.length ? inst.knownFor : inst.notableFields || []).map((name) => ({ name, url: school.handoff?.url }));
    const used = new Set(school.programmes.flatMap(p=>[p.backdrop?.src,p.backdrop?.identity]).filter(Boolean));
    const cards = subjects.filter((f) => f.url).map((f) => {
      const field = school.programmes.find(p=>f.name.toLowerCase().includes(p.field) || p.name.toLowerCase().includes(f.name.toLowerCase()))?.field || 'interdisciplinary';
      const backdrop = choosePhoto(null,field,used,site.photoPools,inst.key+f.name);
      return { field:f.name,html:card({href:f.url,external:true,title:f.name,summary:f.line,backdrop,req:false,line:'Undergraduate subject area',tags:[{label:'Ask the university',mod:'quiet'}],meta:[school.handoff.label],aside:f.detailUrl && f.detailUrl!==f.url ? {href:f.detailUrl,label:'Subject entry details'}:null,mod:'card--subject'}) };
    });
    const flagships = school.programmes.length ? cardsOf(site, inst, c, { tuitionOnCard: true }) : [];
    const search = school.handoff
      ? html`<p><a class="btn btn--quiet" href="${school.handoff.url}" rel="noopener nofollow" data-search-all>Search all its degrees<span aria-hidden="true"> ↗</span></a></p>`
      : '';
    return {
      title: 'What you could study here',
      lede: html`<span data-taught="english">${english}</span> Explore its subject areas:`,
      cards,
      handoff: html`${flagships.length ? html`<details class="topic__more"><summary>Featured degrees researched here</summary>${programmeView({ cards: flagships, label: 'Featured degrees' })}</details>` : ''}
        ${search}
        ${facultyList(school.faculties)}`,
    };
  }

  if (school?.scope === 'none') {
    return {
      title: school.language ? `Taught in ${school.language}` : 'Taught in the local language',
      handoff: html`<p class="handoff__line">${school.ib?.text || "No English-taught bachelor's recorded here for this intake."}</p>`,
    };
  }

  // Not researched yet: the profile's one-line answer, honestly labelled,
  // and the way to the school's own list.
  const answer = inst.englishBachelors;
  // A targeted page only, never a homepage (test-school-pages).
  const own = inst.admissionsUrl && !isHomepage(inst.admissionsUrl, inst.website) ? inst.admissionsUrl : null;
  /* With no list and no page to hand off to, the column shows the other
     places in the country rather than standing empty. */
  /* With no list and no page to hand off to, the school's own answers lead;
     the other places in its country are in the rail (round 8). */
  if (!own) return { title: 'What you could study here' };
  return {
    title: 'What you could study here',
    handoff: own
      ? html`${answer && !TAUTOLOGY.test(answer) ? html`<p class="handoff__line">In English: ${answer}.</p>` : ''}
          <p><a class="btn btn--primary" href="${own}" rel="noopener nofollow">Its degrees on ${hostOf(own)}<span aria-hidden="true"> ↗</span></a></p>`
      : null,
  };
}

export function schoolPage(site, inst, c, { prev, next }) {
  const school = inst.school;
  const pic = institutionPicture(site, { ...inst, id: inst.id || inst.key });
  const go = handoffOf(inst);
  const statement = inst.ibRecognitionStatement;
  const opp = site.graph?.opportunities?.get(school?.programmes?.[0]?.opportunityId);
  const route = site.graph?.applicationRoutes?.get(opp?.applicationRoutes?.[0]);
  const system = site.graph?.applicationSystems?.get(route?.applicationSystem);
  const apply = school?.apply || (route?.portalUrl ? { url: route.portalUrl, via: system?.name || 'Application portal' } : null);
  const ask = [inst.admissionsUrl, go?.url, inst.ibPageUrl, statement?.url, ...(school?.sources || []).map((s) => s.url)]
    .find((href) => href && !isHomepage(href, inst.website)) || `${c.href}#institutions`;
  const gap = html`<a href="${ask}" rel="noopener nofollow">Ask the university<span aria-hidden="true"> ↗</span></a>`;
  const lede = firstSentence(school?.summary || inst.about || inst.note, 32);
  const ibNotes = school?.ibNotes || inst.ibNotes || [];
  const qualificationQuestions = (school?.programmes || []).flatMap((p) => (p.requirements || [])
    .filter((r) => r.mandatory !== false && r.kind === 'prior-education' && r.openQuestion)
    .map((r) => ({ text: r.openQuestion, programme: p.name, href: p.href })));
  /* The shared institution dates panel (src/lib/school-dates.mjs):
     its own dates and its country's route, first on a phone and beside the
     degrees on a wide screen. */
  /* A school that runs its own selection (`ownDeadline`) is not bound by
     the route's general closing date, so its panel does not lead with it. */
  const dates = datesPanel(site, { ...inst, id: inst.key, destination: c.code }, {
    countryName: c.articleName || c.name,
    keep: school?.ownDeadline ? (e) => e.schoolOwn || !isBinding(e) : null,
    whenNone: notPublished(go),
  });

  const inEnglish =
    school?.scope === 'listed'
      ? school.programmes.length ? englishProgrammeCountText(englishProgrammeCounts(site.graph, school.programmes), 'degree') : null
      : school?.scope === 'catalogue'
      ? catalogueEnglish(school).glance
      : school?.scope === 'none'
      ? 'No English-taught degrees recorded'
      : TAUTOLOGY.test(String(inst.englishBachelors || '').trim())
      ? 'All teaching'
      : shortClause(inst.englishBachelors);

  const feeGroups = new Map();
  for (const p of school?.programmes || []) {
    const facts = [p.tuitionEuEea ? `${feeGroup(c)}: ${p.tuitionEuEea}` : null, p.tuitionNonEu ? `Non-EU/EEA: ${p.tuitionNonEu}` : null].filter(Boolean).join(' · ');
    if (!facts) continue;
    if (!feeGroups.has(facts)) feeGroups.set(facts, []);
    feeGroups.get(facts).push(p);
  }
  const nonEu = school?.tuitionNonEu || inst.tuitionNonEu;
  const money = /\b(tuition|fees?|costs?|scholarships?|funding|rent|budget)\b/i;
  const feeNotes = [...(school?.notes || []), inst.note || ''].flatMap((note) => note.split(/(?<=[.!?])\s+(?=[A-Z])/)).filter((note) => money.test(note));
  const tuition = feeGroups.size || nonEu || feeNotes.length ? {
    short: nonEu ? `Non-EU/EEA tuition: ${nonEu}` : [...feeGroups.keys()][0] || feeNotes[0],
    body: html`<ul>${[...feeGroups].map(([facts, programmes]) => html`<li>${facts}<ul>${programmes.map((p) => html`<li><a href="${url(p.href)}">${displayName(p.name)}</a></li>`)}</ul></li>`)}</ul>${feeNotes.length ? html`<ul>${feeNotes.map((note) => html`<li>${note}</li>`)}</ul>` : ''}<p>Check the fee for your citizenship and intake: ${gap}.</p>`,
    more: 'Fees by degree',
  } : null;

  const ibLink = (u, label) => html`<p><a href="${u}" rel="noopener nofollow">${label}<span aria-hidden="true"> ↗</span></a></p>`;
  const notes = school?.notes?.length ? school.notes : [];
  const links = [
    inst.admissionsUrl && inst.admissionsUrl !== go?.url && !isHomepage(inst.admissionsUrl, inst.website)
      ? { href: inst.admissionsUrl, label: 'Admissions' }
      : null,
    inst.ibPageUrl && !isHomepage(inst.ibPageUrl, inst.website) ? { href: inst.ibPageUrl, label: 'Its IB page' } : null,
  ].filter(Boolean);

  const nextEvent = nextDeadlineEvent(site, { ...inst, id: inst.key, destination: c.code }, {
    keep: school?.ownDeadline ? (e) => e.schoolOwn || !isBinding(e) : null,
  });
  const earlyPhase = nextEvent?.kind === 'early' && nextEvent.consequence === 'priority' ? nextEvent.short : null;
  const nextNote = earlyPhase
    ? [earlyPhase, nextEvent.provisional ? 'Provisional' : null].filter(Boolean).join(' · ')
    : nextEvent?.provisional ? 'Date not yet confirmed' : null;
  /* One school record as the university template's view model. */
  return universityTemplate({
    ask,
    hero: {
      eyebrow: [inst.city, c.name, inst.type].filter(Boolean).join(' · '),
      title: inst.name,
      lede,
      // Some Commons authors wrote a paragraph where their name goes; the line
      // under the photo keeps the name, and /credits/ keeps the rest.
      // Its own share image, hot-linked, where no approved photograph is ours (photo pass, Oct 2026).
      image: pic
        ? { ...pic, focal: '50% 45%' }
        : null,
      slides: pic ? universitySlides(site, inst) : [],
      variant: pic ? undefined : 'plain',
    },
    glance: [
      { key: 'degrees', label: 'Degrees in English', value: inEnglish || gap },
      { key: 'city', label: 'City', value: inst.city || gap },
      // "Studyinfo.fi", not "Studyinfo.fi (national joint application)".
      { key: 'apply', label: 'How to apply', value: apply ? html`<a href="${apply.url}" rel="noopener nofollow">${apply.via.split(' (')[0]}</a>` : gap },
      { key: 'deadline', label: 'Next deadline',
        value: nextEvent ? html`<a href="#dates"><time datetime="${nextEvent.due}">${new Date(nextEvent.due).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })}</time></a>` : gap,
        note: nextNote },
    ],
    crumbs: [{ href: `${c.href}#institutions`, label: c.name }, { label: inst.shortName || inst.name }],
    dates,
    study: programmeSection(site, inst, c),
    catalogue: cataloguePanel(site.externalCatalogues?.studyinfo, inst.key),
    topics: {
      costs: tuition,
      applying: apply ? { short: html`<p>Apply through <a href="${apply.url}" rel="noopener nofollow">${apply.via}</a>.</p>`, body: apply.note ? md(apply.note) : null } : null,
      ib: (school?.ib && school.scope !== 'none') || statement || ibNotes.length || qualificationQuestions.length
        ? {
            short: (school?.scope !== 'none' && school?.ib?.text) || (ibNotes.length ? firstSentence(ibNotes[0], 30) : null) || cutoffRange(school?.programmes || []) || statementShort(statement) || 'Confirm how your IB qualification is assessed.',
            body: html`${ibNotes.length ? html`<ul>${ibNotes.map((n) => html`<li>${n}</li>`)}</ul>` : ''}
              ${!ibNotes.length && !statement ? html`<ul>${qualificationQuestions.map((q) => html`<li><a href="${url(q.href)}">${q.programme}</a>: ${q.text}</li>`)}</ul>` : ''}
              ${school?.ib ? ibLink(school.ib.url, school.scope === 'none' ? 'Its language rules' : 'Where it says so') : ''}
              ${statement?.diplomaPolicy ? html`<blockquote><p>${statement.diplomaPolicy}</p></blockquote>` : ''}
              ${statement ? ibLink(statement.url, 'Its IB recognition statement') : ''}`,
            more: 'Where it says so',
          }
        : null,
      admissions: school?.quotaNotes || inst.quotaNotes ? { short: firstSentence(school?.quotaNotes || inst.quotaNotes, 30), body: md(school?.quotaNotes || inst.quotaNotes), more: 'In full' } : null,
      notes: notes.length
        ? {
            short: firstSentence(notes[0], 30),
            body: notes.length > 1 || firstSentence(notes[0], 30) !== notes[0] ? html`<ul>${notes.map((n) => html`<li>${n}</li>`)}</ul>` : '',
            more: `All ${plural(notes.length, 'note')}`,
          }
        // A profile note that says more than the hero already does.
        : inst.note && firstSentence(inst.note, 60) !== lede && inst.note.trim() !== lede
          ? {
              short: firstSentence(inst.note, 30),
              body: firstSentence(inst.note, 30) !== inst.note.trim() ? html`<p>${inst.note}</p>` : '',
              more: 'In full',
            }
          : null,
      // Its IB recognition statement is a source like any other.
      sources: school?.sources?.length ? school.sources : statement ? [{ title: `${inst.name}: IB recognition statement`, url: statement.url }] : [],
    },
    rail: {
      checked: school?.retrieved || c.dataAsOf,
      carryForward: school?.carryForward,
      // Where nothing is taught in English the next step is another school here.
      action: !go && !school
        ? { href: c.href, label: `Universities in ${c.name}` }
        : school?.scope === 'none' || !go
        ? { href: `${c.href}#institutions`, label: `Other schools in ${c.name}` }
        : { href: go.url, label: 'The official page ↗', note: go.label },
      links: [
        ...(school?.scope === 'none' && go ? [{ href: go.url, label: go.label }] : []),
        ...links,
        ...(statement ? [{ href: statement.url, label: 'Its IB statement' }] : []),
      ],
      rows: [
        { label: 'Students', value: inst.students ? inst.students.toLocaleString('en-GB') : null },
        { label: 'Founded', value: inst.founded ? String(inst.founded) : null },
        { label: 'Campuses', value: (school?.campuses || inst.campuses || []).join(', ') || null },
        { label: 'IB results code', value: school?.ibisCode || inst.ibisCode || inst.codes?.ibResultsService },
        { label: 'Tuition, non-EU', value: school?.tuitionNonEu || inst.tuitionNonEu || null },
      ],
      knownFor: inst.knownFor?.length ? inst.knownFor : inst.notableFields || [],
      also: school?.programmes?.length
        ? null
        : { title: `Also in ${c.name}`, links: (c.institutions || []).filter((o) => o.key !== inst.key && o.href && isEnglishStudyOption(o) && o.href !== next?.href && o.href !== prev?.href).slice(0, 5).map((o) => ({ href: o.href, label: o.name })) },
    },
    pager: { prev, next },
    page: {
      title: inst.name,
      description: truncate(
        school?.summary || `${inst.name} in ${c.name}: English-taught degrees and what it asks of IB students.`,
        155
      ),
      path: inst.href,
      section: '/countries/',
    },
  });
}

function universitySlides(site, inst, max = 4) {
  const own = institutionPicture(site, inst);
  const out = [];

  // Further photographs of the institution itself, where they were collected:
  // a different building, a different season, the same place from the other
  // side. These come first because they are of the university, not of one
  // department's marketing.
  const key = (inst.id || inst.key).replace(/^[a-z]{2}-/, '');
  for (const g of site.images?.[key]?.gallery || site.images?.[inst.id || inst.key]?.gallery || []) {
    if (out.length >= max) break;
    if (g.src === own?.src || out.some(s=>s.rawSrc===g.src)) continue;
    out.push({
      rawSrc: g.src,
      src: url(g.src),
      caption: g.caption || g.description || inst.shortName || inst.name,
      credit: { text: `${g.author || 'Unknown'} · ${g.licence || 'Wikimedia Commons'}`, url: g.page },
    });
  }

  return out.map(({ rawSrc, ...slide }) => slide);
}


export function universitiesIndex(site) {
  const catalogue = site.institutionCatalogue;
  const destinations = catalogue.byDestination.map((d) => ({
    ...d, institutions: d.institutions.filter((i) => isEnglishStudyOption(i) || i.school?.publicPage),
  })).filter((d) => d.institutions.length);
  const scope = destinations.length === catalogue.byDestination.length
    ? catalogue.scope
    : { label: plural(destinations.length, 'destination') };

  const body = html`
${hero({
  variant: 'plain',
  eyebrow: scope.label,
  title: 'Where you can study',
  lede: `Every institution in ${scope.label} with degrees taught in English — and the ones without, so you know.`,
})}
<section class="section">
  <div class="wrap">
    ${crumbs([{ label: 'Institutions' }])}
    ${destinations.length
      ? destinations.map(
          (d) => html`
          <details class="topic__more"><summary>${d.name} · ${plural(d.institutions.length, 'institution')}</summary><div class="topic__body">
          ${sectionHead({
            eyebrow: plural(d.institutions.length, 'institution'),
            title: `In ${d.sentenceName}`,
            lede: `${englishProgrammeCountText({ confirmed: d.programmes, pending: d.pendingProgrammes || 0 })} on this site.`,
          })}
          <div class="grid grid--3 grid--spaced">
            ${d.institutions
              .slice()
              .sort((a, b) => b.programmes.length - a.programmes.length || a.name.localeCompare(b.name))
              .map((i) => {
                const p = institutionPicture(site, i);
                return card({
                  href: i.href,
                  title: i.shortName && !i.name.startsWith(i.shortName) ? `${i.shortName} — ${i.name}` : i.name,
                  text: firstSentence(i.about, 32),
                  image: p ? { src: p.src, alt: p.alt } : null,
                  placeholder: i.shortName || i.name,
                  meta: [i.city, englishProgrammeCountText(englishProgrammeCounts(site.graph, i.programmes))],
                });
              })}
          </div></div></details>`
        )
      : emptyState('Institution data has not been built yet.')}
  </div>
</section>`;

  return page({
    title: `Institutions in ${scope.label}`,
    description: `Universities, university colleges and academies in ${scope.label} with English-taught undergraduate programmes.`,
    path: '/universities/',
    // No section. This page spans Destinations, and highlighting one of them in
    // the navigation is the same claim the old heading made.
    body,
  });
}


function cutoffRange(programmes) {
  const pts = (programmes || []).map((p) => Number(p.cutoff?.ibPoints)).filter((n) => Number.isFinite(n) && n > 0);
  if (pts.length < 2) return null;
  const lo = Math.min(...pts);
  const hi = Math.max(...pts);
  return lo === hi ? `Last year's cut-off: ${lo} IB points.` : `Last year's cut-offs: ${lo}–${hi} IB points, by degree.`;
}
