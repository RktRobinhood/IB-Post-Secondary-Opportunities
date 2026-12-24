/** "My grades" (#397): one profile, one engine, and a green or a red only
 *  where the record is firm enough for it. No build needed. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { load } from '../src/lib/data.mjs';
import { gradeData, gradeEntry, isFirm, subjectChoices } from '../src/lib/grade-data.mjs';
import { assess, buildSubjectIndex, light, OUTCOME } from '../src/lib/eligibility.mjs';
import { cleanGrades, fromOldChecker, gradesForm, isComplete, lightKey, noteFor, pointsOf, profileOf } from '../src/assets/js/grades-form.js';

let failed = 0;
function check(name, test) {
  try { test(); console.log(`  ok    ${name}`); } catch (error) { failed++; console.log(`  FAIL  ${name}\n        ${error.message}`); }
}

const site = await load();
const ix = buildSubjectIndex({ subjects: site.ibSubjects, schemes: site.recognitionSchemes, institutions: [...site.graph.institutions.values()], diplomaMinimumPoints: site.ibDiplomaMinimumPoints });

/** "physics HL 6" six times and the core points, as the form keeps them. */
const grades = (core, ...list) => cleanGrades({ core, subjects: list.map((x) => { const [subject, level, grade] = x.split(' '); return { subject, level, grade: Number(grade) }; }) });
const SCIENCE = grades(3, 'mathematics-aa HL 7', 'physics HL 7', 'chemistry HL 6', 'english-a-lang-lit SL 6', 'economics SL 6', 'language-b-other SL 6');
const HUMANITIES = grades(2, 'english-a-literature HL 5', 'history HL 5', 'economics HL 5', 'mathematics-ai SL 5', 'ess SL 5', 'language-b-other SL 5');
const MODEST = grades(1, 'english-b HL 4', 'business-management HL 4', 'biology HL 4', 'mathematics-ai SL 3', 'language-a-other SL 5', 'visual-arts SL 4');
const see = (g, rules, more = { ready: 1 }) => light(profileOf(g), { rules, ...more }, ix);
const one = (subject, level, grade, extra = {}) => ({ pick: 1, from: [{ subject, level, grade, ...extra }] });
const maths = (level, grade) => ({ pick: 1, from: ['mathematics-aa', 'mathematics-ai'].map((subject) => ({ subject, level, grade })) });
const row = (l) => `${l.rows[0].needs}. You: ${l.rows[0].you}`;

/* --- The rules ------------------------------------------------------------- */

