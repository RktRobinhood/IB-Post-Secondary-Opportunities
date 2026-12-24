/**
 * "Why this one?" on a university's page is made only of words already in its
 * record (src/lib/university-why.mjs, #395): whole sentences, one or two, and
 * nothing at all rather than filler.
 */
import assert from 'node:assert/strict';
import { load } from '../src/lib/data.mjs';
import { whySentences } from '../src/lib/university-why.mjs';

const site = await load();
const plain = (s) => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
let said = 0;
for (const c of site.countries) {
  for (const inst of c.institutions) {
    const why = whySentences(inst, c.name);
    if (!why) continue;
    said++;
    const words = why.split(/\s+/).length;
    assert.ok(words <= 45, `${inst.key}: ${words} words`);
    assert.match(why, /^[\p{Lu}\p{N}“"].*[.!?]["”]?$/u, `${inst.key}: not whole sentences: ${why}`);
    assert.doesNotMatch(why, /\b\d+ (?:degrees|programmes|courses)\b|\bdeadlines?\b|[€£$]\s?\d|\bdeposit\b/i, `${inst.key}: ${why}`);
    const own = plain([inst.note, inst.about, inst.summary, ...(inst.knownFor || [])].join(' '));
    const from = why.startsWith('Known for ') ? (inst.knownFor || []).map(plain).filter((k) => plain(why).includes(k)) : null;
    if (from?.length) continue;
    for (const part of why.split(/(?<=[.!?])\s+/)) assert.ok(own.includes(plain(part)), `${inst.key}: "${part}" is not in its record`);
  }
}
assert.ok(said > 300, `only ${said} universities say why`);
assert.equal(whySentences({ name: 'X', about: 'Applications close on 15 March. Tuition is €4,000 a year.' }, 'Y'), '', 'admissions and fees are not a reason to choose a university');
console.log(`  ok    ${said} universities say why in their record's own words; the rest say nothing`);
