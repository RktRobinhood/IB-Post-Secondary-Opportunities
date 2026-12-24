/* The home page's opening for a student's own home: the welcome on a first
 * visit, the globe turning as a home is tried, and the line saying what was chosen.
 * Once it is saved, map.js keeps every whole-world globe facing it.
 *
 * An inline script in the page (src/pages/discover.mjs) decides before the
 * first paint whether the welcome shows, by `data-welcome` on <html>. Without
 * JavaScript it never does, and the page starts from the school's country. */
import { settings, setSettings } from './settings.js';
import { loadWorld } from './currency.js';
import { bindSettingsForm, currencyName } from './settings-form.js';
import { enhanceWorld } from './map.js';

const root = document.documentElement;
const form = document.getElementById('welcome');
const line = document.getElementById('home-line');
const globe = enhanceWorld(document.getElementById('discover-map'));

const face = (code, { lat, lon }) => globe?.face({ lat, lon, country: code });

async function describe() {
  const { home, currency, citizenships } = settings();
  const plain = home === root.dataset.home && currency === root.dataset.currency && !citizenships.length;
  line.hidden = plain;
  if (plain) return;
  const { countries } = await loadWorld();
  line.querySelector('span').textContent = [
    `Home: ${countries[home].name}`,
    `Prices: ${currencyName(currency)}`,
    ...(citizenships.length ? [`Citizenship: ${citizenships.map((c) => countries[c].name).join(', ')}`] : []),
  ].join('. ');
}

function leave() {
  delete root.dataset.welcome;
  const first = document.querySelector('.preset');
  first?.focus({ preventScroll: true });
  document.getElementById('discover')?.scrollIntoView({ block: 'start', behavior: 'instant' });
}

if ('welcome' in root.dataset) {
  let bound = null;
  loadWorld().then((world) => {
    bound = bindSettingsForm(form, world, { settings: settings(), onHome: (code) => face(code, world.countries[code]) });
  }).catch(() => { delete root.dataset.welcome; }); // no list of the world: the default map
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!bound) return;
    setSettings({ ...bound.value(), welcomed: true });
    leave();
  });
  form.querySelector('[data-skip]').addEventListener('click', async () => {
    setSettings({ welcomed: true });
    leave();
    // A home tried and not kept: the globe goes back to where it rests.
    globe?.face(null);
  });
}

document.addEventListener('ibp:settings', () => describe().catch(() => {}));
describe().catch(() => {});
