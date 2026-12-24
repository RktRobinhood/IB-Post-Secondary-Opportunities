/* "My grades": what is kept, and the one form that asks for it. The checker
 * page draws the form at build time, the settings dialog draws it in the
 * browser. Nothing here touches storage: lights.js and planner.js save.
 *
 * What settings().grades holds:
 *
 *   { subjects: [{ subject, level, grade }],  up to six; grade null until chosen
 *     core,                                   0 to 3, from TOK and the EE
 *     award,                                  'diploma' | 'course-results'
 *     group,                                  the checker's fee status, or ''
 *     hideRed, hideYellow }                   which lights are hidden
 */

export const EMPTY = { subjects: [], core: 0, award: 'diploma', group: '', hideRed: false, hideYellow: false };
const SLOTS = 6;

/** Whatever was stored, as a shape the rest can trust. */
export function cleanGrades(saved) {
  const g = saved && typeof saved === 'object' ? saved : {};
  return {
    subjects: (Array.isArray(g.subjects) ? g.subjects : []).filter((x) => x && typeof x.subject === 'string' && x.subject).slice(0, SLOTS)
      .map((x) => ({ subject: x.subject, level: x.level === 'SL' ? 'SL' : 'HL', grade: [1, 2, 3, 4, 5, 6, 7].includes(Number(x.grade)) ? Number(x.grade) : null })),
    core: [0, 1, 2, 3].includes(Number(g.core)) ? Number(g.core) : 0,
    award: g.award === 'course-results' ? 'course-results' : 'diploma',
    group: typeof g.group === 'string' ? g.group : '',
    hideRed: g.hideRed === true,
    hideYellow: g.hideRed === true && g.hideYellow === true,
  };
}

const allGraded = (g) => g.subjects.length === SLOTS && g.subjects.every((x) => x.grade);
/** The total out of 45, or null until six subjects have a grade. */
export const pointsOf = (g) => (allGraded(g) ? g.core + g.subjects.reduce((n, x) => n + x.grade, 0) : null);
/** Can a light be lit? Six graded subjects, for the full Diploma. */
export const isComplete = (g) => allGraded(g) && g.award === 'diploma';

/** The profile the engine reads (src/lib/eligibility.mjs). */
export const profileOf = (g) => ({
  subjects: g.subjects, totalPoints: pointsOf(g), award: g.award, holdsDiploma: g.award === 'diploma',
  applicantGroup: g.group || null, languages: [],
});

/**
 * What the subject checker used to keep for itself (`ibp-profile-v2`), as
 * grades. It asked for a predicted total: the part above the six grades is
 * the core. A total that does not fit them is let go, never forced.
 */
export function fromOldChecker(old) {
  const g = cleanGrades({ subjects: old?.subjects, award: old?.award, group: old?.applicantGroup });
  const core = allGraded(g) ? Number(old?.totalPoints) - pointsOf(g) : 0;
  return { ...g, core: [0, 1, 2, 3].includes(core) ? core : 0 };
}

/** The key of a member of the home page's index (src/pages/discover.mjs). */
export const lightKey = (m) => `${m.i}/${m.s || m.id.slice(m.i.length + 1)}`;

/* --- The form ------------------------------------------------------------------ */

const esc = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** The three lights: a shape and a word each, so colour is never alone. */
export const LIGHTS = { g: ['✓', 'Meets the entry requirements'], r: ['✕', 'Not yet'], u: ['?', 'Can’t tell yet'] };
export const dot = (light) => `<span class="light__dot" data-colour="${light}" aria-hidden="true">${LIGHTS[light][0]}</span>`;

/* An audition or an entrance test is no grade rule, so it changes no colour.
   It is said wherever the grades are enough. */
const ALSO = { 'entrance-exam': 'an entrance test', audition: 'an audition', portfolio: 'a portfolio', interview: 'an interview' };
const listed = (list) => (list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : list[0]);
export function beside(l) {
  const parts = (l.also || []).map((x) => ALSO[x]).filter(Boolean);
  return parts.length ? `Places also depend on ${listed(parts)}.` : '';
}
/** "Most students who got in had 32 or more." Last year's lowest total is said as that. */
export function usual({ points, year, lowest, quota }) {
  return lowest ? `${year ? `In ${year}` : 'Last time'} the lowest total that got in${quota ? ` through ${quota.toLowerCase()}` : ''} was ${points}.` : `Most students who got in had ${points} or more.`;
}

