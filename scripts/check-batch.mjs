/**
 * Whether a batch of research is good enough to go live by itself (#392).
 *
 *   node scripts/check-batch.mjs               # compare this checkout with main
 *   node scripts/check-batch.mjs --base <rev>  # or with another commit
 *   npm run worklist                           # what still falls short, by country
 *   npm run worklist -- --country=sg,hk
 *
 * The check compares every degree and fact with main. It fails on what the
 * batch made wrong, never on a gap that was already there; those go on the
 * work list. The rules are in scripts/lib/batch-rules.mjs, their reasons in
 * docs/DECISIONS.md.
 *
 * It needs main to compare with. In CI, BATCH_BASE names the commit
 * (.github/workflows/deploy.yml). A commit the clone does not hold is fetched,
 * and if that fails the check fails: "could not look" is never a pass.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { SchemaSet } from '../src/lib/validate-schema.mjs';
import { loadSchools } from '../src/lib/schools.mjs';
import { snapshot, compareBatch, shortfalls, unfinishedPlaces, unreadGaps, unclearPages, newUniversitiesOpen, FACTS, MANY_NOTES } from './lib/batch-rules.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, '.cache');
const TODAY = process.env.SITE_TODAY || new Date().toISOString().slice(0, 10);
const SHOWN = 40;
/* Facts a university can state once for all its degrees. */
const SHARED = ['needs', 'decided', 'length', 'closing', 'fees'];

const git = (args, env = {}) => spawnSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28, env: { ...process.env, ...env } });
const gitOut = (...args) => { const r = git(args); return r.status === 0 ? r.stdout.trim() : null; };
const arg = (name) => {
  const i = process.argv.findIndex((a) => a === name || a.startsWith(`${name}=`));
  return i === -1 ? null : process.argv[i].includes('=') ? process.argv[i].split('=')[1] : process.argv[i + 1];
};
const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/* --- What to compare with ------------------------------------------------------ */

const commit = (rev) => gitOut('rev-parse', '--verify', '--quiet', `${rev}^{commit}`);

function findBase() {
  const named = arg('--base') || process.env.BATCH_BASE || '';
  /* GitHub sends forty zeros, or nothing, when there is no commit before this one. */
  if (named && !/^0+$/.test(named)) {
    let sha = commit(named);
    if (!sha && /^[0-9a-f]{40}$/.test(named)) {
      git(['fetch', '--quiet', '--no-tags', '--depth=1', 'origin', named]);
      sha = commit(named);
    }
    return { sha, name: named };
  }
  let main = commit('refs/remotes/origin/main');
  if (!main && git(['fetch', '--quiet', '--no-tags', '--depth=1', 'origin', 'main']).status === 0) main = commit('FETCH_HEAD');
  /* Where this branch left main: later work on main is not this batch's doing. */
  return { sha: main && (gitOut('merge-base', 'HEAD', main) || main), name: 'origin/main' };
}

