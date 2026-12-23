/* The living atlas: what happens on the paper map between its pins.
 *
 * globe.js owns the camera, the land and every click that matters. This layer
 * is one canvas under the pins. It asks where a point on the sphere is on
 * screen, works out where the open water is, and keeps a small cast there:
 * ships sailing old sea routes from port to port, wildlife that surfaces now
 * and then, surf on the coasts, and landmarks on land that no pin is using.
 * Monsters are an event: one at a time, seldom, each from its own waters, and
 * sometimes after a ship. Everything answers a press.
 *
 * It is scenery for a map of universities. It stays small, sparse and pale
 * enough that the pins are the first thing seen, and it never labels itself. It is decoration:
 * hidden from assistive technology, never over a pin, and still when asked.
 *
 * Nothing loops. Who appears, where, when and for how long is drawn from
 * weights for that part of the world. */
import { INK, SHIPS, CREATURES, LANDMARKS, rose, grasp } from './atlas-art.js';
import { ANIMALS } from './atlas-animals.js';
import { FAUNA, flight } from './atlas-fauna.js';
import { SITES } from './atlas-sites.js';
import { HERITAGE } from './atlas-heritage.js';
import { CULTURE, BOATS } from './atlas-culture.js';
import { WATER_BODIES } from './atlas-lakes.js';
import { createWater } from './atlas-water.js';

/** Everything that stands on the land. */
export const FIGURES = { ...LANDMARKS, ...SITES, ...HERITAGE, ...CULTURE };
/** Everything that walks about on it. */
export const HERD = { ...ANIMALS, ...FAUNA };

const D2R = Math.PI / 180, TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = (a, b, x) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
const rand = (a, b) => a + Math.random() * (b - a);
const toXYZ = (lat, lon) => { const la = lat * D2R, lo = lon * D2R, c = Math.cos(la); return [c * Math.sin(lo), Math.sin(la), c * Math.cos(lo)]; };
const arc = (a, b) => Math.acos(clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1));
/** A key of { key: weight }, by chance. */
export function weighted(table, roll = Math.random()) {
  const all = Object.entries(table), total = all.reduce((s, [, w]) => s + w, 0);
  let x = roll * total;
  for (const [k, w] of all) if ((x -= w) < 0) return k;
  return all.at(-1)?.[0] || '';
}

/* ---- Who belongs where --------------------------------------------------- */

/* First match wins: [south, north, west, east, ships, wildlife, monsters]. A
   cast member is 'kind' or 'kind:variant', with a weight. Ships here only fill
   in where no named route passes. Monsters are each region's own: the kraken of
   Norway, Umibozu, who asks Japanese sailors for a ladle to sink them with,
   the Hydra of Lerna, Charybdis in the strait of Messina. */
export const WATERS = [
  [66, 90, -180, 180, { longship: 3, 'tallship:dutch': 1 }, { 'iceberg:bear': 5, 'whale:blue': 3 }, { kraken: 2, serpent: 1 }],
  [-90, -52, -180, 180, { 'tallship:british': 2, 'tallship:clipper': 1 }, { 'iceberg:penguins': 5, 'whale:blue': 3 }, { oldone: 3, angler: 1 }],
  [55.4, 60.5, -8.5, -0.5, { longship: 3, 'tallship:british': 3 }, { 'whale:blue': 2, 'dolphins:dolphin': 2 }, { nessie: 7, kraken: 1 }],
  [53.4, 66, 9.5, 31, { longship: 4, cog: 4 }, { 'dolphins:dolphin': 3 }, { serpent: 3, kraken: 1 }],
  [57.5, 66, -40, 9.5, { longship: 6, 'tallship:british': 1 }, { 'whale:blue': 4, 'dolphins:orca': 2 }, { kraken: 5, serpent: 1 }],
  [53, 57.5, -1, 9.5, { longship: 4, cog: 2, 'tallship:dutch': 2 }, { 'dolphins:dolphin': 2, 'whale:blue': 1 }, { kraken: 5, serpent: 2 }],
  [48, 57.5, -16, 9.5, { 'tallship:british': 5, 'tallship:dutch': 3, 'tallship:french': 2 }, { 'whale:blue': 2, 'dolphins:dolphin': 3 }, { serpent: 3, kraken: 2, nessie: 1 }],
  [33, 41, 18, 30, { galley: 6 }, { 'dolphins:dolphin': 5, turtle: 3 }, { hydra: 7, charybdis: 1 }],
  [30, 47, -5.5, 42, { galley: 6, nau: 1 }, { 'dolphins:dolphin': 5, turtle: 2 }, { charybdis: 4, hydra: 2, serpent: 1 }],
  [28, 48, -30, -5.5, { nau: 6, 'tallship:spanish': 2 }, { 'whale:blue': 3, 'dolphins:dolphin': 4 }, { kraken: 3, angler: 2 }],
  [23, 36, -76, -58, { 'tallship:ghost': 6, 'tallship:pirate': 2 }, { 'dolphins:dolphin': 2, turtle: 2 }, { angler: 3, 'kraken:lusca': 2 }],
  [8, 31, -98, -58, { 'tallship:pirate': 5, 'tallship:spanish': 4 }, { turtle: 4, 'dolphins:dolphin': 4 }, { 'kraken:lusca': 6 }],
  [31, 66, -82, -40, { 'tallship:clipper': 5, 'tallship:british': 3 }, { 'whale:white': 2, 'whale:sperm': 3, 'dolphins:dolphin': 1 }, { serpent: 4, angler: 1 }],
  [30, 66, -180, -110, { 'tallship:clipper': 3, 'tallship:british': 2 }, { 'dolphins:orca': 5, 'whale:blue': 3 }, { kraken: 4, serpent: 2 }],
  [-60, 30, -130, -66, { 'tallship:spanish': 6 }, { 'whale:sperm': 3, 'dolphins:dolphin': 3, turtle: 2 }, { oldone: 5, angler: 1 }],
  [-52, 8, -66, 5, { nau: 4, 'tallship:spanish': 2 }, { 'whale:blue': 3, 'dolphins:dolphin': 3 }, { angler: 3, kraken: 1 }],
  [8, 28, -30, -12, { nau: 4 }, { 'dolphins:dolphin': 3, turtle: 1 }, { angler: 2, kraken: 1 }],
  [30, 50, 128.5, 180, { bezaisen: 6 }, { 'whale:blue': 2, 'dolphins:dolphin': 2, turtle: 1 }, { umibozu: 6, 'serpent:wyrm': 3 }],
  [21, 42, 105, 128.5, { junk: 7 }, { turtle: 3, 'dolphins:dolphin': 3 }, { 'serpent:wyrm': 5, umibozu: 1 }],
  [-11, 21, 92, 130, { junk: 4, dhow: 2 }, { turtle: 4, 'dolphins:dolphin': 3 }, { 'serpent:bakunawa': 6 }],
  [-35, 31, 32, 92, { dhow: 7 }, { turtle: 3, 'dolphins:dolphin': 3, 'whale:sperm': 1 }, { 'serpent:bakunawa': 2, angler: 2, kraken: 1 }],
  [-52, -8, 100, 153.5, { 'tallship:british': 4, 'tallship:dutch': 3 }, { 'whale:blue': 3, turtle: 3, 'dolphins:dolphin': 2 }, { oldone: 3, angler: 2 }],
  [-52, 30, 130, 180, { waka: 6, 'tallship:british': 1 }, { 'whale:sperm': 3, turtle: 3, 'dolphins:dolphin': 2 }, { oldone: 4, angler: 1 }],
  [-52, 30, -180, -120, { waka: 7 }, { 'whale:sperm': 3, turtle: 3 }, { oldone: 4 }],
  [-52, 5, 5, 32, { nau: 3, 'tallship:dutch': 3 }, { 'whale:blue': 3, 'dolphins:dolphin': 3 }, { angler: 3, kraken: 1 }],
];
export function watersAt(lat, lon) {
  const w = WATERS.find(([s, n, a, b]) => lat >= s && lat < n && lon >= a && lon <= b);
  return { ships: w?.[4] || { 'tallship:british': 2, 'tallship:clipper': 1 }, wildlife: w?.[5] || { 'whale:blue': 2, 'dolphins:dolphin': 2 }, monsters: w?.[6] || { kraken: 1, angler: 1 } };
}

const GB = 'tallship:british', NL = 'tallship:dutch', FR = 'tallship:french', ES = 'tallship:spanish', US = 'tallship:clipper', XX = 'tallship:pirate';
/* Old sea routes: [from, to, ships, [lat, lon]…], port to port through open
   water. Drawn in miniature from their well-known ports of call, not traced
   from a nautical chart. scripts/test-map.mjs checks that none crosses land on
   the 50m coast. */
