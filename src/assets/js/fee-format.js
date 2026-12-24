/* How a fee is written, for the build and for the browser alike.
 *
 * Pure: no page, no storage. src/lib/currency.mjs prints with it at build time
 * and currency.js prints again with it when a student changes a setting, so a
 * fee cannot read one way in the page and another after a choice.
 *
 *   feeLines(fees, view) -> [{ main, official, who }]
 *
 * `fees`   a list of { amount, currency, period, year, group, perYear, abroad, note },
 *          as degreeFacts() in src/lib/degree-facts.mjs returns them
 *            period  'year' | 'semester' | 'credit' | 'programme'
 *            group   'eu-eea' | 'non-eu' | 'all' | 'citizens'
 *            perYear the same money for one year, where the record can say
 *            abroad  the rate for students from abroad: citizens of the
 *                    university's own country may pay less, so they ask
 *            note    what the amount leaves out or depends on, always printed
 * `view`   { currency, citizenships, country, countryName, rates, euEeaSwiss }
 *            country      the code of the country the university is in
 *            rates        { EUR: 1, DKK: 7.4758, … }, units for one euro
 *            euEeaSwiss   a Set or list of country codes
 *
 * The rules (docs/DECISIONS.md): the student's currency leads as "About …" and
 * the official amount stays beside it. With a citizenship, the best rate that
 * applies wins, and a fee that applies to nobody they are becomes "Ask the
 * university". Without one, every fee says who it is for. A currency with no
 * published rate shows the official amount only.
 */

export const ASK = 'Ask the university';

const PER = { year: ' a year', semester: ' a semester', credit: ' a credit', programme: ' for the whole degree' };
const formats = new Map();

/** An amount as a student reads it: "21,000 kr.", "€2,771", "US$1,000". */
export function money(amount, currency) {
  const digits = Number.isInteger(amount) ? 0 : 2;
  if (currency === 'DKK') return `${amount.toLocaleString('en', { minimumFractionDigits: digits, maximumFractionDigits: digits })} kr.`;
  const key = currency + digits;
  if (!formats.has(key)) formats.set(key, new Intl.NumberFormat('en', { style: 'currency', currency, minimumFractionDigits: digits, maximumFractionDigits: digits }));
  const text = formats.get(key).format(amount).replace(/\u00a0/g, ' ');
  return currency === 'USD' ? `US${text}` : text;
}

/** Another currency, or null when either rate is not published. */
export function convert(amount, from, to, rates) {
  if (from === to) return amount;
  return rates?.[from] && rates?.[to] ? (amount / rates[from]) * rates[to] : null;
}

/** To about two or three figures: 20,716 is 21,000 and 353,964 is 354,000. */
export function roughly(value) {
  const size = Math.floor(Math.log10(Math.max(1, value)));
  const step = 10 ** Math.max(0, size - 2, Math.min(3, size - 1));
  return Math.round(value / step) * step;
}

const has = (set, code) => (set instanceof Set ? set.has(code) : (set || []).includes(code));

/** Does this fee apply to someone with these citizenships? */
function applies(fee, { citizenships, country, euEeaSwiss }) {
  const european = citizenships.some((code) => has(euEeaSwiss, code));
  if (fee.group === 'all') return !(fee.abroad && citizenships.includes(country));
  if (fee.group === 'citizens') return citizenships.includes(country);
  if (fee.group === 'eu-eea') return european;
  if (fee.group === 'non-eu') return !european;
  return false;
}

function whoFor({ group, abroad }, { countryName }) {
  if (group === 'all' && abroad) return 'For students from abroad';
  if (group === 'eu-eea') return 'For EU, EEA and Swiss citizens';
  if (group === 'non-eu') return 'For citizens from outside the EU, EEA and Switzerland';
  if (group === 'citizens') return `For citizens of ${countryName ? theCountry(countryName) : 'that country'}`;
  return '';
}

/** "the United States", "the Netherlands", "Denmark". */
export function theCountry(name) {
  return /^(United |US |UK\b|Netherlands|Philippines|Bahamas|Maldives|Gambia|Dominican Rep|Czech Rep|Republic of|DR Congo|Central African|Seychelles|Comoros|British |Cayman |Cook |Marshall |Solomon |Falkland |Faroe |Northern Mariana|Turks |Pitcairn |Åland |Vatican|Isle of)/.test(name) ? `the ${name}` : name;
}

function line(fee, view) {
  const year = fee.perYear ?? (fee.period === 'year' ? fee.amount : null);
  const who = whoFor(fee, view);
  /* A note reads on from the amount it belongs to: "€2,771, with the tuition
     grant". One that says "about" goes in front. */
  const about = /^about\b,? ?/.test(fee.note || '');
  const note = (fee.note || '').replace(/^about\b,? ?/, '');
  const noted = (text) => (note ? `${text}, ${note}` : text);
  if (fee.amount === 0) return { main: noted('No tuition'), official: '', who };
  const official = `${money(fee.amount, fee.currency)}${PER[fee.period] || ''}`;
  const shown = convert(year ?? fee.amount, fee.currency, view.currency, view.rates);
  if (shown === null || (fee.currency === view.currency && (year === null || fee.period === 'year'))) return { main: noted(about ? `About ${official}` : official), official: '', who };
  return {
    main: `About ${money(roughly(shown), view.currency)}${year === null ? PER[fee.period] || '' : PER.year}`,
    official: noted(`Officially ${about ? 'about ' : ''}${fee.period === 'year' ? money(fee.amount, fee.currency) : official}`),
    who,
  };
}

export function feeLines(fees, view) {
  const list = (fees || []).filter((fee) => fee && Number.isFinite(fee.amount) && (fee.currency || fee.amount === 0));
  const mine = view.citizenships?.length ? view : null;
  if (!mine) return list.length ? list.map((fee) => line(fee, view)) : [{ main: ASK, official: '', who: '' }];
  /* The least per year. A price per credit is not set against a price per year:
     a yearly one is preferred, since it is the one a student can compare. */
  const cost = (fee) => {
    const yearly = fee.perYear ?? (fee.period === 'year' || fee.amount === 0 ? fee.amount : null);
    const amount = yearly ?? fee.amount;
    return [yearly === null ? 1 : 0, amount === 0 ? 0 : convert(amount, fee.currency, 'EUR', view.rates) ?? amount];
  };
  const [best] = list.filter((fee) => applies(fee, mine)).sort((a, b) => cost(a)[0] - cost(b)[0] || cost(a)[1] - cost(b)[1]);
  return [best ? line(best, view) : { main: ASK, official: '', who: '' }];
}

const esc = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** The inside of a `[data-fees]` element: "About 21,000 kr. a year. Officially €2,771." */
export function feesInner(fees, view) {
  const stop = (text) => esc(text) + (text.endsWith('.') ? '' : '.');
  return feeLines(fees, view).map(({ main, official, who }) => `<span class="fee__line"><b class="fee__main">${stop(main)}</b>${
    official ? ` <span class="fee__official">${stop(official)}</span>` : ''}${
    who ? ` <span class="fee__who">${stop(who)}</span>` : ''}</span>`).join(' ');
}