check('HL and SL: HL meets an SL requirement, SL never meets an HL one', () => {
  assert.equal(see(SCIENCE, [one('physics', 'SL', 7)]).light, 'g');
  assert.equal(see(SCIENCE, [one('economics', 'HL', 5)]).light, 'r');
  assert.equal(row(see(SCIENCE, [one('economics', 'HL', 5)])), 'Economics at HL, grade 5. You: SL 6');
});
check('a red names what is missing, as the student would say it', () => {
  const almost = grades(2, 'mathematics-aa HL 6', 'physics HL 6', 'chemistry HL 6', 'english-a-lang-lit SL 6', 'economics SL 6', 'language-b-other SL 6');
  const l = see(almost, [maths('HL', 7)]);
  assert.equal(l.light, 'r');
  assert.equal(row(l), 'Maths at HL, grade 7. You: HL 6');
});
check('either/or: one of the options is enough, at its own level and grade', () => {
  const rule = { pick: 1, from: [{ subject: 'mathematics-aa', level: 'SL', grade: 6 }, { subject: 'mathematics-ai', level: 'HL', grade: 5 }] };
  assert.equal(see(SCIENCE, [rule]).light, 'g');
  assert.equal(see(HUMANITIES, [rule]).light, 'r');
  assert.equal(row(see(HUMANITIES, [rule])), 'Maths AA at SL or HL, grade 6, or Maths AI at HL, grade 5. You: Maths AI SL 5');
});
check('pick two: one subject is never counted twice', () => {
  const two = (level) => ({ pick: 2, from: ['physics', 'chemistry', 'biology'].map((subject) => ({ subject, level })) });
  assert.equal(see(SCIENCE, [two('HL')]).light, 'g');
  assert.equal(see(MODEST, [two('SL')]).light, 'r');
  const three = { pick: 3, from: [{ subject: 'any', level: 'HL', grade: 6 }] };
  assert.equal(see(SCIENCE, [three]).light, 'g');
  assert.equal(row(see(HUMANITIES, [three])), '3 subjects at HL, grade 6 in each. You: 5, 5, 5 at HL');
});
check('total points, with the core', () => {
  assert.equal(pointsOf(SCIENCE), 41);
  assert.equal(see(SCIENCE, [{ points: 41 }]).light, 'g');
  assert.equal(see(SCIENCE, [{ points: 42 }]).light, 'r');
  assert.equal(row(see(HUMANITIES, [{ points: 36 }])), '36 points. You: 32');
});
check('a missing subject is a red that says so', () => {
  const l = see(SCIENCE, [one('biology', 'SL', 4)]);
  assert.equal(l.light, 'r');
  assert.equal(row(l), 'Biology, grade 4. You: not one of your subjects');
});
check('unknown requirements stay yellow, however good the grades', () => {
  assert.equal(light(profileOf(SCIENCE), null, ix).light, 'u');
  assert.equal(see(SCIENCE, [{ points: 24 }], {}).light, 'u');
});
check('an incomplete record is red only on a rule it states firmly', () => {
  assert.equal(see(SCIENCE, [one('biology', 'HL')], {}).light, 'r');
  assert.equal(see(SCIENCE, [{ ...one('biology', 'HL'), maybe: 1 }], {}).light, 'u');
});
check('another way in, or a subject the university must agree to, is yellow', () => {
  assert.equal(see(SCIENCE, [{ ...one('biology', 'SL'), or: 'a supplementary course' }]).light, 'u');
  assert.equal(see(SCIENCE, [one('physics', 'SL', 4, { ask: 1 })]).light, 'u');
});
check('below the Diploma\'s own minimum nothing is green', () => {
  const low = grades(0, 'english-b HL 4', 'history HL 4', 'biology HL 3', 'mathematics-ai SL 3', 'language-a-other SL 4', 'visual-arts SL 4');
  assert.equal(pointsOf(low), 22);
  assert.equal(see(low, [one('english-b', 'SL')]).light, 'r');
});

check('what counts as a firm statement in an incomplete record', () => {
  const physics = one('physics', 'HL');
  assert.ok(isFirm(physics, 'Maths AA HL and Physics HL; apply by 15 January; online test'));
  assert.ok(!isFirm(physics, 'Two sciences at HL'), 'the words do not name the subject');
  assert.ok(!isFirm(one('physics', 'HL', 6), 'Physics at HL'), 'the words do not give the grade');
  assert.ok(!isFirm({ points: 36 }, '36 points, or 34 with an A in the Extended Essay'));
  assert.ok(!isFirm({ points: 36 }, 'Typical offers are 36 points'));
  assert.ok(!isFirm({ points: 36 }, 'About 38 points'));
  assert.ok(!isFirm({ points: 36 }, ''));
  assert.ok(!isFirm({ points: 27 }, 'The 2027 guaranteed ATAR is 70, which is 27 IB points'));
  assert.ok(!isFirm(one('mathematics-aa', 'SL'), 'Maths; Maths AA HL strongly recommended'));
  assert.ok(isFirm({ points: 36 }, '36 points with 6 in Maths HL'));
  const twice = { pick: 1, from: [{ subject: 'physics', level: 'HL', grade: 4 }, { subject: 'physics', level: 'HL', grade: 3 }] };
  assert.ok(!isFirm(twice, 'Physics SL 4 or HL 3'), 'one course at one level with two grades');
});

/* --- The student's grades ----------------------------------------------------- */

