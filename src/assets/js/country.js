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

/* Old links into the long page (#money, #dates) go to the practical page. */
const practical = document.querySelector('[data-slot="practical"] a');
function follow() {
  const old = location.hash.slice(1);
  if (practical && !document.getElementById(old) && /^(why|watch|context|system|ib|subjects|dates|selection|language|money|living|citizens|sources|national-catalogues)$/.test(old))
    location.replace(practical.pathname + location.hash);
}
follow();
addEventListener('hashchange', follow);
