/* Tiles that open (src/lib/tile.mjs): the page corner that lifts, and the side
 * panel behind it.
 *
 * Every `[data-opens]` tile gets one button. A mouse sees nothing until it is
 * over the tile; then the corner lifts, and can be grabbed and peeled. A click
 * anywhere on the tile opens the panel, as does the button by keyboard. On a
 * touch screen the corner lifts once when the tile scrolls into view and then
 * rests as a small fold.
 *
 * The panel holds a copy of the tile's heading and quick look, then the tile's
 * own `.peek__more`, moved in while it is open and put back when it closes.
 * `tile:open` fires on the panel once that is done. */
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const touch = matchMedia('(hover: none)').matches;

/* --- The panel ----------------------------------------------------------- */

const panel = document.createElement('dialog');
panel.className = 'panel';
panel.setAttribute('aria-labelledby', 'panel-title');
panel.innerHTML = '<div class="panel__bar"><button class="panel__close" type="button" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div><div class="panel__body"></div>';
const body = panel.querySelector('.panel__body');
let from = null;

export function openTile(tile, target = null) {
  if (panel.open) panel.close();
  if (!panel.isConnected) document.body.append(panel);
  const look = tile.querySelector('.peek__look').cloneNode(true);
  for (const el of look.querySelectorAll('[id]')) el.removeAttribute('id');
  look.className = 'panel__look';
  look.removeAttribute('style'); // the lifted corner is cut out of the tile, not out of the words here
  look.querySelector('h2').id = 'panel-title';
  const more = tile.querySelector('.peek__more');
  from = { tile, more };
  body.replaceChildren(look, more);
  panel.showModal();
  panel.scrollTop = 0;
  panel.dispatchEvent(new CustomEvent('tile:open', { bubbles: true, detail: { tile } }));
  target?.scrollIntoView({ block: 'start' });
}

panel.addEventListener('close', () => {
  if (!from) return;
  from.tile.append(from.more);
  body.replaceChildren();
  from = null;
});
panel.addEventListener('click', (e) => { if (e.target === panel || e.target.closest('.panel__close')) panel.close(); });

/* --- The corner ----------------------------------------------------------
   The corner C is pulled to P. The fold is the perpendicular bisector of CP,
   so the paper folds where real paper would. */