export const LANES = [
  // The Norse, and the Baltic of the Hanse with its houses in Bergen, London, Bruges and Novgorod
  ['Bergen', 'Shetland', { longship: 1 }, [[60.4, 4.6], [60.7, 2.6], [60.3, -0.6]]],
  ['Shetland', 'Faroe Islands', { longship: 1 }, [[60.6, -1.9], [61.3, -4.2], [61.9, -6.2]]],
  ['Faroe Islands', 'Iceland', { longship: 1 }, [[62.3, -7.8], [63.2, -12], [63.5, -17], [63.2, -19.8]]],
  ['Iceland', 'Greenland', { longship: 1 }, [[64.4, -23.4], [64.6, -28], [62.6, -36], [59.4, -42.4], [60.3, -46.8]]],
  ['Greenland', 'Vinland', { longship: 1 }, [[63.6, -52.6], [61.5, -57], [57.5, -59.4], [53.4, -54.6], [51.8, -55]]],
  ['Trondheim', 'Lofoten', { longship: 1 }, [[63.7, 7.9], [65, 9.6], [66.8, 11.2], [67.8, 12.2]]],
  ['Lofoten', 'North Cape', { longship: 3, cog: 1 }, [[68.6, 12.6], [70, 16.2], [71.1, 22], [71.6, 26.4]]],
  ['North Cape', 'White Sea', { longship: 2, [GB]: 1 }, [[71.5, 28], [70.6, 33], [69, 38.6], [67.6, 41.4]]],
  ['Ribe', 'Lindisfarne', { longship: 1 }, [[55.4, 7.9], [55.9, 5], [56, 1.4], [55.7, -1]]],
  ['Hedeby', 'Birka', { longship: 1 }, [[54.7, 10.4], [54.5, 11.4], [54.55, 12.2], [54.85, 13.5], [54.8, 14.6], [55.6, 16.6], [57.4, 17.6], [58.6, 17.9]]],
  ['Kaupang', 'Ribe', { longship: 1 }, [[58.7, 10], [57.9, 9.6], [57.4, 8.2], [56.4, 7.6], [55.6, 7.7]]],
  ['Aarhus', 'Kaupang', { longship: 1 }, [[56.1, 10.5], [55.95, 10.9], [56.4, 11.5], [57.1, 11.6], [57.9, 11], [58.7, 10.4]]],
  ['Lübeck', 'Visby', { cog: 1 }, [[54.2, 11.2], [54.62, 12.3], [54.85, 13.5], [54.85, 14.5], [55.6, 16.7], [57.3, 17.9]]],
  ['Visby', 'Riga', { cog: 1 }, [[57.8, 18.1], [58.1, 19.4], [57.9, 21.2], [57.9, 22.6], [57.6, 23.6], [57.2, 23.9]]],
  ['Visby', 'Reval', { cog: 1 }, [[58, 19.2], [59, 21], [59.4, 22.6], [59.7, 24.4]]],
  ['Reval', 'Novgorod', { cog: 1 }, [[59.7, 25], [59.9, 26.8], [60, 28.6]]],
  ['Danzig', 'Visby', { cog: 1 }, [[54.6, 19], [55.6, 19], [56.8, 19.4], [57.6, 19.2]]],
  ['Stockholm', 'Åbo', { cog: 1, longship: 1 }, [[59.5, 19.4], [59.8, 20.4], [59.7, 21.4]]],
  ['Stockholm', 'Oulu', { cog: 1, [NL]: 1 }, [[60, 19.1], [61.4, 18.6], [62.8, 19.4], [64, 22.4], [65, 24.4]]],
  ['Bergen', 'London', { cog: 1 }, [[60.2, 4.4], [58, 3.8], [55.4, 3.2], [53, 2.6], [51.7, 1.7]]],
  ['Hamburg', 'London', { cog: 1 }, [[54.1, 8.2], [54, 6.6], [53.5, 4.2], [52.4, 2.8], [51.7, 1.8]]],
  ['Bruges', 'Hamburg', { cog: 1, [NL]: 1 }, [[51.5, 3], [52.4, 3.9], [53.4, 4.4], [53.9, 6.4], [54.1, 7.9]]],
  // The Channel, the packets and the western approaches
  ['Harwich', 'Hellevoetsluis', { [GB]: 1, [NL]: 1 }, [[51.92, 1.45], [51.95, 1.9], [52.05, 2.7], [51.95, 3.7]]],
  ['Leith', 'Rotterdam', { [GB]: 1, [NL]: 1 }, [[56.2, -2.3], [55.4, -0.6], [54, 1.4], [52.4, 3.6]]],
  ['Dover', 'Calais', { [GB]: 1, [FR]: 1 }, [[51.1, 1.45], [51, 1.75]]],
  ['London', 'Plymouth', { [GB]: 1 }, [[51.4, 1.7], [50.9, 1.2], [50.4, -0.4], [50.3, -2.2], [50.15, -3.9]]],
  ['Falmouth', 'Lisbon', { [GB]: 1 }, [[49.8, -5.1], [48.4, -6.4], [45, -9], [42, -10], [39, -9.9]]],
  ['Holyhead', 'Dublin', { [GB]: 1 }, [[53.4, -4.9], [53.4, -5.9]]],
  ['Liverpool', 'Belfast', { [GB]: 1 }, [[53.6, -3.5], [54, -4.2], [53.9, -4.9], [54.6, -5.3]]],
  ['Bristol', 'Cork', { [GB]: 1 }, [[51.3, -3.7], [51.3, -5], [51.4, -6.8], [51.7, -8]]],
  ['Galway', 'Bordeaux', { [GB]: 1, [ES]: 1 }, [[53, -9.9], [51.4, -10.8], [48.6, -7], [46.4, -3.2], [45.6, -1.7]]],
  ['Saint-Malo', 'Newfoundland', { [FR]: 1 }, [[49, -2.9], [49.2, -5], [49, -14], [48.6, -30], [47, -46], [46.4, -52.4]]],
  // Portugal and Spain
  ['Lisbon', 'Madeira', { nau: 1 }, [[38.5, -9.8], [36, -12.6], [33.2, -16.2]]],
  ['Lisbon', 'Cape Verde', { nau: 1 }, [[38.3, -9.9], [33, -13], [28.4, -19.4], [21, -20.4], [15.6, -22.2]]],
  ['Cape Verde', 'Cape of Good Hope', { nau: 1 }, [[14, -23.4], [4, -25], [-12, -30], [-28, -24], [-35, -4], [-35.2, 17.2]]],
  ['Porto', 'London', { nau: 1, [GB]: 1 }, [[41.2, -9.4], [43.6, -10], [46, -7.4], [48.7, -5.9], [49.9, -3], [50.5, 0.4], [51.3, 1.7]]],
  ['Bilbao', 'Bruges', { nau: 1, [ES]: 1 }, [[43.7, -3.1], [46, -4.4], [48.3, -5.8], [49.6, -4], [50.3, -0.4], [51.4, 2.4]]],
  ['Cádiz', 'Canary Islands', { [ES]: 1, nau: 1 }, [[36.4, -6.9], [33.6, -10], [30.6, -13], [28.9, -13.2]]],
  ['Canary Islands', 'Hispaniola', { [ES]: 1 }, [[27.4, -18.6], [23, -32], [17.6, -50], [17.9, -58], [18.3, -61.9], [17.3, -64.2], [17.3, -67], [17.8, -69.6]]],
  ['Azores', 'Lisbon', { nau: 1 }, [[38, -24.6], [38.4, -17], [38.6, -10]]],
  // The Mediterranean, with the galley lines of Venice and Genoa
  ['Venice', 'Ragusa', { galley: 1 }, [[45.1, 12.8], [44, 13.9], [42.9, 16], [42.5, 17.6]]],
  ['Ragusa', 'Candia', { galley: 1 }, [[42.3, 17.8], [40.4, 18.8], [38, 19.9], [36.4, 21.4], [35.9, 23.2], [35.6, 25.1]]],
  ['Candia', 'Alexandria', { galley: 1 }, [[35.5, 26.6], [34.2, 27.2], [32.4, 29.2], [31.5, 29.7]]],
  ['Candia', 'Constantinople', { galley: 1 }, [[35.7, 25.4], [36.6, 25.8], [37.9, 25.65], [38.8, 25.4], [39.8, 25.7]]],
  ['Rhodes', 'Beirut', { galley: 1 }, [[36.2, 28.6], [35.6, 30.4], [34.3, 32.6], [34, 35.1]]],
  ['Piraeus', 'Alexandria', { galley: 1 }, [[37.4, 23.6], [36.2, 23.9], [35.7, 23.2], [34.4, 24.2], [31.6, 29.4]]],
  ['Constantinople', 'Trebizond', { galley: 1 }, [[41.5, 29.4], [42.2, 32], [42.6, 35.2], [41.6, 38], [41.2, 39.7]]],
  ['Constantinople', 'Caffa', { galley: 1 }, [[41.6, 29.3], [43.2, 31.6], [44, 34], [44.7, 35.6]]],
  ['Genoa', 'Barcelona', { galley: 1 }, [[44.1, 8.8], [43.1, 7.4], [42.2, 4.6], [41.4, 2.6]]],
  ['Genoa', 'Tunis', { galley: 1 }, [[44, 9], [42.6, 8.2], [40.4, 7.6], [38.6, 8], [37.6, 9.9]]],
  ['Marseille', 'Algiers', { galley: 1, [FR]: 1 }, [[43, 5.2], [41, 4.9], [38.6, 3.8], [37.2, 3.1]]],
  ['Valencia', 'Naples', { galley: 1 }, [[39.4, 0], [38.4, 1], [38.4, 5], [38.6, 9.6], [39.8, 13], [40.6, 14]]],
  ['Naples', 'Messina', { galley: 1 }, [[40.4, 14.2], [39.2, 14.8], [38.5, 15.4]]],
  ['Messina', 'Malta', { galley: 1 }, [[37.6, 15.5], [36.6, 15.4], [36, 14.8]]],
  ['Málaga', 'Oran', { galley: 1, [ES]: 1 }, [[36.5, -4.2], [36.2, -2.4], [35.9, -0.8]]],
  // The monsoon trade of the Indian Ocean
  ['Suez', 'Jeddah', { dhow: 1 }, [[27.6, 34.2], [25, 35.8], [21.8, 38.4]]],
  ['Jeddah', 'Aden', { dhow: 1 }, [[21, 38.4], [17, 40.6], [14.4, 42.3], [12.6, 43.3], [12.4, 44.8]]],
  ['Aden', 'Calicut', { dhow: 1 }, [[12.4, 45.4], [13, 52], [13, 60], [12, 70], [11.4, 75.2]]],
  ['Muscat', 'Zanzibar', { dhow: 1 }, [[23.7, 59], [21, 60], [14, 56.6], [8, 51.6], [2, 46.8], [-4, 41], [-6, 39.7]]],
  ['Muscat', 'Surat', { dhow: 1 }, [[23.9, 59], [22.6, 63.4], [20.6, 68.6], [20.4, 71.4]]],
  ['Basra', 'Muscat', { dhow: 1 }, [[29.4, 49], [27.4, 51], [26, 53.4], [26, 55.6], [26.4, 56.6], [25, 57.4], [24, 58.4]]],
  ['Dubai', 'Bahrain', { dhow: 1 }, [[25.5, 55], [25.6, 53.4], [26.7, 51.6], [26.5, 50.7]]],
  ['Zanzibar', 'Comoros', { dhow: 1 }, [[-6.6, 39.8], [-9, 41], [-11.4, 42.9]]],
  ['Kilwa', 'Sofala', { dhow: 1 }, [[-9.2, 40.2], [-12, 41.4], [-16, 41.4], [-19.6, 37.2], [-20.4, 35.6]]],
  ['Calicut', 'Colombo', { dhow: 1 }, [[11, 75.3], [8.6, 76], [7.2, 78], [7, 79.5]]],
  ['Colombo', 'Malacca', { dhow: 1, junk: 1 }, [[5.7, 80.2], [5.8, 88], [6.2, 95], [4.6, 99.2], [2.6, 101.2]]],
  ['Madras', 'Calcutta', { [GB]: 1, dhow: 1 }, [[13.2, 80.7], [16, 83.4], [19, 86.4], [20.8, 88]]],
  ['Calcutta', 'Rangoon', { [GB]: 1 }, [[20.9, 88.6], [18.4, 91.6], [15.6, 94], [15.4, 95.6], [16, 96.2]]],
  ['Goa', 'Lisbon', { nau: 1 }, [[15.3, 73.4], [6, 62], [-8, 48.8], [-18, 41.4], [-28, 36], [-35.6, 24], [-35, 17.4], [-20, 4], [-8, -14]]],
  // The Dutch road east: down to the Forties, then up to Java
  ['Cape of Good Hope', 'Batavia', { [NL]: 1 }, [[-35.4, 18], [-38, 28], [-38.6, 60], [-36, 90], [-26, 106], [-12, 105.6], [-6.8, 104.8]]],
  ['Batavia', 'Spice Islands', { [NL]: 1, junk: 1 }, [[-5.7, 107], [-5.6, 111], [-5.6, 114.4], [-6.4, 118], [-7, 120.4], [-5.9, 122.6], [-5, 126], [-4.3, 128]]],
  ['Batavia', 'Nagasaki', { [NL]: 1 }, [[-5, 106.8], [-1, 107.4], [6, 109.4], [14, 113], [21.4, 118.4], [24.4, 119.6], [28, 123.6], [32.4, 128.6]]],
  // The Maritime Silk Road, the red-seal ships and Japan's own coast
  ['Quanzhou', 'Malacca', { junk: 1 }, [[24.5, 118.9], [21, 115.4], [15, 110.6], [9, 109.4], [4, 105.2], [1.9, 104.7]]],
  ['Canton', 'Manila', { junk: 1 }, [[21.8, 114], [19, 117], [15.6, 119.4], [14.4, 120.2]]],
  ['Canton', 'Hội An', { junk: 1 }, [[21.7, 113.6], [19.4, 112.2], [17.4, 110.4], [16.2, 108.6]]],
  ['Hội An', 'Ayutthaya', { junk: 1 }, [[15.9, 108.8], [12, 109.8], [8.4, 107], [8.2, 104], [11, 101.2], [12.9, 100.5]]],
  ['Ningbo', 'Nagasaki', { junk: 1 }, [[30, 122.6], [31, 125.6], [32.5, 129]]],
  ['Shanghai', 'Tianjin', { junk: 1 }, [[31.6, 122.4], [34, 122.4], [36.8, 123.2], [38.3, 121.2], [38.7, 118.4]]],
  ['Shandong', 'Incheon', { junk: 1 }, [[37.6, 122.9], [37.4, 124.6], [37.3, 126]]],
  ['Nagasaki', 'Quanzhou', { bezaisen: 1, junk: 1 }, [[32.4, 129.2], [29.4, 126.4], [26.4, 122], [25, 119.7]]],
  ['Nagasaki', 'Ryukyu', { junk: 1, bezaisen: 1 }, [[32, 129.4], [29.4, 128.4], [26.6, 127.4]]],
  ['Busan', 'Shimonoseki', { bezaisen: 1 }, [[34.95, 129.3], [34.8, 130], [34.2, 130.8]]],
  ['Shimonoseki', 'Sakata', { bezaisen: 1 }, [[34.3, 130.7], [35.6, 132.4], [36.2, 135.2], [37.8, 136.7], [38.9, 139.4]]],
  ['Sakata', 'Matsumae', { bezaisen: 1 }, [[39.1, 139.5], [40.4, 139.4], [41.3, 139.9]]],
  ['Matsumae', 'Otaru', { bezaisen: 1 }, [[41.5, 139.7], [42.6, 139.2], [43.5, 140.2], [43.4, 141]]],
  ['Osaka', 'Edo', { bezaisen: 1 }, [[33.6, 135], [33.2, 135.8], [34.1, 137.6], [34.4, 138.9], [34.9, 139.7]]],
  ['Edo', 'Ishinomaki', { bezaisen: 1 }, [[34.7, 140.1], [35.6, 141.2], [37.2, 141.5], [38.1, 141.4]]],
  // The Pacific
  ['Manila', 'Acapulco', { [ES]: 1 }, [[13.2, 124.6], [18, 130], [28, 144], [36, 160], [39, 179.4]]],
  ['North Pacific', 'Acapulco', { [ES]: 1 }, [[39.4, -178], [40, -150], [37.4, -126], [30, -118.6], [22, -111], [16.6, -100.4]]],
  ['Acapulco', 'Callao', { [ES]: 1 }, [[16.4, -99.8], [8, -88], [0, -83], [-6, -82.4], [-12, -77.6]]],
  ['Callao', 'Valparaíso', { [ES]: 1 }, [[-12.4, -77.6], [-18, -75], [-26, -73.6], [-33, -72.2]]],
  ['Callao', 'Panama', { [ES]: 1 }, [[-11.6, -78], [-5, -82], [1, -80.4], [6, -79.4], [8.4, -79.3]]],
  ['San Francisco', 'Hawaii', { [US]: 1 }, [[37.6, -123.2], [32, -136], [25, -149], [21.6, -157]]],
  ['Monterey', 'Nootka', { [ES]: 1, [GB]: 1, [US]: 1 }, [[36.6, -122.4], [40.4, -125], [46, -125], [49.4, -127.2]]],
  ['Nootka', 'Sitka', { [US]: 1, [GB]: 1 }, [[49.6, -127.6], [53, -133.6], [56.6, -136.2]]],
  ['Hawaii', 'Tahiti', { waka: 1 }, [[18.6, -156.2], [8, -152], [-6, -149], [-17, -149.2]]],
  ['Tahiti', 'Aotearoa', { waka: 1 }, [[-18, -150], [-21, -160], [-28, -172], [-34, -179.6]]],
  ['Samoa', 'Tahiti', { waka: 1 }, [[-14.2, -170.4], [-15.6, -162], [-17.2, -150.2]]],
  ['Fiji', 'Aotearoa', { waka: 1 }, [[-19, 177.4], [-26, 176.6], [-34.6, 174.8]]],
  ['Sydney', 'Bay of Islands', { [GB]: 1, [US]: 1 }, [[-33.9, 151.6], [-34.4, 160], [-34.2, 171.6], [-34.2, 173.4], [-35, 174.6]]],
  ['Bay of Islands', 'Otago', { [GB]: 1, waka: 1 }, [[-35.4, 175], [-37, 178.8], [-40, 178.2], [-43, 175], [-45.8, 171.2]]],
  ['Batavia', 'Hobart', { [NL]: 1 }, [[-7.4, 104.6], [-20, 110], [-34.4, 113.8], [-38, 124], [-42, 142], [-44.2, 147]]],
  ['Melbourne', 'Sydney', { [GB]: 1, [US]: 1 }, [[-38.7, 144.4], [-39.6, 146.6], [-38, 150.4], [-34.2, 151.6]]],
  ['Sydney', 'Moreton Bay', { [GB]: 1 }, [[-33.6, 151.9], [-30, 153.8], [-27, 153.8]]],
  ['Torres Strait', 'Timor', { [NL]: 1, waka: 1 }, [[-10.6, 141.4], [-10.4, 136], [-10, 130], [-9.4, 126.8]]],
  // The Americas
  ['Veracruz', 'Havana', { [ES]: 3, [XX]: 1 }, [[19.6, -95.6], [22.4, -92], [24, -86], [23.4, -82.6]]],
  ['Havana', 'Cádiz', { [ES]: 3, [XX]: 1 }, [[23.6, -81.8], [25.4, -79.8], [28.4, -79.4], [33, -72], [38, -40], [37.6, -16], [36.4, -7]]],
  ['Cartagena', 'Havana', { [ES]: 2, [XX]: 2 }, [[10.8, -76], [15, -80.4], [19.6, -84.6], [21.9, -85.4], [23.2, -83]]],
  ['Port Royal', 'Tortuga', { [XX]: 1 }, [[17.6, -76.4], [18.6, -75], [20, -74], [20.4, -73]]],
  ['Barbados', 'Port Royal', { [XX]: 2, [GB]: 1 }, [[13.4, -60.2], [14.4, -64], [16.6, -71], [17.5, -76]]],
  ['Bermuda', 'Nassau', { 'tallship:ghost': 1 }, [[31.8, -65], [29.4, -69.4], [27, -74.6], [25.6, -76.4]]],
  ['Charleston', 'Bermuda', { [XX]: 1, 'tallship:ghost': 1 }, [[32.5, -79.2], [32.8, -73], [32.4, -65.6]]],
  ['Boston', 'Liverpool', { [US]: 1, [GB]: 1 }, [[42.3, -70.2], [42.6, -65], [44.6, -52], [49.4, -28], [51, -11], [51.6, -6.6]]],
  ['New York', 'London', { [US]: 1 }, [[40.4, -73.2], [40.6, -67], [42, -50], [48, -24], [49.4, -7], [49.9, -3.2]]],
  ['Nantucket', 'Azores', { [US]: 1 }, [[41, -69.6], [40.4, -58], [39.2, -40], [38.6, -29.4]]],
  ['New York', 'Charleston', { [US]: 1 }, [[40.2, -73.4], [37, -74.8], [34.6, -75.4], [32.7, -79]]],
  ['Halifax', 'Boston', { [GB]: 1, [US]: 1 }, [[44.3, -63.4], [43, -65.4], [42.4, -70]]],
  ['Quebec', 'Halifax', { [FR]: 1, [GB]: 1 }, [[49.35, -66], [48.95, -63.6], [47.6, -60.2], [45.8, -59.4], [44.4, -63]]],
  ['London', 'York Factory', { [GB]: 1 }, [[58.8, -30], [58.8, -46], [60.8, -62], [62.7, -72], [62.85, -76], [62.7, -79.4], [60, -88], [57.6, -91.4]]],
  ['Lisbon', 'Salvador', { nau: 1 }, [[34, -14], [16, -27], [0, -31], [-8, -33.6], [-13.2, -38]]],
  ['Salvador', 'Rio de Janeiro', { nau: 1 }, [[-13.4, -38], [-18, -37.8], [-22.6, -40], [-23.3, -43]]],
  ['Rio de Janeiro', 'Buenos Aires', { nau: 1, [ES]: 1 }, [[-23.5, -43.4], [-28, -46.6], [-34, -52], [-35.4, -55.6]]],
  ['Buenos Aires', 'Cape Horn', { [ES]: 1, [US]: 1 }, [[-36, -55.8], [-44, -61], [-51, -65.4], [-54.6, -63.1], [-55.4, -64.2], [-56.8, -68]]],
  ['Cape Horn', 'Valparaíso', { [US]: 1, [ES]: 1 }, [[-57, -69], [-54, -77], [-44, -77.6], [-34, -73], [-33.1, -72.2]]],
];
/** Catmull-Rom through a lane's points, about a third of a degree apart. */
export function smoothLane(points, step = 0.35) {
  const out = [], n = points.length;
  for (let i = 0; i < n - 1; i++) {
    const [a, b, c, d] = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(n - 1, i + 2)]];
    const k = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / step));
    for (let j = 0; j < k; j++) {
      const u = j / k, f = (q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * u + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * u * u + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * u ** 3);
      out.push([f(0), f(1)]);
    }
  }
  out.push(points[n - 1]);
  return out;
}

/* Landmarks: [kind, variant, country, lat, lon, place]. Heritage, living culture
   and today's engineering. Nothing here ever moves with the camera. One with a
   `place` is that real place and stands on its own coordinates (`beside` where it
   is set a little apart from a crowd of university pins). The rest is set
   dressing: the point is a suggestion, and the country gives it one lasting spot
   away from its universities. Each visit shows a few of a country's, so another
   visit, or a closer look, finds others. */
