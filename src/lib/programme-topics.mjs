/** Which photo topics suit a degree, read from data/photo-topics.json. */
import { readFileSync } from 'node:fs';

export const TOPICS = JSON.parse(readFileSync(new URL('../../data/photo-topics.json', import.meta.url), 'utf8'));

const list = (text) => String(text || '').split(/\s+/).filter(Boolean);
const plain = (text) => String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/[^a-z]+/g, ' ').trim();
const pattern = (words) => new RegExp('\\b(?:' + words.split('|').map((w) => w.trim().toLowerCase().replace(/\*/g, '[a-z]*'))
  .sort((a, b) => b.length - a.length).join('|') + ')\\b', 'g');
const compile = (rows) => rows.map((row) => ({ find: pattern(row.words), best: list(row.best), also: list(row.also), only: row.only ? list(row.only) : null }));

const WORDS = compile(TOPICS.words);
const GENERAL = compile(TOPICS.general);
const IGNORE = pattern(TOPICS.ignore.split('|').map(plain).join('|'));
const REGION = new Map(Object.entries(TOPICS.regions).flatMap(([region, codes]) => list(codes).map((code) => [code, region])));

export const regionOf = (place) => REGION.get(place) || null;

/** Rows whose words appear in the name, in the order they appear there; null when the name asks for a subject no photo shows. */
function matches(rows, name, field) {
  let left = name;
  const found = [];
  for (const row of rows) {
    if (row.only && !row.only.includes(field)) continue;
    let at = -1;
    left = left.replace(row.find, (hit, offset) => { if (at < 0) at = offset; return '|'.repeat(hit.length); });
    if (at < 0) continue;
    if (!row.best.length) { if (!found.length) return null; break; }
    found.push({ at, row });
  }
  return found.sort((a, b) => a.at - b.at).map(({ row }) => ({ best: row.best, also: row.also }));
}

const cache = new Map();
/** The topics a degree asks for, as rows of `best` and `also`. */
export function topicsFor(name, field) {
  const key = field + '|' + name;
  if (cache.has(key)) return cache.get(key);
  const text = plain(plain(name).replace(IGNORE, ' ').replace(/\b(and|of|in|the|a|an|for)\b/g, ' '));
  const named = matches(WORDS, text, field);
  const rows = named === null ? [] : named.length ? named : matches(GENERAL, text, field);
  const last = TOPICS.fields[field];
  const result = rows.length ? rows : last && named ? [{ best: list(last.best), also: list(last.also) }] : [];
  cache.set(key, result);
  return result;
}

/**
 * How well a photo fits: 0 when it shows a topic in `best`, 1 when it shows
 * one in `also`, null when it does not fit. Ties go to the subject a degree
 * names first (`second` is 0), then to a photo's main topic (`minor` is 0).
 */
export function fit(photoTopics, rows) {
  let answer = null;
  rows.forEach(({ best, also }, r) => [best, also].forEach((wanted, level) => {
    photoTopics.forEach((topic, t) => {
      if (!wanted.includes(topic)) return;
      const now = { level, second: r ? 1 : 0, minor: t ? 1 : 0 };
      if (!answer || (now.level - answer.level || now.second - answer.second || now.minor - answer.minor) < 0) answer = now;
    });
  }));
  return answer;
}
