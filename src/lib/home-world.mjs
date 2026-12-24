/**
 * The world as the welcome, the settings and the starting points need it:
 * every country a student can call home, and what the site has in each.
 * src/build.mjs writes it to assets/data/world.json; `src/pages/` reads it here.
 *
 * Built from data/geo/homes.json and the country records. A country on the
 * site takes its name, continent and position from its own record.
 */
import fs from 'node:fs';
import { continentOf } from './continents.mjs';
import { isEnglishStudyOption } from './schools.mjs';
import { RATES, RATES_DATE, RATES_SOURCE } from './currency.mjs';

const read = (name) => JSON.parse(fs.readFileSync(new URL(`../../data/geo/${name}.json`, import.meta.url), 'utf8'));
const HOMES = read('homes').countries;
const CONTINENTS = read('continents').continents;

/** @param positionOf a country's place on the map (centroid in destinations.mjs) */
export function homeWorld(site, positionOf) {
  const onSite = new Map(site.destinations.map((c) => [c.code, c]));
  const countries = {};
  for (const home of HOMES) {
    const c = onSite.get(home.code);
    const at = (c && positionOf(c)) || home;
    const n = c ? c.institutions.filter(isEnglishStudyOption).length : 0;
    countries[home.code] = {
      name: c?.name || home.name,
      continent: (c && continentOf(c)?.id) || home.continent,
      currency: home.currency,
      lat: +at.lat.toFixed(2), lon: +at.lon.toFixed(2),
      ...(n ? { n } : {}),
      ...(c ? { href: c.href } : {}),
      ...(home.euEeaSwiss ? { eu: 1 } : {}),
      ...(home.citizenship === false ? { territory: 1 } : {}),
    };
  }
  const missing = [...onSite.keys()].filter((code) => !countries[code]);
  if (missing.length) throw new Error(`data/geo/homes.json has no ${missing.join(', ')}, which the site covers.`);
  return {
    countries,
    continents: Object.fromEntries(CONTINENTS.map(({ id, name }) => [id, { name, href: `/countries/#${id}` }])),
    rates: RATES,
    ratesFrom: { date: RATES_DATE, title: RATES_SOURCE.title },
  };
}
