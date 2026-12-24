/* The three questions — home, prices, citizenship — as one form, used by the
 * welcome on the home page (drawn at build time) and by the settings dialog
 * (drawn in the browser).
 *
 *   settingsForm(world, { id, home, currency, title, line, buttons })  HTML
 *   bindSettingsForm(form, world, { settings, onHome })                -> { value() }
 *
 * `world` is assets/data/world.json (src/lib/home-world.mjs). */

const names = new Intl.DisplayNames('en', { type: 'currency' });
export const currencyName = (code) => names.of(code) || code;

const esc = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const byName = (list) => list.sort((a, b) => a[1].localeCompare(b[1], 'en'));
const options = (list, chosen) => list.map(([value, label]) => `<option value="${value}"${value === chosen ? ' selected' : ''}>${esc(label)}</option>`).join('');
const homes = (world) => byName(Object.entries(world.countries).map(([code, c]) => [code, c.name]));
/* Only a currency with a published rate can be offered. */
const currencies = (world) => byName(Object.keys(world.rates).map((code) => [code, currencyName(code)]));

export function settingsForm(world, { id, home, currency, title, line, buttons }) {
  return `<h2 class="settings__title" id="${id}-title">${esc(title)}</h2>
    <p class="settings__line">${esc(line)}</p>
    <label class="settings__field" for="${id}-home">Home</label>
    <select id="${id}-home" data-home autocomplete="off">${options(homes(world), home)}</select>
    <label class="settings__field" for="${id}-currency">Show prices in</label>
    <select id="${id}-currency" data-currency autocomplete="off">${options(currencies(world), currency)}</select>
    <p class="settings__note" data-currency-note role="status"></p>
    <button type="button" class="settings__link" data-add-citizenship aria-expanded="false" aria-controls="${id}-citizenship">Add citizenship (optional)</button>
    <div id="${id}-citizenship" data-citizenship hidden>
      <label class="settings__field" for="${id}-citizen">Citizenship</label>
      <div class="settings__add">
        <select id="${id}-citizen" data-citizen autocomplete="off"></select>
        <button type="button" class="btn btn--solid" data-add>Add</button>
      </div>
      <ul class="settings__chips" data-citizenships aria-label="Your citizenships"></ul>
      <p class="settings__note">It can change what you pay. You can add more than one. It stays on this device.</p>
    </div>
    <div class="settings__buttons">${buttons}</div>`;
}

export function bindSettingsForm(form, world, { settings, onHome = null }) {
  const $ = (name) => form.querySelector(`[data-${name}]`);
  const home = $('home'), currency = $('currency'), citizen = $('citizen'), chips = $('citizenships'), adder = $('add-citizenship');
  let mine = settings.citizenships.filter((code) => world.countries[code]);
  home.value = settings.home;
  currency.value = settings.currency;

  function paintCitizenships() {
    citizen.innerHTML = `<option value="">${mine.length ? 'Add another' : 'Choose a country'}</option>${
      options(homes(world).filter(([code]) => !world.countries[code].territory && !mine.includes(code)))}`;
    chips.innerHTML = mine.map((code) => `<li><button type="button" data-remove="${code}" aria-label="Remove ${esc(world.countries[code].name)}">${
      esc(world.countries[code].name)} <span aria-hidden="true">×</span></button></li>`).join('');
  }
  function openCitizenships() {
    $('citizenship').hidden = false;
    adder.setAttribute('aria-expanded', 'true');
    adder.hidden = true;
  }
  paintCitizenships();
  if (mine.length) openCitizenships();

  adder.addEventListener('click', () => { openCitizenships(); citizen.focus(); });
  home.addEventListener('change', () => {
    const own = world.countries[home.value].currency;
    const shown = world.rates[own] ? own : document.documentElement.dataset.currency;
    currency.value = shown;
    $('currency-note').textContent = own === shown ? ''
      : `We have no published rate for the ${currencyName(own)} yet, so prices show in ${currencyName(shown)}. You can choose another.`;
    onHome?.(home.value);
  });
  currency.addEventListener('change', () => { $('currency-note').textContent = ''; });
  /* A button, not the choice itself: typing "Ire" on a keyboard passes through
     Iceland and Iran on the way. */
  $('add').addEventListener('click', () => {
    if (citizen.value) mine.push(citizen.value);
    paintCitizenships();
    citizen.focus();
  });
  chips.addEventListener('click', (e) => {
    const code = e.target.closest('[data-remove]')?.dataset.remove;
    if (!code) return;
    mine = mine.filter((c) => c !== code);
    paintCitizenships();
    citizen.focus();
  });
  /* One chosen and not yet added is meant too. */
  return { value: () => ({ home: home.value, currency: currency.value, citizenships: [...mine, citizen.value].filter(Boolean) }) };
}
