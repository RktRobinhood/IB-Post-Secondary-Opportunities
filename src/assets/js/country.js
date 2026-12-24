/* The country page's corners. Without this file each picture is a link down to
   its region and every region is on the page. With it, one is open at a time. */
const corners = [...document.querySelectorAll('.corner')];
const regions = [...document.querySelectorAll('[data-region]')];
const status = document.querySelector('[data-corner-status]');

function open(id, { say = false } = {}) {
  const region = regions.find((r) => r.id === id);
  if (!region) return false;
  for (const r of regions) r.classList.toggle('is-on', r === region);
  for (const corner of corners) {
    const link = corner.querySelector('.corner__pick');
    const on = link.hash === `#${id}`;
    corner.classList.toggle('is-on', on);
    if (on) link.setAttribute('aria-current', 'true');
    else link.removeAttribute('aria-current');
  }
  if (say && status) status.textContent = region.querySelector('h2').textContent;
  return true;
}

if (corners.length) {
  open(decodeURIComponent(location.hash.slice(1))) || open(regions[0].id);
  for (const corner of corners) {
    corner.querySelector('.corner__pick').addEventListener('click', (event) => {
      if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const id = decodeURIComponent(event.currentTarget.hash.slice(1));
      open(id, { say: true });
      // The address keeps the choice, so it can be shared and Back returns to it.
      history.replaceState(history.state, '', `#${id}`);
    });
  }
  addEventListener('hashchange', () => open(decodeURIComponent(location.hash.slice(1)), { say: true }));
}

/* "My grades" (lights.js): each university shows its best light, and one with
   nothing left goes when the student hides red lights. The page says how many
   went, and says so when a corner, or the whole country, has nothing left. */
const fits = document.querySelector('[data-fits]');
const LIGHT_WORD = { g: ['✓', 'Your grades fit something here'], u: ['?', 'Can’t tell yet'], r: ['✕', 'Not yet'] };
document.addEventListener('ibp:lights', ({ detail }) => {
  let gone = 0, left = 0;
  for (const el of document.querySelectorAll('[data-university]')) {
    const u = detail.on ? detail.university(el.dataset.university) : null;
    let light = el.querySelector('.light');
    if (!u) light?.remove();
    else {
      if (!light) el.append(light = Object.assign(document.createElement('p'), { className: 'light' }));
      light.innerHTML = `<span class="light__dot" data-colour="${u.light}" aria-hidden="true">${LIGHT_WORD[u.light][0]}</span><span class="light__word">${LIGHT_WORD[u.light][1]}</span>`;
    }
    const hide = Boolean(u?.hidden);
    el.toggleAttribute('data-light-hidden', hide);
    if (hide) gone++; else left++;
  }
  for (const region of regions) {
    const items = [...region.querySelectorAll('[data-university]')];
    const also = region.querySelector('.also');
    also?.toggleAttribute('data-light-hidden', !also.querySelector('li:not([data-light-hidden])'));
    let note = region.querySelector('.fits__corner');
    const empty = left > 0 && items.every((el) => el.hasAttribute('data-light-hidden'));
    note?.remove();
    note = null;
    if (empty) region.append(note = Object.assign(document.createElement('p'), { className: 'fits__corner', textContent: `${detail.onlyGreen ? 'No green lights in this corner yet.' : 'Nothing in this corner fits your grades yet.'} Try another one.` }));
  }
  if (!fits) return;
  const show = '<button type="button" class="settings__link" data-show-hidden>Show everything</button>';
  fits.innerHTML = !gone ? '' : left
    ? `<p>${gone} ${gone === 1 ? 'university is' : 'universities are'} hidden. ${show}</p>`
    : `<div class="fits__none"><h2></h2><p>${detail.onlyGreen ? 'We can’t check every degree here, so some may still fit.' : 'Grades change, and so do entry requirements.'} ${show}</p></div>`;
  if (gone && !left) fits.querySelector('h2').textContent = detail.onlyGreen ? `No green lights in ${fits.dataset.countryName} yet` : `Nothing in ${fits.dataset.countryName} fits your grades yet`;
});

/* Old links into the long page (#money, #dates) go to the practical page. */
const practical = document.querySelector('[data-slot="practical"] a');
function follow() {
  const old = location.hash.slice(1);
  if (practical && !document.getElementById(old) && /^(why|watch|context|system|ib|subjects|dates|selection|language|money|living|citizens|sources|national-catalogues)$/.test(old))
    location.replace(practical.pathname + location.hash);
}
follow();
addEventListener('hashchange', follow);