check('six graded subjects for the full Diploma switch the lights on, nothing less', () => {
  assert.ok(isComplete(SCIENCE));
  assert.ok(!isComplete(cleanGrades(null)));
  assert.ok(!isComplete({ ...SCIENCE, subjects: SCIENCE.subjects.slice(0, 5) }));
  assert.ok(!isComplete(cleanGrades({ ...SCIENCE, subjects: SCIENCE.subjects.map((x, i) => (i ? x : { ...x, grade: null })) })));
  assert.ok(!isComplete({ ...SCIENCE, award: 'course-results' }));
  assert.match(noteFor({ ...SCIENCE, subjects: SCIENCE.subjects.map((x) => ({ ...x, level: 'HL' })) }), /three or four/);
});
check('what the old checker saved is carried over', () => {
  const old = { subjects: SCIENCE.subjects, totalPoints: 41, award: '', applicantGroup: 'non-eu' };
  assert.deepEqual(fromOldChecker(old), { ...SCIENCE, group: 'non-eu' });
  assert.equal(fromOldChecker({ ...old, totalPoints: 30 }).core, 0, 'a total that does not fit the grades is let go');
  assert.equal(fromOldChecker({ ...old, award: 'course-results' }).award, 'course-results');
  assert.equal(fromOldChecker({ subjects: [{ subject: 'physics', level: 'HL', grade: null }], totalPoints: 34 }).subjects[0].grade, null);
});
check('nothing stored by mistake reaches the page', () => {
  const g = cleanGrades({ subjects: [{ subject: 'physics', level: 'X', grade: 9 }, null, 7], core: 12, hideYellow: true });
  assert.deepEqual(g, { ...cleanGrades(null), subjects: [{ subject: 'physics', level: 'HL', grade: null }] });
});
check('every control in the form has a name, and every light a word', () => {
  const form = gradesForm(subjectChoices(site), { id: 'x' });
  assert.equal((form.match(/<select data-(subject|level|grade) aria-label="/g) || []).length, 18);
  assert.equal((form.match(/light__dot[^>]*aria-hidden="true"/g) || []).length, 3);
  for (const words of ['Your grades meet the entry requirements', 'Not yet', 'Can’t tell yet']) assert.ok(form.includes(words));
});
check('no light ever promises a place', () => {
  for (const file of ['lights.js', 'grades-form.js', 'country.js']) {
    assert.doesNotMatch(fs.readFileSync(new URL(`../src/assets/js/${file}`, import.meta.url), 'utf8'), /you will get in|you'll get in|your chances|eligible/i, file);
  }
});

/* --- The live records ------------------------------------------------------------ */

const degrees = site.countries.flatMap((c) => (c.institutions || []).flatMap((i) => (i.school?.programmes || []).map((p) => ({ c, i, p }))));
const data = gradeData(site);
const entryOf = ({ c, i, p }) => data.rules[data.places[c.code]?.[i.key]?.degrees[p.slug]] || null;

check('a degree\'s key is the end of its address, on its page and in the home page\'s index', () => {
  const seen = new Set();
  for (const { i, p } of degrees) {
    const key = `${i.key}/${p.slug}`;
    assert.equal(p.href, `/universities/${key}/`);
    assert.ok(!seen.has(key), `${key} twice`);
    seen.add(key);
    const id = p.opportunityId || p.id || p.href;
    assert.equal(lightKey({ i: i.key, id, ...(id === `${i.key}-${p.slug}` ? {} : { s: p.slug }) }), key);
  }
});
check('every degree is in the file or counted as one we cannot check', () => {
  const n = Object.values(data.places).flatMap(Object.values).reduce((sum, u) => sum + u.more + Object.keys(u.degrees).length, 0);
  assert.equal(n, degrees.length);
});

check('a complete record that takes a test, or other profiles, never shows red for the subject alone', () => {
  const noEnglish = cleanGrades({ ...SCIENCE, subjects: SCIENCE.subjects.map((x) => (x.subject.startsWith('english') ? { ...x, subject: 'language-a-other' } : x)) });
  for (const d of degrees) {
    const entry = entryOf(d);
    if (!entry?.ready || !d.p.ibNeeds || !/accepted English test|case-by-case/.test(d.p.ibNeeds.text || '')) continue;
    const bad = light(profileOf(noEnglish), entry, ix).rows.filter((r) => r.ok === false && /^English/.test(r.needs));
    assert.deepEqual(bad, [], d.p.href);
  }
});

/* A national scale (the Danish levels and grades) is judged twice: by the
   engine on the published rule, and by the light on its IB terms. */
const DECIDES = new Set(['interview', 'essay', 'portfolio', 'audition', 'test', 'work-sample', 'activity', 'quota', 'language-general']);
let seed = 7;
const random = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor((seed / 2147483648) * n); };
const GROUPS = ['Studies in language and literature', 'Language acquisition', 'Individuals and societies', 'Sciences', 'Mathematics', null];
function student() {
  const taken = new Set();
  const subjects = GROUPS.map((group) => {
    const list = site.ibSubjects.filter((s) => (!group || s.group === group) && !taken.has(s.family || s.id));
    const s = list[random(list.length)];
    taken.add(s.family || s.id);
    return { subject: s.id, level: s.levels[random(s.levels.length)], grade: 3 + random(5) };
  });
  return { ...profileOf(cleanGrades({ subjects, core: random(4) })), applicantGroup: 'eu-eea-ch', applicantGroups: ['eu-eea-ch'] };
}
check('Danish and other converted rules: the light agrees with the checker', () => {
  let green = 0, red = 0, floor = 0;
  for (const d of degrees) {
    const o = site.graph.opportunities.get(d.p.opportunityId);
    const entry = entryOf(d);
    if (!o || !entry || d.p.ibNeeds) continue;
    for (let n = 0; n < 60; n++) {
      const s = student();
      if (s.totalPoints < 24) continue;
      const l = light(s, entry, ix);
      const a = assess(s, o, { subjectIndex: ix });
      const open = a.unknowns.filter((u) => !DECIDES.has(u.kind) && !/^English test/.test(u.label));
      const said = `${d.p.href} ${l.light} ${l.why}, checker ${a.outcome}: ${s.subjects.map((x) => `${x.subject} ${x.level} ${x.grade}`).join(', ')}`;
      if (l.light === 'g') { green++; assert.ok(!a.gaps.length && !open.length && a.outcome !== OUTCOME.OTHER_ROUTE, said); }
      if (l.light === 'r') { red++; assert.ok(a.gaps.length, said); }
      if (l.why === 'floor') floor++;
      if (a.outcome === OUTCOME.OTHER_ROUTE) assert.equal(l.light, 'u', said);
      /* The checker counts "…, or an English test" as a gap when the test is
         only in the rule's name; the light says there is another way. */
      const byTest = l.why === 'other-way' && a.gaps.every((g) => /or an English test/.test(g.label));
      if (entry.ready && a.outcome === OUTCOME.DOES_NOT_MEET) assert.ok(l.light === 'r' || l.why === 'floor' || byTest, said);
      if (entry.ready && a.outcome === OUTCOME.MEETS) assert.equal(l.light, 'g', said);
    }
  }
  assert.ok(green > 100 && red > 100 && floor > 10, `too few to tell: ${green} green, ${red} red, ${floor} by another route`);
});
check('a Danish grade average reads as IB points, and Maths A as Maths at HL', () => {
  const d = degrees.find((x) => x.p.href === '/universities/dk-au/computer-science/');
  const l = light(profileOf(grades(0, 'english-a-lang-lit HL 7', 'mathematics-aa HL 4', 'physics HL 5', 'history SL 4', 'language-b-other SL 4', 'visual-arts SL 3')), entryOf(d), ix);
  assert.equal(l.why, 'floor');
  assert.equal(l.light, 'u');
  assert.deepEqual(l.rows.filter((r) => r.ok === false).map((r) => `${r.needs}. You: ${r.you}`), ['28 points. You: 27', 'Maths at HL, grade 5. You: HL 4']);
  const sl = light(profileOf(HUMANITIES), entryOf(d), ix);
  assert.equal(sl.light, 'r');
});
check('no green without a complete record, and no red without a row that says why', () => {
  for (const g of [SCIENCE, HUMANITIES, MODEST]) for (const d of degrees) {
    const entry = entryOf(d);
    const l = light(profileOf(g), entry, ix);
    if (l.light === 'g') assert.ok(entry.ready, d.p.href);
    if (l.light === 'r') assert.ok(l.rows.some((r) => r.ok === false && r.needs && r.you), d.p.href);
    const { needs } = l.rows[0] || {};
    if (needs) assert.doesNotMatch(needs, /undefined|null|\bany\b/, d.p.href);
  }
  assert.deepEqual(gradeEntry(site, degrees[0].i, degrees[0].c, degrees[0].p), entryOf(degrees[0]));
});

/* Reported, not asserted: they move with the records. */
for (const [name, g] of Object.entries({ 'strong science': SCIENCE, 'middle humanities': HUMANITIES, 'modest grades': MODEST })) {
  const n = { g: 0, r: 0, u: 0 };
  const noRed = new Set(), onlyGreen = new Set();
  for (const d of degrees) {
    const l = light(profileOf(g), entryOf(d), ix).light;
    n[l]++;
    if (l !== 'r') noRed.add(d.c.code);
    if (l === 'g') onlyGreen.add(d.c.code);
  }
  console.log(`  ${name}, ${pointsOf(g)} points: ${n.g} green, ${n.r} red, ${n.u} yellow. Countries left: ${noRed.size} of ${Object.keys(data.places).length} without red, ${onlyGreen.size} with green only`);
}

if (failed) { console.log(`\n${failed} failed`); process.exit(1); }
console.log('\n"My grades" checks pass');
