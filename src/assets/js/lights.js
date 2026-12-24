/* The stoplight, on every page. Loaded everywhere, and does nothing until the
 * student has entered six subjects with grades ("My grades", grades-form.js).
 * Then it fetches the rules (assets/data/grades.json) and the engine, once.
 *
 * TO SHOW A LIGHT, put an empty element with the degree's address in the page:
 *
 *   <span data-light="gb-ucl/economics-bsc"></span>          a card, a list row
 *   <div data-light="gb-ucl/economics-bsc" data-light-full></div>   the degree page:
 *                                          the big light and every requirement
 *
 *   The key is the end of the degree's address: /universities/<gb-ucl>/<economics-bsc>/.
 *   Several keys with spaces between show the best light of a card that stands
 *   for several degrees. Without grades the element stays empty and takes no room.
 *   Elements added later are filled too.
 *
 * TO LET IT BE HIDDEN, mark what should go: `data-light-item` on the card or
 * row around the light. The page a degree has to itself never hides.
 *
 * `<div data-lights-bar></div>` becomes the filter ("Hide red lights").
 * `data-show-hidden` on a button shows everything again.
 * `data-open-grades` on a link or button opens the form; a link still works
 * without this file.
 *
 * A page with its own filter listens for one event, sent after every script on
 * the page has run and again on each change:
 *
 *   document.addEventListener('ibp:lights', ({ detail }) => …)
 *     { on, hiding,          are there lights; is anything hidden
 *       onlyGreen,           is yellow hidden too: "no green lights", never "nothing fits"
 *       hides(key),          is this degree hidden (an unknown key is yellow)
 *       university(key) }    { light, hidden, degrees }: its best light, whether
 *                            nothing in it is left, whether we list its degrees
 */
import { settings, setSettings } from './settings.js';
import { openSettings } from './settings-panel.js';
import { LIGHTS, beside, bindGradesForm, bindHideBoxes, cleanGrades, dot, fromOldChecker, gradesForm, hideBoxes, isComplete, pointsOf, profileOf, usual } from './grades-form.js';

const data = (name) => fetch(new URL(`../data/${name}.json`, import.meta.url)).then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status))));
const once = (load) => { let p = null; return () => (p ||= load().catch((error) => { p = null; throw error; })); };
const loadSubjects = once(() => data('ib-subjects'));
const loadRules = once(async () => {
  const [engine, rules, catalogue] = await Promise.all([import('./eligibility.js'), data('grades'), loadSubjects()]);
  const universities = new Map(Object.values(rules.places).flatMap((c) => Object.entries(c)));
  return { engine, rules: rules.rules, universities, index: engine.buildSubjectIndex(catalogue) };
});

export const myGrades = () => cleanGrades(settings().grades);
const save = (grades) => setSettings({ grades });

/* The subject checker kept its own profile until this one. It is carried over
   once, and only let go when it is safely here. */
const OLD = 'ibp-profile-v2';
try {
  const old = JSON.parse(localStorage.getItem(OLD));
  if (old?.subjects?.length && !settings().grades) save(fromOldChecker(old));
  if (old && (!old.subjects?.length || JSON.parse(localStorage.getItem('ibp-settings'))?.grades)) localStorage.removeItem(OLD);
} catch { /* storage refused: nothing to carry over */ }

/* --- One degree, one university ---------------------------------------------------- */

let grades = myGrades();
let site = null; // the loaded rules, once there are grades to hold them against
let seen = new Map();
const on = () => Boolean(site) && isComplete(grades);
const NONE = { light: 'u', why: 'unknown', rows: [] };
const RANK = { g: 0, u: 1, r: 2 };
const best = (list) => list.reduce((a, b) => (RANK[b.light] < RANK[a.light] ? b : a));

