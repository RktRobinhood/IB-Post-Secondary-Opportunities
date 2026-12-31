/**
 * The batch check (scripts/check-batch.mjs): weak batches fail, a good one
 * passes, nobody is blamed for an old gap, and a missing main is never a pass.
 *
 *   node scripts/lib/batch-test.mjs
 *   node scripts/lib/batch-test.mjs --measure   # how well admissions text is told apart
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { admissionsShare, dateOrFee } from '../../src/lib/admissions-text.mjs';
import { snapshot, compareBatch, shortfalls, unfinishedPlaces, unreadGaps, unclearPages, saysNotPublished, newUniversitiesOpen, factState } from './batch-rules.mjs';
import { SchemaSet } from '../../src/lib/validate-schema.mjs';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const TODAY = '2026-12-24';

/* --- Telling admissions text from a description --------------------------------- */

const { examples } = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts', 'fixtures', 'description-examples.json'), 'utf8'));
function measure(rows) {
  const n = { hit: 0, wrong: 0, missed: 0, rows: rows.length };
  for (const x of rows) {
    const { mostly } = admissionsShare(x.text);
    if (mostly && x.label === 'bad') n.hit++;
    else if (mostly) n.wrong++;
    else if (x.label === 'bad') n.missed++;
  }
  return { ...n, precision: n.hit / (n.hit + n.wrong), recall: n.hit / (n.hit + n.missed) };
}
const pct = (x) => `${Math.round(x * 100)}%`;
if (process.argv.includes('--measure')) {
  for (const set of [...new Set(examples.map((x) => x.set)), 'all']) {
    const m = measure(examples.filter((x) => set === 'all' || x.set === set));
    console.log(`${set.padEnd(10)} ${String(m.rows).padStart(4)} texts   precision ${pct(m.precision)}   recall ${pct(m.recall)}   (${m.hit} right, ${m.wrong} wrongly failed, ${m.missed} missed)`);
  }
  for (const x of examples) {
    const { mostly, share } = admissionsShare(x.text);
    if (mostly !== (x.label === 'bad')) console.log(`\n${mostly ? 'wrongly failed' : 'missed'}${x.close ? ' (close call)' : ''} ${pct(share)} ${x.school}: ${x.text.slice(0, 240)}`);
  }
  process.exit(0);
}
const all = measure(examples);
assert.ok(all.precision >= 0.96, `precision fell to ${pct(all.precision)}: good descriptions are being failed`);
assert.ok(all.recall >= 0.85, `recall fell to ${pct(all.recall)}: admissions text is getting through`);

for (const good of [
  'Applied physics with applications of mathematics in medicine, climate and energy.',
  'You apply chemistry and biology to food, and apply what you learn in a year-long project.',
  'Use statistics to make predictions, and a thesis closes the degree.',
  'Individual tuition on your instrument, orchestral scores, chamber music and two public concerts a year.',
  'Study journalism: interviews, documents, archives and the law of evidence.',
  'Explore engineering before major selection at the end of year one.',
]) {
  assert.equal(admissionsShare(good).found.length, 0, `not admissions text: ${good}`);
  assert.equal(dateOrFee(good), null, good);
}
assert.ok(dateOrFee('Study algorithms and networks. Apply by 17 February 2027.'));
assert.ok(dateOrFee('Study law. Tuition is EUR 9,000 a year.'));
assert.equal(dateOrFee('Manage a €10,000 student fund and present it on 1 May.'), null);

/* --- Sample batches ----------------------------------------------------------------- */

const source = (url, quote) => ({ title: 'Official page', url, quote, retrieved: '2026-12-20' });
const degree = (name, extra = {}) => ({
  name, credential: 'BSc', field: 'computing', years: 3, url: `https://uni.test/${name.toLowerCase().replace(/ /g, '-')}`,
  hook: `Learn how ${name.toLowerCase()} works and use it on real problems.`,
  study: `You start with the foundations of ${name.toLowerCase()}, then choose electives, work in a lab and finish with a thesis on a problem you pick yourself.`,
  ibNeeds: { points: 30, complete: true }, selection: ['grades'], start: 'September 2027', closing: { date: '2027-03-01' },
  fees: [{ amount: 9000, currency: 'EUR', period: 'year', group: 'all' }], ...extra,
});
const without = (d, ...fields) => Object.fromEntries(Object.entries(d).filter(([k]) => !fields.includes(k)));
const university = (key, programmes, extra = {}) => ({ institution: key, name: `University ${key}`, country: 'xx', scope: 'listed', website: `https://${key}.test/`, programmes, ...extra });
const site = (...schools) => ({ countries: [{ code: 'xx', name: 'Exampleland', institutions: schools.map((school) => ({ key: school.institution, school })) }] });