export const MARKS = [
  ['bridge', 'white', 'dk', 55.34, 11.04, 'Great Belt Bridge'], ['turbine', '', 'dk', 55.5, 7.8, 'Horns Rev wind farm'], ['castle', 'stone', 'dk', 56, 12.44, 'Kronborg'], ['turbine', '', 'dk', 56.2, 8.8], ['turbine', '', 'nl', 54, 5.9, 'Gemini wind farm'], ['windmill', 'dutch', 'nl', 51.88, 4.64, 'Kinderdijk'], ['windmill', 'dutch', 'nl', 52.53, 5.78],
  ['stonehenge', '', 'gb', 51.18, -1.83, 'Stonehenge'], ['turbine', '', 'gb', 53.9, 1.8, 'Hornsea wind farm'], ['castle', 'stone', 'gb', 57.32, -4.44, 'Urquhart Castle, Loch Ness'], ['lighthouse', '', 'ie', 51.39, -9.6, 'Fastnet'], ['turbine', '', 'ie', 52.7, -8.6],
  ['stave', '', 'no', 61.3, 7.32, 'Urnes stave church'], ['gables', 'bryggen', 'no', 60.4, 6.1, 'Bryggen, beside Bergen'], ['newgrange', '', 'ie', 53.75, -7, 'Newgrange'], ['falls', '', 'is', 64.5, -19.6, 'Gullfoss'], ['gables', 'canal', 'nl', 52.15, 5.4, 'Amsterdam canal ring, a little inland'], ['gables', 'flemish', 'be', 50.95, 3.5, 'Bruges'],
  ['cathedral', 'cologne', 'de', 50.7, 7.6, 'Cologne Cathedral'], ['aqueduct', '', 'es', 40.95, -4.12, 'Segovia aqueduct'], ['belem', '', 'pt', 38.75, -9.3, 'Belém Tower, Lisbon'], ['trulli', '', 'it', 40.75, 16.9, 'Alberobello'], ['falls', '', 'hr', 44.88, 15.62, 'Plitvice Lakes'], ['registan', '', 'uz', 39.65, 66.97, 'Registan, Samarkand'], ['borobudur', '', 'id', -7.4, 110.2, 'Borobudur'], ['stupa', '', 'np', 27.75, 85.2, 'Boudhanath'], ['falls', '', 'ar', -25.9, -54.6, 'Iguazú Falls'], ['falls', '', 'zm', -17.6, 25.9, 'Victoria Falls'], ['zimbabwe', '', 'zw', -20.27, 30.93, 'Great Zimbabwe'], ['lalibela', '', 'et', 12.03, 39.04, 'Lalibela'], ['troll', '', 'no', 62.46, 7.67, 'Trollstigen'], ['mountains', 'snow', 'no', 68.27, 15.08, 'Lofoten'], ['maypole', '', 'se', 60.73, 15, 'Leksand'], ['train', 'white', 'se', 58.4, 14.4], ['sauna', '', 'fi', 62.4, 27.6], ['pines', '', 'fi', 65.4, 27], ['volcano', '', 'is', 63.63, -19.6, 'Eyjafjallajökull'],
  ['turbine', '', 'ee', 58.8, 25.8], ['pines', '', 'lv', 56.9, 25.4], ['castle', 'stone', 'lt', 54.65, 24.93, 'Trakai'], ['mont', '', 'fr', 48.64, -1.51, 'Mont-Saint-Michel'], ['tower', 'lattice', 'fr', 48.5, 1.2, 'Eiffel Tower, beside Paris'], ['aqueduct', '', 'fr', 44.1, 4.3, 'Pont du Gard'], ['cathedral', 'french', 'fr', 47.6, 3.2, 'Chartres Cathedral, a little south-east of its place'], ['castle', 'chateau', 'de', 47.56, 10.75, 'Neuschwanstein'], ['train', 'red', 'de', 51.4, 9.6], ['turbine', '', 'de', 54.02, 6.6, 'Alpha Ventus wind farm'],
  ['cablecar', '', 'ch', 45.98, 7.66, 'Matterhorn'], ['cablecar', '', 'at', 47.42, 12.4, 'Kitzbühel'], ['colosseum', '', 'it', 42.3, 13.3, 'Colosseum, beside Rome'], ['pisa', '', 'it', 43.72, 10.4, 'Leaning Tower of Pisa'], ['volcano', '', 'it', 37.75, 14.99, 'Etna'], ['temple', '', 'gr', 38.48, 22.5, 'Delphi'], ['sagrada', '', 'es', 41.75, 1.1, 'Sagrada Família, beside Barcelona'], ['windmill', '', 'es', 39.46, -3.61, 'Consuegra'], ['solar', '', 'es', 37.42, -6.25, 'Solúcar'], ['lighthouse', '', 'pt', 37.02, -8.99, 'Cape St Vincent'], ['turbine', '', 'be', 51.6, 2.9, 'Thorntonbank wind farm'],
  ['castle', 'stone', 'pl', 54.04, 19.03, 'Malbork'], ['castle', 'stone', 'cz', 49.94, 14.19, 'Karlštejn'], ['wheel', '', 'hu', 46.88, 17.64, 'Balaton'], ['castle', 'stone', 'ro', 45.51, 25.37, 'Bran'], ['mountains', 'green', 'bg', 42.18, 23.59, 'Rila'], ['mountains', 'green', 'si', 46.38, 13.84, 'Triglav'], ['mountains', 'snow', 'sk', 49.16, 20.13, 'High Tatras'], ['mountains', 'snow', 'ge', 42.7, 44.52, 'Kazbek'],
  ['hagia', '', 'tr', 41.35, 28.2, 'Hagia Sophia, beside Istanbul'], ['balloon', '', 'tr', 38.64, 34.83, 'Cappadocia'], ['bridge', 'red', 'tr', 40.34, 26.64, 'Çanakkale Bridge'], ['temple', '', 'cy', 34.81, 32.56, 'Kourion'], ['petra', '', 'jo', 30.33, 35.44, 'Petra'],
  ['totem', '', 'ca', 56.2, -128.6, 'Gitwangak, a little north of its place'], ['inuksuk', '', 'ca', 64.4, -69.5, 'Baffin Island'], ['frontenac', '', 'ca', 47.9, -71.6, 'Château Frontenac, beside Québec City'], ['cablecar', '', 'ca', 51.18, -115.57, 'Banff'], ['pines', '', 'ca', 52, -86],
  ['liberty', '', 'us', 40.1, -72.6, 'Statue of Liberty, beside New York'], ['pueblo', '', 'us', 36.44, -105.55, 'Taos Pueblo'], ['pines', '', 'us', 41.4, -122.9, 'Redwood National Park'], ['falls', '', 'us', 44.4, -110, 'Yellowstone'], ['rocket', '', 'us', 28.22, -81.05, 'Kennedy Space Center'], ['steps', '', 'mx', 20.68, -88.57, 'Chichén Itzá'], ['ofrenda', '', 'mx', 19.5, -101.6, 'Pátzcuaro'], ['steps', '', 'gt', 17.22, -89.62, 'Tikal'],
  ['machu', '', 'pe', -13.16, -72.55, 'Machu Picchu'], ['cablecar', '', 'bo', -16.5, -68.15, 'La Paz'], ['volcano', '', 'ec', -0.68, -78.44, 'Cotopaxi'], ['mountains', 'green', 'co', 5, -74], ['dish', '', 'cl', -23.02, -67.75, 'ALMA'], ['moai', '', 'cl', -27.12, -109.35, 'Rapa Nui'], ['turbine', '', 'ar', -39, -68], ['mountains', 'green', 'br', -22.6, -43.6, 'Serra dos Órgãos'], ['pines', '', 'br', -4, -61],
  ['fuji', '', 'jp', 35.36, 138.73, 'Mount Fuji'], ['torii', '', 'jp', 34.3, 132.32, 'Itsukushima'], ['koinobori', '', 'jp', 39.2, 141], ['train', 'white', 'jp', 36.8, 139.9], ['hanok', '', 'kr', 35.84, 129.21, 'Gyeongju'], ['train', 'white', 'kr', 36.6, 127.8], ['wall', '', 'cn', 39.75, 98.6, 'Great Wall, its western end at Jiayuguan'], ['train', 'white', 'cn', 34, 113], ['pagoda', '', 'cn', 34.7, 109.6, "Xi'an"], ['lanterns', '', 'tw', 23.8, 120.9], ['lanterns', '', 'vn', 15.57, 108.2, 'Hội An'], ['pagoda', 'gold', 'th', 17.02, 99.7, 'Sukhothai'], ['volcano', '', 'id', -7.94, 112.95, 'Bromo'], ['volcano', '', 'ph', 13.25, 123.69, 'Mayon'],
  ['taj', '', 'in', 27.17, 78.04, 'Taj Mahal'], ['diya', '', 'in', 25.31, 83.01, 'Varanasi'], ['rocket', '', 'in', 13.36, 80, 'Sriharikota'], ['train', 'green', 'in', 21, 77], ['mountains', 'snow', 'np', 27.99, 86.92, 'Everest'], ['ger', '', 'mn', 47.2, 102.8, 'Orkhon Valley'], ['pagoda', 'gold', 'mm', 21.17, 94.86, 'Bagan'], ['angkor', '', 'kh', 13.41, 103.87, 'Angkor'], ['rocket', '', 'kz', 45.96, 63.3, 'Baikonur'], ['ger', '', 'kz', 48.6, 76], ['onion', '', 'ru', 56.2, 39.6, "St Basil's, beside Moscow"], ['train', 'red', 'ru', 57, 65],
  ['uluru', '', 'au', -25.34, 131.04, 'Uluru'], ['opera', '', 'au', -34.2, 152.9, 'Sydney Opera House, beside Sydney'], ['wharenui', '', 'nz', -35.48, 173.96, 'Waitangi'], ['cablecar', '', 'nz', -43.6, 170.14, 'Aoraki'], ['skyline', 'gulf', 'ae', 24.75, 55.75, 'Burj Khalifa, beside Dubai'], ['solar', '', 'ae', 23.4, 54], ['skyline', 'gulf', 'sa', 24.2, 46, 'Riyadh'], ['kasbah', '', 'ma', 31.05, -6.9, 'Aït Benhaddou'],
  ['pyramids', '', 'eg', 29.6, 30.7, 'Pyramids of Giza, beside Cairo'], ['solar', '', 'dz', 28, 3], ['djenne', '', 'ml', 13.9, -4.55, 'Djenné'], ['baobab', '', 'mg', -20.25, 44.42, 'Avenue of the Baobabs'], ['baobab', '', 'sn', 14.4, -15.6], ['mountains', 'snow', 'tz', -3.07, 37.35, 'Kilimanjaro'], ['dish', '', 'za', -30.71, 21.44, 'MeerKAT'], ['skyline', 'glass', 'ng', 9, 8], ['volcano', '', 'cd', -1.52, 29.25, 'Nyiragongo'],
];

/* Animals: [country, lat, lon, kinds]. Each is a home range and who may be met
   there, as `kind` or `kind:variant`. Every visit draws a few afresh, and no
   kind twice on one map, so a country is seldom the same two times running. */
export const HERDS = [
  ['dk', 56.2, 9, 'hedgehog deer:red hare fowl:swan squirrel:red badger ox:dairy boar:pig fox'], ['gb', 52.6, -1.6, 'hedgehog badger fox deer:red sheep squirrel:grey hare owl beaver:otter'], ['gb', 57, -4.6, 'cow deer:red squirrel:red sheep beaver:otter owl'], ['ie', 53.4, -7.8, 'sheep hare deer:red horse:donkey badger ox:dairy horse:bay'],
  ['no', 61, 8.6, 'reindeer:moose wolf cat:lynx deer:goat owl'], ['no', 69, 23, 'reindeer:reindeer hare:arctic owl:snowy'], ['se', 62.5, 15.2, 'reindeer:moose cat:lynx bear beaver:beaver owl'], ['se', 57.6, 14.4, 'hedgehog boar deer:red hare wader:crane'], ['fi', 67, 26.6, 'reindeer:reindeer hare:arctic owl:snowy'], ['fi', 63, 27, 'bear wolf reindeer:moose fowl:swan squirrel:red'], ['is', 65, -18.6, 'puffin horse:pony sheep fowl:swan'],
  ['de', 51, 10.2, 'boar hedgehog deer:red badger squirrel:red stork owl beaver:beaver fox'], ['nl', 52.3, 5.8, 'ox:dairy sheep wader:heron hare stork fowl:goose'], ['be', 50.3, 5, 'boar horse:bay deer:red hedgehog squirrel:red'], ['fr', 47, 2.4, 'fowl:rooster boar hedgehog deer:red ox:dairy squirrel:red owl'], ['fr', 44.7, 2.6, 'horse:white sheep deer:chamois badger tortoise wader:flamingo'], ['es', 39.6, -4.6, 'ox:bull cat:lynx stork horse:bay boar tortoise'], ['es', 42.6, -5.2, 'bear wolf deer:ibex owl sheep'], ['pt', 39.4, -8, 'stork horse:bay cat:lynx boar:pig fowl:rooster horse:donkey'],
  ['it', 42.6, 13, 'wolf boar hedgehog deer:chamois sheep bear owl'], ['ch', 46.8, 8, 'ox:alpine deer:ibex squirrel:marmot deer:chamois deer:goat'], ['at', 47.4, 14, 'ox:alpine squirrel:marmot deer:chamois deer:red horse:pony'], ['cz', 49.6, 15.6, 'hedgehog boar deer:red hare owl badger'], ['pl', 52.6, 20, 'bison stork boar wolf beaver:beaver reindeer:moose'], ['lt', 55.4, 23.6, 'stork beaver:beaver reindeer:moose wolf hare'], ['lv', 56.8, 25.6, 'beaver:beaver stork reindeer:moose cat:lynx'], ['ee', 58.9, 26, 'bear hedgehog reindeer:moose cat:lynx'],
  ['sk', 48.8, 19.4, 'bear cat:lynx deer:chamois squirrel:marmot wolf'], ['hu', 47, 19.6, 'horse:bay stork sheep wader:crane hare'], ['ro', 46.2, 24.6, 'bear wolf stork cat:lynx deer:chamois'], ['bg', 42.7, 25, 'bear wolf stork horse:donkey tortoise'], ['si', 46, 14.6, 'bear deer:chamois cat:lynx'], ['hr', 45.5, 16.6, 'bear wolf stork boar cat:lynx'], ['rs', 44.2, 20.8, 'stork owl boar wolf'], ['gr', 39.6, 21.8, 'deer:goat tortoise horse:donkey sheep owl'], ['tr', 39, 33.4, 'sheep wolf tortoise stork deer:goat'], ['cy', 35, 33, 'horse:donkey deer:goat tortoise'], ['ua', 49, 31, 'stork boar horse:bay deer:red'],
  ['ca', 58.4, -95.4, 'bear:polar hare:arctic owl:snowy'], ['ca', 55, -106, 'reindeer:moose wolf bison fowl:goose'], ['ca', 54, -124, 'bear cat:puma beaver:otter deer:goat'], ['ca', 50.4, -75, 'beaver:beaver badger:raccoon squirrel:chipmunk fowl:goose reindeer:moose'], ['us', 43.6, -103, 'bison horse:pony wolf'], ['us', 44.6, -113.6, 'bear cat:puma deer:goat reindeer:moose'], ['us', 38, -86, 'badger:raccoon deer:red squirrel:grey fowl:turkey'], ['us', 31.4, -99, 'tortoise:armadillo ox:bull'], ['us', 27.6, -81.3, 'croc wader:flamingo'],
  ['mx', 25, -103, 'tortoise:armadillo wolf cat:puma horse:donkey'], ['mx', 17.2, -93.4, 'cat:jaguar toucan:macaw croc:iguana'], ['gt', 15.6, -90.4, 'cat:jaguar toucan'], ['cr', 10, -84, 'sloth toucan croc:iguana monkey:capuchin'], ['pe', -11, -75, 'llama cat:jaguar toucan:macaw'], ['bo', -19, -66.4, 'llama wader:flamingo tortoise:armadillo'], ['cl', -29, -70.2, 'llama wader:flamingo cat:puma'], ['co', 5, -71, 'capybara sloth toucan:macaw cat:jaguar'], ['ec', -1.4, -78, 'llama tortoise toucan'],
  ['br', -17, -53, 'capybara cat:jaguar tortoise:armadillo'], ['br', -5.6, -62, 'sloth toucan monkey:capuchin toucan:macaw'], ['ar', -48, -69, 'penguin llama'], ['ar', -34.6, -64, 'ox:bull horse:bay tortoise:armadillo capybara'],
  ['cn', 31, 103.4, 'panda redpanda'], ['cn', 41.4, 97, 'camel horse:wild'], ['cn', 46, 127.6, 'tiger wader:crane'], ['cn', 32.6, 88, 'ox:yak cat:snow'], ['cn', 27, 112, 'ox:buffalo wader:heron boar'], ['jp', 43.4, 143, 'fox wader:crane deer:sika bear'], ['jp', 36.4, 138.2, 'monkey:snow badger:raccoon deer:sika boar'], ['kr', 36.8, 128.2, 'wader:crane squirrel:chipmunk badger:raccoon tiger'], ['tw', 23.8, 121, 'bear monkey:snow deer:sika'], ['mn', 46, 104, 'horse:wild camel ox:yak'], ['kz', 48.6, 69, 'horse:bay camel wolf deer:gazelle'], ['uz', 41.6, 64, 'camel tortoise horse:donkey'],
  ['th', 15.6, 101.6, 'elephant monkey:gibbon toucan:hornbill ox:buffalo'], ['vn', 13, 108, 'elephant ox:buffalo monkey:langur'], ['kh', 12.8, 104.6, 'ox:buffalo elephant'], ['my', 4.6, 102, 'tiger toucan:hornbill elephant'], ['id', -1, 102.4, 'tiger elephant rhino'], ['id', 0, 113.6, 'monkey:orangutan toucan:hornbill'], ['id', -8.65, 121, 'croc:komodo'], ['ph', 16.6, 121.2, 'ox:buffalo croc'], ['in', 22.4, 80, 'tiger monkey:langur ox:zebu'], ['in', 12.6, 76.8, 'elephant fowl:peacock'], ['in', 26.6, 72.6, 'camel deer:gazelle fowl:peacock'], ['in', 26.4, 92.6, 'rhino elephant'], ['lk', 7.2, 80.9, 'elephant fowl:peacock cat:leopard'], ['np', 28.3, 83.6, 'ox:yak redpanda cat:snow'], ['pk', 30, 70, 'deer:goat camel ox:buffalo'],
  ['ru', 60, 90, 'bear reindeer:moose wolf'], ['ru', 70.4, 95, 'bear:polar reindeer:reindeer hare:arctic'], ['ru', 56, 45, 'bear reindeer:moose fox hedgehog'], ['ge', 42, 43.8, 'bear wolf deer:goat'], ['ae', 23.6, 54.2, 'camel deer:oryx deer:gazelle'], ['sa', 23, 45.4, 'camel deer:oryx fox'], ['om', 20.6, 56.6, 'deer:oryx camel'], ['jo', 30.8, 36.6, 'camel deer:ibex horse:donkey deer:oryx'], ['eg', 26.6, 29.4, 'camel horse:donkey fox'],
  ['au', -24, 134, 'kangaroo wolf:dingo emu'], ['au', -31.6, 146.6, 'koala wombat toucan:cockatoo toucan:kookaburra'], ['au', -28.6, 121, 'kangaroo emu hedgehog:echidna'], ['au', -17.4, 144.2, 'emu:cassowary croc'], ['au', -42.2, 146.6, 'wombat:devil beaver:platypus'], ['nz', -38.8, 175.8, 'kiwi sheep'], ['nz', -44, 170.4, 'toucan:kea sheep penguin deer:red'],
  ['ma', 31.8, -6, 'monkey:barbary camel deer:goat horse:donkey stork'], ['dz', 27, 4, 'camel deer:gazelle fox'], ['ke', 1.2, 38, 'giraffe rhino horse:zebra elephant'], ['ke', -1.4, 36.2, 'wader:flamingo cat:cheetah lion'], ['tz', -5, 34, 'lion horse:zebra cat:leopard'], ['tz', -8.4, 36, 'elephant giraffe rhino:hippo'], ['za', -25.6, 29.4, 'rhino giraffe cat:leopard'], ['za', -29, 22, 'squirrel:meerkat lion deer:oryx'], ['za', -33, 20.6, 'penguin emu:ostrich'], ['bw', -21.8, 24, 'elephant squirrel:meerkat horse:zebra'], ['zm', -13.4, 29.6, 'rhino:hippo elephant croc'], ['na', -22, 17, 'deer:oryx cat:cheetah squirrel:meerkat'],
  ['ne', 14.8, 6, 'giraffe camel'], ['ng', 9.6, 7.6, 'ox:zebu croc'], ['gh', 8, -1.2, 'elephant'], ['ug', 1.2, 32.2, 'monkey:gorilla wader:crowned rhino:hippo'], ['rw', -2, 29.9, 'monkey:gorilla wader:crowned'], ['cd', -2, 23.6, 'monkey:gorilla'], ['et', 9, 39.6, 'ox:zebu lion wolf:jackal'], ['mg', -19, 46.6, 'monkey:lemur'],
];