/** Load main's records with this checkout's code, from a temporary copy. */
async function siteAt(sha) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'batch-base-'));
  try {
    const env = { GIT_INDEX_FILE: path.join(dir, 'index') };
    for (const args of [['read-tree', '--prefix=data/', `${sha}:data`], ['checkout-index', '--all', `--prefix=${dir}${path.sep}`]]) {
      const r = git(args, env);
      if (r.status !== 0) throw new Error(`git ${args[0]}: ${r.stderr.trim()}`);
    }
    /* This checkout's code may read a table main does not have yet. Lend it those,
       but never a university's or a country's record: a new one must look new. */
    const records = ['schools', 'countries'].map((d) => path.join(ROOT, 'data', d));
    fs.cpSync(path.join(ROOT, 'data'), path.join(dir, 'data'), { recursive: true, force: false, filter: (from) => !records.includes(from) });
    const assets = path.join(ROOT, 'src', 'assets');
    fs.cpSync(path.join(ROOT, 'src'), path.join(dir, 'src'), { recursive: true, filter: (from) => !from.startsWith(assets + path.sep) || from.startsWith(path.join(assets, 'js')) });
    fs.writeFileSync(path.join(dir, 'package.json'), '{"type":"module"}\n');
    const lib = (name) => import(pathToFileURL(path.join(dir, 'src', 'lib', name)).href);
    const site = await (await lib('data.mjs')).load({ today: TODAY });
    site.schools = loadSchools(path.join(dir, 'data', 'schools'));
    return { site, factsOf: (await lib('degree-facts.mjs')).degreeFacts };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

async function here() {
  const site = await (await import('../src/lib/data.mjs')).load({ today: TODAY });
  /* The records as written: load() adds to its own copy of them. */
  site.schools = loadSchools(path.join(ROOT, 'data', 'schools'));
  return site;
}

/** Universities whose facts this batch can have changed: their own record, or their country's. */
function touched(sha) {
  const edited = gitOut('diff', '--no-renames', '--name-only', sha, '--', 'data');
  const added = gitOut('ls-files', '--others', '--exclude-standard', '--', 'data');
  if (edited === null || added === null) throw new Error(`git cannot list what changed since ${sha}`);
  const names = `${edited}\n${added}`.split('\n').filter(Boolean);
  const pick = (dir) => new Set(names.map((f) => new RegExp(`^data/${dir}/([^/]+)\\.json$`).exec(f)?.[1]).filter(Boolean));
  return { names, schools: pick('schools'), countries: pick('countries') };
}

/** The school schema, asked about one degree or about a university without its degrees. */
function schoolSchema() {
  const set = new SchemaSet();
  for (const f of ['common.schema.json', 'school.schema.json']) set.add(f, JSON.parse(fs.readFileSync(path.join(ROOT, 'schemas', f), 'utf8')));
  set.add('degree', { $ref: 'school.schema.json#/$defs/programme' });
  return {
    degree: (p) => set.validate(p, 'degree'),
    school: (s) => set.validate({ ...s, programmes: [] }, 'school.schema.json'),
  };
}

/* --- Saying it --------------------------------------------------------------------- */

const line = (p) => `${p.place}${p.degree ? ` > ${p.degree}` : ''} > ${FACTS[p.fact]?.say || p.fact}\n    Wrong:  ${p.what}\n    To fix: ${p.fix}`;

function save(name, text) {
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, name), text);
  return `.cache/${name}`;
}

async function check() {
  const { sha, name } = findBase();
  if (!sha) {
    console.log(`✗ Cannot compare this batch: ${name} is not in this copy of the repository and could not be fetched.`);
    console.log('    Wrong:  Without main there is no telling what changed, so nothing was checked. This is not a pass.');
    console.log('    To fix: Run `git fetch origin main`, then run the check again. In CI, set BATCH_BASE as .github/workflows/deploy.yml does.');
    return 1;
  }
  const { names, schools, countries } = touched(sha);
  const against = sha.startsWith(name) ? sha.slice(0, 8) : `${name} (${sha.slice(0, 8)})`;
  if (!names.length) {
    console.log(`Batch: no records differ from ${against}, so there is nothing to compare.`);
    return 0;
  }
  const site = await here();
  const old = await siteAt(sha);
  const inBatch = new Set(schools);
  for (const s of [site, old.site]) for (const c of s.countries) if (countries.has(c.code)) for (const i of c.institutions) inBatch.add(i.key);
  const wanted = (key) => inBatch.has(key);
  /* Open on main and still open here: a batch cannot lift the pause for itself. */
  const open = newUniversitiesOpen(gitOut('show', `${sha}:docs/DECISIONS.md`)) && newUniversitiesOpen(fs.readFileSync(path.join(ROOT, 'docs', 'DECISIONS.md'), 'utf8'));
  const { problems, changed, newSchools, removed } = compareBatch(
    snapshot(old.site, wanted, old.factsOf), snapshot(site, wanted), { today: TODAY, open, schema: schoolSchema() });

  const what = `${count(changed.length, 'changed degree')} at ${count(new Set(changed.map((d) => d.key)).size, 'university', 'universities')}, compared with ${against}`;
  if (removed.length) console.log(`Note: ${count(removed.length, 'degree')} removed: ${removed.slice(0, 10).map((d) => d.href).join(', ')}${removed.length > 10 ? ', …' : ''}`);
  if (!problems.length) {
    console.log(`Batch: ${what}${newSchools.length ? `, ${count(newSchools.length, 'new university', 'new universities')}` : ''}. Nothing got worse and every edited text is about the degree.`);
    return 0;
  }
  const places = new Set(problems.map((p) => p.key)).size;
  console.log(`✗ ${count(problems.length, 'problem')} at ${count(places, 'university', 'universities')}. Checked ${what}.`);
  const kinds = new Map();
  for (const p of problems) { const k = FACTS[p.fact]?.say || p.fact; kinds.set(k, (kinds.get(k) || 0) + 1); }
  console.log(`  By fact: ${[...kinds].sort((x, y) => y[1] - x[1]).map(([k, n]) => `${k} ${n}`).join(', ')}.`);
  console.log('  Only what this batch changed is listed. Fix the record; do not change the check.\n');
  for (const p of problems.slice(0, SHOWN)) console.log(`✗ ${line(p)}\n`);
  if (problems.length > SHOWN) console.log(`… and ${problems.length - SHOWN} more, all in ${save('batch-problems.txt', `${problems.map(line).join('\n\n')}\n`)}`);
  return 1;
}

