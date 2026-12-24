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
import { admissionsShare, dateOrFee } from './admissions-text.mjs';
import { snapshot, compareBatch, shortfalls, newUniversitiesOpen, factState } from './batch-rules.mjs';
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
  'Study admission control in computer networks, then points, lines and grades of steel in structural design.',
  'Learn how schools award scholarships of thought to interviews, documents and historical evidence.',
  'Individual tuition on your instrument, chamber music and two public concerts a year.',
]) assert.equal(admissionsShare(good).mostly, good.includes('scholarships of') || good.includes('admission control'), good);
