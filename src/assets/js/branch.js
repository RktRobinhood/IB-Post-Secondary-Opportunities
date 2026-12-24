/* The branch (src/lib/branch.mjs), drawn from the list of dates under it.
 *
 * Left to right and true to scale from today, bare in winter and in leaf by
 * summer. Green above is news coming to the student, red below is something
 * they do, and a solid stop is a hard deadline. Each stop has its full name for
 * a screen reader and on hover; the list stays in the page for everyone who
 * cannot use the picture, and is shown where the labels do not fit in full.
 *
 * Labels never overlap. `place` tries the orders and sides for a handful of
 * dates and keeps the shallowest layout in which no label touches another and
 * no stem runs through one. Where none exists (many dates, or a phone) the
 * labels shrink to the day alone, which always fits: every label then hangs to
 * the left of its stem, each deeper than the one before, so nothing can cross.
 */
const DAY = 864e5;
const at = (iso) => Date.parse(`${iso}T12:00:00Z`);
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const short = (iso) => `${+iso.slice(8)} ${MONTHS[+iso.slice(5, 7) - 1]}`;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const pen = document.createElement('canvas').getContext('2d');
const width = (text, bold) => {
  pen.font = `${bold ? 700 : 400} 14px Figtree, system-ui, sans-serif`;
  return pen.measureText(text).width;
};

/** A label over one or two lines, cut only when two are not enough. */
function wrap(text, max, lines) {
  const out = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (width(next) <= max || !line) line = next;
    else { out.push(line); line = word; }
  }
  out.push(line);
  const cut = out.length > lines;
  const kept = out.slice(0, lines);
  return kept.map((l, i) => {
    let s = cut && i === lines - 1 ? `${l}…` : l;
    // Whole words go first; a word is broken only when it is all there is.
    while (width(s) > max && s.includes(' ')) s = `${s.slice(0, s.lastIndexOf(' ')).replace(/[,;:–—-]$/, '')}…`;
    while (width(s) > max && s.length > 4) s = `${s.slice(0, -2).trim()}…`;
    return s;
  });
}

/** The stops: one for each day on each side, with what its label says. */
export function stopsOf(items, max) {
  const byDay = new Map();
  // The branch runs into a second year for some: a day there says which.
  const year = items.map((d) => d.iso).sort()[0]?.slice(0, 4);
  const named = (iso) => (iso.slice(0, 4) === year ? short(iso) : `${short(iso)} ${iso.slice(0, 4)}`);
  for (const d of items) {
    // A window the student acts in is due on its last day.
    const iso = d.side === 'you' && d.endIso ? d.endIso : d.iso;
    const key = `${iso}|${d.side}`;
    if (!byDay.has(key)) byDay.set(key, { iso, side: d.side, all: [] });
    byDay.get(key).all.push(d);
  }
  return [...byDay.values()].map((s) => {
    const all = [...s.all].sort((a, b) => (b.closes === true) - (a.closes === true));
    const window = all.find((d) => d.endIso && d.endIso !== d.iso);
    const day = window && s.side === 'you' ? (window.iso.slice(0, 7) === window.endIso.slice(0, 7) ? `${+window.iso.slice(8)}–${named(window.endIso)}` : `${short(window.iso)} – ${named(window.endIso)}`) : named(s.iso);
    const date = `${day}${all.some((d) => d.provisional) ? '*' : ''}`;
    const lines = [...wrap(all[0].label, max, all.length > 1 ? 1 : 2), ...(all.length > 1 ? [`and ${all.length - 1} more`] : [])];
    return { ...s, date, lines, firm: all.some((d) => d.firm), name: all.map((d) => d.name).join('. ') };
  });
}

/** Where each label of one side hangs, or null when no clean layout exists. */
export function place(stops, W, deepest) {
  const n = stops.length;
  if (!n) return [];
  if (n > 8) return null;
  const box = (s, end) => ({ s, X: s.X, end, a: end ? s.X - s.w : s.X - 1, b: end ? s.X + 1 : s.X + s.w });
  const bad = (o, p) => (p.l === o.l && p.a < o.b && o.a < p.b) || (p.l > o.l && p.X > o.a && p.X < o.b) || (p.l < o.l && o.X > p.a && o.X < p.b);
  let best = null;
  let tries = 60000;
  const go = (rest, done, cost) => {
    if (--tries < 0 || (best && cost >= best.cost)) return;
    if (!rest.length) { best = { cost, done }; return; }
    rest.forEach((s, i) => {
      for (const end of s.X > W / 2 ? [true, false] : [false, true]) {
        const o = box(s, end);
        if (o.a < 2 || o.b > W - 2) continue;
        for (o.l = 0; o.l < deepest; o.l++) {
          if (done.some((p) => bad(o, p))) continue;
          go(rest.filter((_, j) => j !== i), [...done, { ...o }], cost + o.l + (end === s.X > W / 2 ? 0 : 0.4));
          break;
        }
      }
    });
  };
  go(stops, [], 0);
  return best?.done || null;
}

