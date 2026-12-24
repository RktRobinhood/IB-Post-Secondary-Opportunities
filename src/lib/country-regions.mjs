/**
 * The rules a country's regions keep (data/countries/<code>.json `regions`).
 * One place for them, so the data check and the page agree.
 */
export const MAX_REGIONS = 5;

/** Every stored photograph that can be credited, by its src. */
export function photosBySrc(images) {
  const out = new Map();
  for (const record of Object.values(images || {}))
    for (const photo of [record, ...(record.gallery || [])]) if (photo?.src && !out.has(photo.src)) out.set(photo.src, photo);
  return out;
}

const field = (record, path) => String(path || '').split('.').reduce((value, key) => value?.[key], record);

/**
 * What is wrong with one country's regions, as sentences; none when all is well.
 * @param {object}   country the country record
 * @param {string[]} listed  keys of the universities the country page lists
 * @param {Map}      photos  photosBySrc()
 */
export function regionProblems(country, listed, photos) {
  const out = [];
  const regions = Array.isArray(country.regions) ? country.regions : [];
  if (!regions.length) return ['has no regions'];
  if (regions.length > MAX_REGIONS) out.push(`has ${regions.length} regions; ${MAX_REGIONS} is the most`);
  const homes = new Map();
  const ids = new Set();
  const pictures = new Set();
  for (const region of regions) {
    if (ids.has(region.id)) out.push(`region "${region.id}" is there twice`);
    ids.add(region.id);
    for (const key of region.universities || []) homes.set(key, [...(homes.get(key) || []), region.id]);
    if (!region.photo) continue;
    if (!photos.has(region.photo.src)) out.push(`region "${region.id}" shows ${region.photo.src}, which data/images.json does not credit`);
    if (pictures.has(region.photo.src)) out.push(`region "${region.id}" repeats another region's photograph`);
    pictures.add(region.photo.src);
  }
  for (const key of listed) {
    const found = homes.get(key) || [];
    if (!found.length) out.push(`${key} is in no region`);
    if (found.length > 1) out.push(`${key} is in ${found.length} regions (${found.join(', ')})`);
  }
  const known = new Set(listed);
  for (const key of homes.keys()) if (!known.has(key)) out.push(`${key} is in a region but is not listed in this country`);
  for (const [name, point] of [...(country.learn || []).map((p, i) => [`learn[${i}]`, p]), ...(country.apply ? [['apply', country.apply]] : [])]) {
    const source = field(country, point.from);
    if (!source || (Array.isArray(source) && !source.length)) out.push(`${name} says it comes from "${point.from}", which is empty`);
  }
  return out;
}