const set = new SchemaSet();
for (const f of ['common.schema.json', 'school.schema.json']) set.add(f, JSON.parse(fs.readFileSync(path.join(ROOT, 'schemas', f), 'utf8')));
set.add('degree', { $ref: 'school.schema.json#/$defs/programme' });
const schema = { degree: (p) => set.validate(p, 'degree'), school: (s) => set.validate({ ...s, programmes: [] }, 'school.schema.json') };

const old = without(degree('Old Physics'), 'hook', 'study', 'fees');
const main = site(university('xx-a', [old, degree('Chemistry'), degree('Biology')]));
const run = (batch, options = {}) => compareBatch(snapshot(options.main || main), snapshot(batch), { today: TODAY, schema, ...options });
const kinds = (result) => result.problems.map((p) => `${p.fact}:${p.kind}`).sort();
const a = (programmes, extra) => site(university('xx-a', programmes, extra));

/* GOOD: a finished degree, with one honest gap, beside a neighbour that was never finished. */
let result = run(a([old, degree('Chemistry'), degree('Biology'), without(degree('Computer Science', { gaps: { closing: '2026-12-20' } }), 'closing')]));
assert.deepEqual(kinds(result), [], 'a good batch passes');
assert.equal(result.changed.length, 1, 'only the new degree was looked at');

/* BAD 1: admissions text where a description belongs (the real 23 December text). */
const admissions = 'Apply once to Common Computer Science Programmes, indicating your preferred major. Apply by 17 February 2027 (SGD10 fee). School-attested predictions; IB Personal Code by 16 June.';
result = run(a([old, degree('Chemistry', { study: admissions }), degree('Biology', { study: `${degree('Biology').study} Applications close on 1 March 2027.` })]));
assert.deepEqual(kinds(result), ['study:admissions', 'study:admissions']);
assert.match(result.problems[0].place, /University xx-a \(xx-a, Exampleland\)/, 'the message names the university');
assert.match(result.problems[0].degree, /Chemistry/, 'and the degree');
assert.match(result.problems[0].what, /Apply once to Common/, 'and shows the words');
assert.match(result.problems[0].fix, /what a student would study.*`closing`/, 'and says what to do');

/* BAD 2: a new degree with facts left out, a gap dated in the future, and one that is nearly all gaps. */
const hollow = { name: 'Law', credential: 'LLB', field: 'law', years: null, url: 'https://uni.test/law',
  gaps: { hook: TODAY, study: TODAY, needs: TODAY, decided: TODAY, years: TODAY, start: TODAY, closing: TODAY, fees: TODAY } };
result = run(a([old, degree('Chemistry'), degree('Biology'), without(degree('Geology', { gaps: { closing: '2027-06-01' } }), 'fees', 'closing'), hollow]));
assert.deepEqual(kinds(result), ['closing:missing', 'fees:missing', 'gaps:gaps']);

/* BAD 3: one note copied onto every degree, the same hook twice, a text over its limit and a value off the list. */
const note = { topic: 'housing', heading: 'Housing', text: 'The university guarantees a room in your first year.' };
result = run(a([{ ...old, more: [note] }, degree('Chemistry', { more: [note], study: 'Atoms and molecules in the lab and in theory. '.repeat(9) }),
  degree('Biology', { more: [note], kind: 'Diploma', hook: degree('Chemistry').hook })]));
assert.deepEqual(kinds(result), ['hook:copied', 'kind:list', 'more:copied', 'study:length']);
assert.match(result.problems.find((p) => p.fact === 'more').fix, /forDegrees\.more/);

/* BAD 4: students are told "not published" instead of what to do, and a non-EU date nobody can see. */
for (const bad of ['No IB score is published.', 'The 2027 dates have not been published.', '2026 criteria; 2027 not yet published.', 'NTU does not publish the grade.', 'It doesn’t publish a cut-off.', 'No exact IB points, levels or grades published.']) assert.ok(saysNotPublished(bad), bad);
for (const good of ['Ask which IB score it expects.', 'From 2026. Ask about 2027.', 'Meet the published academic requirements.', 'This is last year\'s range, not a published minimum.', 'You are not charged twice; see the published list.']) assert.ok(!saysNotPublished(good), good);
const silent = { topic: 'needs', heading: 'IB score', text: 'No IB score is published.' };
const visa = { label: 'Applications close for non-EU applicants', date: '2027-01-15', kind: 'closes', who: 'non-eu', url: 'https://uni.test/dates' };
const three = [old, degree('Chemistry'), degree('Biology')];
result = run(a([old, degree('Chemistry', { more: [silent] }), degree('Biology')], { dates: [visa], forDegrees: { more: [{ ...silent, text: 'The 2027 dates are not published.' }] } }), { schema: null });
assert.deepEqual(kinds(result), ['dates:hidden', 'more:wording', 'more:wording']);
assert.match(result.problems.find((p) => p.kind === 'hidden').what, /2027-01-15.*no degree page shows it/);
assert.deepEqual(kinds(run(a(three, { dates: [{ ...visa, short: 'Not an EU/EEA citizen' }] }), { schema: null })), [], 'a named date is shown, so it passes');
const quiet = a([old, degree('Chemistry', { more: [silent] }), degree('Biology')], { dates: [visa] });
assert.deepEqual(kinds(run(a([old, degree('Chemistry', { more: [silent], years: 4 }), degree('Biology')], { dates: [visa], about: 'New.' }), { main: quiet, schema: null })), [], 'old wording and old dates left alone are not blamed');

