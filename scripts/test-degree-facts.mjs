/**
 * src/lib/degree-facts.mjs: the closest source wins, a payer is never shown
 * someone else's fee, and what does not fit the fixed fields stays unknown.
 * Then the same function over every live record.
 */
import assert from 'node:assert/strict';
import { load } from '../src/lib/data.mjs';
import { degreeFacts, sideOf, perYear } from '../src/lib/degree-facts.mjs';
import { notesFor } from '../src/lib/schools.mjs';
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

/* "No tuition" comes from the country, and every exception to it holds. */
const live = (key) => {
  const c = site.countries.find((x) => x.code === key.slice(0, 2));
  const inst = c.institutions.find((i) => i.key === key);
  return inst.school.programmes.map((p) => ({ p, x: degreeFacts(site, inst, c, p) }));
};
const euFee = (x) => (x.fees || []).find((q) => q.group === 'eu-eea' || q.group === 'all');
for (const key of ['dk-aau', 'se-uu', 'fi-hamk', 'no-uia', 'de-hs-fulda', 'at-aau']) {
  for (const { p, x } of live(key)) assert.ok(euFee(x)?.amount === 0 && euFee(x).from === 'country', `${key}/${p.slug}: EU students pay no tuition here`);
}
for (const key of ['dk-international-business-academy-iba', 'no-bi', 'no-kristiania', 'de-constructor', 'de-whu', 'de-bcb', 'at-modul', 'at-imc-krems', 'mt-qmul-malta']) {
  for (const { p, x } of live(key)) assert.notEqual(euFee(x)?.amount, 0, `${key}/${p.slug}: charges tuition`);
}
for (const c of site.countries) for (const inst of c.institutions) for (const p of inst.school.programmes) {
  const x = euFee(degreeFacts(site, inst, c, p));
  if (x?.from !== 'degree' && x?.amount === 0 && p.tuitionEuEea) assert.match(p.tuitionEuEea, /^(Free|No tuition|No fees)/, `${inst.key}/${p.slug}: inherits "no tuition" against its own record`);
}

/* Lapland's Tourism page does not explain Nursing. */
const lapland = site.countries.find((c) => c.code === 'fi').institutions.find((i) => i.key === 'fi-lapland-uas').school;
assert.ok(lapland.programmes.length, 'Lapland has degrees to check');
for (const { p, x } of live('fi-lapland-uas'))
  if (!/Nursing/.test(p.name)) assert.doesNotMatch(JSON.stringify(x.more), /Nursing/, `${p.slug} explains Nursing`);

/* A degree's own note replaces the university's note of the same name. */
const fulda = Object.fromEntries(live('de-hs-fulda').map(({ p, x }) => [p.name, x.more.needs.filter((n) => n.heading === 'English proof')]));
assert.deepEqual(fulda['Global Health'].map((n) => n.from), ['degree']);
assert.deepEqual(fulda['Food Technology'].map((n) => n.from), ['university']);
/* A note for some degrees reaches only those, and names real ones. */
const told = live('de-hs-fulda').filter(({ x }) => x.more.study.some((n) => n.heading === 'Choose English')).map(({ p }) => p.name);
assert.deepEqual(told.sort(), ['Food Technology', 'Industrial Biotechnology', 'Industrial Engineering Life Sciences']);
for (const c of site.countries) for (const inst of c.institutions) for (const n of inst.school.forDegrees?.more || []) {
  for (const name of n.only || []) assert.ok(inst.school.programmes.some((p) => p.name === name), `${inst.key}: a note is only for "${name}", which is not one of its degrees`);
}
/* What the student does hangs below the branch, what reaches them above. Real
   labels, each with the kind its record gives it. */
const hard = { consequence: 'hard' };
for (const [side, label, more] of [
  ['you', 'Have your IB coordinator register you for IB results'],
  ['you', 'AU: general final documents; same-year IB online results exception'],
  ['you', 'DTU: arrange IB online results access (173405)'],
  ['you', 'Accept your offer, 14:00 Denmark', { kind: 'decision' }],
  ['you', 'Group B response to admission offer', { kind: 'decision' }],
  ['you', 'Final IB results due at 14:00 Danish time if admitted', { kind: 'documents', ...hard }],
  ['you', 'Winter session closes, 15:00 Italian time (results mid March)', { kind: 'closes', ...hard }],
  ['you', 'Absalon: preliminary results if your exam finishes later', hard],
  ['you', 'Poznan University of Medical Sciences - entrance exam and open day, Oslo'],
  ['you', 'VSE Prague, Bachelor of International Business - second-round deadline, if a second round is announced'],
  ['you', 'LSMU - entrance tests and motivational interviews begin'],
  ['news', 'IB results released'],
  ['news', 'IB May-session results release; SEA delivery must be arranged'],
  ['news', 'Offers and quota 1 cut-offs published'],
  ['news', 'Optagelse.dk opens for the 2027 intake'],
  ['news', 'NUS outcome for May 2027 IB candidates'],
  ['news', 'International UAS Exam — results'],
  ['news', 'Round 3 decisions sent by', { kind: 'decision' }],
  ['news', 'American University of Sharjah — first day of classes'],
]) assert.equal(sideOf({ label, date: '2027-05-01', ...more }), side, label);

console.log(`degree facts: ${count} degrees read, all assertions passed`);
