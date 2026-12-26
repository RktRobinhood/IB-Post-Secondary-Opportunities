/** The student's settings (#396): how a fee reads, the rates behind it, the
 *  list of homes and the three starting points. No build needed. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { feeLines, convert, roughly } from '../src/assets/js/fee-format.js';
import { feeHtml, euroRates, RATES, EU_EEA_SWISS } from '../src/lib/currency.mjs';
import { load } from '../src/lib/data.mjs';
import { degreeFacts } from '../src/lib/degree-facts.mjs';
import { startingPoints, distances } from '../src/assets/js/starting-points.js';

const read = (file) => JSON.parse(fs.readFileSync(new URL(`../data/${file}`, import.meta.url), 'utf8'));
let failed = 0;
function check(name, test) {
  try { test(); console.log(`  ok    ${name}`); } catch (error) { failed++; console.log(`  FAIL  ${name}\n        ${error.message}`); }
}

const year = (amount, currency, group) => ({ amount, currency, period: 'year', group });
const view = (over = {}) => ({ currency: 'DKK', citizenships: [], country: 'nl', countryName: 'Netherlands', rates: RATES, euEeaSwiss: EU_EEA_SWISS, ...over });
const says = (fees, over) => feeLines(fees, view(over)).map((l) => [l.main, l.official, l.who].filter(Boolean).join('. ')).join(' | ');
const text = (html) => String(html.value ?? html).replace(/<[^>]*>/g, '');
const EU = year(2771, 'EUR', 'eu-eea'), REST = year(13400, 'EUR', 'non-eu');
const FOR_EU = 'For EU, EEA and Swiss citizens';

check('a page without JavaScript leads with kroner and keeps the official amount', () => {
  assert.equal(text(feeHtml(year(2771, 'EUR', 'all'))), 'About 21,000 kr. a year. Officially €2,771.');
  assert.match(String(feeHtml(EU).value ?? feeHtml(EU)), /data-fees="\[\{&quot;amount&quot;:2771/);
  assert.equal(text(feeHtml([])), 'Ask the university.');
});
check('without a citizenship every fee says who it is for', () => {
  assert.equal(says([EU]), `About 21,000 kr. a year. Officially €2,771. ${FOR_EU}`);
  assert.equal(feeLines([EU, REST], view()).length, 2);
});
check('with a citizenship the best rate that applies wins', () => {
  assert.match(says([EU, REST], { citizenships: ['us', 'de'] }), /€2,771/);
  for (const code of ['no', 'is', 'li', 'ch']) assert.match(says([EU, REST], { citizenships: [code] }), /€2,771/, code);
  assert.match(says([EU, REST], { citizenships: ['gb'] }), /€13,400/);
  assert.match(says([year(9790, 'GBP', 'citizens'), year(39700, 'GBP', 'all')], { citizenships: ['gb'], country: 'gb' }), /£9,790/);
  assert.match(says([year(9790, 'GBP', 'citizens'), year(39700, 'GBP', 'all')], { citizenships: ['us'], country: 'gb' }), /£39,700/);
});
check('an EU fee alone sends anyone else to the university', () => {
  assert.equal(says([EU], { citizenships: ['us'] }), 'Ask the university');
});
check('a price per credit never beats a price per year', () => {
  assert.match(says([{ amount: 900, currency: 'USD', period: 'credit', group: 'all' }, year(30000, 'USD', 'all')], { citizenships: ['us'] }), /a year/);
});
check('free, semester and same-currency fees read plainly', () => {
  assert.equal(says([year(0, 'DKK', 'eu-eea')]), `No tuition. ${FOR_EU}`);
  assert.equal(says([year(2771, 'EUR', 'all')], { currency: 'EUR' }), '€2,771 a year');
  assert.match(says([{ amount: 60000, currency: 'CZK', period: 'semester', perYear: 120000, group: 'all' }]), /^About [\d,]+ kr\. a year\. Officially CZK 60,000 a semester$/);
});
check('a rate for students from abroad is not shown to the country\'s own citizens', () => {
  const fee = { ...year(57100, 'AUD', 'all'), abroad: true };
  assert.match(says([fee], { country: 'au' }), /For students from abroad$/);
  assert.match(says([fee], { country: 'au', citizenships: ['nz'] }), /A\$57,100/);
  assert.equal(says([fee], { country: 'au', citizenships: ['au'] }), 'Ask the university');
});
check('what an amount leaves out is always said', () => {
  assert.equal(says([{ ...EU, note: 'with the tuition grant' }]), `About 21,000 kr. a year. Officially €2,771, with the tuition grant. ${FOR_EU}`);
  assert.equal(says([{ ...year(0, null, 'eu-eea'), note: 'plus a semester fee' }]), `No tuition, plus a semester fee. ${FOR_EU}`);
  assert.match(says([{ ...year(3418, 'USD', 'all'), note: 'about, an estimate' }]), /Officially about US\$3,418, an estimate$/);
});
check('a currency with no published rate is never converted', () => {
  // A missing-rate fixture remains valid when the real data gains a rate.
  const { KES: omitted, ...missingRates } = RATES;
  assert.equal(missingRates.KES, undefined);
  assert.equal(says([year(300000, 'KES', 'all')], { rates: missingRates }), 'KES 300,000 a year');
  assert.equal(convert(1, 'KES', 'DKK', missingRates), null);
});
check('published KES and MAD rates convert and retain official amounts', () => {
  for (const code of ['KES', 'MAD']) assert.ok(Number.isFinite(RATES[code]) && RATES[code] > 0, code);
  assert.match(says([year(514800, 'KES', 'all')]), /^About [\d,]+ kr\. a year\. Officially KES 514,800/);
  assert.match(says([year(96000, 'MAD', 'all')]), /^About [\d,]+ kr\. a year\. Officially MAD 96,000/);
});
check('published JOD and KWD rates convert and retain official amounts', () => {
  for (const code of ['JOD', 'KWD']) assert.ok(Number.isFinite(RATES[code]) && RATES[code] > 0, code);
  assert.match(says([year(9000, 'JOD', 'all')]), /^About [\d,]+ kr\. a year\. Officially JOD 9,000/);
  assert.match(says([year(8000, 'KWD', 'all')]), /^About [\d,]+ kr\. a year\. Officially KWD 8,000/);
});
check('published NGN and NPR rates convert and retain official amounts', () => {
  for (const code of ['NGN', 'NPR']) assert.ok(Number.isFinite(RATES[code]) && RATES[code] > 0, code);
  assert.match(says([year(1063037, 'NGN', 'all')]), /^About [\d,]+ kr\. a year\. Officially NGN 1,063,037/);
  assert.match(says([year(480000, 'NPR', 'all')]), /^About [\d,]+ kr\. a year\. Officially NPR 480,000/);
});
check('published OMR peg converts and retains official amounts', () => {
  assert.ok(Number.isFinite(RATES.OMR) && RATES.OMR > 0);
  assert.match(says([year(7800, 'OMR', 'all')]), /^About [\d,]+ kr\. a year\. Officially OMR 7,800/);
});
check('published AZN and BHD rates retain official amounts', () => {
  for (const code of ['AZN', 'BHD']) assert.ok(Number.isFinite(RATES[code]) && RATES[code] > 0, code);
  assert.match(says([year(7500, 'AZN', 'all')]), /^About [\d,]+ kr\. a year\. Officially AZN 7,500/);
  assert.match(says([year(4500, 'BHD', 'all')]), /^About [\d,]+ kr\. a year\. Officially BHD 4,500/);
});
check('every rate has a source, a date and a sane value', () => {
  const file = read('exchange-rates.json');
  assert.match(file.asOf, /^\d{4}-\d\d-\d\d$/);
  for (const [code, rate] of Object.entries(RATES)) assert.ok(rate > 0 && Number.isFinite(rate), code);
  assert.throws(() => euroRates({ sources: {}, rates: { XXX: { units: 1, source: 'none' } } }), /names no source/);
  assert.equal(roughly(353964), 354000);
});

const homes = read('geo/homes.json').countries;
const by = Object.fromEntries(homes.map((c) => [c.code, c]));
check('home lists every country, each with a continent, currency and place', () => {
  assert.equal(new Set(homes.map((c) => c.code)).size, homes.length);
  assert.ok(homes.length >= 195);
  const continents = new Set(['africa', 'asia', 'europe', 'north-america', 'oceania', 'south-america']);
  for (const c of homes) {
    assert.ok(c.name && /^[A-Z]{3}$/.test(c.currency) && Number.isFinite(c.lat) && Number.isFinite(c.lon), c.code);
    assert.ok(continents.has(c.continent) || c.citizenship === false, `${c.code} ${c.continent}`);
  }
  for (const file of fs.readdirSync(new URL('../data/countries/', import.meta.url)).filter((f) => /^[a-z]{2}\.json$/.test(f))) assert.ok(by[file.slice(0, 2)], file);
});
check('the EU, EEA and Switzerland are 31 countries', () => {
  assert.deepEqual([...EU_EEA_SWISS].sort(), 'at be bg ch cy cz de dk ee es fi fr gr hr hu ie is it li lt lu lv mt nl no pl pt ro se si sk'.split(' '));
});

const place = (code, n) => ({ name: by[code].name, continent: by[code].continent, lat: by[code].lat, lon: by[code].lon, ...(n ? { n, href: `/destinations/${code}/` } : {}) });
const world = {
  countries: { dk: place('dk', 18), de: place('de', 20), us: place('us', 1), nz: place('nz', 6), fj: place('fj') },
  continents: { europe: { name: 'Europe', href: '/countries/#europe' }, 'north-america': { name: 'North America', href: '/countries/#north-america' }, oceania: { name: 'Oceania', href: '/countries/#oceania' } },
};
const read3 = (home) => startingPoints(world, home).map((p) => `${p.title}: ${p.count}${p.beyond}`);
check('the starting points are home, its continent and the rest', () => {
  assert.deepEqual(read3('dk'), ['Denmark: 18 universities', 'Europe: 20 universities beyond Denmark', 'Worldwide: 7 universities']);
  assert.deepEqual(read3('us'), ['United States: 1 university', 'North America: None listed yet', 'Worldwide: 44 universities']);
  assert.deepEqual(distances(world, 'nz'), { dk: 'far', de: 'far', us: 'far', nz: 'here' });
});
check('a home with nothing listed is still a home', () => {
  const [here, near] = startingPoints(world, 'fj');
  assert.deepEqual([here.title, here.count, here.empty, here.href], ['Fiji', 'None listed yet', true, '']);
  assert.equal(near.count, '6 universities');
});

/* Every fee on the site, as degreeFacts() gives it. */
const site = await load();
check('every published fee reads, in kroner and for any passport', () => {
  let count = 0;
  for (const inst of site.institutionCatalogue.all) {
    const country = site.countries.find((c) => c.code === inst.country);
    for (const p of inst.school?.programmes || []) {
      const { fees } = degreeFacts(site, inst, country, p);
      if (!fees) continue;
      count++;
      const own = { country: inst.country, countryName: country?.name };
      for (const f of fees) assert.ok(f.amount === 0 || RATES[f.currency], `no published rate for ${f.currency}`);
      assert.equal(feeLines(fees, view(own)).length, fees.length, `${inst.id} ${p.name}`);
      assert.doesNotMatch(text(feeHtml(fees, own)), /null|undefined|NaN/, `${inst.id} ${p.name}`);
      const paid = says(fees, { ...own, citizenships: ['us'] });
      assert.ok(!paid.includes('For EU'), `${inst.id} ${p.name}: an EU fee shown to a US citizen`);
    }
  }
  assert.ok(count > 0);
  console.log(`        ${count} degrees`);
});

console.log(failed ? `\n${failed} failing` : '\nall settings checks pass');
process.exit(failed ? 1 : 0);
