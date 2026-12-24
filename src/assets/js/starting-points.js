/* The three starting points — right here, nearby, worldwide — for any home.
 *
 * Pure, and shared: the build draws the default home with it
 * (`distanceDoors()` in src/pages/destinations.mjs) and the browser draws the
 * student's own (settings-panel.js). `world` is assets/data/world.json:
 *
 *   { countries: { cz: { name, continent, lat, lon, currency, n, href } },
 *     continents: { europe: { name, href } } }
 *
 * `n` is how many universities the site has there; a country without `n` is
 * somewhere a student can live but the site does not cover yet.
 */
import { theCountry } from './fee-format.js';

/** 'here', 'nearby' (the same continent) or 'far', for every country on the site. */
export function distances(world, home) {
  const continent = world.countries[home]?.continent;
  return Object.fromEntries(Object.entries(world.countries).filter(([, c]) => c.n)
    .map(([code, c]) => [code, code === home ? 'here' : c.continent === continent ? 'nearby' : 'far']));
}

const RAD = Math.PI / 180;
/* Where the faraway universities weigh most, so "Worldwide" turns the globe to
   them and not to one big country. */
function heart(list) {
  const v = list.reduce((s, c) => [
    s[0] + c.n * Math.cos(c.lat * RAD) * Math.cos(c.lon * RAD),
    s[1] + c.n * Math.cos(c.lat * RAD) * Math.sin(c.lon * RAD),
    s[2] + c.n * Math.sin(c.lat * RAD),
  ], [0, 0, 0]);
  const lat = Math.atan2(v[2], Math.hypot(v[0], v[1])) / RAD;
  return { lat: Math.round(Math.max(-20, Math.min(40, lat)) * 10) / 10, lon: Math.round((Math.atan2(v[1], v[0]) / RAD) * 10) / 10, alt: 99 };
}

const universities = (n) => `${n} ${n === 1 ? 'university' : 'universities'}`;

/** Three of { key, eyebrow, title, count, beyond, href, view, empty }. */
export function startingPoints(world, home) {
  const here = world.countries[home];
  const continent = world.continents[here.continent];
  const by = distances(world, home);
  const list = (key) => Object.entries(by).filter(([, d]) => d === key).map(([code]) => world.countries[code]);
  const sum = (key) => list(key).reduce((n, c) => n + c.n, 0);
  const near = sum('nearby');
  return [
    {
      key: 'here', eyebrow: 'Right here', title: here.name, href: here.href || '',
      count: here.n ? universities(here.n) : 'None listed yet',
      beyond: '', view: here.n ? { country: home } : {}, empty: !here.n,
    },
    {
      key: 'nearby', eyebrow: 'Nearby', title: continent.name, href: continent.href,
      count: near ? universities(near) : 'None listed yet', beyond: near && here.n ? ` beyond ${theCountry(here.name)}` : '',
      view: { region: here.continent, label: continent.name }, empty: !near,
    },
    {
      key: 'far', eyebrow: 'Explore', title: 'Worldwide', href: here.continent === 'europe' ? '/countries/#worldwide' : '/countries/#everywhere',
      count: universities(sum('far')), beyond: '',
      view: { camera: heart(list('far')), label: 'the world' }, empty: false,
    },
  ];
}
