/* Keep one page of results free of repeated photographs. A card names the
   photos that suit its degree in data-spares, as places in the page's photo
   list. When none is free it shows the drawn emblem of its subject field. */
import { readCredit, setCredit } from './photo-credit.js';

const original = new WeakMap();
export const photoIdentity = (value) => {
  if (value && typeof value === 'object') value = value.identity || value.credit?.url || value.src;
  try { return new URL(value, 'https://local.invalid').pathname; } catch { return value; }
};
export const isEmblem = (src) => /\/img\/emblems\/[a-z-]+\.svg$/.test(src || '');
export const emblem = (field) => ({ key: `emblem-${field}`, src: new URL(`../img/emblems/${field}.svg`, import.meta.url).pathname, credit: null });

/** The card's own photo, else the first spare not on the page, else the emblem. The caller reserves it. */
export function choosePhoto(own, spares, used, field) {
  const free = (photo) => photo?.src && !used.has(photoIdentity(photo.src)) && !used.has(photoIdentity(photo));
  if (isEmblem(own?.src)) return own;
  return [own, ...spares].find(free) || emblem(field);
}

export function assignPhotos(container, photos = []) {
  if (!container) return;
  const reserved = new Set([...document.querySelectorAll('img[src]')]
    .filter((img) => !container.contains(img)).map((img) => photoIdentity(img.getAttribute('src'))));
  for (const img of container.querySelectorAll('img[data-backdrop]')) {
    const box = img.closest('article, li')?.querySelector('.photo-i');
    if (!original.has(img)) original.set(img, {
      key: img.dataset.backdrop,
      src: img.getAttribute('src'),
      srcset: img.getAttribute('srcset') || '',
      position: img.style.objectPosition,
      credit: readCredit(box),
    });
    const own = original.get(img);
    const spares = (img.dataset.spares || '').split(' ').filter(Boolean).map((i) => photos[i]).filter(Boolean);
    const chosen = choosePhoto(own, spares, reserved, img.dataset.field || 'other');
    if (!isEmblem(chosen.src)) {
      reserved.add(photoIdentity(chosen.src));
      reserved.add(photoIdentity(chosen));
    }
    if (img.dataset.backdrop === chosen.key) continue;
    img.src = chosen.src;
    if (chosen.srcset) img.setAttribute('srcset', chosen.srcset);
    else img.removeAttribute('srcset');
    img.style.objectPosition = chosen.position || chosen.focus || '';
    img.dataset.backdrop = chosen.key;
    setCredit(box, chosen.credit);
  }
}
