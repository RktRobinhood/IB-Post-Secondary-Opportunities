/**
 * Fees at build time, in kroner first.
 *
 *   feeHtml(fee, { country, countryName })
 *
 * `fee` is the `fees` list degreeFacts() returns (issue #391), or one of them.
 * Always pass the whole list, so a student who has added a citizenship is
 * shown the one that applies. Always pass `country`, the code of the
 * university's country, and `countryName`: some rates are only for its own
 * citizens, or only for everyone else. An empty list is "Ask the university".
 *
 * It prints "About 21,000 kr. a year. Officially €2,771." and leaves the fee
 * itself on the element, which src/assets/js/currency.js reads to print it
 * again for the student's own currency and citizenship. The wording and the
 * rules are in src/assets/js/fee-format.js, the one place they live.
 *
 * Rates come from data/exchange-rates.json, each with its source and date. A
 * currency that is not in there is never converted.
 */
import fs from 'node:fs';
import { raw } from './html.mjs';
import { feesInner } from '../assets/js/fee-format.js';

const FILE = JSON.parse(fs.readFileSync(new URL('../../data/exchange-rates.json', import.meta.url), 'utf8'));
const HOMES = JSON.parse(fs.readFileSync(new URL('../../data/geo/homes.json', import.meta.url), 'utf8')).countries;

/** Units of each currency for one euro. */
export function euroRates(file = FILE) {
  const out = {};
  const rate = (code) => {
    const entry = file.rates[code];
    if (!entry) throw new Error(`data/exchange-rates.json has no ${code}, which another rate is fixed to.`);
    if (!file.sources[entry.source]) throw new Error(`data/exchange-rates.json: ${code} names no source.`);
    return (out[code] ??= (entry.units / (entry.perUnits || 1)) * (entry.per ? rate(entry.per) : 1));
  };
  for (const code of Object.keys(file.rates)) rate(code);
  return out;
}

export const RATES = euroRates();
export const RATES_DATE = FILE.asOf;
export const RATES_SOURCE = FILE.sources.ecb;
export const EU_EEA_SWISS = HOMES.filter((c) => c.euEeaSwiss).map((c) => c.code);

/** What a page says before a student has chosen anything. */
const DEFAULT_VIEW = { currency: 'DKK', citizenships: [], rates: RATES, euEeaSwiss: EU_EEA_SWISS };

const attr = (value) => String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

export function feeHtml(fee, { country = '', countryName = '' } = {}) {
  const fees = [fee].flat().filter(Boolean);
  const kept = fees.map(({ amount, currency, period, year, group, perYear, abroad, note }) => ({ amount, currency, period, year, group, perYear, abroad, note }));
  return raw(`<span class="fee" data-fees="${attr(JSON.stringify(kept))}"${country ? ` data-country="${attr(country)}"` : ''}${
    countryName ? ` data-country-name="${attr(countryName)}"` : ''}>${feesInner(fees, { ...DEFAULT_VIEW, country, countryName })}</span>`);
}