/* Birds passing over: [south, north, west, east, { bird: weight }]. */
export const FLOCKS = [
  [60, 90, -180, 180, { goose: 3, swan: 3, puffin: 3, gull: 2 }], [35, 60, -12, 45, { stork: 4, crane: 3, goose: 3, swallow: 4, gull: 2, eagle: 2, hoopoe: 1 }], [24, 60, -170, -52, { goose: 5, bald: 4, gull: 2, crane: 1 }], [-20, 24, -118, -30, { macaw: 5, ibis: 4, vulture: 1, flamingo: 1 }], [-60, -20, -82, -34, { condor: 5, flamingo: 3, albatross: 2 }],
  [-36, 35, -20, 60, { flamingo: 5, vulture: 3, stork: 3, eagle: 2, swallow: 2 }], [30, 60, 45, 150, { crane: 6, goose: 2, eagle: 2, swallow: 1 }], [-10, 30, 60, 130, { crane: 1, stork: 3, swallow: 3, eagle: 2, vulture: 1 }], [-60, -10, 110, 156, { galah: 5, cockatoo: 5, eagle: 2, gull: 1 }], [-60, 60, -180, 180, { albatross: 4, gull: 4 }],
];
const ALONE = new Set(['eagle', 'bald', 'condor', 'vulture', 'albatross', 'hoopoe']);

/* Where the monsters live: [who, lat, lon]. One is always at home on a map that
   shows its water, and looks out now and then; the hunting is another matter. */
export const LAIRS = [
  ['kraken', 56.4, 4.4], ['kraken', 64, 1], ['kraken', 71.6, 14], ['nessie', 58.6, -1.4], ['serpent', 58.4, 20], ['serpent', 55.4, 17], ['serpent', 49.8, -8.6], ['kraken', 45.4, -5], ['angler', 37.4, -12], ['serpent', 40.4, 6], ['charybdis', 39.4, 12.4], ['hydra', 36.4, 20], ['hydra', 34, 30], ['serpent', 43.2, 34], ['kraken', 62.4, -24],
  ['kraken:lusca', 25.6, -74], ['kraken:lusca', 24.6, -90.4], ['angler', 31, -67], ['serpent', 42.6, -60], ['serpent', 59.6, -86], ['kraken', 46, -131], ['kraken', 33, -124], ['oldone', -31, -80], ['oldone', -8, -88], ['oldone', 14, -104], ['angler', -29, -40], ['angler', -44, -57], ['angler', 6, -40],
  ['umibozu', 38, 146], ['umibozu', 39.8, 135], ['serpent:wyrm', 28.6, 126], ['serpent:wyrm', 34.8, 123.4], ['serpent:wyrm', 16, 114], ['serpent:bakunawa', 14, 129], ['serpent:bakunawa', 9.6, 87], ['serpent:bakunawa', -10.6, 105], ['angler', 16, 65], ['serpent:bakunawa', 0, 54], ['kraken', -30, 40], ['angler', -36, 12], ['angler', 0, 1], ['angler', 17, -23], ['oldone', -34, 158], ['oldone', -37, 125], ['oldone', -14, 120], ['oldone', -42, 164], ['oldone', -38.6, -178],
];

/* Things on the ground so long that they are seen from far above, as
   [name, look, [lat, lon]…]. They are part of the map, not of the cast. */
export const GREAT = [
  ['Great Wall', 'wall', [39.8, 98.2], [38.9, 100.4], [38, 102.6], [37.4, 104.4], [37.6, 105.6], [38.6, 106.2], [37.8, 107.3], [38.4, 109.6], [39.4, 111.2], [40.2, 112.4], [40.5, 114.2], [40.3, 115.6], [40.6, 117], [40.3, 118.4], [40, 119.75]],
  ['Nile', 'river', [0.4, 33.2], [1.6, 32.2], [2.3, 31.4], [3.6, 32], [5, 31.6], [7, 30.7], [9.4, 30.4], [9.6, 31.6], [12, 32.7], [15.6, 32.5], [16.8, 33.6], [18, 33.9], [19.5, 33.3], [18.4, 32], [18, 30.8], [19.6, 30.4], [21.8, 31.3], [24.1, 32.9], [25.7, 32.6], [26.1, 32], [27.2, 31.1], [29, 31.1], [30.1, 31.2], [31.4, 30.5]],
  ['Nile, Damietta branch', 'river', [30.1, 31.2], [30.8, 31.25], [31.45, 31.8]],
  ['Amazon', 'river', [-4.4, -73.6], [-3.4, -72.4], [-4.1, -70], [-2.7, -67.6], [-2.5, -65.8], [-3.8, -63.4], [-3.2, -60], [-2.6, -57.4], [-2.3, -54.8], [-1.8, -53], [-1.4, -51.8], [-0.4, -50.6]],
  ['Great Barrier Reef', 'reef', [-11, 143.7], [-12.8, 143.9], [-14.4, 145.3], [-16.4, 146], [-18.2, 147.3], [-19.6, 149.4], [-21, 151.8], [-22.8, 152.6], [-24.2, 153]],
];

/* Small craft on inland waters: [kind, country, from, to], to and fro. */
export const LAKES = [
  ['canoe', 'ca', [47.75, -88.3], [47.35, -86.2]], ['canoe', 'ca', [45, -82.4], [43.8, -82]], ['canoe', 'us', [44, -87], [42.8, -87.1]], ['canoe', 'ca', [61.5, -113.6], [61, -115.2]], ['canoe', 'ca', [52.6, -97.8], [51.8, -96.9]], ['dugout', 'ke', [-0.9, 33.2], [-0.7, 33.9]], ['dugout', 'tz', [-1.6, 32.6], [-2, 33.4]], ['dugout', 'tz', [-6, 29.6], [-7.4, 30.2]], ['kayak', 'se', [59, 13.4], [58.7, 13.1]], ['kayak', 'fi', [61.3, 28.1], [61.2, 28.4]], ['kayak', 'ru', [53.4, 108], [52.6, 107]], ['kayak', 'ru', [61, 31.2], [60.5, 31.6]],
  ['gondola', 'it', [45.3, 12.72], [45, 12.62]], ['dragonboat', 'cn', [22.05, 114.5], [21.8, 113.9]], ['dragonboat', 'hk', [22.12, 114.35], [22.08, 114.05]], ['canoe', 'nz', [-38.86, 175.8], [-38.76, 175.98]],
];

/* The chart's compass roses: [lat, lon, radius in degrees]. They are printed on
   the open ocean, as on an old sheet: large, faint, and always where they were. */
export const ROSES = [[36, -45, 9], [-24, -14, 9], [-28, 80, 10], [13, 63, 4.4], [38, -165, 11], [-30, -115, 12], [-46, 116, 7], [20, 150, 7]];

/* ---- The layer ----------------------------------------------------------- */

const GRID = 4;                 // the water field's cell, in CSS pixels
const COAST = [4.5, 10.5]; // surf lines, this far off the shore
const HULL = { longship: 0.9, cog: 0.82, waka: 0.86, rowboat: 0.6, galley: 0.96 };
const WIDE = { serpent: 74, nessie: 62, kraken: 60, whale: 58, dolphins: 46, turtle: 34, iceberg: 40 }; // half widths
const HEIGHT = { kraken: 84, serpent: 72, nessie: 92, hydra: 96, umibozu: 84, charybdis: 40, angler: 74, oldone: 80, whale: 46, dolphins: 40, turtle: 34, iceberg: 60, galley: 74, longship: 74 };
const SCALE = { turbine: 1.35, bridge: 1.2, castle: 0.88, frontenac: 0.8, skyline: 0.85, colosseum: 0.88 }; // slender things may be larger, massive ones smaller
const LITTLE = new Set(['hedgehog', 'beaver', 'hare', 'squirrel', 'tortoise', 'badger', 'puffin', 'owl', 'toucan', 'kiwi']); // drawn larger than life, to be seen at all
const FOOT = { totem: 7, rocket: 8, pisa: 9, tower: 10 }; // half widths, where narrow
const BROAD = new Set(['au', 'br', 'ca', 'cn', 'us', 'ru', 'in', 'ar']); // room for one more
const AFLOAT = new Set(['turbine', 'torii', 'mont', 'liberty', 'opera', 'lighthouse', 'belem']); // at home in or over water
const SINK = 4.6;
const OFF = 56;                 // ships come and go this far outside the frame

/**
 * env: { project(xyz), pick(x, y) → {lat, lon, xyz} | null, landAt(lat, lon) → id | null,
 *        size() → {w, h}, scene() → {level, country, phone}, taken() → boxes, still(),
 *        bound() → boxes, the pins of where a flight is going }
 *
 * The cast belongs to the globe. Selecting a country changes nothing here: what
 * shows, and how large, follows from where the camera is, and whoever goes out
 * of the frame is still there when it comes back.
 */
