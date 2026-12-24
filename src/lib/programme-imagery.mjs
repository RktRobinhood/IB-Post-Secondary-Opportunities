/**
 * The picture behind a degree's card. A photo is used only when one of its
 * topics suits the degree (data/photo-topics.json). Among those that suit it,
 * the university's own comes first, then its country, its region, and the rest.
 * A school's cards never share a photo. A degree with no photo left that fits
 * shows the drawn emblem of its subject field.
 */
import { publishable } from './imagery.mjs';
import { schoolCardGroups } from './families.mjs';
import { fit, regionOf, topicsFor } from './programme-topics.mjs';

export const VEIL = {
  light: { top: 0.08, text: 0.84, foot: 0.94, dim: 1 },
  dark: { top: 0.12, text: 0.86, foot: 0.93, dim: 0.85 },
};
/** How many further fitting photos a card names, for a page where its own is taken. */
export const SPARES = 6;
const identity = r => r.page || r.src;
const hash = value => [...String(value)].reduce((h,c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);

/** The name a credit shows. Some Commons records hold a sentence there. */
export function creditName(author) {
  const a = String(author || '').trim();
  const assumed = a.match(/^No machine-readable author provided\.\s*(.+?)\s+assumed\b/i);
  if (assumed) return assumed[1];
  return a && !/^No machine-readable author/i.test(a) ? a : 'Wikimedia Commons';
}

export const creditOf = (r) => ({ text: `${creditName(r.author)} · ${r.licence || 'Wikimedia Commons'}`, url: r.page });

export function shape(r, key = r.key) {
  return {
    key, src: r.src, identity: identity(r), width: r.width, height: r.height,
    alt: r.description || '', topics: r.topics,
    ...(r.focus ? { focus: r.focus } : {}),
    credit: creditOf(r),
    srcset: [...(r.variants || []), { src: r.src, width: r.width }]
      .filter(v => v.src && v.width).sort((a,b) => a.width - b.width)
      .map(({src,width}) => ({src,width})),
  };
}

/** The drawing for a subject field, in the same shape as a photo. It needs no credit. */
export const emblem = (field) => ({
  key: `emblem-${field}`, src: `/assets/img/emblems/${field}.svg`, width: 320, height: 200, alt: '', emblem: true, srcset: [],
});

/** Every photo a degree may use. Campus views (data/images.json) stay on the university's page. */
export function photoLibrary(records) {
  return Object.entries(records || {}).filter(([, r]) => r.topics?.length && publishable(r)).sort(([a],[b]) => a.localeCompare(b))
    .map(([key, r], index) => ({ photo: { ...shape(r, key), index }, topics: r.topics, place: r.place || null, institution: r.institution || null }));
}

/** 0 the university's own, 1 its country, 2 its region, 3 elsewhere or not known. */
function distance(entry, at) {
  if (entry.institution && at.aliases.includes(entry.institution)) return 0;
  if (entry.place && entry.place === at.country) return 1;
  return regionOf(entry.place) && regionOf(entry.place) === regionOf(at.country) ? 2 : 3;
}

/** The photos that suit a degree, best first. */
export function fittingPhotos(library, { name, field }, at, seed = '') {
  const rows = topicsFor(name, field);
  return library.map((entry) => ({ entry, how: fit(entry.topics, rows) })).filter(({ how }) => how)
    .map(({ entry, how }) => {
      const far = distance(entry, at);
      return { photo: entry.photo, order: [how.level, far ? 1 : 0, how.second, far, how.minor, hash(seed + entry.photo.key)] };
    })
    .sort((a, b) => a.order.map((v, i) => v - b.order[i]).find(Boolean) || 0)
    .map(({ photo }) => photo);
}

/** The first photo not yet used on this page, or the subject's emblem. */
export function choosePhoto(fitting, field, used) {
  const photo = fitting.find((p) => !used.has(p.src) && !used.has(p.identity));
  if (!photo) return emblem(field);
  used.add(photo.src); used.add(photo.identity);
  return photo;
}

/** A degree's picture for one page: its own, or one of its spares when that is taken. */
export function onPage(picture, used) {
  const options = [...(picture.emblem ? [] : [picture]), ...(picture.spares || [])];
  const chosen = choosePhoto(options, picture.field, used);
  return { ...chosen, field: picture.field, spares: options.filter((p) => p.key !== chosen.key).map(({ spares, ...p }) => p) };
}

/** The library as the finder and the planner read it, `data-spares` numbers being places in this list. */
export const photoList = (library, url, only = null) => library.map(({ photo }, i) => only && !only.has(i) ? 0
  : { key: photo.key, src: url(photo.src), identity: photo.identity, srcset: srcsetOf(photo, url), focus: photo.focus, credit: photo.credit });

/**
 * Deal every school's cards their pictures. Degrees with the fewest fitting
 * photos choose first. `get(href)` is a degree's picture, with the photos that
 * could stand in for it on a page where it is already shown.
 */
export function programmePhotos(records, institutions, places = {}) {
  const library = photoLibrary(records), result = new Map();
  for (const inst of institutions) {
    const at = { country: inst.country, aliases: [inst.key, ...(inst.aliases || [])] };
    const place = [...at.aliases, inst.key.replace(/^[a-z]{2}-/, '')].map(key => places[key]).find(Boolean);
    const used = new Set([place, ...(place?.gallery || [])].filter(Boolean).flatMap(r => [r.src, identity(r)]));
    const own = [...used];
    const suits = (p) => fittingPhotos(library, p, at, inst.key + p.slug);
    const picture = (p, fitting, taken) => {
      const chosen = choosePhoto(fitting, p.field, taken);
      return { ...chosen, field: p.field, spares: fitting.filter((q) => q.key !== chosen.key).slice(0, SPARES) };
    };
    const cards = schoolCardGroups(inst.programmes).map(({ lead, members }) => ({ lead, members, fitting: suits(lead) }))
      .sort((a, b) => a.fitting.length - b.fitting.length);
    for (const { lead, members, fitting } of cards) {
      const card = picture(lead, fitting, used);
      /* A path of the same card keeps the card's picture when it suits that path too. */
      for (const p of members) {
        const suited = suits(p);
        const same = p === lead || (!card.emblem && fit(card.topics, topicsFor(p.name, p.field))?.level === 0);
        result.set(p.href, p === lead ? card
          : same ? { ...card, field: p.field, spares: suited.filter((q) => q.key !== card.key).slice(0, SPARES) }
            : picture(p, suited, new Set(own)));
      }
    }
  }
  return { library, get: href => result.get(href) || null };
}

/** A backdrop's srcset attribute, with each path passed through `url`. */
export function srcsetOf(backdrop, url = (s) => s) {
  return (backdrop?.srcset || []).filter(v=>v.src && Number.isFinite(v.width)).map((v) => `${url(v.src)} ${v.width}w`).join(', ');
}

/**
 * The `sizes` a card background is drawn at. A grid card is at most about
 * 400 px wide on a desktop, half the viewport on a tablet, and the full width
 * on a phone. A finder row is the full width.
 */
export const CARD_SIZES = '(min-width: 66rem) 400px, (min-width: 44rem) 50vw, calc(100vw - 2rem)';
export const ROW_SIZES = '100vw';

/* --- Contrast, for the guard and anyone checking a colour ---------------- */

const channel = (c) => {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
export function luminance([r, g, b]) {
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}
export function contrast(a, b) {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}
export function hex(h) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(h).trim());
  if (!m) throw new Error(`not a six-digit hex colour: ${h}`);
  return [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16));
}
/** The colour a veil of `paper` at `alpha` makes over a photograph pixel. The browser composites in sRGB. */
export function veiled(paper, alpha, pixel) {
  return paper.map((c, i) => alpha * c + (1 - alpha) * pixel[i]);
}
/**
 * The worst-case background under text on a veiled card. For dark text that
 * is a black pixel. For pale text it is a white pixel dimmed by `dim`. The
 * text's own lightness decides which is worse.
 */
export function worstBackground(paper, alpha, text, dim = 1) {
  const pale = luminance(text) > luminance(paper);
  const pixel = pale ? [255 * dim, 255 * dim, 255 * dim] : [0, 0, 0];
  return veiled(paper, alpha, pixel);
}