/** Days alone, all to the left of their stems, each below what it would cross. */
export function placeDays(stops) {
  const out = [];
  for (const s of [...stops].sort((p, q) => p.X - q.X)) {
    const a = s.X - s.w;
    const l = Math.max(-1, ...out.filter((p) => p.X > a - 2).map((p) => p.l)) + 1;
    out.push({ s, X: s.X, end: true, a, b: s.X + 1, l });
  }
  return out;
}

const leaf = (x, y, r, c) => `<path class="${c}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${r})" d="M0 0C5-7 14-7 19 0 14 7 5 7 0 0z"/>`;
const text = (x, y, t, cls, end) => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}"${cls ? ` class="${cls}"` : ''}${end ? ' text-anchor="end"' : ''}>${esc(t)}</text>`;

export function draw(items, W, today) {
  const start = at(today);
  const last = Math.max(...items.map((d) => at(d.endIso || d.iso)));
  const span = Math.max(75 * DAY, (last - start) * 1.06 + 8 * DAY);
  const scale = (left) => (t) => left + ((t - start) / span) * (W - left - 18);

  const lay = (deepest, days) => {
    const x = scale(days ? 76 : 18);
    const stops = stopsOf(items, Math.min(170, W * 0.42)).map((s) => ({
      ...s, lines: days ? [] : s.lines, X: x(at(s.iso)),
      w: Math.max(width(s.date, true), ...(days ? [] : s.lines.map((l) => width(l)))) + 14,
    }));
    const sides = ['news', 'you'].map((side) => {
      const mine = stops.filter((s) => s.side === side);
      return days ? placeDays(mine) : place(mine, W, deepest);
    });
    return sides.every(Boolean) ? { x, days, up: sides[0], down: sides[1] } : null;
  };
  const L = lay(4, false) || lay(0, true);

  const all = [...L.up, ...L.down];
  const row = (side) => 26 + 16 * Math.max(0, ...side.map((o) => o.s.lines.length));
  const depth = (side) => Math.max(-1, ...side.map((o) => o.l)) + 1;
  const upRow = row(L.up);
  const downRow = row(L.down);
  const hor = 44 + depth(L.up) * upRow + (L.up.length ? 8 : 0);
  const H = hor + 40 + Math.max(L.down.length ? 0 : 0.2, depth(L.down)) * downRow;
  const Y = (X) => hor - 12 - Math.sin((X / W) * Math.PI * 2) * 9;
  const thick = (X) => 7 - (X / W) * 5;

  // The wood, thinning towards the tip.
  const pts = Array.from({ length: 61 }, (_, i) => (i * W) / 60);
  let o = `<path class="branch-wood" d="M${pts.map((X) => `${X.toFixed(1)} ${(Y(X) - thick(X)).toFixed(1)}`).join('L')}L${[...pts].reverse().map((X) => `${X.toFixed(1)} ${(Y(X) + thick(X)).toFixed(1)}`).join('L')}z"/>`;

  // Months, wherever nothing hangs in their way.
  let months = '';
  const taken = [];
  let free = L.x(start) + 48;
  const first = new Date(start);
  for (let k = 1; k < 40; k++) {
    const t = Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + k, 1);
    if (t > start + span) break;
    const m = new Date(t).getUTCMonth();
    const word = m === 0 ? `Jan ${new Date(t).getUTCFullYear()}` : MONTHS[m];
    const X = L.x(t) + 3;
    const w = width(word);
    if (X < free || X + w > W || L.down.some((p) => p.X > X - 7 && p.X < X + w + 5)) continue;
    months += text(X, Y(X) + 24, word, 'branch-month');
    taken.push([X - 14, X + w + 10]);
    free = X + w + (W > 400 ? 12 : 26);
  }

  // What grows on it follows the month it stands in, clear of the names.
  const month = (X) => new Date(start + ((X - L.x(start)) / (W - L.x(start) - 18)) * span).getUTCMonth();
  const step = W > 400 ? 23 : 19;
  for (let X = L.x(start) + 46, i = 0; X < W - 12; X += step, i++) {
    if (all.some((p) => Math.abs(p.X - X) < 15)) continue;
    const u = i % 2 ? 1 : -1;
    if (u > 0 && taken.some(([a, b]) => X > a && X < b)) continue;
    const y = Y(X) + u * 4;
    const m = month(X);
    if (m >= 10 || m <= 1) {
      o += `<path class="branch-twig" d="M${X.toFixed(1)} ${y.toFixed(1)}l7 ${u * 13}"/>${u < 0 ? `<ellipse class="branch-snow" cx="${(X - 4).toFixed(1)}" cy="${(Y(X) - 7).toFixed(1)}" rx="11" ry="3.5"/>` : ''}`;
    } else if (m <= 3) {
      o += `${[0, 72, 144, 216, 288].map((r) => `<circle class="branch-petal" cx="${(X + Math.cos(r / 57.3) * 5).toFixed(1)}" cy="${(y + u * 8 + Math.sin(r / 57.3) * 5).toFixed(1)}" r="4"/>`).join('')}<circle class="branch-heart" cx="${X.toFixed(1)}" cy="${(y + u * 8).toFixed(1)}" r="2.6"/>`;
    } else if (m === 4) o += leaf(X, y, u * 50, 'branch-leaf-new');
    else {
      const old = m >= 8;
      o += leaf(X, y, u * 42, old ? 'branch-leaf-gold' : 'branch-leaf') + leaf(X + 3, y, u * 105, old ? 'branch-leaf-rust' : 'branch-leaf-2');
    }
  }

  o += months;

  // Today, on whichever side has room.
  const X0 = L.x(start);
  const near = (side) => side.some((p) => p.X < X0 + 52 || p.a < X0 + 40);
  o += `<circle class="branch-today" cx="${X0}" cy="${Y(X0).toFixed(1)}" r="6.5"/>`;
  if (!L.down.some((p) => p.X < X0 + 50)) o += text(X0 - 7, Y(X0) + 26, 'Today', 'branch-day');
  else if (!near(L.up)) o += text(X0 - 7, Y(X0) - 16, 'Today', 'branch-day');

  for (const p of all) {
    const you = p.s.side === 'you';
    const y = Y(p.X);
    const top = you ? hor + 38 + p.l * downRow : hor - 46 - p.l * upRow - 16 * p.s.lines.length;
    const foot = top + 16 * p.s.lines.length;
    const tx = p.X + (p.end ? -8 : 8);
    o += `<g class="branch-stop branch-stop--${p.s.side}${p.s.firm ? ' branch-stop--firm' : ''}" role="img" aria-label="${esc(p.s.name)}"><title>${esc(p.s.name)}</title>`
      + `<path class="branch-stem" d="M${p.X.toFixed(1)} ${y.toFixed(1)}V${(you ? foot + 2 : top - 12).toFixed(1)}"/>`
      + (you
        ? `<circle class="branch-ring" cx="${p.X.toFixed(1)}" cy="${y.toFixed(1)}" r="7.5"/><circle class="branch-dot" cx="${p.X.toFixed(1)}" cy="${y.toFixed(1)}" r="4.8"/>`
        : `<g transform="translate(${p.X.toFixed(1)} ${(y - 12).toFixed(1)})"><path class="branch-bird" d="M-14 3c4-10 16-13 21-4l6 2-6 3c-3 8-14 8-21-1l-9 3z"/><path class="branch-wing" d="M-9 1c4-5 9-4 11 1-4 4-8 3-11-1z"/><circle class="branch-eye" cx="5" cy="-2" r="1.5"/></g>`)
      + text(tx, top, p.s.date, 'branch-date', p.end)
      + p.s.lines.map((l, i) => text(tx, top + 16 * (i + 1), l, '', p.end)).join('')
      + '</g>';
  }
  return { svg: `<svg viewBox="0 0 ${W} ${H.toFixed(0)}" width="${W}" height="${H.toFixed(0)}" role="group" aria-label="Your dates from today, left to right">${o}</svg>`, days: L.days, layout: L };
}