/* Nobody is blamed for an old gap, but nothing may get worse. */
result = run(a([{ ...old, years: 4 }, degree('Chemistry'), degree('Biology')]));
assert.deepEqual(kinds(result), [], 'editing a degree does not make its old gaps this batch\'s fault');
result = run(a([old, without(degree('Chemistry'), 'fees'), degree('Biology')]));
assert.deepEqual(kinds(result), ['fees:missing'], 'a fact that was there and is gone fails');
assert.match(result.problems[0].what, /was recorded before this batch/);
const shared = { fees: { value: [{ amount: 0, currency: 'EUR', period: 'year', group: 'all' }], sources: [source('https://uni.test/fees', 'x')] } };
const bare = without(degree('Chemistry'), 'fees');
assert.deepEqual(kinds(run(a([bare]), { main: a([bare], { forDegrees: shared }) })), ['fees:missing'], 'taking a fact off the university is felt by its degrees');
assert.deepEqual(kinds(run(a([bare], { forDegrees: shared }), { main: a([degree('Chemistry')]) })), [], 'moving it up to the university is not a loss');
const wordy = { ...old, about: admissions };
assert.deepEqual(kinds(run(a([{ ...wordy, years: 4 }]), { main: a([wordy]) })), [], 'an old text left alone is not blamed');

/* A renamed degree is the same degree, and its old address must still work. */
const renamedTo = { ...degree('Chemistry'), name: 'Chemical Sciences' };
assert.deepEqual(kinds(run(a([old, renamedTo, degree('Biology')]))), ['address:moved']);
assert.deepEqual(kinds(run(a([old, { ...renamedTo, movedFrom: '/universities/xx-a/chemistry/' }, degree('Biology')]))), []);

/* A hook is one sentence, and an abbreviation does not end one. */
assert.deepEqual(kinds(run(a([old, degree('Chemistry', { hook: 'Learn chemistry. Then teach it.' }), degree('Biology')]))), ['hook:length']);
assert.deepEqual(kinds(run(a([old, degree('Chemistry', { hook: 'A U.S. degree in chemistry at St. John campus.' }), degree('Biology')]))), []);

/* --- New universities -------------------------------------------------------------- */

const proof = (path_) => source(`https://xx-b.test/${path_}`, 'All courses are taught in English.');
const belongs = { englishDegree: proof('degrees'), internationalPlaces: proof('international'), ibDiploma: proof('ib'), feeAndApplication: proof('fees') };
const newcomer = (extra) => site(main.countries[0].institutions[0].school, university('xx-b', [degree('Design')], { apply: { via: 'Portal', url: 'https://xx-b.test/apply' }, ...extra }));
assert.deepEqual(kinds(run(newcomer({ belongs }))), ['new university:paused'], 'while paused even a good one is refused');
assert.deepEqual(kinds(run(newcomer({ belongs }), { open: true })), []);
assert.deepEqual(kinds(run(newcomer({ belongs: { ...without(belongs, 'ibDiploma'), englishDegree: source('https://xx-b.test/', 'All taught in English.') } }), { open: true })),
  ['belongs.englishDegree:belongs', 'belongs.ibDiploma:belongs'], 'each condition needs its own evidence, and a homepage is none');
assert.deepEqual(kinds(run(newcomer({ scope: 'none', programmes: [] }))), [], 'a note that a university has nothing for our readers is not a new university');

const decisions = fs.readFileSync(path.join(ROOT, 'docs', 'DECISIONS.md'), 'utf8');
assert.match(decisions, /\*\*New universities are (paused|open)\.\*\*/, 'docs/DECISIONS.md must say whether new universities are paused or open, in those words');
assert.equal(newUniversitiesOpen('**New universities are open.**'), true);
assert.equal(newUniversitiesOpen('**New universities are paused.**'), false);
assert.equal(newUniversitiesOpen('Nothing about it.'), false, 'no answer counts as paused');

/* --- The work list ------------------------------------------------------------------ */

