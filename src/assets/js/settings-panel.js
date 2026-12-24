/* Loaded on every page: the settings dialog, the three starting points
 * wherever they are named, and the fees (currency.js).
 *
 * `data-start="here|nearby|far"` marks a starting point: a button above the
 * globe, a door on the Countries page, or a link in the menu and the footer.
 * For the default home the page is already right and nothing is fetched. After
 * a change `document` gets `ibp:starting-points` with { points, distances,
 * home }, which the home page's list and globe follow. */
import { settings, setSettings, clearSettings } from './settings.js';
import { loadWorld } from './currency.js';
import { settingsForm, bindSettingsForm } from './settings-form.js';
import { startingPoints, distances } from './starting-points.js';

const root = document.documentElement;
const base = root.dataset.base === '/' ? '' : root.dataset.base || '';
const isDefaultHome = () => settings().home === root.dataset.home;

/* --- The starting points ---------------------------------------------------- */

let painted = false;

async function doorPhoto(doors, world) {
  const own = new Map(doors.map((door) => [door, door.querySelector('img')]));
  /* The credit is the small "i" beside the door (photo-credit.mjs). */
  const credit = (door) => door.parentElement.querySelector('.photo-i');
  const showCredit = (door, { text, url } = {}) => {
    const box = credit(door);
    if (!box) return;
    box.hidden = !text;
    if (!text) return;
    const line = document.createElement(url ? 'a' : 'span');
    line.className = 'photo-credit';
    line.textContent = text;
    if (url) Object.assign(line, { href: url, rel: 'noopener nofollow' });
    box.querySelector('.photo-credit').replaceWith(line);
  };
  for (const [door, img] of own) {
    if (!img) continue;
    img.dataset.own ??= JSON.stringify([img.getAttribute('src'), { text: credit(door)?.querySelector('.photo-credit').textContent, url: credit(door)?.querySelector('a')?.href }]);
  }
  const set = (door, [src, photoCredit]) => {
    const img = own.get(door);
    if (img) img.src = src;
    showCredit(door, photoCredit);
  };
  const byKey = Object.fromEntries(doors.map((d) => [d.dataset.start, d]));
  for (const [door, img] of own) if (img) { img.hidden = false; set(door, JSON.parse(img.dataset.own)); }
  if (isDefaultHome()) return;
  const photos = await fetch(new URL('../data/door-photos.json', import.meta.url)).then((r) => r.json()).catch(() => ({}));
  const home = settings().home;
  const continent = world.countries[home].continent;
  const most = (test) => Object.entries(world.countries).filter(([code, c]) => code !== home && photos[code] && test(c)).sort((a, b) => (b[1].n || 0) - (a[1].n || 0))[0]?.[0];
  /* A place on the site shows itself. Anywhere else has no photograph here,
     and another place's would be wrong: the door stays plain. */
  const choice = {
    here: photos[home] ? home : '',
    nearby: continent === world.countries[root.dataset.home].continent ? null : most((c) => c.continent === continent),
    far: continent === 'asia' ? most((c) => c.continent !== continent) : null, // the standing picture is of Asia
  };
  for (const [key, code] of Object.entries(choice)) {
    const door = byKey[key];
    if (!door || code === null || code === undefined) continue;
    const img = own.get(door);
    if (img) img.hidden = !code;
    if (code) set(door, [photos[code].src, photos[code].credit]);
    else showCredit(door);
  }
}

async function showStartingPoints() {
  if (isDefaultHome() && !painted) return;
  let world;
  try { world = await loadWorld(); } catch { return; }
  const code = world.countries[settings().home] ? settings().home : root.dataset.home;
  const points = startingPoints(world, code);
  painted = true;
  for (const point of points) {
    for (const el of document.querySelectorAll(`[data-start="${point.key}"]`)) {
      const part = (name) => el.querySelector(`[class$="__${name}"]`);
      if (el.matches('a')) {
        if (point.href) el.href = base + point.href; else el.removeAttribute('href');
      }
      if (el.dataset.view !== undefined) el.dataset.view = JSON.stringify(point.view);
      el.toggleAttribute('data-empty', point.empty);
      if (!part('title')) {
        el.textContent = point.title;
        el.closest('li').hidden = !point.href;
        continue;
      }
      part('title').textContent = point.title;
      const count = part('count');
      count.textContent = point.count;
      if (point.beyond) count.append(Object.assign(document.createElement('span'), { className: 'preset__beyond', textContent: point.beyond }));
    }
  }
  const doors = [...document.querySelectorAll('.door[data-start]')];
  if (doors.length) doorPhoto(doors, world);
  document.dispatchEvent(new CustomEvent('ibp:starting-points', {
    detail: { points, distances: distances(world, code), home: { code, ...world.countries[code] } },
  }));
}

/* --- The dialog --------------------------------------------------------------- */

let dialog = null;
export async function openSettings() {
  const world = await loadWorld();
  const chosen = settings();
  if (!dialog) {
    dialog = document.createElement('dialog');
    dialog.className = 'settings-dialog';
    dialog.setAttribute('aria-labelledby', 'settings-title');
    dialog.innerHTML = `<form class="settings" method="dialog"></form><div data-settings-more></div>`;
    dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
    document.body.append(dialog);
  }
  const form = document.createElement('form');
  form.className = 'settings';
  form.innerHTML = settingsForm(world, {
    id: 'settings', home: chosen.home, currency: chosen.currency,
    title: 'Your settings', line: 'They stay on this device.',
    buttons: '<button type="submit" class="btn btn--primary">Save</button><button type="button" class="settings__link" data-close>Cancel</button><button type="button" class="settings__link" data-forget>Start again with the defaults</button>',
  });
  const [year, month, day] = world.ratesFrom.date.split('-').map(Number);
  const from = new Date(Date.UTC(year, month - 1, day)).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  form.insertAdjacentHTML('beforeend', `<p class="settings__note">Prices in another currency are a guide, from published rates (most from the European Central Bank, ${from}). The university’s own amount is always shown beside them.</p>`);
  const bound = bindSettingsForm(form, world, { settings: chosen });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    setSettings({ ...bound.value(), welcomed: true });
    dialog.close();
  });
  form.querySelector('[data-close]').addEventListener('click', () => dialog.close());
  form.querySelector('[data-forget]').addEventListener('click', () => { clearSettings(); dialog.close(); });
  dialog.querySelector('form').replaceWith(form);
  dialog.showModal();
}

document.addEventListener('click', (e) => {
  if (e.target.closest('[data-open-settings]')) openSettings().catch(() => { /* offline: nothing to choose from */ });
});
document.addEventListener('ibp:settings', (e) => { if (e.detail.changed.includes('home')) showStartingPoints(); });
/* After every script on the page has run, so none misses the event. */
if (document.readyState === 'complete') showStartingPoints();
else document.addEventListener('DOMContentLoaded', showStartingPoints, { once: true });