/** @param subjects [{ id, label, group, levels }] from assets/data/ib-subjects.json */
export function gradesForm(subjects, { id, title = 'My grades', heading = 'h2', extra = '', buttons = '' }) {
  const groups = Map.groupBy ? Map.groupBy(subjects, (s) => s.group) : subjects.reduce((m, s) => m.set(s.group, [...(m.get(s.group) || []), s]), new Map());
  const choices = [...groups].map(([name, list]) => `<optgroup label="${esc(name)}">${list.map((s) => `<option value="${s.id}">${esc(s.label)}</option>`).join('')}</optgroup>`).join('');
  const slot = (n) => `<div class="grades__slot" role="group" aria-label="Subject ${n}">
      <select data-subject aria-label="Subject ${n}" autocomplete="off"><option value="">Subject ${n}</option>${choices}</select>
      <select data-level aria-label="Level for subject ${n}" autocomplete="off"><option${n <= 3 ? ' selected' : ''}>HL</option><option${n > 3 ? ' selected' : ''}>SL</option></select>
      <select data-grade aria-label="Grade for subject ${n}" autocomplete="off"><option value="">–</option>${[7, 6, 5, 4, 3, 2, 1].map((g) => `<option>${g}</option>`).join('')}</select>
    </div>`;
  return `<${heading} class="grades__title" id="${id}-title">${esc(title)}</${heading}>
    <p class="grades__line">Your six subjects, with the grades you have or hope for. Every degree we can check gets a light.</p>
    <div class="grades__slots">${[1, 2, 3, 4, 5, 6].map(slot).join('')}</div>
    <div class="grades__sum">
      <strong class="grades__points" data-points role="status">0 of 6 subjects</strong>
      <label>Core points <select data-core aria-describedby="${id}-core" autocomplete="off">${[0, 1, 2, 3].map((n) => `<option>${n}</option>`).join('')}</select></label>
      <label>Finishing with <select data-award autocomplete="off"><option value="diploma">The full Diploma</option><option value="course-results">Course Results</option></select></label>
    </div>
    <p class="grades__note" id="${id}-core">Core points are the 0 to 3 from TOK and the Extended Essay.</p>
    <p class="grades__note" data-note role="status"></p>
    ${extra}
    <ul class="grades__key" aria-label="What the lights mean">
      <li>${dot('g')}Your grades meet the entry requirements</li><li>${dot('r')}Not yet: see what is missing</li><li>${dot('u')}Can’t tell yet: look at the official page</li>
    </ul>
    ${hideBoxes()}
    <div class="grades__buttons">${buttons}<button type="button" class="settings__link" data-clear-grades>Clear my grades</button></div>
    <p class="grades__note">Your grades stay on this device.</p>`;
}

/** The filter: in the form, and in the bar on every page with lights. */
export const hideBoxes = () => `<div class="grades__hide">
    <label><input type="checkbox" data-hide-red> Hide red lights</label>
    <label data-hide-yellow-row hidden><input type="checkbox" data-hide-yellow> Hide yellow too</label>
  </div>`;

/** Show a filter's state, and tell `onChange` of a new one. */
export function bindHideBoxes(root, onChange) {
  const red = root.querySelector('[data-hide-red]'), yellow = root.querySelector('[data-hide-yellow]'), row = root.querySelector('[data-hide-yellow-row]');
  const set = (g) => { red.checked = g.hideRed; yellow.checked = g.hideYellow; row.hidden = !g.hideRed; };
  for (const box of [red, yellow]) box.addEventListener('change', () => {
    const next = { hideRed: red.checked, hideYellow: red.checked && yellow.checked };
    set(next);
    onChange(next);
  });
  return { set };
}

/** What to say under the points: what is still needed for a light. */
export function noteFor(g) {
  if (g.award === 'course-results') return 'The lights are for the full Diploma, so they are off. The subject checker shows what Course Results open.';
  const higher = g.subjects.filter((x) => x.level === 'HL').length;
  if (allGraded(g)) return higher === 3 || higher === 4 ? '' : 'The Diploma needs three or four subjects at HL. Check your levels.';
  return g.subjects.length ? 'The lights come on when all six subjects have a grade.' : '';
}

/** Wire a drawn form. `onChange(grades)` gets every change; `set(grades)` shows one. */
export function bindGradesForm(form, subjects, { value, onChange }) {
  const $ = (name) => form.querySelector(`[data-${name}]`);
  const slots = [...form.querySelectorAll('.grades__slot')].map((el) => ({
    subject: el.querySelector('[data-subject]'), level: el.querySelector('[data-level]'), grade: el.querySelector('[data-grade]'),
  }));
  const levels = new Map(subjects.map((s) => [s.id, s.levels]));
  let current = cleanGrades(value);

  function paint() {
    const taken = slots.map((s) => s.subject.value).filter(Boolean);
    for (const s of slots) {
      // A subject is taken once; "another language" can be two different ones.
      for (const o of s.subject.options) o.disabled = Boolean(o.value) && o.value !== s.subject.value && !o.value.endsWith('-other') && taken.includes(o.value);
      const can = levels.get(s.subject.value) || ['HL', 'SL'];
      for (const o of s.level.options) o.disabled = !can.includes(o.value);
      if (!can.includes(s.level.value)) s.level.value = can[0];
    }
    const points = pointsOf(current);
    const done = current.subjects.filter((x) => x.grade).length;
    $('points').textContent = points === null ? `${done} of 6 subjects` : `${points} points`;
    $('note').textContent = noteFor(current);
    boxes.set(current);
  }
  function read() {
    return cleanGrades({
      ...current, core: $('core').value, award: $('award').value,
      subjects: slots.map((s) => ({ subject: s.subject.value, level: s.level.value, grade: s.grade.value })),
    });
  }
  function set(next) {
    current = cleanGrades(next);
    slots.forEach((s, i) => {
      const x = current.subjects[i];
      s.subject.value = x?.subject || '';
      s.level.value = x?.level || (i < 3 ? 'HL' : 'SL');
      s.grade.value = x?.grade || '';
    });
    $('core').value = current.core;
    $('award').value = current.award;
    paint();
  }
  const boxes = bindHideBoxes(form, (hide) => { current = { ...current, ...hide }; onChange(current); });
  for (const el of [...slots.flatMap(Object.values), $('core'), $('award')]) el.addEventListener('change', () => {
    current = read();
    paint(); // may move a level the subject does not have
    current = read();
    onChange(current);
  });
  $('clear-grades').addEventListener('click', () => { set(EMPTY); onChange(current); slots[0].subject.focus(); });
  set(current);
  /* Another form on the page, or another tab, may save too. */
  return { set: (next) => { if (JSON.stringify(cleanGrades(next)) !== JSON.stringify(read())) set(next); } };
}