const today = (() => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
})();

function render(el) {
  const list = el.querySelector('.branch__list');
  for (const li of list?.querySelectorAll('li') || []) if ((li.dataset.end || li.dataset.date) < today) li.remove();
  const items = [...(list?.children || [])].map((li) => ({
    iso: li.dataset.date, endIso: li.dataset.end || null, side: li.dataset.side, label: li.dataset.label,
    firm: 'firm' in li.dataset, provisional: 'provisional' in li.dataset, closes: /applications? (close|deadline)/i.test(li.dataset.label),
    name: `${li.querySelector('.branch__kind').textContent.slice(2)}: ${[...li.childNodes].filter((n) => !n.classList?.contains('branch__kind')).map((n) => n.textContent).join('').trim().replace('*', ' (not confirmed yet)')}`,
  }));
  el.querySelector('svg')?.remove();
  delete el.dataset.drawn;
  const W = Math.floor(el.clientWidth);
  if (!items.length || W < 200) return;
  const { svg, days } = draw(items, W, today);
  el.insertAdjacentHTML('afterbegin', svg);
  el.dataset.drawn = days ? 'days' : 'full';
}

const seen = new WeakMap();
const watch = new ResizeObserver((entries) => {
  for (const { target } of entries) {
    if (seen.get(target) === target.clientWidth) continue;
    seen.set(target, target.clientWidth);
    render(target);
  }
});
export const drawBranches = (root = document) => { for (const el of root.querySelectorAll('[data-branch]')) watch.observe(el); };
document.fonts?.ready.then(() => drawBranches());
document.addEventListener('tile:open', (e) => drawBranches(e.target));