/* --- The work list ------------------------------------------------------------------- */

async function worklist() {
  const only = arg('--country')?.split(',');
  const site = await here();
  const inScope = new Map(site.countries.flatMap((c) => c.institutions.map((i) => [i.key, c.code])));
  console.log('Reading every degree. This takes about a minute.');
  const head = snapshot(site, (key) => !only || only.includes(inScope.get(key)));
  const problems = shortfalls(head, { today: TODAY });

  const countries = new Map();
  const at = (map, key, make) => { if (!map.has(key)) map.set(key, make()); return map.get(key); };
  for (const d of head.degrees.values()) {
    const c = at(countries, d.code, () => ({ name: d.country, degrees: 0, admissions: 0, open: new Set(), schools: new Map() }));
    c.degrees++;
    at(c.schools, d.key, () => ({ place: d.place, total: 0, problems: [] })).total++;
  }
  for (const p of problems) {
    const c = countries.get(p.code);
    c.open.add(p.href);
    if (p.kind === 'admissions') c.admissions++;
    c.schools.get(p.key).problems.push(p);
  }
  /* The owner's order: admissions text first, then the most degrees to finish. */
  const order = [...countries.entries()].filter(([, c]) => c.open.size).sort(([, a], [, b]) => b.admissions - a.admissions || b.open.size - a.open.size || a.name.localeCompare(b.name));
  const text = ['# Work list', '', `Made on ${TODAY} by \`npm run worklist\`. Do not edit or commit it. Start at the top.`, ''];
  for (const [code, c] of order) {
    text.push(`## ${c.name} (${code})`, '', `${c.open.size} of ${count(c.degrees, 'degree')} to finish, ${count(c.admissions, 'text')} about admissions.`, '');
    const list = [...c.schools.entries()].map(([key, s]) => ({ key, ...s, bad: s.problems.filter((p) => p.kind === 'admissions').length }))
      .filter((s) => s.problems.length).sort((a, b) => b.bad - a.bad || b.problems.length - a.problems.length);
    for (const s of list) {
      text.push(`### ${s.place}`, '', `File: \`data/schools/${s.key}.json\``, '');
      const lacks = (fact) => s.problems.filter((p) => p.kind === 'missing' && p.fact === fact);
      const all = Object.keys(FACTS).filter((f) => s.total > 1 && lacks(f).length === s.total);
      if (all.length) text.push(`- All ${s.total} degrees lack: ${all.map((f) => FACTS[f].say).join(', ')}.`);
      const once = all.filter((f) => SHARED.includes(f));
      if (once.length) text.push(`  If one answer is true for every degree, store it once in \`forDegrees\`: ${once.map((f) => FACTS[f].say).join(', ')}.`);
      const degrees = new Map();
      for (const p of s.problems) if (!(p.kind === 'missing' && all.includes(p.fact))) at(degrees, p.degree, () => []).push(p);
      for (const [name, ps] of degrees) {
        const miss = ps.filter((p) => p.kind === 'missing').map((p) => FACTS[p.fact].say);
        const about = ps.filter((p) => p.kind === 'admissions').map((p) => `\`${p.fact}\``);
        const rest = [...(about.length ? [`${about.join(' and ')} ${about.length > 1 ? 'are' : 'is'} about getting in, not the degree.`] : []),
          ...ps.filter((p) => !['missing', 'admissions'].includes(p.kind)).map((p) => `\`${p.fact}\`: ${p.what}`)];
        text.push(`- ${name}: ${[...rest, ...(miss.length ? [`Missing: ${miss.join(', ')}.`] : [])].join(' ')}`);
      }
      text.push('');
    }
  }
  if (!order.length) text.push('None.', '');
  const { thin, empty } = unfinishedPlaces(site.countries, only);
  text.splice(4, 0,
    '## Countries to finish (#401)', '', ...(thin.length ? thin.map((c) => `- ${c.name}: \`data/countries/${c.code}.json\` lacks ${c.lacks.map((k) => `\`${k}\``).join(' and ')}.`) : ['None.']), '',
    '# The eight facts (#402)', '');
  const records = [...(site.schools instanceof Map ? site.schools.values() : Object.values(site.schools))];
  const asked = (key) => inScope.has(key) && (!only || only.includes(inScope.get(key)));
  const unread = unreadGaps(records, (key) => !only || only.includes(inScope.get(key)));
  text.push('# Look once more (#402)', '', 'Marked as not found while old text was sorted; nobody opened the page. Record the fact, or put the day you looked in `gaps`.', '');
  const bySchool = new Map();
  for (const g of unread) at(bySchool, g.key, () => []).push(g);
  for (const [key, gs] of bySchool) text.push(`- \`data/schools/${key}.json\`: ${gs.map((g) => `${g.degree} (${g.facts.map((f) => FACTS[f].say).join(', ')})`).join('; ')}`);
  text.push('', '# Universities with no degree yet (#403)', '', ...(empty.length ? empty.map((s) => `- ${s.name}: \`data/schools/${s.key}.json\``) : ['None.']), '');
  const unclear = unclearPages(records, asked);
  text.push('# Easier to read', '', `Clear these when you open the university for another reason. “Not published” becomes what to ask or do. Notes: about ${MANY_NOTES.degree} on a degree and ${MANY_NOTES.university} on every degree of a university is plenty.`, '');
  for (const u of unclear) {
    const parts = [
      ...(u.shared ? [`${count(u.shared, 'shared text says', 'shared texts say')} “not published”`] : []),
      ...(u.degrees.length ? [`“not published” on ${u.degrees.length > 6 ? count(u.degrees.length, 'degree') : u.degrees.join(', ')}`] : []),
      ...(u.crowded.length ? [`many notes on ${u.crowded.map((d) => `${d.name} (${d.notes})`).join(', ')}`] : []),
      ...(u.everywhere > MANY_NOTES.university ? [`${u.everywhere} notes on every degree`] : []),
    ];
    text.push(`- \`data/schools/${u.key}.json\`: ${parts.join('; ')}`);
  }
  text.push(...(unclear.length ? [] : ['None.']), '');
  const file = save('worklist.md', `${text.join('\n')}\n`);
  save('worklist.json', `${JSON.stringify(problems, null, 1)}\n`);
  if (order.length) console.log(`\n${'Country'.padEnd(26)}${'Degrees'.padStart(9)}${'To finish'.padStart(11)}${'Admissions text'.padStart(17)}`);
  for (const [code, c] of order.slice(0, 15)) console.log(`${`${c.name} (${code})`.padEnd(26)}${String(c.degrees).padStart(9)}${String(c.open.size).padStart(11)}${String(c.admissions).padStart(17)}`);
  if (order.length > 15) console.log(`… and ${order.length - 15} more countries`);
  console.log(`\nMissing: ${Object.entries(FACTS).map(([f, x]) => `${x.say} ${problems.filter((p) => p.kind === 'missing' && p.fact === f).length}`).join(', ')}.`);
  console.log(`\nCountries lacking how you learn or how you apply: ${thin.length}. Universities with no degree yet: ${empty.length}. Degrees with a fact to look for once more: ${unread.length}.`);
  console.log(`Universities whose pages say “not published”: ${unclear.filter((u) => u.shared || u.degrees.length).length}. Degrees with more than ${MANY_NOTES.degree} notes of their own: ${unclear.reduce((n, u) => n + u.crowded.length, 0)}.`);
  console.log(`\nThe full list is ${file} (and .cache/worklist.json). Start at the top.`);
  return 0;
}

process.exitCode = await (process.argv.includes('--worklist') ? worklist() : check());
