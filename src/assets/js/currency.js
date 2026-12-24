/* Every fee on the page, in the student's own currency and for their own
 * citizenship. The build prints fees in kroner (src/lib/currency.mjs) and
 * leaves each one's record in `data-fees`; this prints them again whenever a
 * setting changes, and for any fee added to the page later. The wording and
 * the rules are in fee-format.js. Nothing is fetched until it is needed. */
import { feesInner } from './fee-format.js';
import { settings } from './settings.js';

let world = null;
let loading = null;
/** assets/data/world.json, fetched once. */
export function loadWorld() {
  loading ||= fetch(new URL('../data/world.json', import.meta.url))
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`world.json: ${r.status}`))))
    .then((data) => (world = data))
    .catch((error) => { loading = null; throw error; });
  return loading;
}

function paint(scope = document) {
  const { currency, citizenships } = settings();
  const euEeaSwiss = new Set(Object.entries(world.countries).filter(([, c]) => c.eu).map(([code]) => code));
  const all = [...(scope.matches?.('[data-fees]') ? [scope] : []), ...scope.querySelectorAll('[data-fees]')];
  for (const el of all) {
    try {
      el.innerHTML = feesInner(JSON.parse(el.dataset.fees), {
        currency, citizenships, euEeaSwiss, rates: world.rates,
        country: el.dataset.country, countryName: el.dataset.countryName,
      });
    } catch { /* the printed fee stays */ }
  }
}

const chosen = () => settings().currency !== document.documentElement.dataset.currency || settings().citizenships.length > 0;

/* Cards arrive after the page does (discover.js), printed in kroner. */
let watching = false;
function watch() {
  if (watching) return;
  watching = true;
  new MutationObserver((records) => {
    for (const { addedNodes, target } of records) {
      if (target.closest?.('[data-fees]')) continue; // our own printing
      for (const node of addedNodes) if (node.nodeType === 1) paint(node);
    }
  }).observe(document.body, { childList: true, subtree: true });
}

export async function showFees() {
  if (!chosen() && !world) return;
  try { await loadWorld(); } catch { return; } // offline: kroner, as printed
  paint();
  watch();
}

document.addEventListener('ibp:settings', (e) => {
  if (e.detail.changed.some((k) => k === 'currency' || k === 'citizenships')) showFees();
});
showFees();