export function createLife(env) {
  const canvas = document.createElement('canvas');
  canvas.className = 'world__life';
  canvas.setAttribute('aria-hidden', 'true');
  const c = canvas.getContext('2d');
  let W = 1, H = 1, dpr = 1;
  let shown = false, awake = true, dead = false;
  let raf = 0, last = 0, t = rand(0, 60), cost = 0, skip = false;
  let field = null, taken = [], scene = { level: '', country: '', phone: false };
  let surf = [], surfAlpha = 0, swells = [], oldSwells = [], swellIn = 1;
  let marks = [], ships = [], beasts = [], bits = [], birds = [];
  let zoom = 0, pxDeg = 14, soughtAt = 0, plantAt = 0, seenFrom = null;
  let runs = [], shipAt = 0, beastAt = 0, monsterAt = 0, markAt = 0, birdAt = 0, settledAt = 0, settled = false;
  const lanes = LANES.map(([from, to, fleet, pts]) => Object.assign(course(smoothLane(pts).map(([la, lo]) => toXYZ(la, lo))), { from, to, fleet }));
  const whole = (path) => (path.whole ||= { path, a: 0, b: path.length });
  // One home range has room for a few animals at once; more ranges, fewer each.
  const ranges = (id) => HERDS.filter((h) => h[0] === id).length;
  const places = [...MARKS, ...HERDS.flatMap(([id, lat, lon, kinds]) => Array.from({ length: ranges(id) > 2 ? 1 : ranges(id) > 1 ? 2 : 3 }, () => ['', '', id, lat, lon, '', 'herd', null, null, kinds.split(' ')])), ...LAKES.map(([kind, country, a, b]) => [kind, '', country, ...a, '', 'lake', a, b])]
    .map(([kind, v, country, lat, lon, place, roams, from, to, menu], id) => ({ id, kind, v, country, lat, lon, place, roams, from, to, menu, den: [lat, lon], u: Math.random(), way: Math.random() < 0.5 ? 1 : -1, turn: 1, rest: rand(1, 6), walk: 0, xyz: place || from ? toXYZ(lat, lon) : null, luck: 0, seed: id * 1.7, k: 0, seen: 0, want: 0, poke: 0, left: -99 }));
  const rank = (m) => { m.luck = Math.random() - (m.kind === 'wall' ? 9 : 0) - (m.place ? 1 : 0) - (SITES[m.kind] || HERITAGE[m.kind] || CULTURE[m.kind] ? 0.35 : 0); };
  /** Who lives here now: somebody not met at any den nearby, nor here last time.
      Only ever asked of a den that has long been out of sight. */
  function reroll(m) {
    rank(m); if (!m.menu) return; const apart = (o) => Math.hypot(o.den[0] - m.den[0], (o.den[1] - m.den[1]) * Math.cos(m.den[0] * D2R));
    const about = places.filter((o) => o !== m && o.menu && o.kind && (o.country === m.country || apart(o) < 14)).sort((a, b) => apart(a) - apart(b)).slice(0, 14).map((o) => o.kind), fresh = m.menu.filter((k) => !about.includes(k.split(':')[0]) && k !== m.last);
    if (!fresh.length) { m.kind = ''; return; }
    m.last = fresh[Math.floor(Math.random() * fresh.length)]; [m.kind, m.v = ''] = m.last.split(':'); [m.lat, m.lon] = m.den; m.xyz = null; m.to = null; m.poke = 0;
  }
  for (const m of [...places].sort(() => Math.random() - 0.5)) reroll(m);
  const water = createWater();

  /** Points on the sphere with the distance along them, in radians. */
  function course(pts) {
    const at = [0];
    for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + arc(pts[i - 1], pts[i]));
    return { pts, at, length: at.at(-1) };
  }
  function along(path, s) {
    s = clamp(s, 0, path.length);
    let lo = 0, hi = path.at.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (path.at[m] <= s) lo = m; else hi = m; }
    const u = (s - path.at[lo]) / (path.at[hi] - path.at[lo] || 1), a = path.pts[lo], b = path.pts[hi];
    const p = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u], l = Math.hypot(...p);
    return [p[0] / l, p[1] / l, p[2] / l];
  }

  /* Sizes in pixels for a sprite's 100 units. */
  const between = (far, close) => far + (close - far) * zoom;
  const shipPx = () => (scene.phone ? between(16, 22) : between(20, 29));
  const figure = () => (scene.phone ? between(0.21, 0.31) : between(0.25, 0.4)), small = () => (scene.phone ? between(0.2, 0.28) : between(0.23, 0.32));
  /** How close the camera is: 0 for a continent, 1 for a country, smoothly. */
  function gauge() {
    const o = env.pick(W / 2, H / 2); if (!o) return; const a = env.project(o.xyz), b = env.project(toXYZ(o.lat + 0.2, o.lon)); pxDeg = Math.max(0.5, Math.hypot(a.x - b.x, a.y - b.y) / 0.2);
    zoom = scene.phone ? ease(Math.log(7), Math.log(24), Math.log(pxDeg)) : ease(Math.log(10), Math.log(34), Math.log(pxDeg));
  }

  /* --- Where the water is ------------------------------------------------- */

  function survey() {
    const gw = Math.ceil(W / GRID) + 1, gh = Math.ceil(H / GRID) + 1, n = gw * gh;
    const land = new Float32Array(n).fill(1e4), edge = new Float32Array(n).fill(1e4), sea = new Uint8Array(n);
    for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
      const k = j * gw + i, hit = env.pick(i * GRID, j * GRID);
      if (!hit) { edge[k] = 0; continue; }
      if (env.landAt(hit.lat, hit.lon)) land[k] = edge[k] = 0; else sea[k] = 1;
      if (!i || !j || i === gw - 1 || j === gh - 1) edge[k] = 0;
    }
    // Slivers between two painted borders are not water, and rivers have no surf.
    const spread = (d) => {
      const D = GRID, X = GRID * 1.4142;
      for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { const k = j * gw + i; let v = d[k]; if (i) v = Math.min(v, d[k - 1] + D); if (j) { v = Math.min(v, d[k - gw] + D); if (i) v = Math.min(v, d[k - gw - 1] + X); if (i < gw - 1) v = Math.min(v, d[k - gw + 1] + X); } d[k] = v; }
      for (let j = gh - 1; j >= 0; j--) for (let i = gw - 1; i >= 0; i--) { const k = j * gw + i; let v = d[k]; if (i < gw - 1) v = Math.min(v, d[k + 1] + D); if (j < gh - 1) { v = Math.min(v, d[k + gw] + D); if (i) v = Math.min(v, d[k + gw - 1] + X); if (i < gw - 1) v = Math.min(v, d[k + gw + 1] + X); } d[k] = v; }
    };
    spread(land); const open = new Float32Array(n);
    for (let k = 0; k < n; k++) open[k] = sea[k] && land[k] >= GRID * 1.9 ? 0 : 1e4;
    spread(open); for (let k = 0; k < n; k++) if (sea[k] && open[k] > GRID * 2.3) { sea[k] = 0; land[k] = edge[k] = 0; } else if (!sea[k] && land[k]) land[k] = 0; else if (sea[k]) land[k] = 1e4;
    for (const b of taken) for (let j = Math.max(0, Math.floor(b[1] / GRID)); j <= Math.min(gh - 1, b[3] / GRID); j++) for (let i = Math.max(0, Math.floor(b[0] / GRID)); i <= Math.min(gw - 1, b[2] / GRID); i++) edge[j * gw + i] = 0;
    // How far every cell is from the nearest shore, and from the nearest thing
    // of any kind that wildlife should keep clear of.
    spread(land); spread(edge);
    let water = 0; for (const s of sea) water += s;
    field = { gw, gh, land, edge, sea, water: water * GRID * GRID };
  }
  const cell = (x, y) => (x < 0 || y < 0 || x > W || y > H ? -1 : Math.round(y / GRID) * field.gw + Math.round(x / GRID));
  const room = (x, y) => { const k = cell(x, y); return k < 0 || !field.sea[k] ? 0 : field.edge[k]; };
  const offshore = (x, y) => { const k = cell(x, y); return k < 0 || !field.sea[k] ? 0 : field.land[k]; };

  /** Open water at least `clear` pixels from anything, away from `others`. */
  function openWater(clear, others = [], gap = 0) {
    for (let i = 0; i < 90; i++) {
      const x = rand(clear, W - clear), y = rand(clear, H - clear);
      if (room(x, y) >= clear * (i < 60 ? 1 : 0.72) && others.every((o) => !o.p || Math.hypot(o.p.x - x, o.p.y - y) > gap)) return { x, y };
    }
    return null;
  }

  /** Hands the water its field: distances softened, so that a stepped coast
      still sends in a curved wave, and the sea fading out at the globe's rim. */
  let held = null, from = [0, 0], warp = 1, soundedAt = 0, toil = 0;
  function soundings() {
    if (!water || water.lost) return;
    // On the same scale the pattern stays where it lay on the map; on another it is a new sea.
    const last = held && env.project(held[0][0]); stretch(); if (last && warp < 1.2) from = [from[0] + last.x - held[0][1], from[1] + last.y - held[0][2]]; else surfAlpha = env.still() ? 1 : 0; const { gw, gh } = field; let d = field.land.map((x) => Math.min(63, x)), s = Float32Array.from(field.sea);
    const soften = (f) => { const g = new Float32Array(f.length); for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { let v = 0, n = 0; for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const y = j + q, x = i + p; if (x < 0 || y < 0 || x >= gw || y >= gh) continue; const w = (p ? 1 : 2) * (q ? 1 : 2); v += f[y * gw + x] * w; n += w; } g[j * gw + i] = v / n; } return g; };
    d = soften(soften(d)); s = soften(s); water.survey(W, H, gw, gh, GRID, d, s); Object.assign(water.canvas.style, { transform: '', width: `${W}px`, height: `${H}px` }); warp = 1;
    held = [[W * 0.5, H * 0.5], [W * 0.62, H * 0.5], [W * 0.5, H * 0.62]].map(([x, y]) => [env.pick(x, y)?.xyz, x, y]); if (held.some((h) => !h[0])) held = null;
  }
  /** How the map has turned and grown since the last soundings. */
  function stretch() {
    if (!held) return null; const [o, a, b] = held.map(([xyz]) => env.project(xyz)); const [[, ox, oy], [, ax], [, , by]] = held;
    const m = [(a.x - o.x) / (ax - ox), (a.y - o.y) / (ax - ox), (b.x - o.x) / (by - oy), (b.y - o.y) / (by - oy)]; if (!m.every(Number.isFinite)) { warp = 9; return null; }
    const k = Math.hypot(m[0], m[1]) || 0.01, l = Math.hypot(m[2], m[3]) || 0.01; warp = Math.max(k, 1 / k, l, 1 / l) + Math.abs(m[1]) * 0.6; return `matrix(${m.join(',')},${o.x - m[0] * ox - m[2] * oy},${o.y - m[1] * ox - m[3] * oy})`;
  }
  /** While the camera moves, the last sea is carried along with the map. */
  function carry(flying) {
    if (!water || water.lost) return; const m = stretch(); if (m) water.canvas.style.transform = m;
    // A hand moves the map slowly enough to sound the water it uncovers.
    const o = held && env.project(held[0][0]), now = performance.now(); if (flying || !o || warp > 1.2 || Math.hypot(o.x - held[0][1], o.y - held[0][2]) < 30 || now - soundedAt < Math.max(140, toil * 7)) return;
    survey(); soundings(); soundedAt = performance.now(); toil = soundedAt - now;
  }

  /* The surf: contour lines of the distance from land, by marching squares
     over a softened field, so a pixel coast still draws a curved line. */
  function traceSurf() {
    const { gw, gh, land } = field;
    let f = land;
    for (let pass = 0; pass < 2; pass++) {
      const g = new Float32Array(f.length);
      for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
        let s = 0, n = 0;
        for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const y = j + q, x = i + p; if (x < 0 || y < 0 || x >= gw || y >= gh) continue; const w = (p ? 1 : 2) * (q ? 1 : 2); s += Math.min(60, f[y * gw + x]) * w; n += w; }
        g[j * gw + i] = s / n;
      }
      f = g;
    }
    surf = COAST.map((level) => {
      const p = new Path2D();
      for (let j = 0; j < gh - 1; j++) for (let i = 0; i < gw - 1; i++) {
        const k = j * gw + i, a = f[k] - level, b = f[k + 1] - level, d = f[k + gw + 1] - level, e = f[k + gw] - level;
        const m = (a > 0) | ((b > 0) << 1) | ((d > 0) << 2) | ((e > 0) << 3);
        if (!m || m === 15) continue;
        const cut = [[i + a / (a - b), j], [i + 1, j + b / (b - d)], [i + e / (e - d), j + 1], [i, j + a / (a - e)]];
        const seg = (u, v) => { p.moveTo(cut[u][0] * GRID, cut[u][1] * GRID); p.lineTo(cut[v][0] * GRID, cut[v][1] * GRID); };
        if (m === 1 || m === 14) seg(3, 0); else if (m === 2 || m === 13) seg(0, 1); else if (m === 4 || m === 11) seg(1, 2); else if (m === 8 || m === 7) seg(2, 3);
        else if (m === 3 || m === 12) seg(3, 1); else if (m === 6 || m === 9) seg(0, 2); else { seg(3, 0); seg(1, 2); }
      }
      return p;
    });
  }

  function layWaves() {
    oldSwells = swells; swells = []; swellIn = 0;
    const dx = scene.phone ? 58 : 92, dy = scene.phone ? 34 : 50;
    for (let j = 0, y = dy * 0.4; y < H; y += dy, j++) for (let x = (j % 2) * dx * 0.5; x < W; x += dx) {
      const px = x + rand(-0.3, 0.3) * dx, py = y + rand(-0.3, 0.3) * dy;
      if (offshore(px, py) < 24 || taken.some((b) => px > b[0] - 6 && px < b[2] + 6 && py > b[1] - 4 && py < b[3] + 4)) continue;
      const hit = env.pick(px, py); if (!hit) continue;
      swells.push({ xyz: hit.xyz, x: px, y: py, s: rand(0.72, 1.22), k: px * 0.011 - py * 0.017 + Math.sin(px * 0.007 + py * 0.013) * 1.5 + rand(-0.3, 0.3) });
    }
  }

  /** A passage through this view's own water, coast to coast or out past the
      frame, for places no named route crosses. */
  function plot(clear) {
    const S = 3, { gw, gh } = field, cols = Math.floor(gw / S), rows = Math.floor(gh / S), G = S * GRID;
    const ok = (i, j) => i >= 0 && j >= 0 && i < cols && j < rows && offshore(i * G, j * G) >= clear;
    const first = openWater(clear * 1.05); if (!first) return null;
    const flood = (si, sj) => {
      const from = new Map([[sj * cols + si, -1]]), queue = [[si, sj]];
      for (let q = 0; q < queue.length; q++) {
        const [i, j] = queue[q], turn = (i * 7 + j * 13) % 8;
        for (let k = 0; k < 8; k++) { const [a, b] = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]][(k + turn) % 8], key = (j + b) * cols + i + a; if (ok(i + a, j + b) && !from.has(key)) { from.set(key, j * cols + i); queue.push([i + a, j + b]); } }
      }
      return { from, queue };
    };
    const si = Math.round(first.x / G), sj = Math.round(first.y / G); if (!ok(si, sj)) return null;
    // Flooding twice finds two far ends of the same water.
    const one = flood(si, sj); if (one.queue.length < 9) return null;
    const pickEnd = (q) => q[Math.floor(q.length * rand(0.9, 0.999))];
    const start = pickEnd(one.queue), { from, queue } = flood(...start), [ei, ej] = pickEnd(queue);
    let pts = []; for (let k = ej * cols + ei; k !== -1; k = from.get(k)) pts.push([(k % cols) * G, Math.floor(k / cols) * G]);
    const out = ([x, y]) => { const d = [[x, -OFF, y], [W - x, W + OFF, y], [y, x, -OFF], [H - y, x, H + OFF]].sort((p, q) => p[0] - q[0])[0]; return d[0] < G * 2.2 ? [d[1], d[2]] : null; };
    const head = out(pts[0]), tail = out(pts.at(-1)); if (head) pts.unshift(head); if (tail) pts.push(tail);
    for (let pass = 0; pass < 7; pass++) pts = pts.map((p, i) => (!i || i === pts.length - 1 ? p : [(pts[i - 1][0] + p[0] * 2 + pts[i + 1][0]) / 4, (pts[i - 1][1] + p[1] * 2 + pts[i + 1][1]) / 4]));
    let px = 0; for (let i = 1; i < pts.length; i++) px += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (px < shipPx() * 1.8) return null;
    const on = pts.map(([x, y]) => env.pick(x, y)?.xyz); if (on.some((p) => !p)) return null;
    const path = course(on); return { path, a: 0, b: path.length, px };
  }

  /** The stretches of old routes that cross this view, a little past its edges. */
  function chart(moving = false) {
    runs = [];
    for (const path of lanes) {
      let a = -1, px = 0, before = null, from = 0;
      const close = (i) => {
        if (a >= 0 && px > shipPx() * 1.1) runs.push({ path, a: path.at[from], b: path.at[i], px });
        a = -1; px = 0;
      };
      for (let i = 0; i < path.pts.length; i++) {
        const q = env.project(path.pts[i]);
        if (q.facing > 0.16 && q.x > -OFF && q.y > -OFF && q.x < W + OFF && q.y < H + OFF) { if (a < 0) { a = 0; from = i; } else px += Math.hypot(q.x - before.x, q.y - before.y); before = q; } else close(Math.max(0, i - 1));
      }
      close(path.pts.length - 1);
    }
    if (moving) return;
    // Only what can really be seen counts: a route may pass wholly under land art.
    runs = runs.filter((r) => { let n = 0; for (let i = 1; i < 12; i++) { const q = env.project(along(r.path, r.a + (r.b - r.a) * i / 12)); if (offshore(q.x, q.y) > 2) n++; } return n >= 2; });
    const seen = runs.reduce((n, r) => n + r.px, 0);
    if (seen < shipPx() * 5) for (let i = 0, got = 0; i < 9 && got < 3; i++) { const r = plot(shipPx() * 0.26); if (r) { runs.push(r); got++; } }
  }

  /** Set dressing gets one spot for good: well inside its country, and as far as
      can be from every university and from the count that stands for them. */
  function plant(m) {
    const homes = env.homes(m.country), shrink = Math.cos(m.lat * D2R) || 1, inside = (la, lo) => env.landOf(la, lo) === m.country; let best = null, top = -Infinity;
    for (const step of [1, 0.4]) {
      for (let i = -9; i <= 9; i++) for (let j = -9; j <= 9; j++) {
        const la = m.lat + i * 0.42 * step, lo = m.lon + (j * 0.42 * step) / shrink; if (!inside(la, lo)) continue;
        let edge = 0; for (const r of [0.25, 0.5, 0.9]) { let all = true; for (let q = 0; q < 8 && all; q++) all = inside(la + Math.sin(q * TAU / 8) * r * step, lo + (Math.cos(q * TAU / 8) * r * step) / shrink); if (!all) break; edge = r; }
        let near = 4; for (const h of homes) near = Math.min(near, Math.hypot(h.lat - la, (h.lon - lo) * shrink));
        for (const o of places) if (o !== m && o.country === m.country && o.xyz) near = Math.min(near, Math.hypot(o.lat - la, (o.lon - lo) * shrink) * 0.8);
        const score = Math.min(near, 1.3) * 1.6 + edge * 2.6 - Math.hypot(i, j) * 0.42 * step * 0.7; if (score > top) { top = score; best = [la, lo]; }
      }
      if (best) break;
    }
    if (best) [m.lat, m.lon] = best; m.xyz = toXYZ(m.lat, m.lon);
  }
  /** Which figures show in this view, and how large. Never where: when a pin
      needs the room, a landmark is drawn smaller or fades out until it does not.
      A closer look finds more. */
  let blocked = [];
  const BRIM = 90; // the cast is ready this far outside the frame, to come in with the map
  const free = (b, list = blocked) => !(b[2] < -BRIM || b[3] < -BRIM || b[0] > W + BRIM || b[1] > H + BRIM) && !list.some((o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]);
  const ANIMAL = (at, k) => [at.x - 17 * k, at.y - 44 * k, at.x + 17 * k, at.y + 2];
  const crack = (la, lo, d) => (env.landAt(la - d, lo) && env.landAt(la + d, lo)) || (env.landAt(la, lo - d) && env.landAt(la, lo + d));
  /** Ground, allowing for the hairline of a border, which belongs to nobody. */
  const ground = (la, lo) => env.landAt(la, lo) || crack(la, lo, Math.min(0.12, 2 / pxDeg));
  /** The whole foot of a landmark is on dry ground, never across a strait. */
  const over = (at, x) => { const g = env.pick(at.x + x, at.y - 2); return g && ground(g.lat, g.lon); };
  const standing = (m, at, k) => (m.kind === 'bridge' ? !over(at, 0) && [-1, 1].every((q) => [12, 22, 32, 44].some((x) => over(at, q * x * k))) : AFLOAT.has(m.kind)) || [-1, -0.5, 0, 0.5, 1].every((u) => { const g = env.pick(at.x + u * (FOOT[m.kind] || 22) * k, at.y - 1); if (m.kind === 'bridge') return false; return g && ground(g.lat, g.lon); });
  function placeMarks(moving = false) {
    const base = figure(), tiny = small(), limit = scene.phone ? 6 : 12, herds = scene.phone ? 5 : 11, gap = (scene.phone ? 0.7 : 1) * between(44, 84), count = new Map(), shown = [], tally = (id) => count.get(id) || [0, 0]; let n = 0, h = 0, afloat = 0;
    blocked = taken.map((b) => (b.pin ? [b[0] + 7, b[1] + 7, b[2] - 7, b[3] - 7] : b));
    const show = (m, k, box) => { m.want = 1; m.size = k; if (box) blocked.push(box); };
    const queue = [];
    for (const m of places) {
      const at = (m.at = env.project(m.xyz || toXYZ(m.lat, m.lon))), stays = m.want && m.seen > 0; m.want = 0;
      if (at.facing < between(0.4, 0.3) || at.x < -BRIM || at.y < -BRIM || at.x > W + BRIM || at.y > H + BRIM) { if (!m.away) { m.away = true; m.left = t; } else if (t - m.left > 45) { reroll(m); m.left = t; } if (at.x < -40 || at.y < -10 || at.x > W + 40 || at.y > H + 60) m.seen = 0; continue; }
      m.away = false; m.stays = stays; m.turnIn = (stays ? -20 : 0) + m.luck + Math.hypot(at.x - W / 2, at.y - H / 2) / Math.max(W, H) * 2.2; queue.push(m);
    }
    queue.sort((a, b) => a.turnIn - b.turnIn);
    const cap = (id, more) => 1 + Math.round(more * zoom) + (BROAD.has(id) ? 1 : 0), note = (m, i) => { const c2 = [...tally(m.country)]; c2[i]++; count.set(m.country, c2); };
    for (const m of queue) {
      if (m.roams || n >= limit || tally(m.country)[0] >= cap(m.country, 3)) continue;
      if (moving && m.stays) { show(m, m.size, [m.at.x - 36 * base * m.size, m.at.y - 58 * base * m.size, m.at.x + 36 * base * m.size, m.at.y + 3]); shown.push(m.at); note(m, 0); n++; continue; }
      if (!m.xyz) { if (moving) continue; plant(m); m.at = env.project(m.xyz); }
      const { at } = m; if (!m.stays && shown.some((o) => Math.hypot(o.x - at.x, o.y - at.y) < gap)) continue;
      for (const s of [1, 0.88, 0.76, 0.64]) { const f = s * (SCALE[m.kind] || 1), k = base * f, box = [at.x - 36 * k, at.y - 58 * k, at.x + 36 * k, at.y + 3]; if (!free(box) || !standing(m, at, k)) continue; show(m, f, box); shown.push(at); note(m, 0); n++; break; }
    }
    const solid = blocked.filter((b, i) => !taken[i]?.pin); // a boat may pass under a pin; the pin is above it and wins the press
    for (const m of queue) if (m.from && afloat < 2) { // a lake must be wide enough on screen to be worth a boat
      const [a, b] = [m.from, m.to].map(([la, lo]) => env.project(toXYZ(la, lo))); m.span = Math.hypot(a.x - b.x, a.y - b.y); const k = tiny * 0.72; if (moving && m.stays) { show(m, 0.72); afloat++; continue; }
      const wet = [0, 0.5, 1].every((u) => { const la = m.from[0] + (m.to[0] - m.from[0]) * u, lo = m.from[1] + (m.to[1] - m.from[1]) * u; return inLake(la, lo) || !env.landAt(la, lo); });
      if (wet && m.span > 30 * k && free([Math.min(a.x, b.x) - 10 * k, Math.min(a.y, b.y) - 18 * k, Math.max(a.x, b.x) + 10 * k, Math.max(a.y, b.y) + 4], solid)) { show(m, 0.72); afloat++; }
    }
    for (const m of queue) {
      if (m.roams !== 'herd' || !m.kind || h >= herds || tally(m.country)[1] >= cap(m.country, 2)) continue; const size = LITTLE.has(m.kind) ? 1.3 : 1;
      if (moving && m.stays) { show(m, size); note(m, 1); h++; continue; }
      // Out of sight an animal may turn up anywhere near home; once seen it only walks.
      if (!m.xyz || (!m.stays && !free(ANIMAL(m.at, tiny)))) { if (m.lost > t) continue; const spot = near(m, tiny, m.den); if (!spot) { m.lost = t + 3; continue; } [m.lat, m.lon] = spot; m.to = null; settleAt(m); }
      if (!free(ANIMAL(env.project(m.xyz), tiny))) { // a pin has come up where it stands: it trots aside
        const spot = m.stays && near(m, tiny, [m.lat, m.lon]), q = spot && env.project(toXYZ(...spot)); if (!q || Math.hypot(q.x - m.at.x, q.y - m.at.y) > 170) continue; m.to = spot; m.startled = 1; m.at = q;
      } show(m, size, m.to && m.startled ? ANIMAL(m.at, tiny) : null); note(m, 1); h++;
    }
    for (const m of places) if (m.want && !m.seen) m.k = m.size;
    marks = places.filter((m) => m.want || m.seen > 0); inOrder();
  }
  /** As the map is moved, the next of the cast come in over its edge. */
  function lookAhead(flying) {
    if (t < soughtAt) return; soughtAt = t + 0.2; taken = flying ? env.bound() : env.taken(); placeMarks(true); chart(true); muster(true);
  }
  const inOrder = () => { for (const m of marks) m.y = env.project(m.xyz).y; marks.sort((a, b) => a.y - b.y); };
  const settleAt = (m) => { const xyz = toXYZ(m.lat, m.lon); m.xyz = xyz; };
  /** Free ground of an animal's own country, not far from `den`. */
  function near(m, k, den) {
    const shrink = Math.cos(den[0] * D2R) || 1;
    for (let i = 0; i < 70; i++) { const r = Math.sqrt(Math.random()) * (0.4 + i * 0.07), a = Math.random() * TAU, la = den[0] + Math.sin(a) * r, lo = den[1] + (Math.cos(a) * r) / shrink; if (env.landOf(la, lo) === m.country && free(ANIMAL(env.project(toXYZ(la, lo)), k))) return [la, lo]; }
    return null;
  }
  /** Animals amble, stop, and amble on, clear of pins and landmarks; small boats
      go to and fro. Only what `roams` ever comes through here. */
  function amble(m, dt) {
    if (m.from) { m.u += (m.way * between(2.4, 4) * dt) / Math.max(12, m.span || 12); if (m.u > 1 || m.u < 0) { m.u = clamp(m.u, 0, 1); m.way *= -1; } const [a, b] = [m.from, m.to]; m.lat = a[0] + (b[0] - a[0]) * m.u; m.lon = a[1] + (b[1] - a[1]) * m.u; m.face = (b[1] > a[1] ? 1 : -1) * m.way; settleAt(m); }
    else if (m.poke > 0) { m.walk = 0; m.to = null; m.rest = 0.3; m.startled = 1; } // it does its trick, then trots off
    else if (m.to) {
      const shrink = Math.cos(m.lat * D2R) || 1, dy = m.to[0] - m.lat, dx = (m.to[1] - m.lon) * shrink, left = Math.hypot(dx, dy), go = (between(3.6, 7) * (m.startled ? 1.9 : 1) * dt) / pxDeg;
      if (left <= go) { m.to = null; m.walk = 0; m.startled = 0; m.rest = rand(2.5, 9); } else { m.lat += (dy / left) * go; m.lon += ((dx / left) * go) / shrink; m.walk = 1; if (Math.abs(dx) > left * 0.12) m.face = Math.sign(dx); settleAt(m); }
    } else if ((m.rest -= dt) < 0 && settled) {
      m.rest = 1; const shrink = Math.cos(m.lat * D2R) || 1;
      for (let i = 0; i < 14; i++) {
        const far = (rand(14, between(26, 58)) * (1 - i / 18)) / pxDeg, a = (Math.random() < 0.5 ? 0 : Math.PI) + rand(-0.6, 0.6), la = Math.sin(a) * far, lo = (Math.cos(a) * far) / shrink;
        if ([0.25, 0.5, 0.75, 1].every((q) => env.landOf(m.lat + la * q, m.lon + lo * q) === m.country && free(ANIMAL(env.project(toXYZ(m.lat + la * q, m.lon + lo * q)), small())))) { m.to = [m.lat + la, m.lon + lo]; break; }
      }
    }
    m.turn += clamp((m.face || 1) - m.turn, -dt * 5, dt * 5);
  }

  /** Lakes the map itself has not painted in this view, as [xyz…] outlines. */
  let lakes = [];
  const shores = WATER_BODIES.map(([, ...v]) => { const pts = []; for (let i = 0; i < v.length; i += 2) pts.push([v[i], v[i + 1]]); return pts; });
  const inLake = (la, lo) => shores.some((p) => { let odd = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > la !== p[j][1] > la && lo < ((p[j][0] - p[i][0]) * (la - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) odd = !odd; return odd; });
  function fillLakes() {
    lakes = shores.filter((p) => { const inside = p.map(([lo, la], i) => { const [b, a] = p[(i + (p.length >> 1)) % p.length]; return [(la + a) / 2, (lo + b) / 2]; }).filter(([a, b]) => inLake(a, b)); return inside.filter(([a, b]) => env.landAt(a, b)).length > inside.length / 2; }).map((p) => p.map(([lo, la]) => toXYZ(la, lo)));
  }
  function inland() {
    for (const p of lakes) { const q = p.map((v) => env.project(v)); if (q[0].facing < 0.15 || !q.some((o) => o.x > 0 && o.y > 0 && o.x < W && o.y < H)) continue; c.beginPath(); q.forEach((o, i) => c[i ? 'lineTo' : 'moveTo'](o.x, o.y)); c.closePath(); c.globalAlpha = 1; c.fillStyle = '#8ccbdb'; c.fill(); c.strokeStyle = 'rgba(62,82,92,.5)'; c.lineWidth = 0.9; c.stroke(); }
  }

  /** What is long enough to see from high above: the Wall with its towers, two
      rivers and the reef, all along their real course. */
  const courses = GREAT.map(([, look, ...pts]) => ({ look, path: course(smoothLane(pts, 0.35).map(([la, lo]) => toXYZ(la, lo))) }));
  function great() {
    const wide = between(0.62, 1) * (scene.phone ? 0.8 : 1), beacon = marks.find((m) => m.kind === 'wall')?.poke || 0;
    for (const { look, path } of courses) {
      const q = path.pts.map((v) => env.project(v)); if (!q.some((o) => o.facing > 0.15 && o.x > 0 && o.y > 0 && o.x < W && o.y < H)) continue;
      const trace = () => { let on = false; c.beginPath(); for (const o of q) { if (o.facing < 0.12) { on = false; continue; } c[on ? 'lineTo' : 'moveTo'](o.x, o.y); on = true; } }, stroke = (f, w, a = 1) => { c.globalAlpha = a; c.strokeStyle = f; c.lineWidth = w * wide; c.stroke(); };
      c.save(); trace();
      if (look === 'river') { stroke('#6d9aa5', 2.9, 0.75); stroke('#9bd3e0', 1.9); c.setLineDash([3, 13]); c.lineDashOffset = -t * 3.4; stroke('#f3fbfb', 0.8, 0.8); }
      else if (look === 'reef') { c.lineCap = 'round'; stroke('#bff0e6', 7, 0.35); for (const [f, w, gap, off] of [['#f6e3b4', 3, 7, 0], ['#f0a79a', 2.4, 11, 4], ['#8fdccb', 2.6, 9, 2]]) { c.setLineDash([0.1, gap]); c.lineDashOffset = off; stroke(f, w, 0.95); } }
      else {
        stroke(INK, 4.6, 0.9); stroke('#e2cb9b', 3.2); c.setLineDash([2 * wide, 1.7 * wide]); c.translate(0, -1.5 * wide); stroke('#a98a5b', 1.3); c.translate(0, 1.5 * wide); c.setLineDash([]);
        let gone = 0; for (let i = 0, n = 0; i < q.length; i++) { if (i) gone += Math.hypot(q[i].x - q[i - 1].x, q[i].y - q[i - 1].y); if (gone < n * 19 * wide || q[i].facing < 0.15) continue; n++; const { x, y } = q[i], w = 2.7 * wide, lit = beacon > 0 && (1 - beacon) * 22 > n; c.globalAlpha = 1; c.fillStyle = '#eddcb4'; c.strokeStyle = INK; c.lineWidth = 0.8; c.beginPath(); c.rect(x - w, y - w * 2, w * 2, w * 2.7); c.fill(); c.stroke(); c.fillStyle = '#a98a5b'; c.fillRect(x - w * 1.25, y - w * 2.3, w * 2.5, w * 0.7); if (lit) { c.fillStyle = '#f08a3c'; c.beginPath(); c.ellipse(x, y - w * 3.4, w * 0.8, w * (1.3 + Math.sin(t * 17 + n) * 0.25), 0, 0, TAU); c.fill(); } }
      }
      c.restore();
    }
  }

  /** The roses lie on the globe itself, turned and foreshortened with it. */
  function roses() {
    for (const [lat, lon, size] of ROSES) {
      const o = env.project(toXYZ(lat, lon)); if (o.facing < 0.25) continue; const d = size / 8, e = env.project(toXYZ(lat, lon + d / Math.cos(lat * D2R))), n = env.project(toXYZ(lat + d, lon)), k = 8 / 47;
      const m = [(e.x - o.x) * k, (e.y - o.y) * k, (o.x - n.x) * k, (o.y - n.y) * k], r = Math.hypot(m[0], m[1]) * 50; if (o.x < -r || o.y < -r || o.x > W + r || o.y > H + r) continue;
      c.save(); c.transform(...m, o.x, o.y); c.globalAlpha = 0.24 * ease(0.25, 0.55, o.facing); rose(c); c.restore();
    }
  }

  const inFrame = (q, by = 60) => q.facing > 0.12 && q.x > -by && q.y > -by && q.x < W + by && q.y < H + by;
  /** The camera has come to rest. Nobody is dealt with anew: those in the frame
      stay as they are, and only gaps are filled. */
  function settle() {
    settled = true; settledAt = t; scene = env.scene(); gauge(); taken = env.taken();
    const here = env.pick(W / 2, H / 2)?.xyz, leap = !seenFrom || !here || arc(here, seenFrom.here) > (0.45 * W) / (pxDeg / D2R) || Math.abs(Math.log(pxDeg / seenFrom.pxDeg)) > 0.4; seenFrom = here ? { here, pxDeg } : null;
    survey(); soundings(); if (!water || water.lost) { traceSurf(); layWaves(); } chart(); fillLakes(); placeMarks();
    for (const b of beasts) { const q = env.project(b.xyz); if (!inFrame(q)) { release(b); b.done = true; } else if (!b.prey && !fits(b.kind, q.x, q.y, (b.k * shipPx()) / 100)) b.out ??= 0; } beasts = beasts.filter((b) => !b.done);
    if (!beasts.some((b) => b.lair && b.out === undefined)) settleLair();
    muster(leap || env.still());
    // A paused map is a finished picture: everyone already in place.
    if (env.still()) { for (const s of ships) s.age = Math.max(s.age, 2); if (beasts.length < 2) surface(); for (const b of beasts) b.age = Math.max(b.age, 3); for (const m of marks) { m.seen = m.want; m.k = m.size || m.k; } marks = marks.filter((m) => m.want); ships = ships.filter((s) => s.out === undefined); beasts = beasts.filter((b) => b.out === undefined); bits = []; }
    if (leap) { shipAt = t + rand(2, 6); beastAt = t + rand(8, 20); birdAt = Math.min(birdAt || Infinity, t + rand(4, 12)); }
    monsterAt = monsterAt ? Math.max(monsterAt, t + rand(7, 12)) : t + rand(12, 24); markAt = Math.max(markAt, t + rand(25, 60));
  }
  /** Keeps a few ships in the frame: too many and the outermost fade, too few
      and more put out, `already` under way where the reader has only just looked. */
  function muster(already = false) {
    const seen = ships.filter((s) => s.kind !== 'rowboat' && s.out === undefined && inFrame(env.project(s.xyz), 0)), spare = seen.length - (scene.phone ? 3 : 5), off = (s) => { const q = env.project(s.xyz); return Math.hypot(q.x - W / 2, q.y - H / 2); };
    if (spare > 0) for (const s of seen.sort((a, b) => off(b) - off(a)).slice(0, spare)) if (s.state === 'sail') s.out = 0;
    for (let n = crew() - seen.length; n > 0 && launch(already); n--);
  }
  const crew = () => clamp(Math.round((field?.water || 0) / 90000), 1, scene.phone ? 2 : 3);
  const pod = () => 1;

  /* --- The cast ----------------------------------------------------------- */

  /** Pixels of clear run between a ship and the nearer end of its route. */
  const fromPort = (s) => Math.min(s.s - s.run.a, s.run.b - s.s) * (pxDeg / D2R);
  /** Ships are drawn smaller in narrow water and where pins stand close. */
  const berth = (x, y) => (x < 0 || y < 0 || x > W || y > H ? 1 : clamp(0.46 + pinRoom(x, y) / (shipPx() * 0.62), 0.46, 1));
  function pinRoom(x, y) { let d = offshore(x, y); for (const b of taken) d = Math.min(d, Math.max(0, Math.hypot(Math.max(b[0] - x, 0, x - b[2]), Math.max(b[1] - y, 0, y - b[3])) - 4)); return d; }
  /** Puts to sea. A new ship always starts at an end of its route: in port, or
      out beyond the frame. Only a view just opened finds ships already under way. */
  function launch(already = false) {
    for (let i = 0; i < 14 && runs.length; i++) {
      const free = runs.map((r) => Math.min(520, r.px) / (1 + 5 * ships.filter((o) => o.run.path === r.path).length)); let x = Math.random() * free.reduce((n, v) => n + v, 0); const run = runs.find((r, j) => (x -= free[j]) < 0) || runs[0];
      const dir = Math.random() < 0.5 ? 1 : -1, u = already ? rand(0.12, 0.88) : 0, s = dir > 0 ? run.a + (run.b - run.a) * u : run.b - (run.b - run.a) * u;
      const xyz = along(run.path, s), p = env.project(xyz);
      if (already && settled && offshore(p.x, p.y) < shipPx() * 0.1) continue;
      if ([...ships, ...beasts].some((o) => { const q = env.project(o.xyz); return Math.hypot(q.x - p.x, q.y - p.y) < shipPx() * 1.35; })) continue;
      const here = env.pick(clamp(p.x, 1, W - 1), clamp(p.y, 1, H - 1)); if (!here) continue;
      const [kind, v] = weighted(run.path.fleet || watersAt(here.lat, here.lon).ships).split(':');
      ships.push({ kind, v, run: whole(run.path), s, dir, xyz, p, pace: rand(3.6, 6), age: 0, face: 0, seed: rand(0, 9), k: rand(0.92, 1.08) * (HULL[kind] || 1), state: 'sail', since: 0, snug: settled ? berth(p.x, p.y) : 0.85, unseen: 0 });
      return true;
    }
    return false;
  }

  /** Whether all of a creature, tail to horns, would be over open water. */
  function fits(kind, x, y, k) {
    const w = (WIDE[kind] || 54) * k, h = (HEIGHT[kind] || 80) * k;
    for (const v of [-0.1, 0.35, 0.7, 1]) for (const u of [-1, -0.5, 0, 0.5, 1]) if (room(x + u * w * (v > 0.6 ? 0.75 : 1), y - v * h) <= 1.5) return false;
    return true;
  }
  /** The largest of a few sizes at which it fits there, or 0. */
  const sized = (kind, x, y, k) => [1, 0.84, 0.7].map((s) => s * k).find((q) => fits(kind, x, y, (q * shipPx()) / 100)) || 0;
  function surface() {
    const px = shipPx() * 1.12, spot = openWater(px * 0.52, [...ships, ...beasts], px * 1.15); if (!spot) return false;
    const here = env.pick(spot.x, spot.y); if (!here) return false;
    const table = { ...watersAt(here.lat, here.lon).wildlife }; for (const b of beasts) delete table[b.v ? `${b.kind}:${b.v}` : b.kind];
    const pick = weighted(table); if (!pick) return false;
    const [kind, v] = pick.split(':'), swims = kind === 'iceberg' ? 0 : kind === 'whale' ? 5 : kind === 'turtle' ? 4 : 9, k = sized(kind, spot.x, spot.y, kind === 'dolphins' ? 0.8 : 0.9); if (!k) return false;
    // Head for the roomier side, so it has somewhere to swim.
    const dir = room(spot.x + px, spot.y) >= room(spot.x - px, spot.y) ? 1 : -1;
    beasts.push({ kind, v, xyz: here.xyz, p: spot, dir, swims, age: 0, stay: rand(9, 18) * (kind === 'iceberg' ? 2.2 : 1), k, seed: rand(0, 9), state: 'up', fury: 0, glee: 0, since: 0 });
    splash(here.xyz, 0.7); return true;
  }

  /** Any monster of these waters but the last one seen. */
  /** Someone is at home: a fixed place in these waters where a head comes up,
      looks about, and goes under again. Pressed, it shows all of itself. */
  function settleLair() {
    beasts = beasts.filter((b) => !b.lair); const px = shipPx(), k0 = 0.92; let best = null;
    for (const [who, lat, lon] of LAIRS) { const xyz = toXYZ(lat, lon), p = env.project(xyz); if (p.facing < 0.35 || p.x < px || p.y < px * 1.3 || p.x > W - px || p.y > H - px * 0.5) continue; const [kind, v] = who.split(':'), k = sized(kind, p.x, p.y, k0), d = Math.hypot(p.x - W / 2, p.y - H / 2) * rand(0.75, 1.25); if (k && !(best?.d < d)) best = { kind, v, xyz, p, k, d }; }
    if (!best) { const spot = openWater(px * 0.4, [], px); const here = spot && env.pick(spot.x, spot.y); if (here) { const [kind, v] = weighted(watersAt(here.lat, here.lon).monsters).split(':'), k = sized(kind, spot.x, spot.y, k0); if (k) best = { kind, v, xyz: here.xyz, p: spot, k }; } }
    if (best) beasts.push({ ...best, monster: true, lair: true, dir: best.p.x > W / 2 ? -1 : 1, swims: 0, age: 0, stay: Infinity, seed: rand(0, 9), state: 'lurk', peek: env.still() ? 0.6 : 0, up: false, turn: rand(1.2, 3), fury: 0, glee: 0, since: 0 });
  }
  let lastSeen = '';
  function unlike(table) { const rest = { ...table }; if (Object.keys(rest).length > 1) delete rest[lastSeen]; lastSeen = weighted(rest); return lastSeen; }
  /** The feature. One monster of these waters; if a ship is in reach it may
      come up beside it, take hold, break it and go home pleased. */
  function summon(hunting = Math.random() < 0.72, only = '') {
    if (beasts.some((b) => b.monster && !b.lair)) return false; const px = shipPx();
    const pick = (x, y) => { const here = env.pick(x, y); return here && [here, ...(only || unlike(watersAt(here.lat, here.lon).monsters)).split(':')]; };
    const rise = (kind, v, xyz, p, k, more) => ({ kind, v, monster: true, xyz, p, dir: Math.random() < 0.5 ? 1 : -1, swims: 0, age: 0, stay: rand(8, 12), k, seed: rand(0, 9), state: 'up', fury: 0, glee: 0, since: 0, ...more }); let m = null;
    if (hunting) for (const prey of ships.filter((s) => s.state === 'sail' && s.out === undefined && s.kind !== 'rowboat' && s.p && s.age > 2 && fromPort(s) > px * 0.9 && s.p.x > px && s.p.x < W - px && s.p.y > px * 1.1 && s.p.y < H - px * 0.5).sort(() => Math.random() - 0.5)) {
      const [here, kind, v] = pick(prey.p.x, prey.p.y) || []; if (!here) continue; const ahead = Math.sign(prey.face) || 1;
      for (const dir of [ahead, -ahead]) { const x = prey.p.x - dir * px * (/serpent|nessie/.test(kind) ? 0.86 : 0.6), y = prey.p.y - px * 0.08, k = sized(kind, x, y, 1), at = k && env.pick(x, y); if (!at) continue; m = rise(kind, v, at.xyz, { ...prey.p, x, y }, k, { dir, prey, stay: Infinity }); prey.state = 'caught'; prey.since = 0; prey.hunter = m; break; }
      if (m) break;
    } else for (let i = 0; i < 14 && !m; i++) {
      const spot = openWater(px * 0.4, [...ships, ...beasts], px * 1.2); if (!spot) break; const [here, kind, v] = pick(spot.x, spot.y) || [], k = here ? sized(kind, spot.x, spot.y, 1) : 0; if (k) m = rise(kind, v, here.xyz, spot, k, { swims: /serpent|nessie/.test(kind) ? 6 : 0 });
    }
    if (!m) return false; const prey = m.prey;
    for (const b of beasts) if (b.lair) { b.up = false; b.turn = 16; } // it is out
    beasts.push(m); for (let i = 0; i < 12; i++) bits.push({ type: 'bubble', xyz: m.xyz, x: rand(-34, 34), y: rand(-4, 6), vx: 0, vy: rand(-6, -2), age: -rand(0, 1.2), life: rand(0.5, 1), k: px / 100, size: rand(1.6, 4) });
    if (!prey) splash(m.xyz, 1); return true;
  }
  /** A press on the monster while it has hold: it lets go, and the ship runs. */
  function release(m) { const s = m.prey; m.prey = null; if (s?.state === 'caught') { s.state = 'sail'; s.hunter = null; s.rush = 5; splash(s.xyz, 0.8); } }

  /* Drops, planks and bubbles: offsets in sprite units from a point at sea. */
  function splash(xyz, force = 1, at = 0) { const k = shipPx() / 100; bits.push({ type: 'ring', xyz, x: at, y: 0, age: 0, life: 1.7, k, size: 34 * force }); for (let i = 0; i < 9 * force; i++) bits.push({ type: 'drop', xyz, x: at + rand(-22, 22), y: 0, vx: rand(-26, 26), vy: rand(-78, -30) * force, age: 0, life: rand(0.6, 1.2), k, size: rand(1.4, 3) }); }
  function wreckage(xyz) { const k = shipPx() / 100; for (let i = 0; i < 6; i++) bits.push({ type: i === 0 ? 'barrel' : i === 1 ? 'hat' : 'plank', xyz, x: rand(-34, 34), y: rand(-3, 6), vx: rand(-3, 3), vy: 0, age: -rand(1, 2.4), life: rand(4, 7), k, size: rand(7, 14), spin: rand(-0.5, 0.5) }); for (let i = 0; i < 16; i++) bits.push({ type: 'bubble', xyz, x: rand(-24, 24), y: rand(0, 5), vx: 0, vy: rand(-8, -3), age: -rand(1.4, 4.6), life: rand(0.5, 1.1), k, size: rand(1.4, 4) }); }

  /* A flock flies a course over the globe, so it goes with the map when that is
     moved. Its birds keep their places round the leader in screen pixels. */
  function flockOff(v) {
    const dir = Math.random() < 0.5 ? 1 : -1, y = rand(0.15, 0.85) * H; let from = null, x = dir > 0 ? 2 : W - 2;
    for (let i = 0; i < 24 && !from; i++, x += (dir * W) / 24) { const h = env.pick(x, y); if (h && env.project(h.xyz).facing > 0.2) from = h.xyz; }
    const to = from && env.pick(x + dir * 40, clamp(y + rand(-8, 8), 1, H - 1)); if (!to) return;
    const on = (a, b) => { const k = a[0] * b[0] + a[1] * b[1] + a[2] * b[2], d = b.map((q, j) => q - a[j] * k), l = Math.hypot(...d) || 1; return d.map((q) => q / l); };
    const lead = { xyz: from, dir: on(from, to.xyz), speed: rand(13, 20), age: 0 }, gap = scene.phone ? 11 : 14, n = ALONE.has(v) ? 1 : 3 + Math.floor(Math.random() * 3); soar(lead, -30);
    birds = Array.from({ length: n }, (_, i) => ({ v, lead, back: Math.ceil(i / 2) * gap, side: (i % 2 ? 1 : -1) * Math.ceil(i / 2) * gap * 0.72, dx: 0, dy: 0, seed: i * 0.37 })); perch();
  }
  /** On along its great circle by so many pixels, whatever the zoom. */
  function soar(f, px) {
    const e = 0.002, far = (d) => { const a = env.project(f.xyz), b = env.project(f.xyz.map((q, j) => q + d[j] * e)); return Math.hypot(b.x - a.x, b.y - a.y) / e; }, [a, b, d] = f.xyz, [x, y, z] = f.dir;
    const u = px / Math.max(1, far(f.dir), far([b * z - d * y, d * x - a * z, a * y - b * x])), c1 = Math.cos(u), s1 = Math.sin(u), at = f.xyz; f.xyz = at.map((q, j) => q * c1 + f.dir[j] * s1); f.dir = f.dir.map((q, j) => q * c1 - at[j] * s1);
  }
  /** Where each bird is on the screen, as the map now lies. */
  function perch() {
    for (const g of birds) { const f = g.lead, a = env.project(f.xyz), b = env.project(f.xyz.map((q, j) => q + f.dir[j] * 0.01)), way = Math.atan2(b.y - a.y, b.x - a.x), cs = Math.cos(way), sn = Math.sin(way); Object.assign(g, { way, facing: a.facing, x: a.x - cs * g.back - sn * g.side + g.dx, y: a.y - sn * g.back + cs * g.side + g.dy }); }
  }

  function step(dt) {
    for (const o of [...ships, ...beasts]) if (o.out !== undefined && (o.out += dt) > 0.9) { o.done = true; if (o.prey) release(o); }
    for (const s of ships) {
      s.age += dt; s.since += dt;
      if (s.state === 'sink') { if (!s.saved && s.since > 2.5) { s.saved = true; ships.push({ ...s, kind: 'rowboat', v: '', state: 'sail', pace: 9, age: 0, life: rand(8, 11), k: 0.72, saved: false, hunter: null, since: 0, dir: -s.dir, rush: 0 }); } if (s.since > SINK) s.done = true; continue; }
      if (s.state === 'caught') { if (s.since > 4.9) { s.state = 'sink'; s.since = 0; splash(s.xyz, 1.4); wreckage(s.xyz); } else if (s.since > 1.3 && Math.random() < dt * 5) splash(s.xyz, 0.3, rand(-40, 40)); continue; }
      const eps = 0.0015, a = env.project(s.xyz), b = env.project(along(s.run.path, s.s + eps * s.dir)), c0 = env.project(along(s.run.path, s.s - eps * s.dir)), per = pxDeg / D2R; s.unseen = inFrame(a) ? 0 : s.unseen + dt; if (s.unseen > 40) s.done = true;
      if (s.rush > 0) s.rush -= dt;
      s.s += (s.dir * s.pace * (s.rush > 0 ? 3.4 : 1) * between(1, 1.3) * dt) / per;
      const dx = b.x - c0.x, dy = b.y - c0.y, want = Math.abs(dx) < Math.abs(dy) * 0.25 && s.face ? Math.sign(s.face) : Math.sign(dx) || 1;
      s.face = s.face ? clamp(s.face + want * dt * 1.6, -1, 1) : want; s.lean = clamp((dy / (Math.abs(dx) + Math.abs(dy) + 1e-6)) * 0.12, -0.1, 0.1);
      if ((s.dir > 0 ? s.s >= s.run.b : s.s <= s.run.a) || (s.life && s.age > s.life)) s.done = true;
      s.xyz = along(s.run.path, s.s); if (settled) s.snug += (berth(a.x, a.y) - s.snug) * Math.min(1, dt * 0.7);
    }
    for (const b of beasts) {
      b.age += dt; b.since += dt;
      if (b.lair) {
        if ((b.turn -= dt) < 0) { b.up = !b.up; b.turn = b.up ? rand(5, 9) : rand(4, 10); if (b.up) { b.high = Math.random() < 0.25 ? 0.95 : rand(0.5, 0.68); splash(b.xyz, 0.3); } }
        b.fury = Math.max(0, b.fury - dt * 0.3); b.peek += ((b.up ? b.high || 0.6 : 0) - b.peek) * Math.min(1, dt * 1.8); continue;
      }
      if (b.prey) { // rising, holding on, and very happy with itself
        b.fury = b.prey.state === 'caught' && b.prey.since > 1.6 ? 0.8 : 0;
        if (b.prey.state === 'sink' && b.prey.since > 1.6) { b.prey = null; b.fed = b.age; }
      } else if (b.fed) { b.glee = ease(0, 0.4, b.age - b.fed); if (b.age - b.fed > 1.2 && !b.burped) { b.burped = true; bits.push({ type: 'heart', xyz: b.xyz, x: 16 * b.dir, y: -HEIGHT[b.kind] * 1.15, vx: 5 * b.dir, vy: -13, age: 0, life: 2, k: shipPx() / 100, size: 9 }); } if (b.age - b.fed > 3.4 && b.state === 'up') { b.state = 'down'; b.since = 0; } }
      else if (b.fury) b.fury = Math.max(0.01, b.fury - dt * 0.35);
      if (b.state === 'up' && b.age > b.stay) { b.state = 'down'; b.since = 0; }
      if (b.state === 'down' && b.since > (b.kind === 'whale' ? 3.4 : 2)) b.done = true;
      if (settled && b.swims && b.state === 'up' && b.age > 1.2) { const x = b.p.x + b.dir * b.swims * dt, ahead = fits(b.kind, x + b.dir * 5, b.p.y, (b.k * shipPx()) / 100); if (ahead) { const h = env.pick(x, b.p.y + Math.sin(t * 0.3 + b.seed) * dt * 1.6); if (h) b.xyz = h.xyz; } else if (b.age < b.stay - 0.2) b.stay = b.age + 0.2; }
    }
    for (const b of bits) { b.age += dt; if (b.age < 0) continue; b.x += (b.vx || 0) * dt; b.y += (b.vy || 0) * dt; if (b.type === 'drop' || b.type === 'fish') b.vy += 150 * dt; }
    for (const m of marks) if (m.roams) amble(m, dt); inOrder();
    for (const m of marks) { if (m.poke) m.poke = Math.max(0, m.poke - dt * 0.3); m.seen = clamp(m.seen + (m.want ? dt : -dt) / 0.7, 0, 1); m.k += ((m.size || m.k) - m.k) * Math.min(1, dt * 5); }
    marks = marks.filter((m) => m.want || m.seen > 0);
    if (birds.length) { const f = birds[0].lead; f.age += dt; soar(f, f.speed * dt); }
    for (const g of birds) if (g.scare > 0) { g.scare -= dt; g.dx += Math.cos(g.way) * 48 * dt; g.dy += (Math.sin(g.way) * 48 - 34) * dt; } perch();
    ships = ships.filter((s) => !s.done); beasts = beasts.filter((b) => !b.done); bits = bits.filter((b) => b.age < b.life); if (birds.every((g) => g.facing < 0.1 || g.x < -60 || g.x > W + 60 || g.y < -60 || g.y > H + 60)) birds = []; // all gone, or left behind
    if (!settled) return;
    if (t > plantAt) { plantAt = t + 0.3; const m = places.find((o) => !o.xyz && !o.menu); if (m) plant(m); } // so that it is there before the camera is
    if (t > shipAt) { if (ships.filter((s) => s.kind !== 'rowboat' && !s.unseen).length < crew()) launch(); shipAt = t + rand(6, 16); }
    if (t > beastAt) { if (beasts.filter((b) => !b.monster).length < pod()) surface(); beastAt = t + rand(25, 60); }
    if (t > monsterAt) monsterAt = t + (summon(Math.random() < 0.85) || summon(false) ? rand(35, 80) : rand(5, 12));
    // Now and then a landmark does its trick unprompted, so a reader sees that it can.
    if (t > markAt) { const idle = marks.filter((m) => m.want && !m.poke); if (idle.length) idle[Math.floor(Math.random() * idle.length)].poke = 1; markAt = t + rand(40, 100); }
    if (t > birdAt) {
      if (!birds.length) {
        const mid = env.pick(W / 2, H / 2), v = mid && weighted(FLOCKS.find(([a, b, w, e]) => mid.lat >= a && mid.lat < b && mid.lon >= w && mid.lon <= e)?.[4] || { gull: 1 }); if (v) flockOff(v);
      } birdAt = t + rand(20, 50);
    }
  }

  /* --- Drawing ------------------------------------------------------------ */

  /** The shader's sea; false where there is none, and the plain waves are drawn. */
  let odd = false;
  function sea(always) { if (!water || water.lost) return false; if (always || (odd = !odd)) water.draw(t, surfAlpha, from); return true; }
  function waves() {
    if (sea(env.still() || !settled)) return;
    if (surfAlpha > 0.01) {
      c.lineWidth = 1.25; c.strokeStyle = '#f7fbf2';
      for (let i = 0; i < surf.length; i++) { // the crest runs in towards the beach
        const q = 0.5 + 0.5 * Math.sin(t * 1.05 + i * 1.2); c.globalAlpha = surfAlpha * (0.16 + 0.34 * q * q) * (1 - i * 0.4); c.stroke(surf[i]);
      }
    }
    for (const [list, level] of [[oldSwells, 1 - swellIn], [swells, swellIn]]) {
      if (level < 0.02) continue; const deep = [new Path2D(), new Path2D(), new Path2D()], light = [new Path2D(), new Path2D(), new Path2D()];
      for (const s of list) {
        const up = Math.sin(s.k - t * 0.62) * 0.75 + Math.sin(s.k * 2.3 + t * 0.31) * 0.25; if (up < 0.1) continue;
        const q = settled ? s : env.project(s.xyz); if (q.facing !== undefined && q.facing < 0.1) continue;
        const b = Math.min(2, Math.floor(up * 3.2)), w = 8.4 * s.s, h = (1.2 + 3.9 * up) * s.s, x = q.x + up * 5, y = q.y;
        for (const [p, d] of [[deep[b], 0], [light[b], -1.7]]) { p.moveTo(x - w, y + d); p.quadraticCurveTo(x - w * 0.5, y - h + d, x, y + d); p.quadraticCurveTo(x + w * 0.5, y - h * 0.8 + d, x + w, y + d); }
      }
      for (let b = 0; b < 3; b++) { const a = [0.12, 0.24, 0.38][b] * level; c.globalAlpha = a; c.strokeStyle = '#2b7087'; c.lineWidth = 1.35; c.stroke(deep[b]); c.globalAlpha = a * 0.95; c.strokeStyle = '#f6fbf1'; c.lineWidth = 1.15; c.stroke(light[b]); }
    }
    c.globalAlpha = 1;
  }

  /** Everything above a small moving waterline. */
  function dry(seed, half = 95) { c.beginPath(); c.moveTo(-half, -170); c.lineTo(half, -170); for (let x = half; x >= -half; x -= half / 7) c.lineTo(x, Math.sin(x * 0.11 + t * 2.1 + seed) * 1.3 + 1); c.closePath(); c.clip(); }
  function foam(seed, from, to, power = 1) {
    c.strokeStyle = '#f8fcf4'; c.lineWidth = 2.1; c.beginPath();
    for (let x = from; x < to; x += 13) { const y = Math.sin(x * 0.11 + t * 2.1 + seed) * 1.3 + 1.6, w = 5.5 + Math.sin(x + t * 1.7) * 2.5; c.moveTo(x - w, y); c.quadraticCurveTo(x, y + 2.4 * power, x + w, y); } c.stroke();
  }

  const gone = (o) => (o.out === undefined ? 1 : Math.max(0, 1 - o.out / 0.9));
  function ship(s) {
    const q = s.p; if (q.facing < 0.1) return; const sinking = s.state === 'sink', row = s.kind === 'rowboat', caught = s.state === 'caught';
    // Small in the harbour mouth, full size once clear of it.
    const port = ease(0, shipPx() * 0.75, fromPort(s)), k = (shipPx() / 100) * s.k * (0.34 + 0.66 * port) * (row ? 1 : s.snug);
    const seen = ease(0, 0.3, port) * ease(0.17, 0.34, q.facing) * ease(0, 0.9, s.age) * gone(s) * (s.life ? ease(0, 1, s.age) * (1 - ease(s.life - 1.4, s.life, s.age)) : 1); if (seen <= 0) return; const art = SHIPS[s.kind], T = t + s.seed, m = s.hunter;
    const hold = !m ? 0 : caught ? ease(1.9, 3.5, s.since) : 1 - ease(1, 2.4, s.since), shake = caught ? ease(3, 3.6, s.since) : 0, who = m && (m.v === 'lusca' || m.v === 'bakunawa' ? m.v : m.kind);
    c.save(); c.translate(q.x, q.y); c.scale((Math.abs(s.face) < 0.18 ? 0.18 * (Math.sign(s.face) || 1) : s.face) * k, k); c.globalAlpha = seen;
    const bob = Math.sin(T * 1.25) * 1.5 - (caught ? ease(1.4, 2.6, s.since) * 5 : 0), roll = Math.sin(T * 0.95) * 0.03 + (s.lean || 0) + shake * Math.sin(t * 19) * 0.09;
    const calm = sinking ? 1 - ease(SINK * 0.55, SINK, s.since) : 1;
    c.globalAlpha = seen * 0.2 * calm; c.fillStyle = '#123f52'; c.beginPath(); c.ellipse(-2, 4.5, row ? 27 : 52, row ? 4 : 7, 0, 0, TAU); c.fill(); c.globalAlpha = seen;
    if (!sinking && !caught) { // the wake
      c.strokeStyle = '#f8fcf4'; c.lineWidth = 1.8; const stern = row ? 24 : 48;
      for (let i = 0; i < 4; i++) { const u = ((T * 0.42 + i / 4) % 1), a = seen * (1 - u) * 0.72; c.globalAlpha = a; c.beginPath(); const x = -stern - u * (row ? 20 : 44); c.moveTo(x - 8, 3 + u * 9); c.quadraticCurveTo(x, 1 + u * 7, x + 8, 2.6 + u * 5); c.moveTo(x - 6, 1 - u * 3); c.quadraticCurveTo(x, -u * 3, x + 6, 1 - u * 1.5); c.stroke(); } c.globalAlpha = seen;
    }
    if (!sinking) { c.save(); dry(s.seed); c.translate(0, bob); c.rotate(roll); art(c, T, { v: s.v }); c.restore(); foam(s.seed, row ? -20 : -42, row ? 22 : 46);
    } else { // broken in two: each half goes down by its broken end
      const u = s.since, open = ease(0.05, 0.6, u), tip = ease(0.25, 2.6, u), down = ease(0.7, SINK - 0.5, u) * 118;
      c.save(); dry(s.seed, 130);
      for (const side of [-1, 1]) {
        c.save(); c.translate(side * open * 7 + Math.sin(u * 40) * 1.6 * (1 - open), bob + down * (side > 0 ? 1 : 0.88)); c.rotate(-side * tip * (side > 0 ? 0.92 : 0.7)); c.beginPath(); c.moveTo(side * 130, -170);
        for (const [x, y] of [[4, -170], [3, -60], [-4, -44], [4, -30], [-3, -19], [5, -9], [-2, 0], [4, 8], [0, 40]]) c.lineTo(x, y); c.lineTo(side * 130, 40); c.closePath(); c.clip(); art(c, T, { v: s.v }); c.restore();
      }
      c.restore(); c.globalAlpha = seen * calm; foam(s.seed, -46, 50, 1.6);
    }
    if (hold > 0.02) { c.globalAlpha = 1; c.save(); dry(s.seed + 1); grasp(c, T, who, hold); c.restore(); foam(s.seed + 2, -40, 44, 1.5); }
    c.restore();
  }

  function beast(b) {
    const q = b.p; if (q.facing < 0.1) return; const k = (shipPx() / 100) * b.k, art = CREATURES[b.kind], T = t + b.seed, tall = HEIGHT[b.kind] + 14, ice = b.kind === 'iceberg', whale = b.kind === 'whale', pool = b.kind === 'charybdis';
    const lit = gone(b); let rise = b.prey || b.fed ? ease(1.1, 2.8, b.age) : ease(0, 1.9, b.age), dive = 0; if (b.state === 'down') { if (whale) { dive = clamp(b.since / 2.8, 0, 1); rise = 1; } else rise = 1 - ease(b.fury ? 0.45 : 0, b.fury ? 1.3 : 1.9, b.since); }
    if (ice && b.dunk) { const u = b.since; rise = u < 5 ? 1 - Math.exp(-u * 1.1) * Math.abs(Math.cos(u * 2.4)) * 0.95 : 1; if (u > 5) b.dunk = false; }
    if (b.lair) rise = b.peek; const fade = b.state === 'down' && whale ? 1 - ease(2.6, 3.4, b.since) : b.lair ? Math.max(0.6 * ease(0, 2, b.age), ease(0, 0.12, rise)) : ease(0, 0.12, rise);
    c.save(); c.translate(q.x, q.y); c.scale(k * b.dir, k); c.globalAlpha = lit * (b.kind === 'dolphins' ? 0 : 0.14 * fade); c.fillStyle = '#123f52'; c.beginPath(); c.ellipse(0, 4, b.kind === 'dolphins' ? 40 : 56, 7, 0, 0, TAU); c.fill();
    if (!ice) for (let i = 0; i < 2; i++) { const u = (T * 0.3 + i / 2) % 1; c.globalAlpha = lit * (fade * (1 - u) * 0.6); c.strokeStyle = '#f8fcf4'; c.lineWidth = 1.7; c.beginPath(); c.ellipse(0, 4, 44 + u * 26, 6 + u * 7, 0, 0.15, Math.PI - 0.15); c.stroke(); }
    if (pool) { if (b.lair) rise = 0.35 + rise * 0.65; c.globalAlpha = lit * (rise); c.scale(0.5 + rise * 0.5, 0.5 + rise * 0.5); art(c, T, b); c.restore(); return; }
    c.globalAlpha = lit * (b.kind === 'dolphins' ? rise : 1); c.save(); dry(b.seed); if (b.kind !== 'dolphins') c.translate(0, (1 - rise) * tall); if (ice && b.dunk) c.rotate(Math.sin(b.since * 5) * Math.exp(-b.since) * 0.4); art(c, T, { v: b.v, fury: b.fury, glee: b.glee, dive }); c.restore();
    if (b.kind !== 'dolphins') { c.globalAlpha = lit * (b.lair ? ease(0, 0.2, rise) * 0.95 : fade * 0.95); foam(b.seed, b.monster ? -48 : whale ? -44 : -36, 48, 1.3); } c.restore();
  }

  function debris(b) {
    if (b.age < 0) return; const q = env.project(b.xyz), u = b.age / b.life; c.save(); c.translate(q.x, q.y); c.scale(b.k, b.k); c.globalAlpha = Math.min(1, b.age * 3) * (1 - u ** 3);
    if (b.type === 'ring') { c.strokeStyle = '#f8fcf4'; for (const d of [0, 0.22]) { const e = clamp(u - d, 0, 1); c.globalAlpha = (1 - u) * 0.9; c.lineWidth = 2.6 * (1 - u); c.beginPath(); c.ellipse(b.x, 3, 8 + b.size * 1.7 * e, 2 + b.size * 0.34 * e, 0, 0, TAU); c.stroke(); } }
    else if (b.type === 'fish') { c.globalAlpha = 1; c.translate(b.x, b.y); c.rotate(Math.atan2(b.vy, b.vx)); c.fillStyle = '#e8925a'; c.strokeStyle = '#3b2d28'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-5, 0); c.lineTo(-11, -5); c.lineTo(-11, 5); c.closePath(); c.ellipse(1, 0, 8, 4.4, 0, 0, TAU); c.fill(); c.stroke(); c.fillStyle = '#3b2d28'; c.beginPath(); c.arc(5, -1, 1.2, 0, TAU); c.fill(); }
    else if (b.type === 'heart') { c.translate(b.x + Math.sin(b.age * 5) * 3, b.y); c.scale(b.size / 10, b.size / 10); c.fillStyle = '#d9594c'; c.strokeStyle = '#3b2d28'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, 9); c.bezierCurveTo(-15, -2, -8, -13, 0, -5); c.bezierCurveTo(8, -13, 15, -2, 0, 9); c.fill(); c.stroke(); }
    else if (b.type === 'drop' || b.type === 'bubble') { if (b.type === 'drop' && b.y > 3) { c.restore(); return; } c.fillStyle = '#f8fcf4'; c.strokeStyle = '#3b7488'; c.lineWidth = 0.8; c.beginPath(); c.arc(b.x, b.y, b.size, 0, TAU); c.fill(); c.stroke(); }
    else { c.translate(b.x, b.y + Math.sin(t * 2 + b.size) * 1.6); c.rotate(b.spin + Math.sin(t * 1.3 + b.size) * 0.12); c.strokeStyle = '#3b2d28'; c.lineWidth = 1.2; c.beginPath(); if (b.type === 'plank') { c.fillStyle = '#a4713f'; c.rect(-b.size, -1.8, b.size * 2, 3.6); } else if (b.type === 'barrel') { c.fillStyle = '#8a5635'; c.ellipse(0, 0, 8, 5.4, 0, 0, TAU); c.moveTo(-3, -5); c.lineTo(-3, 5); c.moveTo(3, -5); c.lineTo(3, 5); } else { c.fillStyle = '#33404f'; c.moveTo(-10, 2); c.quadraticCurveTo(0, -13, 10, 2); c.quadraticCurveTo(0, 5, -10, 2); } c.fill(); c.stroke(); }
    c.restore();
  }

  function draw() {
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H); c.lineJoin = c.lineCap = 'round'; c.globalAlpha = 1;
    roses(); waves(); inland(); great();
    for (const m of marks) { const q = env.project(m.xyz); if (q.facing < 0.12) continue; c.save(); c.translate(q.x, q.y); const k = m.k * (m.roams ? small() : figure()); m.px = k; c.scale(k * (m.roams ? (Math.abs(m.turn) < 0.2 ? 0.2 : m.turn) : 1), k); c.globalAlpha = (m.roams ? 0.96 : 0.88) * m.seen; (m.menu ? HERD : m.from ? BOATS : FIGURES)[m.kind](c, t + m.seed, { v: m.v || undefined, poke: m.poke, walk: m.walk }); c.restore(); }
    for (const o of [...ships, ...beasts]) o.p = env.project(o.xyz);
    for (const o of [...ships, ...beasts].sort((a, b) => a.p.y - b.p.y)) (CREATURES[o.kind] ? beast : ship)(o);
    for (const b of bits) debris(b);
    perch();
    for (const g of birds) {
      const seen = ease(0.12, 0.32, g.facing) * ease(0, 1.2, g.lead.age); if (seen < 0.02) continue; const k = (scene.phone ? 0.34 : 0.42) * between(0.85, 1);
      for (const [dx, dy, shade] of [[5, 13, true], [0, 0, false]]) { c.save(); c.translate(g.x + dx, g.y + dy); c.rotate(g.way); c.scale(k * (shade ? 0.85 : 1), k * (shade ? 0.85 : 1)); if (shade) { c.globalAlpha = 0.12 * seen; c.fillStyle = '#123f52'; c.beginPath(); c.ellipse(0, 0, 8, 12, 0, 0, TAU); c.fill(); } else { c.globalAlpha = 0.97 * seen; flight(c, t + g.seed, { v: g.v }); } c.restore(); }
    }
    c.globalAlpha = 1;
  }

  function measure() { const s = env.size(); if (s.w === W && s.h === H && canvas.width) return false; W = s.w; H = s.h; dpr = Math.min(2, window.devicePixelRatio || 1); canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); return true; }
  function tick(now) {
    raf = 0; if (dead || !shown || !awake) { last = 0; return; }
    raf = requestAnimationFrame(tick);
    // A machine that finds this heavy gets every other frame, not less map.
    if (cost > 9 && (skip = !skip)) return;
    paint(now);
  }
  function paint(now) {
    const dt = last ? Math.min(0.08, (now - last) / 1000) : 0; last = now; const still = env.still();
    if (!still) { t += dt; step(dt); swellIn = Math.min(1, swellIn + dt / 0.9); } else swellIn = 1;
    surfAlpha = still ? 1 : clamp(surfAlpha + (settled ? dt / 0.9 : warp < 1.4 ? 0 : -dt / 0.45), 0, 1);
    const from = performance.now(); draw(); cost = cost * 0.92 + (performance.now() - from) * 0.08;
  }
  const wake = () => { if (!raf && shown && awake && !dead && !env.still()) { last = 0; raf = requestAnimationFrame(tick); } };

  /** What a press at this pixel would land on, nearest the front first. */
  function find(x, y) {
    if (!shown || !settled || env.still()) return null; const px = shipPx();
    const inside = (o, w, h, up) => o.p && Math.abs(x - o.p.x) < w && y < o.p.y + up && y > o.p.y - h;
    for (const o of [...ships, ...beasts].filter((o) => o.p).sort((a, b) => b.p.y - a.p.y)) { if (o.out !== undefined || o.state === 'sink' || o.state === 'down' || (o.lair && o.peek < 0.15) || (o.monster && o.age < 1.4) || (SHIPS[o.kind] && fromPort(o) < shipPx() * 0.3)) continue; const k = (px / 100) * o.k * (o.snug || 1); if (inside(o, Math.max(15, 48 * k), (HEIGHT[o.kind] || 88) * k * 0.92, 9 * k)) return o; }
    for (const g of birds) if (g.facing > 0.2 && Math.hypot(x - g.x, y - g.y) < 13) return g;
    for (const m of [...marks].reverse()) { if (!m.want) continue; const q = env.project(m.xyz); if (Math.abs(x - q.x) < Math.max(13, 34 * m.px) && y < q.y + 5 && y > q.y - Math.max(22, 56 * m.px)) return m; }
    return null;
  }

  return {
    canvas,
    /** Everything to put over the globe, lowest first. */
    layers: water ? [water.canvas, canvas] : [canvas],
    /** Called from the globe's own frame: `visible` on a close map, `resting`
        when the camera is still and the pins have been laid out. */
    sync({ visible, resting, changed, flying }) {
      if (dead) return; const was = shown; shown = visible; for (const n of [canvas, water?.canvas]) n?.toggleAttribute('data-shown', visible); if (!visible) { settled = false; return; }
      const sized = measure();
      if (!resting) { settled = false; scene = env.scene(); gauge(); if (field) carry(flying); if (!env.still()) lookAhead(flying); paint(performance.now()); } else if (!settled || changed || sized || !was) { if (!was) held = null; settle(); paint(performance.now()); }
      wake();
    },
    awake(on) { awake = on; wake(); },
    refresh() { if (shown && field) paint(performance.now()); wake(); },
    /** 'land' for a landmark, 'sea' for anything afloat or aloft, or ''. A
        landmark already doing its trick in another country gives way, so a second
        press chooses the country under it. */
    over(x, y) { const o = find(x, y); return !o ? '' : marks.includes(o) ? (o.country !== scene.country && o.pressed && o.poke > 0 ? '' : 'land') : 'sea'; },
    /** A press on bare water still leaves a mark on it. */
    ripple(x, y) { if (!shown || !settled || env.still() || offshore(x, y) < 5) return; const h = env.pick(x, y); if (h) { splash(h.xyz, 0.45); if (Math.random() < 0.3) bits.push({ type: 'fish', xyz: h.xyz, x: -14, y: 2, vx: 26, vy: -72, age: 0, life: 0.98, k: shipPx() / 100, size: 7 }); } },
    /** Play with whatever is there. False when nothing was. */
    poke(x, y) {
      const o = find(x, y); if (!o) return false;
      if (birds.includes(o)) { for (const g of birds) if (Math.hypot(g.x - o.x, g.y - o.y) < 90) g.scare = rand(1, 1.8); } else if (SHIPS[o.kind]) { if (o.kind === 'rowboat') { o.rush = 3; splash(o.xyz, 0.5); } else if (o.state === 'caught') release(o.hunter); else { o.state = 'sink'; o.since = 0; splash(o.xyz, 1.2); wreckage(o.xyz); shipAt = Math.max(shipAt, t + rand(5, 11)); } }
      else if (o.lair) { splash(o.xyz, 1.2); if (o.peek > 0.85) { o.up = false; o.turn = rand(4, 8); } else { o.up = true; o.high = 1; o.turn = 4; o.fury = 1; } }
      else if (CREATURES[o.kind]) { splash(o.xyz, 1.3); release(o); o.fed = 0; o.glee = 0; o.since = 0; o.fury = 1; if (o.kind === 'iceberg') o.dunk = true; else o.state = 'down'; } else { o.poke = 1; o.pressed = true; }
      return true;
    },
    destroy() { dead = true; cancelAnimationFrame(raf); water?.destroy(); canvas.remove(); },
    debug: { get ships() { return ships; }, get beasts() { return beasts; }, get birds() { return birds; }, get zoom() { return zoom; }, get toil() { return toil; }, get pxDeg() { return pxDeg; }, get settled() { return settled; }, get marks() { return marks; }, flockOff, get lakes() { return lakes; }, places, get runs() { return runs; }, get cost() { return cost; }, surface, launch, summon, get field() { return field; } },
  };
}
