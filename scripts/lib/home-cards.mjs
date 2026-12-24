/**
 * Every card of the home page's discovery surface, as markup a guard can read.
 *
 * Since 14 October 2026 the home page carries only its first cards; the rest
 * are files beside it (dist/discover/cards-<k>.json, written by src/build.mjs
 * from src/pages/discover.mjs) that discover.js fetches as the student
 * scrolls or chooses. A guard that read "every card on the home page" from
 * the page alone would now see a dozen. This returns the rest, each wrapped
 * as the page wraps its own, to be appended to the page's markup.
 */
import fs from 'node:fs';
import path from 'node:path';

export function homeChunkCards(dist) {
  const dir = path.join(dist, 'discover');
  if (!fs.existsSync(dir)) return '';
  const files = fs.readdirSync(dir)
    .map((f) => /^cards-(\d+)\.json$/.exec(f))
    .filter(Boolean)
    .sort((a, b) => Number(a[1]) - Number(b[1]))
    .map((m) => m[0]);
  const cards = files.flatMap((f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));
  return cards.map((markup, n) => `<li class="discover__card" data-card="${n}">${markup}</li>`).join('\n');
}

/** Every card's facts, as discover.js filters them (dist/discover/index.json). */
export function homeIndex(dist) {
  const file = path.join(dist, 'discover', 'index.json');
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
}

/** Every degree card in some markup (src/lib/degree-card.mjs), read back. */
export const degreeCards = (html) => [...String(html).matchAll(/<article class="degree-card">([\s\S]*?)<\/article>/g)].map(([, body]) => ({
  html: body,
  href: body.match(/class="degree-card__title"><a href="([^"]+)"/)?.[1] || null,
  title: body.match(/class="degree-card__title"><a [^>]*>([\s\S]*?)<\/a>/)?.[1] || '',
  place: body.match(/class="degree-card__place">([\s\S]*?)<\/p>/)?.[1] || '',
}));

/**
 * What is wrong with one degree card (#399): it needs its photo with a credit,
 * a name that links to the degree, where it is, a hook, how places are decided
 * (or that the university must say) and a place for the light. It carries no
 * "Selective", no "Limited places", no list of requirements and no count.
 */
export function cardFaults(html, { hook = true } = {}) {
  const out = [];
  const [card] = degreeCards(html.includes('</article>') ? html : `${html}</article>`);
  if (!card) return ['is not the shared degree card'];
  // A drawn emblem of the subject stands in where no photo fits; it needs no credit (#398).
  const emblem = /<img class="degree-card__img" src="[^"]*\/emblems\//.test(card.html);
  if (!/<img class="degree-card__img"[^>]*\bdata-backdrop="/.test(card.html) || (!emblem && !/class="photo-i/.test(card.html))) out.push('has no photo with its credit');
  if (!card.href || !card.title.trim()) out.push('does not link to its degree by name');
  if (!card.place.trim()) out.push('does not say where it is');
  if (hook && !/class="degree-card__hook">[^<]{8,}/.test(card.html)) out.push('says nothing about the degree');
  const icons = /<ul class="decided\b[^>]*>\s*<li/.test(card.html);
  const ask = /class="degree-card__ask">Ask the university/.test(card.html);
  if (icons === ask) out.push('needs how places are decided, or that the university must say');
  if (!/<p [^>]*data-light="[^"]+"/.test(card.html)) out.push('has no place for the light');
  const said = card.html.replace(/<[^>]+>/g, ' ');
  if (/\bSelective\b|\bLimited places\b|\bRestricted admission\b/.test(said)) out.push('uses a retired admission word');
  if (/data-req\b/.test(card.html)) out.push('lists requirements');
  return out;
}
