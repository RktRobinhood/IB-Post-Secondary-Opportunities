/* The student's settings, kept on this device and nowhere else.
 *
 *   import { settings, setSettings, clearSettings } from './settings.js';
 *
 *   settings()            { home, currency, citizenships, grades, welcomed }
 *     home                a country code ('dk'), the school's country until chosen
 *     currency            an ISO 4217 code ('DKK')
 *     citizenships        a list of country codes, empty when not given
 *     grades              whatever "My grades" saves here; null until it does
 *     welcomed            the welcome has been answered or skipped
 *   setSettings(patch)    saves the keys given and leaves the rest
 *   clearSettings()       back to the defaults, except `grades`
 *
 * After any change, in this tab or another, `document` gets one event:
 *
 *   document.addEventListener('ibp:settings', (e) => e.detail)
 *                         { settings, changed: ['currency', …] }
 *
 * `data-open-settings` on any button opens the settings dialog
 * (settings-panel.js); the dialog has an empty `[data-settings-more]` for a
 * feature that keeps its own part there.
 */

const KEY = 'ibp-settings';
/* The school's country and its currency, written on <html> by the build. */
const { home = 'dk', currency = 'DKK' } = document.documentElement.dataset;
const DEFAULTS = { home, currency, citizenships: [], grades: null, welcomed: false };

/* Private windows can refuse storage: the choice then lasts as long as the page. */
let memory = null;

function read() {
  let saved = memory;
  if (!saved) try { saved = JSON.parse(localStorage.getItem(KEY)); } catch { /* the defaults */ }
  const out = { ...DEFAULTS, ...(saved && typeof saved === 'object' ? saved : {}) };
  if (!/^[a-z]{2}$/.test(out.home)) out.home = DEFAULTS.home;
  if (!/^[A-Z]{3}$/.test(out.currency)) out.currency = DEFAULTS.currency;
  out.citizenships = Array.isArray(out.citizenships) ? [...new Set(out.citizenships.filter((c) => /^[a-z]{2}$/.test(c)))] : [];
  return out;
}

let current = read();
export const settings = () => structuredClone(current);

function announce(before) {
  const changed = Object.keys(DEFAULTS).filter((k) => JSON.stringify(before[k]) !== JSON.stringify(current[k]));
  if (changed.length) document.dispatchEvent(new CustomEvent('ibp:settings', { detail: { settings: settings(), changed } }));
}

export function setSettings(patch) {
  const before = current;
  const next = { ...read(), ...patch };
  try { localStorage.setItem(KEY, JSON.stringify(next)); memory = null; } catch { memory = next; }
  current = read();
  announce(before);
}

export function clearSettings() {
  setSettings({ home, currency, citizenships: [] });
}

addEventListener('storage', (e) => {
  if (e.key !== KEY && e.key !== null) return;
  const before = current;
  memory = null;
  current = read();
  announce(before);
});