/** One degree's light, or null while there are none. */
export function lightOf(key) {
  if (!on()) return null;
  if (!seen.has(key)) {
    const [university, slug] = key.split('/');
    const entry = site.rules[site.universities.get(university)?.degrees[slug]];
    seen.set(key, entry ? site.engine.light(profileOf(grades), entry, site.index) : NONE);
  }
  return seen.get(key);
}
const hidden = (light) => on() && ((grades.hideRed && light === 'r') || (grades.hideYellow && light === 'u'));
export const hides = (key) => on() && hidden(lightOf(key).light);
export function university(key) {
  const u = site?.universities.get(key);
  if (!on()) return null;
  const list = Object.keys(u?.degrees || {}).map((slug) => lightOf(`${key}/${slug}`));
  if (!u || u.more) list.push(NONE);
  const { light } = best(list);
  return { light, hidden: list.every((l) => hidden(l.light)), degrees: Boolean(u) };
}

/* --- Drawing ------------------------------------------------------------------------ */

const esc = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const missing = (l) => l.rows.filter((r) => r.ok === false);
const youSay = (r) => `You: ${r.you}`;

const english = (l) => (l.also?.includes('english') ? 'You may need to prove your English too.' : '');

function short(l) {
  if (l.light !== 'r' && (l.why === 'guide' || beside(l))) {
    const line = [l.why === 'guide' ? usual(l.guide) : '', beside(l)].filter(Boolean).join(' ');
    return `${dot(l.light)}<span><span class="light__word">${l.why === 'guide' ? 'You meet the minimum' : 'Your grades meet the entry requirements'}</span><span class="light__gap">${esc(line)}</span></span>`;
  }
  const gaps = l.light === 'r' ? missing(l) : [];
  const first = gaps[0] ? `<span class="light__gap">${esc(gaps[0].needs)}. ${esc(youSay(gaps[0]))}${gaps.length > 1 ? `, and ${gaps.length - 1} more` : ''}</span>` : '';
  return `${dot(l.light)}<span><span class="light__word">${l.light === 'g' ? 'Your grades meet the entry requirements' : LIGHTS[l.light][1]}</span>${first}</span>`;
}

function explain(l) {
  if (l.light === 'g') return ['Your grades meet the entry requirements', [beside(l), english(l), 'This does not promise a place. The official page has everything else they look at.'].filter(Boolean).join(' ')];
  if (l.why === 'guide') return ['You meet the minimum', [`${usual(l.guide)} You: ${l.guide.you}.`, beside(l), english(l)].filter(Boolean).join(' ')];
  if (l.light === 'r') return ['Not yet', 'Here is what is missing.'];
  return ['Can’t tell yet', {
    ask: 'Ask the university whether your subject counts.',
    'other-way': 'You can meet this in another way too. See below.',
    floor: `Your grades are below what ${l.quota} asks for${l.way ? `. There is another way in, ${l.way.quota}: ${l.way.short}` : ''}.`,
  }[l.why] || 'We don’t have everything this university asks for. Look at the official page.'];
}
const ROW = { true: ['g', 'Met'], false: ['r', 'Not yet'], null: ['u', 'Can’t tell'] };
function full(l) {
  const [title, line] = explain(l);
  return `<div class="light-panel">${dot(l.light)}<div><p class="light-panel__title">${title}</p><p>${esc(line)}</p></div></div>
    ${l.rows.length ? `<ul class="light-rows">${l.rows.map((r) => `<li>${dot(ROW[r.ok][0])}<span><span class="visually-hidden">${ROW[r.ok][1]}: </span>${esc(r.needs)}${
      r.or && r.ok !== true ? `<span class="light-rows__or">Another way: ${esc(r.or)}</span>` : ''}</span><b>${esc(youSay(r))}</b></li>`).join('')}</ul>` : ''}
    <button type="button" class="settings__link" data-open-grades>Change my grades</button>`;
}

const drawn = new WeakMap();
function fill(el) {
  const keys = el.dataset.light.split(/\s+/).filter(Boolean);
  const l = on() && keys.length ? best(keys.map(lightOf)) : null;
  const wide = el.hasAttribute('data-light-full');
  const markup = l ? (wide ? full(l) : short(l)) : '';
  if ((drawn.get(el) || '') !== markup) { el.innerHTML = markup; drawn.set(el, markup); }
  el.classList.toggle('light', Boolean(l) && !wide);
  const item = wide ? null : el.closest('[data-light-item]');
  if (item) item.toggleAttribute('data-light-hidden', Boolean(l) && keys.every(hides));
}

