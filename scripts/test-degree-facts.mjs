/**
 * src/lib/degree-facts.mjs: the closest source wins, a payer is never shown
 * someone else's fee, and what does not fit the fixed fields stays unknown.
 * Then the same function over every live record.
 */
import assert from 'node:assert/strict';
import { load } from '../src/lib/data.mjs';
import { degreeFacts, perYear } from '../src/lib/degree-facts.mjs';
import { SchemaSet } from '../src/lib/validate-schema.mjs';
import fs from 'node:fs';

const source = [{ title: 'Fees', url: 'https://x.test/fees' }];
const free = { amount: 0, currency: 'SEK', period: 'year', group: 'eu-eea' };
const country = { code: 'xx', forDegrees: { fees: { value: [free], sources: source, appliesTo: { ownership: 'public' } } } };
const degree = { name: 'Physics', credential: 'BSc', years: 3, url: 'https://x.test/physics' };
const facts = (p, school = {}, c = country) => degreeFacts(null, { institution: 'xx-a', programmes: [], ...school }, c, { ...degree, ...p });

/* Inheritance: one fact at a time, and only where the rule reaches. */
let f = facts({}, { ownership: 'public' });
assert.equal(f.fees[0].amount, 0);
assert.equal(f.from.fees, 'country');
assert.deepEqual(f.sources.fees, source, 'an inherited fact carries its source');
assert.equal(facts({}, { ownership: 'private' }).fees, null, 'a private university is not covered by a rule for public ones');
assert.equal(facts({}).fees, null, 'an unknown owner inherits nothing');

/* An exception on the degree beats the country, and speaks only for its payer. */
f = facts({ fees: [{ amount: 9000, currency: 'EUR', period: 'semester', group: 'eu-eea' }] }, { ownership: 'public' });
assert.deepEqual(f.fees.map((x) => [x.amount, x.perYear, x.from]), [[9000, 18000, 'degree']]);
f = facts({ fees: [{ amount: 9000, currency: 'EUR', period: 'year', group: 'non-eu' }] }, { ownership: 'public' });
assert.deepEqual(f.fees.map((x) => [x.group, x.amount, x.from]), [['non-eu', 9000, 'degree'], ['eu-eea', 0, 'country']]);
f = facts({ fees: [{ amount: 5000, currency: 'EUR', period: 'year', group: 'all' }] }, { ownership: 'public' });
assert.equal(f.fees.length, 1, 'a fee for everyone leaves no room for a rule above');

/* A yearly fee only where the record says enough. */
assert.equal(perYear({ amount: 30000, period: 'programme' }, 3), 10000);
assert.equal(perYear({ amount: 30000, period: 'programme' }, null), null);
assert.equal(perYear({ amount: 20, period: 'credit' }, 3), null);
assert.equal(perYear({ amount: 20, period: 'credit', creditsPerYear: 60 }, 3), 1200);

/* Needs: points from the university, subjects from the degree. */
const uni = { forDegrees: { ibNeeds: { value: { points: 28, complete: true }, sources: source } } };
f = facts({ ibNeeds: { subjects: [{ subject: 'physics', level: 'HL' }], complete: true } }, uni);
assert.equal(f.needs.points, 28);
assert.deepEqual(f.needs.subjects, [{ subject: 'physics', level: 'HL', grade: null }]);
assert.equal(f.needs.status, 'ready');
assert.equal(facts({ ibNeeds: { subjects: [{ subject: 'physics', level: 'HL' }], complete: false } }, uni).needs.status, 'unknown');
assert.equal(facts({ ib: 'Maths at a good level.' }).needs.status, 'unknown');

/* Nothing recorded is null, never invented. */
f = facts({ years: null });
for (const name of ['hook', 'study', 'needs', 'decided', 'years', 'start', 'closing', 'fees', 'careers', 'kind', 'applyThrough']) assert.equal(f[name], null, name);

/* The schema counts words and holds the fixed lists. */
const set = new SchemaSet();
for (const name of ['common', 'school', 'country']) set.add(`${name}.schema.json`, JSON.parse(fs.readFileSync(new URL(`../schemas/${name}.schema.json`, import.meta.url), 'utf8')));
const school = (p, extra = {}) => set.validate({ institution: 'xx-a', name: 'A', country: 'xx', ...extra, programmes: [{ ...degree, field: 'other', ...p }] }, 'school.schema.json').length;
assert.equal(school({ hook: 'You study how matter and energy behave.' }), 0);
assert.equal(school({ hook: 'word '.repeat(26) }), 1);
assert.equal(school({ kind: 'Diploma' }), 1);
assert.equal(school({}, { universityType: 'Polytechnic' }), 1);
assert.equal(school({}, { forDegrees: { fees: { value: [free] } } }), 1, 'a fact for every degree needs its source');

/* Every live degree. */
const site = await load();
let count = 0;
for (const c of site.countries) for (const inst of c.institutions) for (const p of inst.school.programmes) {
  const x = degreeFacts(site, inst, c, p);
  const at = `${inst.key}/${p.slug}`;
  count++;
  if (x.needs?.status === 'ready') assert.ok(x.needs.points || x.needs.subjects.length || x.needs.choices.length, `${at}: ready with nothing to check`);
  for (const n of [...(x.needs?.subjects || []), ...(x.needs?.choices || []).flatMap((q) => q.from)]) {
    const known = site.ibSubjects.find((s) => s.id === n.subject);
    assert.ok(n.subject === 'any' || known?.levels.includes(n.level), `${at}: ${n.subject} ${n.level} is not an IB course`);
  }
  for (const fee of x.fees || []) assert.ok(fee.from === 'degree' || fee.sources.length, `${at}: an inherited fee has no source`);
  for (const d of x.dates) assert.match(d.iso, /^\d{4}-\d{2}-\d{2}$/, at);
}
assert.ok(count > 3000);

/* Denmark's nested records are read: maths, English and a science at AAU. */
const dk = site.countries.find((c) => c.code === 'dk');
const aau = dk.institutions.find((i) => i.key === 'dk-aau');
const energy = degreeFacts(site, aau, dk, aau.school.programmes.find((p) => /energy/i.test(p.name)));
assert.equal(energy.needs.status, 'ready');
console.log(`degree facts: ${count} degrees read, all assertions passed`);
