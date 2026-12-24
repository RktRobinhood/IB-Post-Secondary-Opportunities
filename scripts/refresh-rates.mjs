/**
 * Refreshes the European Central Bank rates in data/exchange-rates.json from
 * the bank's own daily file. The other sources are left as they are: most are
 * fixed to another currency.
 *
 *   node scripts/refresh-rates.mjs
 */
import fs from 'node:fs';

const FROM = 'https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml';
const FILE = new URL('../data/exchange-rates.json', import.meta.url);

/* `--file=<path>` reads a saved copy of the bank's file instead. */
const saved = process.argv.find((a) => a.startsWith('--file='))?.slice(7);
const xml = saved ? fs.readFileSync(saved, 'utf8') : await fetch(FROM).then((r) => {
  if (!r.ok) throw new Error(`${FROM} answered ${r.status}`);
  return r.text();
});
const date = xml.match(/time='(\d{4}-\d\d-\d\d)'/)?.[1];
const published = new Map([...xml.matchAll(/currency='([A-Z]{3})' rate='([\d.]+)'/g)].map((m) => [m[1], Number(m[2])]));
if (!date || published.size < 20) throw new Error('The file does not look like the bank’s daily rates; nothing was changed.');

const data = JSON.parse(fs.readFileSync(FILE, 'utf8'));
for (const [code, entry] of Object.entries(data.rates)) {
  if (entry.source !== 'ecb' || code === 'EUR') continue;
  if (!published.has(code)) throw new Error(`The bank no longer publishes ${code}; give it another source first.`);
  const units = published.get(code);
  if (Math.abs(units / entry.units - 1) > 0.15) console.warn(`${code} moved from ${entry.units} to ${units}. Check it.`);
  entry.units = units;
}
data.asOf = date;
data.checked = new Date().toISOString().slice(0, 10);
Object.assign(data.sources.ecb, { url: FROM, date });
fs.writeFileSync(FILE, `${JSON.stringify(data, null, 2)}\n`);
console.log(`${published.size} rates published ${date}.`);