let count = 0;
function corner(tile) {
  const id = `fold-${++count}`;
  const look = tile.querySelector('.peek__look');
  tile.insertAdjacentHTML('beforeend', `<div class="peek__under" aria-hidden="true"></div><svg class="peek__flap" aria-hidden="true"></svg><button class="peek__open" type="button" aria-haspopup="dialog"></button><div class="peek__grab" aria-hidden="true"></div>`);
  const under = tile.querySelector('.peek__under');
  const flap = tile.querySelector('.peek__flap');
  const button = tile.querySelector('.peek__open');
  const grab = tile.querySelector('.peek__grab');
  button.setAttribute('aria-label', `More: ${tile.querySelector('h2').textContent}`);
  let x = 0, y = 0, vx = 0, vy = 0, tx = 0, ty = 0, raf = 0, rest = 0, drag = null, moved = false;

  const draw = () => {
    if (x < 3 || y < 3) { look.style.clipPath = ''; under.style.visibility = 'hidden'; flap.replaceChildren(); return; }
    const W = tile.clientWidth, H = tile.clientHeight;
    const dx = Math.min(x, W * .9), dy = Math.min(y, H * .9), d2 = dx * dx + dy * dy;
    const a = Math.min(W - 22, d2 / (2 * dx)), b = Math.min(H - 22, d2 / (2 * dy));
    const n = Math.hypot(1 / a, 1 / b), nx = 1 / a / n, ny = 1 / b / n, k = 2 / n;
    const Px = W - nx * k, Py = H - ny * k, Ax = W - a, By = H - b, mx = W - nx * k / 2, my = H - ny * k / 2, q = .07 * k;
    look.style.clipPath = `polygon(0 0,100% 0,100% ${By}px,${Ax}px 100%,0 100%)`;
    under.style.visibility = 'visible';
    flap.innerHTML = `<defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${mx}" y1="${my}" x2="${Px}" y2="${Py}"><stop offset="0" class="fold-0"/><stop offset=".22" class="fold-1"/><stop offset=".55" class="fold-2"/><stop offset="1" class="fold-3"/></linearGradient></defs><path d="M${Ax} ${H}Q${(Ax + Px) / 2 - q} ${(H + Py) / 2 + q * .2} ${Px + 3} ${Py + 3}Q${(W + Px) / 2 + q * .2} ${(By + Py) / 2 - q} ${W} ${By}Q${mx + q * .6} ${my + q * .6} ${Ax} ${H}z" fill="url(#${id})"/>`;
  };
  const step = () => {
    raf = 0;
    if (drag) { x += (tx - x) * .45; y += (ty - y) * .45; }
    else { vx = (vx + (tx - x) * .12) * .74; vy = (vy + (ty - y) * .12) * .74; x += vx; y += vy; }
    draw();
    if (Math.abs(tx - x) + Math.abs(ty - y) + Math.abs(vx) + Math.abs(vy) > .3) raf = requestAnimationFrame(step);
    else { x = tx; y = ty; vx = vy = 0; draw(); }
  };
  const to = (a, b) => {
    tx = a; ty = b;
    if (calm.matches) { x = a; y = b; draw(); } else if (!raf) raf = requestAnimationFrame(step);
  };
  const back = () => to(rest, rest);
  const open = () => { openTile(tile); back(); };
  let turning = 0;
  const turn = () => {
    if (turning) return;
    if (calm.matches) { open(); return; }
    to(Math.min(150, tile.clientWidth * .5), Math.min(110, tile.clientHeight * .62));
    turning = setTimeout(() => { turning = 0; open(); }, 210);
  };

  tile.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') to(44, 38); });
  tile.addEventListener('pointermove', (e) => {
    if (drag || turning || e.pointerType !== 'mouse') return;
    const r = tile.getBoundingClientRect();
    const near = Math.max(0, 1 - Math.hypot(r.right - e.clientX, r.bottom - e.clientY) / 170);
    to(44 + near * 16, 38 + near * 18);
  });
  tile.addEventListener('pointerleave', () => { if (!drag && !turning) back(); });
  button.addEventListener('focus', () => { if (button.matches(':focus-visible')) to(44, 38); });
  button.addEventListener('blur', back);
  tile.addEventListener('click', (e) => {
    // A link keeps its own meaning, and selecting text is not a click.
    if (e.target.closest('a, .peek__grab, .peek__more') || (e.detail && String(getSelection()))) return;
    turn();
  });

  grab.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    drag = [e.clientX, e.clientY]; moved = false;
    grab.setPointerCapture(e.pointerId); grab.classList.add('is-held'); e.preventDefault();
  });
  grab.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const r = tile.getBoundingClientRect();
    if (Math.hypot(e.clientX - drag[0], e.clientY - drag[1]) > 6) moved = true;
    if (moved) to(Math.max(12, r.right - e.clientX), Math.max(12, r.bottom - e.clientY));
  });
  const release = (e) => {
    if (!drag) return;
    const far = Math.hypot(tx, ty) > 105;
    drag = null; grab.classList.remove('is-held');
    if (e.type === 'pointercancel') back();
    else if (!moved) turn();
    else if (far) open();
    else back();
  };
  grab.addEventListener('pointerup', release);
  grab.addEventListener('pointercancel', release);

  if (touch) {
    rest = 22;
    const seen = new IntersectionObserver((q) => {
      if (!q.some((i) => i.isIntersecting)) return;
      seen.disconnect();
      if (calm.matches) { back(); return; }
      to(56, 50); setTimeout(back, 450);
    }, { threshold: .7 });
    seen.observe(tile.clientHeight > innerHeight ? tile.querySelector('h2') : tile);
  }
  new ResizeObserver(draw).observe(tile);
}

for (const tile of document.querySelectorAll('[data-opens]')) corner(tile);

/* A link to something inside a panel opens that panel. */
const follow = () => {
  let el = null;
  try { el = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1))); } catch { /* not an id */ }
  if (!el || panel.contains(el)) return;
  const more = el.closest('.peek__more');
  if (more) openTile(more.closest('[data-tile]'), el);
};
addEventListener('hashchange', follow);
follow();