const list = shortfalls(snapshot(a([old, degree('Chemistry')])), { today: TODAY });
assert.deepEqual(list.map((p) => p.fact), ['hook', 'study', 'fees'], 'old gaps are listed, and a finished degree is not');
assert.equal(factState({ facts: { gaps: { fees: '2026-13-40' } } }, 'fees', TODAY), 'missing', 'a gap needs a real date');

assert.deepEqual(unfinishedPlaces([
  { code: 'aa', name: 'Aland', learn: [{}], institutions: [{ key: 'aa-x', name: 'X' }, { key: 'aa-y', name: 'Y', programmes: [{}] }] },
  { code: 'bb', name: 'Bland', learn: [{}], apply: {}, institutions: [{ key: 'bb-x', name: 'X', scope: 'none' }] },
  { code: 'cc', name: 'Cland', institutions: [] },
]), { thin: [{ code: 'aa', name: 'Aland', lacks: ['apply'] }], empty: [{ key: 'aa-x', name: 'X' }] }, 'a finished country, a researched exclusion and an unlisted country are left out');

assert.deepEqual(unreadGaps([{ institution: 'aa-x', programmes: [{ name: 'Old', gaps: { study: '2026-12-24' } }, { name: 'Read', gaps: { study: '2026-12-25' } }] }]),
  [{ key: 'aa-x', degree: 'Old', facts: ['study'] }], 'a gap dated after the page was read is settled');

const seven = Array.from({ length: 7 }, (_, i) => ({ topic: 'study', heading: `Note ${i}`, text: `Something worth knowing, number ${i}.` }));
assert.deepEqual(unclearPages([university('xx-a', [degree('Clear'), degree('Vague', { ib: 'No IB score is published.' }), degree('Busy', { more: seven })]), university('xx-b', [degree('Clear')])]),
  [{ key: 'xx-a', shared: 0, degrees: ['Vague'], everywhere: 0, crowded: [{ name: 'Busy', notes: 7 }] }], 'only pages that need rewriting are listed');

/* --- Finding main -------------------------------------------------------------------- */

const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'batch-check-'));
try {
  const run_ = (cwd, cmd, args, env = {}) => spawnSync(cmd, args, { cwd, encoding: 'utf8', env: { ...process.env, BATCH_BASE: '', ...env } });
  const git = (cwd, ...args) => {
    const r = run_(cwd, 'git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.invalid', '-c', 'commit.gpgSign=false', ...args]);
    assert.equal(r.status, 0, r.stderr);
    return r.stdout.trim();
  };
  const origin = path.join(temp, 'origin');
  const assets = path.join(ROOT, 'src', 'assets');
  for (const part of ['scripts/check-batch.mjs', 'scripts/lib', 'src', 'data/site-config.json', 'data/photo-topics.json', 'data/exchange-rates.json', 'data/geo/homes.json', 'package.json']) fs.cpSync(path.join(ROOT, part), path.join(origin, part), { recursive: true, filter: (from) => !from.startsWith(assets + path.sep) || from.startsWith(path.join(assets, 'js')) });
  git(origin, 'init', '--quiet', '--initial-branch=main');
  git(origin, 'config', 'uploadpack.allowAnySHA1InWant', 'true');
  git(origin, 'add', '.');
  git(origin, 'commit', '--quiet', '-m', 'one');
  const first = git(origin, 'rev-parse', 'HEAD');
  const checkIn = (cwd, env) => run_(cwd, process.execPath, ['scripts/check-batch.mjs'], env);

  const lost = checkIn(origin);
  assert.equal(lost.stderr, '');
  assert.equal(lost.status, 1, 'no main to compare with is a failure');
  assert.match(lost.stdout, /This is not a pass/);
  assert.match(lost.stdout, /git fetch origin main/);

  fs.writeFileSync(path.join(origin, 'readme'), 'two\n');
  git(origin, 'add', '.');
  git(origin, 'commit', '--quiet', '-m', 'two');
  const shallow = path.join(temp, 'shallow');
  git(temp, 'clone', '--quiet', '--depth=1', `file://${origin}`, shallow);
  const fetched = checkIn(shallow, { BATCH_BASE: first });
  assert.equal(fetched.status, 0, fetched.stdout + fetched.stderr);
  assert.match(fetched.stdout, new RegExp(first.slice(0, 8)), 'a shallow clone fetches the commit it was told to compare with');
  assert.equal(checkIn(shallow, { BATCH_BASE: 'f'.repeat(40) }).status, 1, 'a commit nobody has is a failure');
  assert.equal(checkIn(shallow, { BATCH_BASE: '0'.repeat(40) }).status, 0, 'forty zeros mean "none given": use main');
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}

console.log(`Batch check: 1 good and 4 bad batches judged rightly; ${examples.length} labelled texts, precision ${pct(all.precision)}, recall ${pct(all.recall)}.`);