const bars = new Map();
function fillBar(el) {
  if (!on()) { el.replaceChildren(); bars.delete(el); return; }
  if (!bars.has(el)) {
    el.innerHTML = `<div class="lights-bar"><p><b data-bar-points></b> <button type="button" class="settings__link" data-open-grades>Change my grades</button></p>${hideBoxes()}</div>`;
    bars.set(el, bindHideBoxes(el, (hide) => save({ ...myGrades(), ...hide })));
  }
  el.querySelector('[data-bar-points]').textContent = `My grades: ${pointsOf(grades)} points`;
  bars.get(el).set(grades);
}

function paint(root = document) {
  for (const el of root.querySelectorAll('[data-light]')) fill(el);
  for (const el of root.querySelectorAll('[data-lights-bar]')) fillBar(el);
}

let told = false;
async function update() {
  grades = myGrades();
  seen = new Map();
  if (isComplete(grades) && !site) {
    try { site = await loadRules(); } catch { return; /* offline: the page stays as it was */ }
    seen = new Map();
  }
  if (!on() && !told) return;
  told = true;
  paint();
  document.dispatchEvent(new CustomEvent('ibp:lights', { detail: { on: on(), hiding: on() && grades.hideRed, onlyGreen: on() && grades.hideYellow, hides, university } }));
}

/* --- The form in the settings dialog ------------------------------------------------- */

const GRADES_ONLY = 'data-grades-only';
let form = null;
async function addForm(dialog) {
  const { subjects } = await loadSubjects();
  if (form) return;
  form = document.createElement('form');
  form.className = 'grades';
  form.setAttribute('aria-labelledby', 'my-grades-title');
  form.innerHTML = gradesForm(subjects, { id: 'my-grades', buttons: '<button type="submit" class="btn btn--primary">Done</button>' });
  const bound = bindGradesForm(form, subjects, { value: myGrades(), onChange: save });
  document.addEventListener('ibp:settings', () => bound.set(myGrades()));
  form.addEventListener('submit', (e) => { e.preventDefault(); dialog.close(); });
  dialog.querySelector('[data-settings-more]').append(form);
  dialog.addEventListener('close', () => { dialog.removeAttribute(GRADES_ONLY); dialog.setAttribute('aria-labelledby', 'settings-title'); });
}

async function openGrades() {
  await openSettings();
  const dialog = document.querySelector('.settings-dialog');
  await addForm(dialog);
  dialog.setAttribute(GRADES_ONLY, '');
  dialog.setAttribute('aria-labelledby', 'my-grades-title');
  dialog.scrollTop = 0;
  dialog.querySelector('.grades [data-subject]')?.focus();
}

document.addEventListener('click', (e) => {
  if (e.target.closest('[data-show-hidden]')) { save({ ...myGrades(), hideRed: false, hideYellow: false }); return; }
  const opener = e.target.closest('[data-open-grades]');
  if (!opener || e.button || e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault();
  openGrades().catch(() => { if (opener.href) location.href = opener.href; });
});

/* The dialog is made when it is first opened; cards arrive as a list is paged. */
new MutationObserver((changes) => {
  for (const { addedNodes } of changes) for (const node of addedNodes) {
    if (node.nodeType !== 1) continue;
    if (node.matches('.settings-dialog')) addForm(node).catch(() => { /* offline: the settings still work */ });
    if (!on()) continue;
    if (node.matches('[data-light]')) fill(node);
    paint(node);
  }
}).observe(document.body, { childList: true, subtree: true });

document.addEventListener('ibp:settings', (e) => { if (e.detail.changed.includes('grades')) update(); });
/* After every script on the page has run, so none misses the event. */
if (document.readyState === 'complete') update();
else document.addEventListener('DOMContentLoaded', update, { once: true });
