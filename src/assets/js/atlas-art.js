/* The living atlas's artwork: ships, sea creatures and landmarks, drawn as flat
 * inked vectors on a 2D canvas. No images are loaded.
 *
 * Every sprite is drawn in its own units, about 100 wide, facing right. A sea
 * sprite's waterline is y = 0 and everything below it is under water: the caller
 * clips there, so rising, diving and sinking are only a change of height. A land
 * sprite stands on y = 0. `t` is seconds; nothing here keeps state. */

export const INK = '#54443c';
const PEN = 0.72;                // every contour, scaled: the art stays quieter than the pins
const CREAM = '#f7ead0', CREAM_SHADE = '#dcc7a0';
const TAU = Math.PI * 2;
const sin = Math.sin, cos = Math.cos;

/* Path strings are parsed once, on first use (Node has no Path2D). */
const paths = new Map();
const P = (d) => { let p = paths.get(d); if (!p) paths.set(d, p = new Path2D(d)); return p; };

function shape(c, d, fill, lw = 1.3, ink = INK) {
  const p = typeof d === 'string' ? P(d) : d;
  if (fill) { c.fillStyle = fill; c.fill(p); }
  if (lw) { c.strokeStyle = ink; c.lineWidth = lw * PEN; c.stroke(p); }
}
function line(c, d, lw = 0.9, ink = INK, alpha = 1) {
  const a = c.globalAlpha;
  c.globalAlpha = a * alpha; c.strokeStyle = ink; c.lineWidth = lw;
  c.stroke(typeof d === 'string' ? P(d) : d); c.globalAlpha = a;
}
function within(c, d, draw) { c.save(); c.clip(typeof d === 'string' ? P(d) : d); draw(); c.restore(); }
function dot(c, x, y, r, fill, lw = 0) {
  c.beginPath(); c.arc(x, y, r, 0, TAU);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (lw) { c.strokeStyle = INK; c.lineWidth = lw * PEN; c.stroke(); }
}
const group = (c, x, y, rot, scale, draw) => {
  c.save(); c.translate(x, y); if (rot) c.rotate(rot);
  if (Array.isArray(scale)) c.scale(...scale); else if (scale !== 1) c.scale(scale, scale);
  draw(); c.restore();
};

/** A tapering limb along a centre line; returns the edges for detailing. */
function limb(c, pts, width, fill, lw = 1.3) {
  const L = [], R = [], n = pts.length - 1;
  for (let i = 0; i <= n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, w = width(i / n) / 2;
    L.push([pts[i][0] - (dy / l) * w, pts[i][1] + (dx / l) * w]);
    R.push([pts[i][0] + (dy / l) * w, pts[i][1] - (dx / l) * w]);
  }
  const run = [...L, ...R.slice().reverse()];
  c.beginPath(); c.moveTo(...run[0]);
  for (let i = 1; i < run.length; i++) {
    const p = run[i], q = run[(i + 1) % run.length];
    c.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
  }
  c.closePath();
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (lw) { c.strokeStyle = INK; c.lineWidth = lw * PEN; c.stroke(); }
  return { L, R };
}

/** A ribbon streaming to the right of a masthead. */
function pennant(c, x, y, len, h, t, fill, { fork = true, cross = '' } = {}) {
  const wave = (u) => sin(u * 5 - t * 5) * h * 0.28 * u;
  const p = new Path2D(); p.moveTo(x, y);
  for (let i = 1; i <= 6; i++) p.lineTo(x + (len * i) / 6, y + wave(i / 6) + (fork ? h * 0.18 * (i / 6) : 0));
  if (fork) p.lineTo(x + len * 0.78, y + h * 0.5 + wave(0.8));
  for (let i = 6; i >= 0; i--) p.lineTo(x + (len * i) / 6, y + h + wave(i / 6) - (fork ? h * 0.18 * (i / 6) : 0));
  p.closePath(); c.fillStyle = fill; c.fill(p);
  if (cross) {
    c.save(); c.clip(p); c.strokeStyle = cross; c.lineWidth = h * 0.24; c.beginPath();
    c.moveTo(x + len * 0.36, y - h); c.lineTo(x + len * 0.36, y + h * 2);
    c.moveTo(x, y + h / 2); c.lineTo(x + len, y + h / 2 + wave(1)); c.stroke(); c.restore();
  }
  c.strokeStyle = INK; c.lineWidth = 0.8; c.stroke(p);
}

/** A square sail, filled from behind: the foot curves up, the leeches bow out. */
function squareSail(c, x, top, foot, wTop, wFoot, belly, fill, shade, decorate) {
  const p = new Path2D(), l = x - wTop / 2, r = x + wTop / 2, L = x - wFoot / 2, R = x + wFoot / 2, m = (top + foot) / 2;
  p.moveTo(l, top); p.lineTo(r, top);
  p.quadraticCurveTo(r + belly * 1.5, m, R + belly * 0.4, foot);
  p.quadraticCurveTo(x + belly * 0.8, foot - belly * 1.15, L + belly * 0.4, foot);
  p.quadraticCurveTo(l + belly * 1.1, m, l, top); p.closePath();
  c.fillStyle = fill; c.fill(p);
  c.save(); c.clip(p);
  decorate?.();
  c.fillStyle = shade; c.globalAlpha *= 0.55;
  c.beginPath(); c.moveTo(l - 4, top); c.lineTo(l + wTop * 0.2, top);
  c.quadraticCurveTo(l + wTop * 0.3 + belly, m, L + wFoot * 0.2 + belly * 0.4, foot + 3); c.lineTo(L - 4, foot + 3); c.closePath(); c.fill();
  c.fillRect(l - 6, top, wFoot + 20, 1.7);
  c.restore();
  c.strokeStyle = INK; c.lineWidth = 1.1; c.stroke(p);
  c.beginPath(); c.moveTo(l - 2, top); c.lineTo(r + 2, top); c.lineWidth = 1.9; c.stroke();
}
function triSail(c, a, b, d, belly, fill, shade, stripes = '') {
  const p = new Path2D();
  p.moveTo(...a); p.quadraticCurveTo((a[0] + b[0]) / 2 + belly, (a[1] + b[1]) / 2 + belly * 0.3, ...b);
  p.quadraticCurveTo((d[0] + b[0]) / 2, (d[1] + b[1]) / 2 - belly * 0.5, ...d); p.closePath();
  c.fillStyle = fill; c.fill(p);
  c.save(); c.clip(p);
  if (stripes) { c.fillStyle = stripes; for (let i = -80; i < 80; i += 11) c.fillRect(i, -120, 5, 140); }
  c.strokeStyle = shade; c.lineWidth = 7; c.globalAlpha *= 0.55; c.beginPath(); c.moveTo(...a); c.lineTo(...d); c.stroke();
  c.restore();
  c.strokeStyle = INK; c.lineWidth = 1.1; c.stroke(p);
}
const mast = (c, x, y0, y1, w = 1.9, x1 = x) => {
  c.strokeStyle = INK; c.lineWidth = w + 0.9; c.beginPath(); c.moveTo(x, y0); c.lineTo(x1, y1); c.stroke();
  c.strokeStyle = '#8a6243'; c.lineWidth = w - 0.5; c.beginPath(); c.moveTo(x, y0); c.lineTo(x1, y1); c.stroke();
};
function oars(c, xs, y, t, reach, colour = '#c79c66') {
  for (const [i, x] of xs.entries()) {
    const a = t * 2.1 + i * 0.09, dx = -cos(a) * 9, dy = reach + Math.max(0, sin(a)) * -7;
    c.strokeStyle = INK; c.lineWidth = 1.9; c.beginPath(); c.moveTo(x, y); c.lineTo(x + dx, y + dy); c.stroke();
    c.strokeStyle = colour; c.lineWidth = 0.9; c.stroke();
  }
}

/* ---- Ships --------------------------------------------------------------- */

const RIGS = {
  british: { hull: '#5a3b2e', band: '#e3b35a', sail: CREAM, shade: CREAM_SHADE, flag: '#fbf6ea', cross: '#b8402f', streamer: '#b8402f' },
  dutch: { hull: '#7a4e30', band: '#5f8a78', sail: '#f3e3c0', shade: '#d3b98a', flag: '#d9782d', cross: '', streamer: '#38618c' },
  french: { hull: '#3e4a63', band: '#e2bf6a', sail: '#fbf4e4', shade: '#d8cdb6', flag: '#fbf6ea', cross: '', streamer: '#38618c' },
  spanish: { hull: '#7b3f2c', band: '#e0a93f', sail: '#f6e2b6', shade: '#d6b67a', flag: '#fbf0d8', cross: '#b8402f', streamer: '#e0a93f' },
  clipper: { hull: '#2f3a3f', band: '#d8d0bd', sail: '#fdf8ec', shade: '#d9d5c8', flag: '#38618c', cross: '', streamer: '#b8402f' },
  pirate: { hull: '#3d2f2e', band: '#8c3a2e', sail: '#a3594a', shade: '#7c3d35', flag: '#26201f', cross: '', streamer: '#26201f', skull: true },
  ghost: { hull: '#6f9a92', band: '#a9cfc2', sail: '#dff0e4', shade: '#a9cfc2', flag: '#a9cfc2', cross: '', streamer: '#a9cfc2', torn: true },
};

function tallship(c, t, { v = 'british' } = {}) {
  const k = RIGS[v] || RIGS.british, b = (i) => 3.4 + sin(t * 1.5 + i * 0.8) * 0.9;
  line(c, 'M40-14L68-27', 2.8); line(c, 'M40-14L68-27', 1.2, '#8a6243');
  mast(c, -29, -14, -66, 1.6); mast(c, 22, -10, -80, 1.8); mast(c, -4, -10, -92, 2);
  line(c, 'M22-78L67-27M22-60L58-23M-4-90L22-60M-29-64L-4-50M-29-64L-45-18', 0.6, INK, 0.7);
  // Headsails, then each mast from aft forward so the overlaps read.
  triSail(c, [24, -72], [62, -26], [31, -25], -3, k.sail, k.shade);
  triSail(c, [24, -52], [50, -20], [30, -18], -2, k.sail, k.shade);
  triSail(c, [-29, -42], [-25, -17], [-50, -21], 2, k.sail, k.shade);
  squareSail(c, -29, -61, -45, 14, 18, b(1) * 0.8, k.sail, k.shade);
  squareSail(c, 22, -76, -65, 15, 19, b(2) * 0.8, k.sail, k.shade);
  squareSail(c, 22, -63, -44, 20, 26, b(3), k.sail, k.shade);
  squareSail(c, 22, -42, -17, 26, 29, b(4) * 1.15, k.sail, k.shade);
  squareSail(c, -4, -88, -76, 16, 21, b(5) * 0.8, k.sail, k.shade);
  squareSail(c, -4, -74, -52, 23, 30, b(6), k.sail, k.shade);
  squareSail(c, -4, -50, -18, 30, 34, b(7) * 1.2, k.sail, k.shade, () => {
    if (v === 'spanish') { c.strokeStyle = '#b8402f'; c.lineWidth = 3; c.beginPath(); c.moveTo(-14, -47); c.lineTo(10, -22); c.moveTo(10, -47); c.lineTo(-14, -22); c.stroke(); }
    if (k.torn) { c.globalCompositeOperation = 'destination-out'; dot(c, 4, -30, 4, '#000'); dot(c, -9, -40, 2.5, '#000'); c.globalCompositeOperation = 'source-over'; }
  });
  const hull = 'M-49-27L-46-9Q-44 6-36 13L30 13Q43 6 50-15L41-13Q36-12 24-10L-15-10L-17-15L-31-16L-34-24Z';
  shape(c, hull, k.hull, 0);
  within(c, hull, () => {
    c.fillStyle = k.band; c.fill(P('M-50-14L-46-7Q0-1 50-10V-6Q0 3-46-3Z'));
    c.fillStyle = 'rgba(20,12,14,.26)'; c.fill(P('M-50 1Q0 7 52-4V16H-50Z'));
    c.fillStyle = INK; for (let x = -34; x <= 32; x += 8.2) c.fillRect(x, -7.4 + 3.4 * (1 - ((x + 4) / 48) ** 2), 3.6, 3.2);
    c.fillStyle = '#ffd98a'; for (const x of [-45, -40.5, -36]) c.fillRect(x, -21, 2.6, 3.6);
  });
  shape(c, hull, '', 1.4);
  line(c, 'M-34-24L-49-27M-17-15L-31-16M-15-10L24-10L41-13', 1.8, k.band); line(c, 'M41-13Q50-14 54-20', 1.8);
  pennant(c, -4, -96, 18, 4, t, k.streamer); pennant(c, 22, -84, 14, 3.4, t + 1, k.streamer);
  mast(c, -48, -26, -46, 0.9);
  pennant(c, -48, -46, 19, 11.5, t * 0.8, k.flag, { fork: false, cross: k.cross });
  if (v === 'french') { c.fillStyle = '#d9a93c'; for (const [x, y] of [[-43, -42], [-37, -40], [-40, -37]]) dot(c, x, y, 1, '#d9a93c'); }
  if (k.skull) { dot(c, -39, -41.5, 2.6, CREAM); c.fillStyle = CREAM; c.fillRect(-40.4, -40, 2.8, 2.6); dot(c, -40, -41.6, 0.7, INK); dot(c, -38, -41.6, 0.7, INK); }
}

function longship(c, t) {
  const b = 5 + sin(t * 1.4) * 1.3;
  mast(c, 0, -8, -70, 2); line(c, 'M0-68L-38-12M0-68L38-12', 0.6, INK, 0.75);
  squareSail(c, 0, -64, -20, 44, 50, b, '#f5e6c6', '#cfae7f', () => {
    c.fillStyle = '#b5452f'; for (let i = 0; i < 4; i++) { const x = -24 + i * 14; c.beginPath(); c.moveTo(x, -66); c.quadraticCurveTo(x + b * 1.5, -42, x - 1 + b * 0.5, -14); c.lineTo(x + 6 + b * 0.5, -14); c.quadraticCurveTo(x + 7 + b * 1.5, -42, x + 7, -66); c.fill(); }
  });
  dot(c, 0, -71, 2, '#e0a93f', 0.8); pennant(c, 1, -73, 14, 5, t, '#e0a93f');
  // Stem and stern are one sweep, ending in the beast and its tail.
  const tail = 'M-42-8Q-56-14-57-30Q-57-42-48-42Q-42-41-44-35Q-46-32-49-35Q-51-31-49-27Q-47-18-36-13Z';
  shape(c, tail, '#6b4129', 1.3);
  const head = 'M42-8Q53-14 52-28Q51-36 54-42Q58-49 66-46L73-41Q74-38 70-38L64-38L69-35Q67-33 62-34Q58-34 58-29Q60-14 47-4Z';
  shape(c, head, '#6b4129', 1.3);
  shape(c, 'M55-44Q52-50 56-53Q57-49 60-47Z', '#b5452f', 0.9); dot(c, 62, -42.4, 1.5, '#ffd98a', 0.7);
  line(c, 'M54-30L58-31M53-24L58-25M53-18L57-20', 0.8, '#e0a93f');
  const hull = 'M-46-14Q-34-7 0-6Q34-7 48-14Q45 4 28 12L-28 12Q-44 4-46-14Z';
  shape(c, hull, '#8a5635', 0);
  within(c, hull, () => {
    c.fillStyle = 'rgba(30,14,10,.24)'; c.fill(P('M-50 3Q0 9 50 3V16H-50Z'));
    line(c, 'M-46-9Q-30-1 0 0Q30-1 47-9M-44-3Q-28 5 0 6Q28 5 45-3', 0.8, INK, 0.65);
  });
  shape(c, hull, '', 1.4);
  oars(c, [-28, -19, -10, -1, 8, 17, 26], -3, t, 11);
  const colours = ['#b5452f', '#f0dcae', '#38618c', '#e0a93f'];
  for (let i = 0; i < 9; i++) { const x = -33 + i * 8.2, y = -8.6 - ((x / 40) ** 2) * 3; dot(c, x, y, 4.3, colours[i % 4], 1); dot(c, x, y, 1.2, '#e8e2d2', 0.6); }
}

function cog(c, t) {
  const b = 5 + sin(t * 1.3) * 1.1;
  mast(c, 0, -14, -80, 2.4); line(c, 'M0-76L-32-22M0-76L36-24', 0.6, INK, 0.75);
  shape(c, 'M-5-77H5L4-84H-4Z', '#8a5635', 1); pennant(c, 0, -91, 20, 5.5, t, '#b8402f');
  squareSail(c, 2, -73, -26, 44, 48, b, '#f8ecd2', CREAM_SHADE, () => { c.fillStyle = '#b8402f'; c.fillRect(-30, -52, 70, 30); c.fillStyle = 'rgba(120,30,20,.2)'; for (let x = -24; x < 40; x += 11) c.fillRect(x, -80, 1, 70); });
  const hull = 'M-45-20Q-42-13 0-12Q34-13 46-23Q41 4 28 13L-26 13Q-42 4-45-20Z';
  shape(c, hull, '#9a6a3f', 0);
  within(c, hull, () => { c.fillStyle = 'rgba(30,14,10,.24)'; c.fill(P('M-50 3Q0 9 50 1V16H-50Z')); line(c, 'M-46-13Q0-3 46-15M-44-7Q0 3 44-8M-41 0Q0 9 40-1', 0.9, INK, 0.6); });
  shape(c, hull, '', 1.4);
  const castle = (x, y, w) => { c.save(); c.translate(x, y); shape(c, `M0 0V-9H4V-12H8V-9H12V-12H16V-9H${w - 4}V-12H${w}V0Z`, '#c2925a', 1.2); line(c, `M0-5H${w}`, 0.7, INK, 0.6); c.restore(); };
  castle(-50, -19, 24); castle(28, -21, 20);
  shape(c, 'M-45-14L-52-14L-49 10L-42 10Z', '#6b4129', 1.1);
}

function nau(c, t) {
  const b = (i) => 4.6 + sin(t * 1.4 + i) * 1.1;
  const cross = (x, y, s) => { c.fillStyle = '#b8402f'; c.beginPath(); for (let i = 0; i < 4; i++) { const a = i * TAU / 4; c.moveTo(x, y); c.lineTo(x + cos(a - 0.36) * s, y + sin(a - 0.36) * s); c.lineTo(x + cos(a + 0.36) * s, y + sin(a + 0.36) * s); } c.fill(); };
  line(c, 'M40-19L60-36', 2.8); line(c, 'M40-19L60-36', 1.1, '#8a6243');
  mast(c, -30, -22, -62, 1.6); mast(c, 24, -16, -68, 1.8); mast(c, -3, -12, -86, 2.2);
  line(c, 'M-3-84L24-66L59-35M-3-84L-30-60L-48-28', 0.6, INK, 0.7);
  triSail(c, [-14, -70], [-24, -26], [-52, -30], 5, CREAM, CREAM_SHADE); line(c, 'M-12-73L-54-28', 1.7);
  squareSail(c, 24, -62, -22, 28, 33, b(1), CREAM, CREAM_SHADE, () => cross(26, -42, 9));
  squareSail(c, -3, -81, -68, 18, 22, b(2) * 0.7, CREAM, CREAM_SHADE);
  squareSail(c, -3, -66, -21, 34, 40, b(3) * 1.2, CREAM, CREAM_SHADE, () => cross(1, -44, 13));
  const hull = 'M-52-34L-47-12Q-44 6-32 13L28 13Q44 6 49-27L31-24L29-13L-12-10L-16-17L-29-19L-32-31Z';
  shape(c, hull, '#8a5031', 0);
  within(c, hull, () => { c.fillStyle = '#d9a24a'; c.fill(P('M-55-22L-46-14Q0 1 52-14V-10Q0 5-46-9Z')); c.fillStyle = 'rgba(30,14,10,.26)'; c.fill(P('M-50 2Q0 8 50-1V16H-50Z')); c.fillStyle = INK; for (const x of [-22, -8, 6, 20]) c.fillRect(x, -5.5, 3.6, 3.2); c.fillStyle = '#ffd98a'; c.fillRect(-46, -27, 3, 4); c.fillRect(-40, -26, 3, 4); });
  shape(c, hull, '', 1.4);
  pennant(c, -3, -92, 22, 5, t, '#b8402f'); pennant(c, 24, -73, 14, 4, t + 0.8, '#5f8a78');
}

function galley(c, t) {
  const b = 3.5 + sin(t * 1.5);
  mast(c, -16, -10, -56, 1.8); mast(c, 20, -10, -50, 1.7);
  triSail(c, [2, -70], [14, -15], [-40, -20], b, '#f7ead0', '#cfae7f', '#c5613f'); line(c, 'M4-73L-42-18', 1.8);
  triSail(c, [36, -60], [46, -14], [2, -19], b, '#f7ead0', '#cfae7f', '#c5613f'); line(c, 'M38-63L0-17', 1.8);
  pennant(c, 4, -78, 15, 4.5, t, '#38618c'); pennant(c, 38, -68, 13, 4, t + 1, '#38618c');
  const hull = 'M-58-24Q-55-7-36-7L36-7L46-11L70-7L46-2Q38 10 26 12L-34 12Q-54 6-58-24Z';
  shape(c, hull, '#7b4a2f', 0);
  within(c, hull, () => { c.fillStyle = '#c5513a'; c.fillRect(-60, -7, 130, 4); c.fillStyle = 'rgba(30,14,10,.25)'; c.fillRect(-60, 3, 130, 14); });
  shape(c, hull, '', 1.4); line(c, 'M46-6.5L68-7', 1.4, '#e0a93f');
  shape(c, 'M-58-23Q-50-34-34-29L-33-10L-52-10Z', '#38618c', 1.2); line(c, 'M-50-28L-47-11M-42-30L-40-11', 1.1, '#e0a93f');
  dot(c, 49, -6, 1.6, CREAM, 0.7);
  oars(c, Array.from({ length: 12 }, (_, i) => -29 + i * 6), -3, t, 13);
}

function dhow(c, t) {
  const b = 6 + sin(t * 1.3) * 1.5;
  mast(c, -26, -14, -52, 1.6, -22); mast(c, 6, -10, -62, 2.2, 13);
  triSail(c, [4, -68], [-10, -20], [-52, -22], b * 0.7, '#f1dcb0', '#cda86c'); line(c, 'M7-72L-55-20', 1.8);
  triSail(c, [48, -88], [36, -14], [-20, -17], b, CREAM, CREAM_SHADE); line(c, 'M52-93L-23-14', 2.1);
  line(c, 'M13-62L48-15', 0.6, INK, 0.7);
  const hull = 'M-50-30L-46-24Q-40-10 0-9Q34-9 66-25Q48 4 26 13L-24 13Q-46 6-50-30Z';
  shape(c, hull, '#7c4c2c', 0);
  within(c, hull, () => { c.fillStyle = '#e4d0a2'; c.fill(P('M-50-22Q-40-6 0-5Q36-5 66-21V-18Q36-1 0-1Q-42-2-50-18Z')); c.fillStyle = 'rgba(30,14,10,.26)'; c.fill(P('M-50 3Q0 8 60-2V16H-50Z')); c.fillStyle = '#4f8f86'; for (let i = 0; i < 4; i++) dot(c, -44 + i * 5.5, -14 + i * 2.4, 1.6, '#4f8f86'); });
  shape(c, hull, '', 1.4); mast(c, -48, -28, -46, 0.9); pennant(c, -48, -47, 16, 8, t, '#b8402f', { fork: false });
}

function junk(c, t) {
  // Battened lugsails: each panel is stiff, so the leech is scalloped.
  const sail = (x, foot, h, w, lean, fill, dark) => {
    const n = 6, p = new Path2D(), sway = sin(t * 1.1 + x) * 1.2, at = (i, side) => {
      const u = i / n, ww = w * (side < 0 ? 0.36 : 0.64) * (1 - 0.34 * u ** 2);
      return [x + side * ww + lean * u + sway * u, foot - h * u - (side > 0 ? 5 : 0) + (i === n && side < 0 ? 9 : 0)];
    };
    p.moveTo(...at(0, -1));
    for (let i = 1; i <= n; i++) { const a = at(i - 1, -1), q = at(i, -1); p.quadraticCurveTo((a[0] + q[0]) / 2 - 2.4, (a[1] + q[1]) / 2, ...q); }
    p.lineTo(...at(n, 1));
    for (let i = n - 1; i >= 0; i--) { const a = at(i + 1, 1), q = at(i, 1); p.quadraticCurveTo((a[0] + q[0]) / 2 + 3.8, (a[1] + q[1]) / 2, ...q); }
    p.closePath(); c.fillStyle = fill; c.fill(p);
    c.save(); c.clip(p); c.fillStyle = dark; c.globalAlpha *= 0.4; for (let i = 0; i < n; i++) { const a = at(i, -1), q = at(i, 1); c.beginPath(); c.moveTo(a[0] - 4, a[1]); c.lineTo(q[0] + 6, q[1]); c.lineTo(q[0] + 6, q[1] - h / n * 0.42); c.lineTo(a[0] - 4, a[1] - h / n * 0.42); c.fill(); } c.restore();
    c.strokeStyle = INK; c.lineWidth = 1.2; c.stroke(p); c.lineWidth = 1.1;
    c.beginPath(); for (let i = 1; i < n; i++) { c.moveTo(...at(i, -1)); c.lineTo(...at(i, 1)); } c.stroke();
  };
  mast(c, -30, -20, -66, 1.7); mast(c, 32, -14, -64, 1.7, 36); mast(c, 0, -12, -88, 2.3);
  sail(-32, -28, 36, 26, 3, '#c9694a', '#8d3b2c'); sail(35, -20, 42, 30, 5, '#c9694a', '#8d3b2c'); sail(-1, -20, 66, 46, 5, '#d57a52', '#93402e');
  pennant(c, 0, -94, 20, 5.5, t, '#e0a93f'); pennant(c, -30, -70, 12, 4, t + 1, '#e0a93f');
  const hull = 'M-53-38L-47-10Q-42 8-32 13L30 13Q44 4 51-23L42-22Q36-14 18-12L-18-12L-23-22L-34-24L-37-35Z';
  shape(c, hull, '#6f4530', 0);
  within(c, hull, () => { c.fillStyle = '#3f7d72'; c.fill(P('M-56-26L-46-16Q0-1 52-15V-9Q0 6-46-9Z')); c.fillStyle = 'rgba(30,14,10,.26)'; c.fill(P('M-50 3Q0 8 50 0V16H-50Z')); line(c, 'M-46-3Q0 6 46-6', 0.8, INK, 0.6); });
  shape(c, hull, '', 1.4); line(c, 'M-53-38L-37-35M-34-24L-23-22M51-23L42-22', 2, '#e0a93f');
  c.save(); c.translate(38, -12); c.scale(1, 0.75); dot(c, 0, 0, 3.7, CREAM, 1); dot(c, 1, 0, 1.7, INK); c.restore();
  line(c, 'M-50-36V-44', 1); dot(c, -50, -41 + sin(t * 2) * 0.5, 3, '#e8583c', 0.9);
}

function bezaisen(c, t) {
  const b = 6.5 + sin(t * 1.3) * 1.5;
  mast(c, -2, -14, -86, 2.6); line(c, 'M-2-84L-42-28M-2-84L48-30', 0.7, INK, 0.75);
  squareSail(c, 0, -80, -24, 50, 56, b, '#fbf6e8', '#d9cfb8', () => {
    c.strokeStyle = 'rgba(70,60,60,.4)'; c.lineWidth = 0.9;
    for (let i = 0; i < 6; i++) { const x = -22 + i * 9; c.beginPath(); c.moveTo(x, -82); c.quadraticCurveTo(x + b * 1.4, -52, x + b * 0.5, -20); c.stroke(); }
    c.fillStyle = '#2f3a4a'; c.fillRect(-40, -40, 90, 6); dot(c, 6, -58, 7, '#b8402f');
  });
  const hull = 'M-52-38L-49-15Q-43 6-32 13L22 13Q44 4 60-32L52-30Q42-15 24-13L-18-13L-20-20L-32-22L-37-34Z';
  shape(c, hull, '#a9753f', 0);
  within(c, hull, () => { c.fillStyle = '#2f3a4a'; c.fill(P('M-55-3Q0 5 60-10V16H-55Z')); c.fillStyle = '#e6cf9d'; c.fillRect(-20, -13, 46, 7); c.strokeStyle = INK; c.lineWidth = 0.7; c.beginPath(); for (let x = -20; x < 26; x += 4.6) { c.moveTo(x, -13); c.lineTo(x + 4.6, -6); c.moveTo(x + 4.6, -13); c.lineTo(x, -6); } c.stroke(); });
  shape(c, hull, '', 1.4);
  shape(c, 'M-51-29L-60-27L-56 8L-46 8Z', '#7c4c2c', 1.1); pennant(c, -50, -52, 17, 9, t, '#38618c', { fork: false }); mast(c, -50, -36, -53, 0.9);
}

function waka(c, t) {
  const b = 4 + sin(t * 1.5) * 1.4;
  mast(c, 4, -10, -50, 1.7, 8);
  const p = new Path2D(); // the crab-claw: two curved spars meeting at the tack
  p.moveTo(26, -13); p.quadraticCurveTo(33 + b, -56, 6 + b, -90); p.quadraticCurveTo(6, -52, -34, -46); p.quadraticCurveTo(-8, -20, 26, -13);
  c.fillStyle = '#e2b878'; c.fill(p);
  c.save(); c.clip(p); c.fillStyle = '#9d4a32'; for (let i = 0; i < 7; i++) { const u = i / 6; group(c, 24 - u * 36, -20 - u * 36, -0.78, 1, () => { c.beginPath(); for (let j = -3; j < 4; j++) { c.moveTo(j * 11, 0); c.lineTo(j * 11 + 5.5, -6); c.lineTo(j * 11 + 11, 0); } c.fill(); }); } c.restore();
  c.strokeStyle = INK; c.lineWidth = 1.6; c.stroke(p);
  pennant(c, 6 + b, -92, 16, 3, t, '#b8402f');
  shape(c, 'M-46-13Q0-4 44-15L49-20Q48-2 32 5L-34 5Q-48 0-52-18Z', '#5f3a27', 1.2);
  shape(c, 'M-24-12V-20Q-15-27-6-20V-12Z', '#caa25f', 1.1); line(c, 'M-24-19H-6M-20-24V-12M-15-25V-12M-10-23V-12', 0.6, INK, 0.7);
  line(c, 'M-34-9H36', 2.6); line(c, 'M-34-9H36', 1.2, '#c79c66');
  const hull = 'M-55-24Q-46-5 0-3Q42-4 57-27Q55 2 36 12L-34 12Q-53 4-55-24Z';
  shape(c, hull, '#7c4a2e', 0);
  within(c, hull, () => { c.fillStyle = 'rgba(30,14,10,.25)'; c.fill(P('M-55 4Q0 9 55 2V16H-55Z')); c.fillStyle = '#efdcae'; for (let i = 0; i < 11; i++) { const x = -40 + i * 8; c.beginPath(); c.moveTo(x, 2); c.lineTo(x + 3.4, -2.6); c.lineTo(x + 6.8, 2); c.fill(); } });
  shape(c, hull, '', 1.4); shape(c, 'M57-27Q64-34 59-39Q66-37 65-28Q63-21 55-18Z', '#7c4a2e', 1.1);
}

/** The crew's way home after a sinking. */
function rowboat(c, t) {
  for (const x of [-9, 3, 13]) { dot(c, x, -13, 3.2, '#e8b98c', 0.9); shape(c, `M${x - 4}-3Q${x - 4}-10 ${x}-10Q${x + 4}-10 ${x + 4}-3Z`, x === 3 ? '#b8402f' : '#38618c', 0.9); }
  shape(c, 'M-24-8Q0 0 25-9Q21 6 14 8H-14Q-22 5-24-8Z', '#a4713f', 1.3); line(c, 'M-22-3Q0 4 23-4', 0.8, INK, 0.6);
  oars(c, [-6, 7], -3, t * 1.6, 9);
}

export const SHIPS = { tallship, longship, cog, nau, galley, dhow, junk, bezaisen, waka, rowboat };

/* ---- Sea creatures ------------------------------------------------------- */

/* Horror, but you would take it home: big wet eyes, a blush, small teeth. */
function eye(c, x, y, r, t, { iris = '#f6d98b', pupil = INK, look = 0.35, slit = false, shut = 0 } = {}) {
  const blink = shut || sin(t * 0.8) > 0.992 ? 1 : 0;
  if (blink) { c.strokeStyle = INK; c.lineWidth = Math.max(1, r * 0.24); c.beginPath(); c.arc(x, y - r * 0.2, r * 0.8, 0.35, Math.PI - 0.35, shut > 0); if (shut) { c.beginPath(); c.arc(x, y + r * 0.45, r * 0.8, Math.PI + 0.35, -0.35); } c.stroke(); return; }
  dot(c, x, y, r, iris, Math.max(0.9, r * 0.17)); const dx = sin(t * 0.55) * r * look, dy = cos(t * 0.37) * r * 0.16;
  c.fillStyle = pupil; c.beginPath(); c.ellipse(x + dx, y + dy, r * (slit ? 0.24 : 0.56), r * (slit ? 0.72 : 0.6), 0, 0, TAU); c.fill(); dot(c, x + dx - r * 0.18, y + dy - r * 0.26, r * 0.2, '#fffdf4');
}
const blush = (c, x, y, r = 3.6) => { const a = c.globalAlpha; c.globalAlpha = a * 0.5; for (const q of [-1, 1]) { c.fillStyle = '#f08f86'; c.beginPath(); c.ellipse(x * q, y, r, r * 0.6, 0, 0, TAU); c.fill(); } c.globalAlpha = a; };
function grin(c, x, y, w, open, teeth = 4) {
  c.fillStyle = '#5a2430'; c.strokeStyle = INK; c.lineWidth = 1.1; c.beginPath(); c.moveTo(x - w, y); c.quadraticCurveTo(x, y + open * 2.2, x + w, y); c.quadraticCurveTo(x, y + open * 0.4, x - w, y); c.fill(); c.stroke();
  c.fillStyle = CREAM; for (let i = 0; i < teeth; i++) { const u = (i + 0.5) / teeth, q = x - w + u * 2 * w, yy = y + open * 0.8 * u * (1 - u); c.beginPath(); c.moveTo(q - w * 0.13, yy); c.lineTo(q, yy + open * 0.75 + 1.2); c.lineTo(q + w * 0.13, yy); c.fill(); }
}

function kraken(c, t, { fury = 0, glee = 0, v = '' } = {}) {
  const [skin, dark, light] = v === 'lusca' ? ['#4f9a94', '#356f70', '#d8efd2'] : ['#b9604a', '#8c4034', '#efb795'];
  const arm = (x, lean, len, curl, k, w, back) => {
    const pts = [[x, 14]]; let a = -Math.PI / 2 + lean;
    const n = 16, step = len / n;
    for (let i = 1; i <= n; i++) {
      const u = i / n;
      a += curl * (0.02 + 0.44 * u * u) + sin(t * (1.5 + fury * 5) + k * 1.7 - u * 4) * 0.055 * (1 + fury * 2);
      const q = pts[i - 1]; pts.push([q[0] + cos(a) * step, q[1] + sin(a) * step]);
    }
    const e = limb(c, pts, (u) => w * (1 - u) ** 0.8 + 1.6, back ? dark : skin, 1.3);
    const side = curl > 0 ? e.L : e.R;
    for (let i = 3; i < n - 2; i += 1.5) { const j = Math.floor(i), q = side[j], m = pts[j]; dot(c, q[0] + (m[0] - q[0]) * 0.36, q[1] + (m[1] - q[1]) * 0.36, w * 0.16 * (1 - j / n) + 0.5, back ? '#c98a72' : light); }
  };
  arm(-31, -0.12, 78, -0.62, 1, 10, true); arm(31, 0.12, 80, 0.6, 2, 10, true); arm(-14, -0.42, 56, 0.6, 3, 8, true); arm(16, 0.4, 60, -0.6, 4, 8, true);
  const head = 'M-23 16C-25-2-31-14-29-32C-27-54-12-66 0-68C13-66 28-54 30-32C31-14 25-2 23 16Z';
  const breathe = 1 + sin(t * 1.3) * 0.018;
  c.save(); c.scale(breathe, 2 - breathe);
  shape(c, head, skin, 0);
  within(c, head, () => {
    c.fillStyle = dark; c.globalAlpha *= 0.42; c.fill(P('M-34 20V-74H-8C-22-56-24-22-15 20Z')); c.globalAlpha /= 0.42;
    for (const [x, y, r] of [[8, -56, 3.4], [17, -47, 2.4], [2, -48, 1.9], [20, -37, 1.7], [-9, -53, 2.2], [11, -42, 1.5]]) dot(c, x, y, r, light);
  });
  shape(c, head, '', 1.6);
  for (const s of [-1, 1]) {
    const x = 11.5 * s; dot(c, x, -21, 7.4, '#f6d98b', 1.3);
    c.save(); c.beginPath(); c.arc(x, -21, 7.4, 0, TAU); c.clip();
    const blink = sin(t * 0.9) > 0.985 ? 1 : 0;
    c.fillStyle = INK; c.beginPath(); c.ellipse(x + 1.4 + sin(t * 0.6) * 1.8, -20, 2, 5.4, 0, 0, TAU); c.fill();
    c.fillStyle = dark; c.beginPath(); c.moveTo(x - 9, -31); c.lineTo(x + 9, -31); c.lineTo(x + 9, blink ? -12 : s > 0 ? -27 : -23 + fury * 2); c.lineTo(x - 9, blink ? -12 : s > 0 ? -23 + fury * 2 : -27); c.fill();
    c.restore(); c.strokeStyle = INK; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x - 8 * s, -23 + fury * 2); c.lineTo(x + 8 * s, -28); c.stroke();
  }
  blush(c, 21, -11); eye(c, 0, -41, 4.6, t + 2, { iris: '#7fc3b0' }); // the third one never blinks with the others
  if (v === 'lusca') { shape(c, 'M-7-67Q-4-86 13-90Q8-77 13-63Z', skin, 1.5); grin(c, 0, -9, 11, 4 + glee * 4); }
  else if (glee > 0.3) grin(c, 0, -9, 8, 5); else { line(c, 'M-7-7Q0-11 7-7', 1.3); shape(c, 'M-4-8.6L-2.6-4.6L-1.2-9Z', CREAM, 0.7); }
  c.restore();
  arm(-43, -0.28, 66, 0.52, 5, 11); arm(44, 0.28, 68, -0.54, 6, 11); arm(-25, -0.72, 44, -0.5, 7, 9); arm(26, 0.72, 44, 0.5, 8, 9);
}

const SKINS = {
  serpent: { body: '#5f8f77', dark: '#3e6b5b', belly: '#e6d9a6', fin: '#d98b4a' },
  wyrm: { body: '#4c8791', dark: '#2f626f', belly: '#f0d9a0', fin: '#c94f3a', horns: true },
  bakunawa: { body: '#7566a0', dark: '#50447a', belly: '#f3dfb8', fin: '#e0a93f' },
};
function serpent(c, t, { v = 'serpent', fury = 0, glee = 0 } = {}) {
  const k = SKINS[v] || SKINS.serpent, w = t * (2 + fury * 4), pts = [];
  for (let i = 0; i <= 46; i++) { const u = i / 46, x = -76 + u * 100; pts.push([x, 7 - (9 + 15 * u) * sin(x * 0.122 - w)]); }
  // Spines first, so the body covers their roots.
  c.fillStyle = k.fin; c.strokeStyle = INK; c.lineWidth = 1;
  for (let i = 3; i < 45; i += 2) { const [x, y] = pts[i], s = 3.2 + 4 * i / 46; c.beginPath(); c.moveTo(x - s * 0.8, y - 3); c.quadraticCurveTo(x - s, y - s * 1.9 - 2, x - s * 1.5, y - s * 2 - 2); c.quadraticCurveTo(x + s * 0.4, y - s * 1.5 - 2, x + s * 0.8, y - 3); c.fill(); c.stroke(); }
  const e = limb(c, pts, (u) => 2.6 + 10.5 * Math.min(1, u * 1.5), k.body, 1.4);
  c.strokeStyle = k.dark; c.lineWidth = 1; c.beginPath();
  for (let i = 5; i < 45; i++) { const a = e.R[i], m = pts[i]; c.moveTo(m[0] - 1.6, m[1] - 0.6); c.quadraticCurveTo(m[0] + 2.4, (a[1] + m[1]) / 2, a[0] - 0.8, a[1] + (m[1] - a[1]) * 0.2); } c.stroke();
  const sway = sin(t * 1.2) * 3, neck = [];
  for (let i = 0; i <= 14; i++) { const u = i / 14; neck.push([33 + 15 * sin(u * 2.7) + sway * u, 16 - 62 * u]); }
  c.fillStyle = k.fin; for (let i = 2; i < 13; i += 1.6) { const [x, y] = neck[Math.floor(i)]; c.beginPath(); c.moveTo(x - 4, y + 4); c.lineTo(x - 14, y - 3); c.lineTo(x - 4, y - 4); c.fill(); c.stroke(); }
  const n = limb(c, neck, (u) => 16 - 5.5 * u, k.body, 1.4);
  c.fillStyle = k.belly; c.beginPath(); n.L.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](q[0] - 0.5, q[1])); for (let i = 14; i >= 0; i--) c.lineTo(n.L[i][0] + (neck[i][0] - n.L[i][0]) * 0.7, neck[i][1]); c.closePath(); c.fill();
  c.strokeStyle = k.dark; c.lineWidth = 0.9; c.beginPath(); for (let i = 1; i < 14; i++) { c.moveTo(n.L[i][0], n.L[i][1]); c.lineTo(n.L[i][0] + (neck[i][0] - n.L[i][0]) * 0.7, neck[i][1] + 1.4); } c.stroke();
  c.strokeStyle = INK; c.lineWidth = 1.3; c.beginPath(); n.L.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](...q)); c.stroke();
  group(c, neck[14][0], neck[14][1], sin(t * 1.5) * 0.07 - 0.04, 1, () => {
    if (k.horns) {
      for (const d of ['M-3-8Q-12-15-11-27M-9-17L-17-21', 'M2-9Q-4-18-1-29M-3-19L-9-25']) { line(c, d, 3.6); line(c, d, 1.9, '#ecd9a7'); }
      for (let i = 0; i < 5; i++) shape(c, `M-5 ${-7 + i * 4}Q-16 ${-9 + i * 5 + sin(t * 2 + i)}-22 ${-3 + i * 5 + sin(t * 2 + i) * 2}Q-12 ${-3 + i * 4}-4 ${-2 + i * 4}Z`, k.fin, 0.9);
    } else { shape(c, 'M-4-6Q-13-19-22-16Q-17-11-19-6Q-14-6-13 1Q-8 0-4 3Z', k.fin, 1.1); line(c, 'M-5-4L-18-13M-5-1L-16-5', 0.8); }
    const jaw = 5 + sin(t * 1.1) * 1.2 + fury * 5;
    shape(c, `M0 2Q12 ${jaw + 3} 23 ${jaw + 1}Q24 ${jaw - 2} 20 ${jaw - 2}L6 1Z`, k.body, 1.2);
    shape(c, `M8 1.5L21 ${jaw - 1.4}L16 1Z`, '#c4473c', 0.6);
    shape(c, 'M-7 5Q-10-10 2-11Q10-12 14-6Q22-7 28-3Q30 1 26 2.6L8 3Q2 9-7 5Z', k.body, 1.4);
    c.fillStyle = CREAM; for (const x of [12, 17, 22]) { c.beginPath(); c.moveTo(x, 2.6); c.lineTo(x + 1.6, 5.8); c.lineTo(x + 3, 2.4); c.fill(); }
    eye(c, 6, -5.4, 4.4, t, { shut: glee > 0.3 ? 1 : 0 }); c.save(); c.translate(6, 1.5); c.globalAlpha *= 0.55; c.fillStyle = '#f08f86'; c.beginPath(); c.ellipse(-3, 0, 3, 1.6, 0, 0, TAU); c.fill(); c.restore(); dot(c, 25, -2.4, 0.9, INK);
    if (k.horns) { const q = sin(t * 2) * 4; line(c, `M26 0Q37 ${-6 + q} 42 ${4 - q}M24 1Q31 ${8 - q} 38 ${12 + q}`, 1.4, k.fin); }
    if (fury > 0) { c.globalAlpha *= fury; line(c, 'M24 5Q32 6 37 4M37 4L42 1M37 4L42 6', 1.4, '#c4473c'); }
  });
}

const WHALES = { blue: ['#50758c', '#36566c', '#dfe6dc'], sperm: ['#6a6670', '#4a464f', '#cfc8c0'], white: ['#e8e4d6', '#b9b8ad', '#fbf8ee'] };
/** `dive` runs 0 to 1: the back rolls under and the flukes come up. */
function whale(c, t, { v = 'blue', dive = 0 } = {}) {
  const [body, dark, belly] = WHALES[v] || WHALES.blue;
  if (dive < 0.75) group(c, 2, dive * 58, dive * 0.62, 1, () => {
    const d = 'M-56 12Q-34-19 6-26Q42-30 56-10Q61 0 55 14L0 26L-56 24Z';
    shape(c, d, body, 0);
    within(c, d, () => {
      c.fillStyle = belly; c.fill(P('M10 26Q18-2 60-3V30Z')); c.fillStyle = dark; c.globalAlpha *= 0.35; c.fill(P('M-58 22Q-30-6 8-9Q20-10 16 0Q-20 4-30 30Z')); c.globalAlpha /= 0.35;
      line(c, 'M24 12Q34 2 60 1M20 9Q30-1 60-1M28 15Q40 6 58 5', 0.9, dark, 0.8); line(c, 'M58-6Q40-3 27-9', 1.5);
    });
    shape(c, d, '', 1.6); dot(c, 27, -12, 2, CREAM, 1); dot(c, 27.4, -12, 0.9, INK);
    shape(c, 'M-30-7Q-36-18-43-17Q-40-9-38-2Z', dark, 1.2);
    const s = Math.max(0, sin(t * 0.85));
    if (dive === 0 && s > 0.25) {
      const h = 28 * s, a = c.globalAlpha; c.globalAlpha = a * Math.min(1, (s - 0.25) * 2.4);
      for (const [lw, ink] of [[4.6, 'rgba(59,96,112,.55)'], [3, '#f3faf6']]) { c.strokeStyle = ink; c.lineWidth = lw; c.beginPath(); for (const q of [-13, -6, 6, 13]) { c.moveTo(16, -28); c.quadraticCurveTo(16 + q * 0.2, -28 - h * 1.25, 16 + q, -28 - h * (Math.abs(q) > 9 ? 0.55 : 0.95)); } c.stroke(); }
      c.globalAlpha = a;
    }
  });
  if (dive > 0.35) {
    const u = (dive - 0.35) / 0.65, up = sin(Math.min(1, u) * Math.PI);
    group(c, -26, 44 - 50 * up, sin(t * 2) * 0.05, 1, () => {
      shape(c, 'M-9 36Q-6 4-3-13L4-13Q7 6 13 36Z', body, 1.4);
      shape(c, 'M1-12Q-10-15-21-29Q-32-33-41-24Q-27-23-20-13Q-10-3 1-7Q12-3 22-13Q29-23 43-24Q34-33 23-29Q12-15 1-12Z', body, 1.5);
      line(c, 'M-2-10Q-12-13-20-23M4-10Q14-13 22-23', 0.9, dark);
    });
  }
}

const PODS = { dolphin: ['#6c93a5', '#eef0e4'], orca: ['#2e3640', '#f6f3e6'], fish: ['#7fa7b8', '#f0efdf'] };
function dolphins(c, t, { v = 'dolphin' } = {}) {
  const [top, under] = PODS[v] || PODS.dolphin;
  for (let i = 0; i < 3; i++) {
    const u = (t * 0.3 + i * 0.29) % 1, x0 = -26 + i * 24;
    if (u < 0.44) {
      const p = u / 0.44, x = x0 - 20 + 40 * p, y = 8 - 38 * sin(p * Math.PI);
      group(c, x, y, (p - 0.5) * 1.9, 0.86 + i * 0.07, () => {
        const d = 'M-25-2Q-10-13 8-9Q15-8 17-4L26-1Q26 2 18 2Q6 8-10 3Q-19 1-25-2Z';
        shape(c, 'M-23-3L-35-10Q-34-3-30-1Q-35 4-33 8Z', top, 1.2); shape(c, d, top, 0);
        within(c, d, () => { c.fillStyle = under; c.fill(P('M-14 8Q2-3 28 1V12H-14Z')); if (v === 'orca') { c.beginPath(); c.ellipse(11, -5, 3.6, 1.7, -0.2, 0, TAU); c.fill(); } });
        shape(c, d, '', 1.3); shape(c, 'M-4-10Q-7-19-14-19Q-10-14-12-8Z', top, 1.2); shape(c, 'M4 3Q1 12-6 13Q-3 7-3 4Z', top, 1.1); dot(c, 14, -3.4, 0.9, INK);
      });
    }
    for (const [at, x] of [[0.02, x0 - 20], [0.44, x0 + 20]]) {
      const s = (u - at + 1) % 1; if (s > 0.2) continue;
      const a = c.globalAlpha; c.globalAlpha = a * (1 - s / 0.2); c.strokeStyle = '#f6faf3'; c.lineWidth = 1.7;
      c.beginPath(); for (const q of [-1, -0.45, 0.45, 1]) { c.moveTo(x + q * 5, -1); c.quadraticCurveTo(x + q * (6 + s * 30), -13 * (1 - Math.abs(q) * 0.5), x + q * (9 + s * 56), -5 + s * 24); } c.stroke(); c.globalAlpha = a;
    }
  }
}

function turtle(c, t) {
  const f = sin(t * 1.9), body = '#7b9a5c';
  group(c, 0, -2 + sin(t * 0.95) * 1.5, sin(t * 0.95) * 0.04, 1, () => {
    group(c, -26, 1, 0.3 - f * 0.3, 1, () => shape(c, 'M4-4Q-12-6-20 4Q-8 8 5 4Z', body, 1.3));
    group(c, 33, -8, -0.12 + sin(t) * 0.06, 1, () => { shape(c, 'M-10-3Q2-12 14-9Q22-6 20 1Q12 6-8 7Z', body, 1.4); dot(c, 12, -4, 1.8, CREAM, 0.9); dot(c, 12.6, -4, 0.8, INK); line(c, 'M20 0Q15 3 11 1', 1); });
    const s = 'M-36 5Q-32-29 2-31Q30-29 37 1Q2 12-36 5Z';
    shape(c, s, '#a86f3d', 0);
    within(c, s, () => { c.fillStyle = 'rgba(60,24,14,.25)'; c.fill(P('M-40 8Q-34-8 0-8Q30-8 40 4V14H-40Z')); for (const d of ['M-10-27L8-28L14-16L2-8L-13-13Z', 'M-15-26L-17-13L-30-9L-34-2L-40-20Z', 'M12-27L18-15L30-12L38-8V-26Z', 'M-12-10L2-5L3 6L-18 6L-20-5Z', 'M6-6L18-12L30-8L34 6H8Z']) shape(c, d, '#c98f52', 1.1); });
    shape(c, s, '', 1.6); line(c, 'M-38 5Q2 13 39 1', 2.6, '#e2c081'); line(c, 'M-38 7Q2 15 39 3', 1);
    group(c, 16, 3, 0.75 + f * 0.62, 1, () => { shape(c, 'M-5-3Q6-6 13 6Q20 20 12 27Q2 20-6 8Z', body, 1.4); line(c, 'M3 2Q9 10 10 19', 0.8, '#4d683e'); });
  });
}

function iceberg(c, t, { v = '' } = {}) {
  group(c, 0, sin(t * 0.8) * 1.2, sin(t * 0.55) * 0.025, 1, () => {
    const d = 'M-48 14L-41-14L-28-20L-21-46L-7-60L6-40L16-44L30-22L42-16L50 14Z';
    shape(c, d, '#f4f8f4', 0);
    within(c, d, () => { c.fillStyle = '#bcd9de'; c.fill(P('M-7-60L-12-32L-22-12L-20 20H-52V-20Z')); c.fill(P('M16-44L12-20L24 0L20 20H34L30-22Z')); c.fillStyle = '#93bfca'; c.fill(P('M-52 0L-20 6L22 1L52 6V20H-52Z')); });
    shape(c, d, '', 1.4, '#46697a'); line(c, 'M-7-60L-12-32L-22-12M16-44L12-20L24 0M6-40L2-26', 0.9, '#46697a');
    if (v === 'penguins') for (const [x, y, s, k] of [[36, -17, 0.9, 1], [27, -23, 1, 2], [-35, -17, 0.85, 3]]) group(c, x, y - Math.max(0, sin(t * 2.4 + k * 2)) * 2.4, sin(t * 2 + k) * 0.1, s, () => { shape(c, 'M-5 0Q-7-15 0-17Q7-15 5 0Z', '#2d3640', 1); shape(c, 'M-2.6 0Q-3-10 1-11Q5-9 3.6 0Z', '#fbf7ea', 0); shape(c, 'M4-14L9-12.6L4-11.6Z', '#e59a3a', 0.6); dot(c, 2.4, -14, 0.7, '#fff'); });
    if (v === 'bear') group(c, 27, -21, 0, 0.9, () => { shape(c, 'M-17 1V-9Q-15-16-4-15Q4-19 11-17Q18-14 17-10L10-8Q8-4 9 1H4L3-4H-7L-8 1Z', '#fbf3df', 1.2); dot(c, 11, -13.6, 0.8, INK); dot(c, 17, -11, 1, INK); });
  });
}

/** A long neck out of the water, drawn root first; returns where the head goes. */
function neck(c, t, k, x, lean, tall, wide, body, belly) {
  const pts = []; for (let i = 0; i <= 14; i++) { const u = i / 14; pts.push([x + lean * u * u + sin(u * 3.1 + k) * 7 * u + sin(t * 1.3 + k + u * 2) * 3.4 * u, 14 - (tall + 14) * u]); }
  const e = limb(c, pts, (u) => wide * (1 - 0.42 * u), body, 1.4);
  if (belly) { c.strokeStyle = belly; c.lineWidth = wide * 0.3; c.beginPath(); for (let i = 1; i < 14; i++) c[i > 1 ? 'lineTo' : 'moveTo'](e.L[i][0] + (pts[i][0] - e.L[i][0]) * 0.5, e.L[i][1]); c.stroke(); }
  return pts[14];
}

function nessie(c, t, { fury = 0, glee = 0 } = {}) {
  const body = '#6f8f86', dark = '#4d6b66', w = t * (1.5 + fury * 4);
  for (const [x, r, k] of [[-58, 11, 0], [-34, 17, 0.9], [-4, 22, 1.8]]) { const y = 9 + sin(w + k) * 4; dot(c, x, y, r, body, 1.5); c.save(); c.beginPath(); c.arc(x, y, r, 0, TAU); c.clip(); for (const [a, b, q] of [[-0.3, -0.72, 0.15], [0.2, -0.62, 0.11], [-0.05, -0.4, 0.1]]) dot(c, x + a * r, y + b * r, q * r, dark); c.restore(); }
  const [x, y] = neck(c, t, 0, 24, 14, 50, 17, body, '#cfdcc0');
  group(c, x, y, sin(t * 1.1) * 0.06, 1, () => {
    shape(c, 'M-10 3Q-13-13 1-14Q12-14 17-6Q25-6 26 0Q26 7 15 8Q-4 11-10 3Z', body, 1.5); dot(c, 22.6, -1.6, 1, INK);
    eye(c, 4, -6, 5.2, t, { iris: '#fbf6e2', shut: glee > 0.3 ? 1 : 0 }); blush(c, 9, 2.6, 3); if (fury > 0.3) grin(c, 17, 2, 6, 3, 3); else line(c, 'M12 3.4Q18 6 23 2.6', 1.2);
    // A tam-o'-shanter, because of course.
    shape(c, 'M-13-12Q-11-22 2-22Q15-22 14-13Q1-9-13-12Z', '#b8402f', 1.3); line(c, 'M-10-16Q1-13 13-17M-2-22L-3-11M6-22L7-11', 1, '#f0c75a'); dot(c, 1, -23, 2.8, '#f0c75a', 1);
  });
}

function hydra(c, t, { fury = 0, glee = 0 } = {}) {
  const body = '#7f9c4e', dark = '#5b7435';
  shape(c, 'M-46 16Q-40-13-4-15Q36-14 46 16Z', body, 1.5); within(c, 'M-46 16Q-40-13-4-15Q36-14 46 16Z', () => { for (const [x, y, r] of [[-22, -3, 4], [-4, -8, 3], [15, -3, 4.4], [-10, 3, 2.4]]) dot(c, x, y, r, dark); });
  for (const [i, [x, lean, tall, s]] of [[-26, -30, 40, 0.76], [24, 32, 38, 0.76], [-13, -14, 58, 0.86], [13, 16, 56, 0.86], [0, 2, 70, 1]].entries()) {
    const [hx, hy] = neck(c, t * (1 + fury), i * 1.7, x, lean, tall, 13 * s, i < 2 ? dark : body, i < 2 ? '' : '#e6dfae'), side = lean < 0 ? -1 : 1;
    group(c, hx, hy, sin(t * 1.4 + i) * 0.1, [s * side, s], () => {
      shape(c, 'M-5-9L-11-19L-2-13L2-21L6-11Z', '#c94f3a', 1); shape(c, 'M-9 4Q-12-11 1-12Q11-12 15-5Q22-5 22 0Q21 6 12 6Q-3 9-9 4Z', body, 1.4);
      eye(c, 3, -4.6, 4.7, t + i * 1.3, { iris: i === 4 ? '#f4a86a' : '#f6e08b', shut: glee > 0.3 && i % 2 === 0 ? 1 : 0 }); dot(c, 19, -1.6, 0.8, INK);
      if (i === 2) shape(c, `M15 4Q${20 + sin(t * 3) * 2} 9 17 13Q13 10 12 5Z`, '#f08f86', 0.9); else if ((i + Math.floor(t / 3)) % 3 === 0 || fury > 0.3) grin(c, 14, 2.6, 5.5, 2.6, 3); else line(c, 'M9 3Q15 5 20 2', 1.1);
    });
  }
}

/** The sea monk: a smooth dark dome, two moons for eyes, and the ladle he asks for. */
function umibozu(c, t, { fury = 0, glee = 0 } = {}) {
  const d = 'M-40 18C-43-12-35-34-29-50C-24-70-12-80 0-80C12-80 24-70 29-50C35-34 43-12 40 18Z';
  shape(c, d, '#2d3447', 0); within(c, d, () => { c.fillStyle = '#434d66'; c.fill(P('M6-84C24-74 26-40 36 18H50V-84Z')); c.strokeStyle = '#59657f'; c.lineWidth = 1.4; for (let i = 0; i < 5; i++) { const x = -26 + i * 13, y = -6 + ((t * 9 + i * 13) % 26); c.beginPath(); c.moveTo(x, y - 9); c.lineTo(x, y); c.stroke(); } }); shape(c, d, '', 1.7);
  for (const q of [-1, 1]) { const x = 12 * q, y = -46, r = 9 + fury * 2.5; if (glee > 0.3) eye(c, x, y, r, t, { shut: 1 }); else { c.globalAlpha *= 0.35; dot(c, x, y, r + 4.5, '#fff3c0'); c.globalAlpha /= 0.35; eye(c, x, y, r, t, { iris: '#fff6d2', look: 0.2 }); } }
  blush(c, 21, -33, 4.4); if (fury > 0.2 || glee > 0.3) grin(c, 0, -31, 6, 4, 3); else dot(c, 0, -29, 1.9, '#141926');
  group(c, 40, -14 + sin(t * 1.6) * 3, 0.2 + sin(t * 1.6) * 0.16, 1, () => { limb(c, [[-6, 34], [-4, 20], [0, 8], [4, 0]], (u) => 12 - 4 * u, '#2d3447', 1.4); line(c, 'M4 2L15-28', 3.4); line(c, 'M4 2L15-28', 1.7, '#c79c66'); shape(c, 'M8-28Q8-19 17-19Q26-20 25-31Z', '#d9b77a', 1.3); });
}

/** A whirlpool with an appetite. */
function charybdis(c, t, { fury = 0, glee = 0 } = {}) {
  c.save(); c.translate(0, -5); c.scale(1, 0.4);
  for (const [r, f] of [[60, '#6fb3c4'], [49, '#4c94a9'], [38, '#357a91'], [27, '#235a70']]) dot(c, 0, 0, r + sin(t * 1.7 + r) * 1.4, f, 0);
  c.strokeStyle = '#f4fbf4'; for (let a = 0; a < 5; a++) { c.lineWidth = 3; c.beginPath(); for (let i = 0; i <= 22; i++) { const u = i / 22, th = a * TAU / 5 + u * 3.7 - t * (1.7 + fury * 3), r = 61 - 34 * u; c[i ? 'lineTo' : 'moveTo'](cos(th) * r, sin(th) * r); } c.stroke(); }
  dot(c, 0, 0, 25, '#4b1f33', 2.6); c.fillStyle = CREAM; c.strokeStyle = INK; c.lineWidth = 1.3;
  for (let i = 0; i < 13; i++) { const th = i * TAU / 13 + sin(t) * 0.1, bite = 9 + 4 * sin(t * (2 + fury * 6)); c.beginPath(); c.moveTo(cos(th - 0.19) * 25, sin(th - 0.19) * 25); c.lineTo(cos(th) * (25 - bite), sin(th) * (25 - bite)); c.lineTo(cos(th + 0.19) * 25, sin(th + 0.19) * 25); c.fill(); c.stroke(); }
  c.restore();
  for (const [x, h, k] of [[-31, 25, 0], [29, 29, 1.4], [-9, 35, 2.6]]) { const [ex, ey] = neck(c, t, k, x, x * 0.16, h, 6.5, '#8f5a78', ''); eye(c, ex, ey - 4, k === 2.6 ? 8 : 6.4, t + k, { iris: '#f8e39a', shut: glee > 0.3 ? 1 : 0 }); }
}

/** A deep-water angler that has read too much poetry. */
function angler(c, t, { fury = 0, glee = 0 } = {}) {
  const lure = 0.6 + 0.4 * sin(t * 2.3), lx = 47 + sin(t * 1.2) * 4, ly = -56 + sin(t * 1.7) * 3, a = c.globalAlpha;
  c.globalAlpha = a * 0.28 * lure; dot(c, lx, ly, 21, '#fff0a0'); c.globalAlpha = a; line(c, new Path2D(`M4-46Q22-84 ${lx} ${ly - 5}`), 3); line(c, new Path2D(`M4-46Q22-84 ${lx} ${ly - 5}`), 1.4, '#6f5f8f'); dot(c, lx, ly, 6, '#ffe98a', 1.3); dot(c, lx - 1.6, ly - 1, 0.9, INK); dot(c, lx + 2, ly - 1, 0.9, INK);
  shape(c, `M-40-14Q-58 ${-30 + sin(t * 2) * 5}-62-12Q-58-2-62 12L-38 8Z`, '#8574a6', 1.4); for (const x of [-26, -13, 0]) shape(c, `M${x}-36L${x - 7}-52L${x + 9}-42Z`, '#8574a6', 1.2);
  const d = 'M-44 18Q-50-22-20-39Q8-52 32-36Q48-24 46-6Q44 14 30 18Z'; shape(c, d, '#574a75', 0);
  within(c, d, () => { c.fillStyle = '#3f3558'; c.fill(P('M-50 20Q-46-20-22-40H-60V20Z')); for (const [x, y, r] of [[-22, -18, 3], [-31, -6, 2], [-12, -28, 2.2], [-18, -4, 1.6]]) dot(c, x, y, r, '#9fe0d0'); }); shape(c, d, '', 1.6);
  eye(c, 13, -23, 9.4, t, { iris: '#c9f2dd', shut: glee > 0.3 ? 1 : 0 }); eye(c, 32, -26, 6.4, t + 0.3, { iris: '#c9f2dd', shut: glee > 0.3 ? 1 : 0 }); c.globalAlpha = a * 0.5; c.fillStyle = '#f08f86'; c.beginPath(); c.ellipse(1, -13, 5, 3, 0, 0, TAU); c.fill(); c.globalAlpha = a;
  grin(c, 27, -9, 18, 5 + fury * 4 + sin(t) * 0.8, 7);
}

/** Something very old, and rather sleepy. */
function oldone(c, t, { fury = 0, glee = 0 } = {}) {
  const skin = '#6a9a7e', dark = '#48735d', flap = sin(t * 1.5) * 4 * (1 + fury);
  for (const q of [-1, 1]) group(c, 26 * q, -24, 0, [q, 1], () => { shape(c, `M0 14Q4-22 34 ${-44 - flap}Q31-28 40 ${-20 - flap * 0.6}Q28-14 31 ${4 - flap * 0.3}Q18-2 12 16Z`, '#8c78a8', 1.4); line(c, `M4 4L34 ${-44 - flap}M6 6L40 ${-20 - flap * 0.6}M8 9L31 ${4 - flap * 0.3}`, 1); });
  const d = 'M-34 18C-40-10-34-28-29-40C-28-62-14-76 0-76C14-76 28-62 29-40C34-28 40-10 34 18Z'; shape(c, d, skin, 0);
  within(c, d, () => { c.fillStyle = dark; c.globalAlpha *= 0.42; c.fill(P('M-42 20V-80H-10C-26-60-28-24-16 20Z')); c.globalAlpha /= 0.42; for (const [x, y, r] of [[10, -65, 3], [18, -57, 2], [2, -69, 1.8]]) dot(c, x, y, r, '#c9e4bd'); }); shape(c, d, '', 1.6);
  const shut = glee > 0.3 ? 1 : 0; eye(c, -13, -42, 8, t, { iris: '#f7c15a', shut }); eye(c, 13, -42, 8, t, { iris: '#f7c15a', shut }); eye(c, -6, -57, 3.6, t + 1, { iris: '#f7c15a' }); eye(c, 7, -57.5, 3.2, t + 2, { iris: '#f7c15a' }); blush(c, 22, -30, 4.4);
  for (let i = 0; i < 6; i++) { const x = -15 + i * 6, pts = []; for (let j = 0; j <= 8; j++) { const u = j / 8; pts.push([x + sin(t * (1.7 + fury * 4) + i * 1.1 + u * 3) * 6 * u + (i - 2.5) * u * 4, -31 + u * (26 + (i % 2) * 7)]); } limb(c, pts, (u) => 6.4 * (1 - u) + 1.8, i % 2 ? skin : '#7dac8f', 1.2); }
}

const GRIP = { kraken: ['#b9604a', '#efb795'], lusca: ['#4f9a94', '#d8efd2'], serpent: ['#5f8f77'], bakunawa: ['#7566a0'], nessie: ['#6f8f86'], hydra: ['#7f9c4e'], umibozu: ['#2d3447'], angler: ['#574a75', '#9fe0d0'], oldone: ['#6a9a7e', '#c9e4bd'], charybdis: ['#8f5a78', '#f0c4b0'] };
/** What closes round a ship, drawn over it. `hold` runs 0 (under) to 1 (tight). */
export function grasp(c, t, who, hold) {
  const [skin, sucker] = GRIP[who] || GRIP.kraken;
  for (const [i, [x, side, tall]] of [[-34, 1, 46], [30, -1, 54], [-6, 1, 34]].entries()) {
    const h = clamp01(hold * 1.5 - i * 0.22), pts = []; if (h <= 0) continue;
    for (let j = 0; j <= 18; j++) { const u = j / 18, over = Math.max(0, u - 0.5) * 2; pts.push([x + side * (sin(u * 2.5) * 15 + over * 27 * h) + sin(t * 3 + i + u * 4) * 2.4 * (1.4 - h), 16 - (tall + 16) * sin(Math.min(1, u * 1.35) * 1.571) * h + over * over * 34 * h]); }
    const e = limb(c, pts, (u) => 11 * (1 - u) ** 0.7 + 2, skin, 1.4); if (sucker) for (let j = 4; j < 17; j += 2) { const q = side > 0 ? e.R[j] : e.L[j]; dot(c, pts[j][0] + (q[0] - pts[j][0]) * 0.5, pts[j][1] + (q[1] - pts[j][1]) * 0.5, 1.9 * (1 - j / 20) + 0.4, sucker); }
  }
}
const clamp01 = (x) => Math.min(1, Math.max(0, x));

export const CREATURES = { kraken, serpent, nessie, hydra, umibozu, charybdis, angler, oldone, whale, dolphins, turtle, iceberg };

/* ---- Landmarks ----------------------------------------------------------- */

/* `poke` falls from 1 to 0 after a press; `bell` makes that a rise and a return. */
/** Extra turn that starts fast, slows, and lands on whole circles. */
const whirl = (p, turns) => (p > 0 ? (1 - p ** 3) * Math.round(turns / TAU) * TAU : 0);
const bell = (p) => sin(Math.PI * Math.min(1, p));
/** Peeping out: something small rises to `up` while the poke lasts. */
const peep = (p) => clamp01(Math.min((1 - p) * 5, p * 5));
/** Walks back and forth over `reach`, looking where it is going. */
function roam(c, t, reach, pace, draw) {
  const u = (t * pace) % 2, x = u < 1 ? u : 2 - u, turn = Math.max(-1, Math.min(1, (u < 1 ? Math.min(u, 1 - u) * 14 : -Math.min(u - 1, 2 - u) * 14)));
  group(c, (x - 0.5) * 2 * reach, 0, 0, [Math.abs(turn) < 0.2 ? 0.2 : turn, 1], draw);
}
function sparks(c, t, p, x, y, spread, colours) {
  if (p <= 0) return; const a = c.globalAlpha, u = 1 - p;
  for (let i = 0; i < 16; i++) { const th = i * 2.4, r = spread * Math.sqrt(u) * (0.5 + 0.5 * ((i * 7) % 5) / 4); c.globalAlpha = a * Math.min(1, p * 2); dot(c, x + cos(th) * r, y + sin(th) * r + u * u * 18, 2.1 * (0.5 + p), colours[i % colours.length], 0.5); } c.globalAlpha = a;
}
const ground = (c, w) => { c.fillStyle = 'rgba(59,45,40,.16)'; c.beginPath(); c.ellipse(0, 0, w, w * 0.13, 0, 0, TAU); c.fill(); };

function windmill(c, t, { v = 'dutch', poke = 0 } = {}) {
  ground(c, 30);
  if (v === 'dutch') { for (const [x, k] of [[-25, 0], [26, 1], [32, 2]]) { const s = sin(t * 1.1 + k); line(c, `M${x} 0Q${x + s}-8 ${x + s * 2}-15`, 1.1, '#5c7d4a'); group(c, x + s * 2, -16, 0, 1, () => shape(c, 'M-3 2Q-4-3-3-5L-1-2L0-6L1-2L3-5Q4-3 3 2Z', k === 1 ? '#e0a93f' : '#c94f3a', 0.7)); } }
  const white = v === 'spanish';
  shape(c, 'M-15 0L-10-36H10L15 0Z', white ? '#fbf4e3' : '#a4573d', 1.4);
  within(c, 'M-15 0L-10-36H10L15 0Z', () => { c.fillStyle = 'rgba(59,30,24,.2)'; c.fill(P('M-16 0L-11-38H-3L-6 0Z')); if (!white) line(c, 'M-14-9H14M-13-18H13M-12-27H12', 0.7, '#6f3526', 0.7); });
  shape(c, 'M-12-36Q-9-49 0-50Q9-49 12-36Z', white ? '#8a5635' : '#57443c', 1.4); shape(c, 'M-4 0V-9Q0-13 4-9V0Z', '#4e3a33', 1); shape(c, 'M-3-21H3V-27H-3Z', '#ffd98a', 0.9);
  group(c, 0, -41, t * 0.7 + whirl(poke, 30), 1, () => { for (let i = 0; i < 4; i++) { c.save(); c.rotate(i * TAU / 4); shape(c, 'M1-6H8V-33H1Z', '#f8ecd1', 0.9); line(c, 'M1-12H8M1-19H8M1-26H8M4.5-6V-33', 0.6, INK, 0.6); line(c, 'M0 0V-35', 1.8); c.restore(); } });
  dot(c, 0, -41, 2.4, '#e0a93f', 1);
}

function lighthouse(c, t, { poke = 0 } = {}) {
  const a = t * 0.7 + whirl(poke, 14), w = cos(a), s = c.globalAlpha;
  c.globalAlpha = s * (0.3 + 0.35 * Math.abs(w)); c.fillStyle = '#ffe6a0'; c.beginPath(); c.moveTo(0, -57); c.lineTo(66 * w, -57 - 13 * Math.abs(w) - 3); c.lineTo(66 * w, -57 + 12 * Math.abs(w) + 3); c.fill(); c.globalAlpha = s;
  shape(c, 'M-26 1Q-22-9-12-7Q-4-12 6-8Q16-11 25 1Z', '#8b8378', 1.3); shape(c, 'M12-6V-15L20-21L28-15V-6Z', '#fbf4e3', 1.1); shape(c, 'M10-14L20-23L30-14Z', '#a4573d', 1.1);
  const d = 'M-10-7L-6-50H6L10-7Z'; shape(c, d, '#fbf4e3', 0); within(c, d, () => { c.fillStyle = '#c04b38'; c.fillRect(-12, -20, 24, 9); c.fillRect(-12, -40, 24, 9); c.fillStyle = 'rgba(59,30,24,.16)'; c.fill(P('M-12-6L-7-52H-2L-4-6Z')); }); shape(c, d, '', 1.4);
  shape(c, 'M-9-50H9V-53H-9Z', '#57443c', 1); shape(c, 'M-5-53V-61H5V-53Z', '#ffdf8c', 1.1); shape(c, 'M-7-61Q0-70 7-61Z', '#c04b38', 1.2);
}

function mountains(c, t, { v = 'snow', poke = 0 } = {}) {
  const [rock, dark, cap] = { snow: ['#8f8a86', '#6a6462', '#fdfaf0'], red: ['#b98055', '#8d5a3c', '#fbf2df'], green: ['#7f9470', '#5c7152', '#f2f3e2'] }[v] || ['#8f8a86', '#6a6462', '#fdfaf0'];
  const peak = (x, h, w) => {
    group(c, x, 0, 0, 1, () => {
      const p = new Path2D(`M${-w} 0L${-w * 0.45} ${-h * 0.55}L${-w * 0.3} ${-h * 0.62}L0 ${-h}L${w * 0.34} ${-h * 0.58}L${w * 0.5} ${-h * 0.5}L${w} 0Z`);
      c.fillStyle = rock; c.fill(p); c.save(); c.clip(p);
      c.fillStyle = dark; c.beginPath(); c.moveTo(0, -h); c.lineTo(w * 0.1, -h * 0.6); c.lineTo(-w * 0.06, -h * 0.35); c.lineTo(w * 0.12, 0); c.lineTo(w, 0); c.lineTo(w, -h); c.fill();
      c.fillStyle = cap; c.beginPath(); c.moveTo(-w, -h - 2); c.lineTo(w, -h - 2); c.lineTo(w * 0.36, -h * 0.6); c.lineTo(w * 0.17, -h * 0.72); c.lineTo(w * 0.04, -h * 0.56); c.lineTo(-w * 0.1, -h * 0.7); c.lineTo(-w * 0.28, -h * 0.55); c.lineTo(-w * 0.42, -h * 0.62); c.fill();
      c.strokeStyle = INK; c.lineWidth = 0.7; c.globalAlpha *= 0.55; c.beginPath(); for (let i = 1; i < 6; i++) { const u = i / 6; c.moveTo(w * (0.2 + u * 0.62), -h * (0.62 - u * 0.56)); c.lineTo(w * (0.08 + u * 0.5), -h * (0.36 - u * 0.36)); } c.stroke();
      c.restore(); c.strokeStyle = INK; c.lineWidth = 1.4; c.stroke(p);
    });
  };
  peak(-25, 34, 23); peak(27, 38, 24);
  // Press, and somebody large and shy looks over the pass.
  if (poke > 0) group(c, 17, -16 - 27 * peep(poke), sin(t * 5) * 0.06, 1, () => { limb(c, [[10, 14], [15, 2], [18 + sin(t * 12) * 4, -13]], () => 6, '#f6f3ea', 1.2); shape(c, 'M-13 26Q-17-6-10-12Q0-20 10-12Q17-6 13 26Z', '#f6f3ea', 1.3); shape(c, 'M-8 2Q-9-9 0-9Q9-9 8 2Q0 7-8 2Z', '#9fc3cf', 1); eye(c, -3.5, -3, 2.7, t, { iris: '#fff' }); eye(c, 3.5, -3, 2.7, t, { iris: '#fff' }); line(c, 'M-2 2Q0 4 2 2', 1); });
  peak(0, 54, 29);
  const x = ((t * 2.2) % 96) - 48, a = c.globalAlpha; c.globalAlpha = a * 0.92 * Math.max(0, 1 - (Math.abs(x) / 48) ** 3);
  group(c, x, -31, 0, 0.8, () => shape(c, 'M-15 4Q-20-2-13-4Q-10-11-2-8Q5-13 10-6Q18-6 16 1Q15 4 10 4Z', '#fffdf5', 1)); c.globalAlpha = a;
}

function pines(c, t, { poke = 0 } = {}) {
  ground(c, 32);
  for (const [i, [x, y, s]] of [[-21, -2, 0.8], [19, -3, 0.86], [-7, -1, 1.12], [30, 1, 0.66], [7, 2, 0.94], [-30, 1, 0.62]].entries()) group(c, x, y, sin(t * 1.1 + i) * 0.022 + sin(t * 13 + i) * 0.07 * poke, s, () => {
    shape(c, 'M-2 0V-8H2V0Z', '#6b4129', 1); const d = 'M0-46L8-32H4L12-20H6L15-6H-15L-6-20H-12L-4-32H-8Z'; shape(c, d, i % 2 ? '#4f7a5b' : '#5d8a64', 0);
    within(c, d, () => { c.fillStyle = 'rgba(24,50,42,.28)'; c.fill(P('M0-48V0H18V-48Z')); }); shape(c, d, '', 1.3);
    if (poke > 0 && i < 5) { const o = Math.min(1, peep(poke) * 1.4); c.save(); c.translate(0, -15 - i); c.scale(1, o); eye(c, -3.2, 0, 2.7, t + i, { iris: '#ffe98a' }); eye(c, 3.2, 0, 2.7, t + i, { iris: '#ffe98a' }); c.restore(); }
  });
}

function castle(c, t, { v = 'stone', poke = 0 } = {}) {
  const [wall, shade, roof] = { stone: ['#c5b8a2', '#9c8e79', '#5d7390'], brick: ['#b9644a', '#8f4737', '#4f7a72'], chateau: ['#f3e6ca', '#cbb88f', '#4d6685'] }[v] || ['#c5b8a2', '#9c8e79', '#5d7390'];
  ground(c, 36);
  const tower = (x, w, h, r) => { c.save(); c.translate(x, 0); c.fillStyle = wall; c.fillRect(-w / 2, -h, w, h); c.fillStyle = shade; c.fillRect(-w / 2, -h, w * 0.34, h); c.strokeStyle = INK; c.lineWidth = 1.3; c.strokeRect(-w / 2, -h, w, h); shape(c, new Path2D(`M${-w / 2 - 2.5} ${-h}L0 ${-h - r}L${w / 2 + 2.5} ${-h}Z`), roof, 1.3); c.fillStyle = INK; c.fillRect(-1.2, -h + 6, 2.4, 5); c.restore(); };
  mast(c, 0, -60, -76, 0.8); pennant(c, 0, -76, 14, 6, t * (1 + poke), '#c94f3a');
  tower(0, 18, 44, 19); tower(-25, 13, 31, 15); tower(26, 13, 31, 15);
  shape(c, 'M-20 0V-20H-16V-24H-11V-20H-6V-24H-1V-20H4V-24H9V-20H14V-24H20V0Z', wall, 1.3); line(c, 'M-15-13H-9M4-15H11M-17-6H-11M9-7H16', 0.8, shade); shape(c, 'M-6 0V-9Q0-16 6-9V0Z', '#4e3a33', 1.2);
  if (poke > 0) { // the resident ghost, and fireworks in its honour
    const u = 1 - poke, a = c.globalAlpha; c.globalAlpha = a * Math.min(1, poke * 3) * 0.95; group(c, 9 + sin(u * 9) * 9, -26 - u * 52, sin(u * 9) * 0.15, 1, () => { shape(c, `M-9 9V-4Q-9-14 0-14Q9-14 9-4V9L${5 + sin(t * 6)} 5L0 10L${-5 + sin(t * 6)} 5Z`, '#fbf9f0', 1.2); dot(c, -3.2, -4, 1.7, INK); dot(c, 3.2, -4, 1.7, INK); c.fillStyle = INK; c.beginPath(); c.ellipse(0, 1.4, 1.5, 2.2, 0, 0, TAU); c.fill(); blush(c, 6, 0, 1.8); }); c.globalAlpha = a; sparks(c, t, poke, -24, -62, 23, ['#e0a93f', '#c94f3a', '#fbf0d8']);
  }
}

function pagoda(c, t, { v = 'red', poke = 0 } = {}) {
  ground(c, 30); const swing = sin(t * (1.6 + (poke > 0 ? 9 : 0))) * (0.16 + bell(poke) * 0.5); const [wall, roof] = v === 'red' ? ['#c5513a', '#4b5f5a'] : ['#b98a4e', '#3f7d72'];
  shape(c, 'M-22 0H22V-4H-22Z', '#c5b8a2', 1.2);
  for (const [y, w] of [[-4, 17], [-21, 14], [-37, 11]]) { shape(c, new Path2D(`M${-w * 0.74} ${y}V${y - 12}H${w * 0.74}V${y}Z`), wall, 1.2); c.fillStyle = '#ffd98a'; c.fillRect(-2.5, y - 8, 5, 6); line(c, new Path2D(`M${-w * 0.4} ${y}V${y - 9}M${w * 0.4} ${y}V${y - 9}`), 1); shape(c, new Path2D(`M${-w - 9} ${y - 10}Q${-w} ${y - 11} ${-w * 0.55} ${y - 18}H${w * 0.55}Q${w} ${y - 11} ${w + 9} ${y - 10}Q${w} ${y - 7.5} 0 ${y - 8.5}Q${-w} ${y - 7.5} ${-w - 9} ${y - 10}Z`), roof, 1.3); for (const q of [-1, 1]) group(c, q * (w + 6), y - 9, swing, 1, () => { line(c, 'M0 0V3', 0.9); shape(c, 'M-2.4 3H2.4L2 8H-2Z', poke > 0 ? '#ffd35c' : '#e8583c', 0.8); }); }
  sparks(c, t, poke, 30, -32, 34, ['#f2b8b4', '#e88f94', '#fbe3de']); line(c, 'M0-55V-68', 1.8); line(c, 'M-3-58H3M-2.4-61H2.4M-1.8-64H1.8', 1.1, '#e0a93f');
  line(c, 'M30 0Q28-12 33-22M30-10Q36-14 38-20', 2.2, '#5e4338'); for (const [x, y, r] of [[30, -26, 7], [38, -24, 6.4], [34, -32, 6]]) dot(c, x, y, r, '#f2b8b4'); for (let i = 0; i < 4; i++) { const u = (t * 0.16 + i * 0.25) % 1; dot(c, 34 - u * 20 + sin(t * 2 + i) * 3, -24 + u * 24, 1.2, '#e88f94'); }
}

function fuji(c, t, { poke = 0 } = {}) {
  group(c, 23, -47 - bell(poke) * 15 + sin(t * 0.6) * 1.2, 0, 1 + bell(poke) * 0.25, () => { dot(c, 0, 0, 10, '#d9553f', poke > 0 ? 1 : 0); if (poke > 0) { eye(c, -3.6, -1, 2.6, t, { iris: '#fff6d2' }); eye(c, 3.6, -1, 2.6, t, { iris: '#fff6d2' }); line(c, 'M-2 4Q0 6 2 4', 1); } }); const d = 'M-46 0Q-20-14-9-48L-4-45L0-48L4-45L9-48Q20-14 46 0Z'; shape(c, d, '#5f7794', 0);
  within(c, d, () => { c.fillStyle = 'rgba(40,40,70,.24)'; c.fill(P('M6-50Q10-14 20 0H50V-50Z')); c.fillStyle = '#fdfaf2'; c.fill(P('M-20-52H20V-30L12-24L8-31L3-20L-2-30L-7-22L-11-30L-18-24Z')); }); shape(c, d, '', 1.4);
  const x = sin(t * 0.18) * 14; group(c, x, -12 - bell(poke) * 6, 0, 1 + bell(poke) * 0.1, () => shape(c, 'M-36 4Q-40-1-31-2Q-26-7-18-3Q-8-8 0-3Q10-6 16-1Q24-1 22 4Z', '#fffaf0', 1.1));
}

function pyramids(c, t, { poke = 0 } = {}) {
  dot(c, -30, -45, 7, '#f0b64f'); const one = (x, w, h) => group(c, x, 0, 0, 1, () => { shape(c, new Path2D(`M${-w} 0L0 ${-h}L${w} 0Z`), '#e6bd72', 0); shape(c, new Path2D(`M0 ${-h}L${w * 0.28} 0H${w}Z`), '#bf8d4b', 0); c.strokeStyle = INK; c.lineWidth = 0.6; c.globalAlpha *= 0.5; c.beginPath(); for (let i = 1; i < 6; i++) { const u = i / 6; c.moveTo(-w * u, -h * (1 - u)); c.lineTo(w * 0.28 * u, -h * (1 - u)); } c.stroke(); c.globalAlpha /= 0.5; shape(c, new Path2D(`M${-w} 0L0 ${-h}L${w} 0Z`), '', 1.4); });
  one(24, 23, 33); one(-10, 31, 47); if (poke > 0) { const o = peep(poke); c.save(); c.translate(-10, -24); c.scale(1, o); dot(c, 0, 0, 10, '#fff0b0'); eye(c, 0, 0, 7.6, t * 3, { iris: '#8fd0bf' }); c.restore(); line(c, 'M-10-38V-43M-22-32L-26-35M2-32L6-35', 1.5, '#fff0b0'); }
}

function temple(c, t, { poke = 0 } = {}) {
  ground(c, 38); shape(c, 'M-34 0H34V-4H-34ZM-31-4H31V-8H-31Z', '#efe4cc', 1.2); c.fillStyle = '#7f8a94'; c.fillRect(-26, -31, 52, 23);
  for (let i = 0; i < 6; i++) { const x = -26 + i * 10.4, hop = poke > 0 ? Math.max(0, sin((1 - poke) * 14 - i * 0.8)) * 6 * Math.min(1, poke * 3) : 0; c.save(); c.translate(0, -hop * 0.6); shape(c, new Path2D(`M${x - 3} -8L${x - 2.4} -30H${x + 2.4}L${x + 3} -8Z`), '#fbf5e6', 1.1); line(c, new Path2D(`M${x} -9V-29`), 0.7, '#bfae8a'); if (poke > 0) { eye(c, x - 0.1, -22, 1.9, t + i, { iris: '#fff' }); } c.restore(); }
  c.save(); c.translate(0, -bell(poke) * 7);
  shape(c, 'M-32-30H32V-35H-32Z', '#efe4cc', 1.2); shape(c, 'M-34-35L0-50L34-35Z', '#fbf5e6', 1.4); shape(c, 'M-18-37L0-45L18-37Z', '#6f93ad', 0.9); c.restore(); for (const [x, s] of [[-41, 0.9], [42, 1]]) group(c, x, 2, sin(t + x) * 0.03, s, () => shape(c, 'M-1.5 0V-5Q-7-16 0-31Q7-16 1.5-5V0Z', '#5d7a52', 1.2));
}

function volcano(c, t, { poke = 0 } = {}) {
  const a = c.globalAlpha; for (let i = 0; i < 6; i++) { const u = (t * (0.13 + poke * 0.1) + i / 6) % 1; c.globalAlpha = a * (1 - u) * 0.8; dot(c, sin(u * 5 + i) * 3 + u * 16, -44 - u * 40, 3 + u * 9, poke > 0.1 ? '#a08a84' : '#d9d2c8', 0.7); } c.globalAlpha = a;
  if (poke > 0) for (let i = 0; i < 12; i++) { const u = (t * 0.9 + i * 0.37) % 1, q = ((i * 7) % 12) - 5.5; c.globalAlpha = a * poke; dot(c, q * 7 * u, -44 - 46 * u + 70 * u * u, 2.6 * (1 - u * 0.5), i % 2 ? '#f0a53c' : '#dc5535'); } c.globalAlpha = a;
  const d = 'M-40 0L-13-38L-8-44L8-44L13-38L40 0Z'; shape(c, d, '#7a6c68', 0);
  within(c, d, () => { c.fillStyle = '#554a4a'; c.fill(P('M8-46L14-16L8 0H42V-46Z')); c.fillStyle = '#e07a3c'; c.fill(P('M-8-46H8L7-34L11-22L5-9L2-26L-3-32L-6-18L-10-32Z')); }); shape(c, d, '', 1.5); c.beginPath(); c.ellipse(0, -44, 8, 2.2, 0, 0, TAU); c.fillStyle = '#f4b04c'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.2; c.stroke();
}




function steps(c, t, { poke = 0 } = {}) {
  ground(c, 40); for (let i = 0; i < 5; i++) { const w = 36 - i * 6.2, y = -i * 7; shape(c, new Path2D(`M${-w} ${y}H${w}V${y - 7}H${-w}Z`), i % 2 ? '#d9c08c' : '#cbb07a', 1.1); }
  within(c, 'M-37 0L-12-35H12L37 0Z', () => { c.fillStyle = 'rgba(70,40,20,.2)'; c.fillRect(10, -40, 40, 40); }); shape(c, 'M-8 0L-5-35H5L8 0Z', '#ecdcb2', 1.2); line(c, 'M-7.4-7H7.4M-7-13H7M-6.4-19H6.4M-6-25H6M-5.4-30H5.4', 0.8); shape(c, 'M-10-35H10V-46H-10Z', '#d9c08c', 1.2); shape(c, 'M-12-46H12V-49H-12Z', '#b8543b', 1.1); shape(c, 'M-3-35V-42H3V-35Z', '#4e3a33', 0.9);
  // The feathered serpent comes down the stair, as the equinox shadow does.
  if (poke > 0) { const u = Math.min(1, (1 - poke) * 1.7), pts = []; for (let i = 0; i <= 16; i++) { const q = i / 16 * u; pts.push([sin(q * 13 - t * 4) * 5 * Math.min(1, q * 4), -38 + q * 36]); } limb(c, pts, (q) => 4 + 3 * q, '#4f9a7c', 1.1); const [hx, hy] = pts[16]; for (const q of [-1, 0, 1]) shape(c, new Path2D(`M${hx} ${hy - 3}Q${hx + q * 9 - 4} ${hy - 12} ${hx + q * 10} ${hy - 16}Q${hx + q * 9 + 4} ${hy - 9} ${hx} ${hy - 3}Z`), ['#e0a93f', '#c94f3a', '#e0a93f'][q + 1], 0.8); dot(c, hx, hy, 6.4, '#4f9a7c', 1.2); eye(c, hx - 2.7, hy - 1.4, 2.4, t, { iris: '#ffe98a' }); eye(c, hx + 2.7, hy - 1.4, 2.4, t, { iris: '#ffe98a' }); line(c, new Path2D(`M${hx - 2} ${hy + 3}Q${hx} ${hy + 5} ${hx + 2} ${hy + 3}`), 0.9); }
  for (const s of [-1, 1]) group(c, 43 * s, 1, sin(t * 1.2 + s) * 0.05 + sin(t * 14) * 0.08 * bell(poke), [s, 1], () => { line(c, 'M0 0V-14', 2.6, '#6b4129'); shape(c, 'M0-13Q-13-13-13-23Q-4-24 0-16Q0-26 11-24Q13-15 0-13Z', '#6f9458', 1.1); });
}

function clocktower(c, t, { poke = 0 } = {}) {
  ground(c, 30); if (poke > 0) { c.translate(sin(t * 26) * 1.1 * poke, 0); const a = c.globalAlpha; for (let i = 0; i < 3; i++) { const u = ((1 - poke) * 2.4 + i / 3) % 1; c.globalAlpha = a * (1 - u) * Math.min(1, poke * 3); c.strokeStyle = '#8a5f2a'; c.lineWidth = 1.8; for (const q of [0, Math.PI]) { c.beginPath(); c.arc(0.5, -60, 12 + u * 26, q - 0.5, q + 0.5); c.stroke(); } } c.globalAlpha = a; } shape(c, 'M-34 0V-19H-6V0Z', '#dcbf87', 1.3); for (const x of [-31, -24, -17]) { shape(c, new Path2D(`M${x} -19V-24L${x + 2} -28L${x + 4} -24V-19Z`), '#c7a76c', 1); shape(c, new Path2D(`M${x + 0.6} -4V-12Q${x + 2.4} -15 ${x + 4.2} -12V-4Z`), '#5d7390', 0.8); }
  shape(c, 'M-8 0V-50H9V0Z', '#e3c88f', 1.4); c.fillStyle = 'rgba(80,50,20,.2)'; c.fillRect(-8, -50, 5, 50); line(c, 'M-4-6V-34M0.5-6V-34M5-6V-34M-8-35H9', 0.8, '#93733f'); dot(c, 0.5, -42.5, 5.6, '#fdf8ea', 1.2);
  group(c, 0.5, -42.5, t * 0.5 + (1 - (1 - poke) ** 2) * -25, 1, () => line(c, 'M0 0V-4.6', 1.1)); group(c, 0.5, -42.5, t * 0.042, 1, () => line(c, 'M0 0V-3', 1.4)); shape(c, 'M-10-50H11L7-58H-6Z', '#c7a76c', 1.2); shape(c, 'M-6-58H7L0.5-74Z', '#5f7f6d', 1.3); line(c, 'M0.5-74V-79', 1.4);
}


/* ---- Animals: flat shapes in two tones, no contour ----------------------- */

/** A leg with a real joint, swung from the hip by `a`. */
function leg(c, x, y, len, w, a, fill, hind) {
  const bend = hind ? -1 : 1, k = Math.max(0, a * bend), kx = x + sin(a) * len * 0.5 - (hind ? len * 0.07 : -len * 0.03), ky = y + len * 0.5;
  const fx = x + sin(a) * len * 0.95 + (hind ? len * 0.03 : 0), fy = -k * 3;
  limb(c, [[x, y - 4], [(x + kx) / 2 + (hind ? 1.2 : 0.4), y + len * 0.22], [kx, ky], [(kx + fx) / 2, (ky + fy) / 2 + 1], [fx, fy - 1], [fx + 1.4, fy]], (u) => w * (u < 0.45 ? 1.7 - u * 2 : 0.8), fill, 0);
}
/** Legs, body, neck and head from one table of proportions; it strolls, then stands. */
function beastOnLand(c, t, { coat, shade, hip, len, w = 4, body, neck, neckW, head, reach = 9, before, after }, poke) {
  const cycle = (t * 0.07) % 1, going = cycle < 0.55, step = going ? sin(t * 3.6) * 0.3 : 0, hop = Math.abs(sin((1 - poke) * 9.4)) * bell(poke) * 9;
  c.scale(0.92, 0.92); ground(c, 22); c.translate(0, -hop);
  leg(c, hip[0] + 4, -len, len, w, -step, shade, true); leg(c, hip[1] - 3, -len, len, w, step, shade, false);
  before?.(c); shape(c, body, coat, 0); leg(c, hip[0], -len, len, w, step, coat, true); leg(c, hip[1], -len, len, w, -step, coat, false);
  const nod = sin(t * 0.8) * 0.03 + (going ? sin(t * 3.6) * 0.02 : 0) - bell(poke) * 0.16; group(c, neck[0][0], neck[0][1], nod, 1, () => {
    const o = neck[0]; limb(c, neck.map(([x, y]) => [x - o[0], y - o[1]]), (u) => neckW[0] + (neckW[1] - neckW[0]) * u, coat, 0); group(c, neck.at(-1)[0] - o[0], neck.at(-1)[1] - o[1], 0, 1, () => head(c));
  }); after?.(c);
}
const wander = (c, t, reach, draw) => roam(c, t, reach, 0.035, draw);

function reindeer(c, t, { v = 'reindeer', poke = 0 } = {}) {
  const moose = v === 'moose', coat = moose ? '#6b4a37' : '#94694a', shade = moose ? '#50372a' : '#74513a', horn = '#cfae7c';
  wander(c, t, 10, () => beastOnLand(c, t, { coat, shade, hip: [-14, 12], len: moose ? 23 : 20, w: moose ? 4 : 3.4,
    body: moose ? 'M-21-26C-23-38-12-40-2-39C6-44 14-44 18-37C20-28 15-20 8-20C-2-18-10-20-15-19C-19-19-20-22-21-26Z' : 'M-20-23C-22-33-12-35-2-34C6-36 14-37 17-31C18-23 13-18 6-18C-2-16-10-18-14-17C-18-17-19-20-20-23Z',
    neck: moose ? [[11, -34], [18, -39], [23, -43]] : [[11, -29], [16, -36], [20, -43]], neckW: moose ? [17, 10] : [12, 6.5],
    before: () => shape(c, moose ? 'M-20-32Q-24-30-22-26Z' : 'M-19-31Q-25-31-22-24Q-19-25-18-28Z', moose ? shade : '#f1e6d2', 0),
    head: () => {
      if (moose) { shape(c, 'M1-5C-3-10-8-9-12-15C-9-14-8-15-10-20C-6-17-5-18-5-23C-1-19 1-15 4-7ZM4-6C5-12 10-12 13-18C13-14 14-14 18-17C16-12 16-11 21-11C15-7 10-6 6-4Z', horn, 0); shape(c, 'M-4 2C-5-6 3-8 8-4C13-1 19 3 21 7C22 12 17 13 13 10C8 9 0 9-4 2Z', coat, 0); shape(c, 'M4 8Q6 15 3 16Q1 12 1 7Z', shade, 0); }
      else { c.strokeStyle = horn; c.lineWidth = 1.7; c.stroke(P('M1-4C-6-10-6-18 1-25M-3.6-12L-9-15M-3.4-18L-8-23M4-4C5-10 10-14 10-22M7-12L13-14M9.6-17L15-21')); shape(c, 'M-3 2C-4-5 2-7 7-4C11-2 15 1 16 4C16 8 12 8 9 7C5 7-1 8-3 2Z', coat, 0); dot(c, 15, 4, 1.4 + bell(poke) * 1.6, poke > 0 ? '#e2523f' : '#4a352b'); }
      shape(c, 'M-2-3Q-8-6-9-2Q-5 0-1 0Z', shade, 0); dot(c, 5, -0.6, 0.9, '#2c211d');
    } }, poke));
}

function savanna(c, t, { poke = 0 } = {}) {
  const up = bell(poke) * 7, coat = '#d9a552', shade = '#b98240';
  group(c, -25, 0, 0, 0.8, () => { limb(c, [[0, 0], [1, -12], [-1, -22], [-8, -31]], (u) => 5 - 2.6 * u, '#7a573f', 0); limb(c, [[0, -18], [5, -25], [10, -31]], () => 2.4, '#7a573f', 0); shape(c, 'M-24-30C-22-37-10-38-4-40C6-43 20-39 25-31C16-28 8-31 0-29C-8-28-16-27-24-30Z', '#7f9857', 0); shape(c, 'M-22-31C-14-29-8-31 0-31C8-32 16-30 24-31C16-27 8-30 0-28C-8-27-16-26-22-31Z', '#647c45', 0); });
  c.translate(12, 0); wander(c, t, 6, () => beastOnLand(c, t, { coat, shade, hip: [-8, 7], len: 26, w: 3,
    body: 'M-13-29C-14-37-6-38 0-41C6-45 12-42 12-35C12-28 8-25 3-25C-3-24-7-25-9-24C-12-24-13-26-13-29Z', neck: [[7, -36], [11, -50], [15, -64 - up]], neckW: [10, 4.4],
    before: () => { c.strokeStyle = shade; c.lineWidth = 1.2; c.stroke(P('M-12-33Q-17-28-15-20')); },
    after: () => { for (const [x, y, q] of [[-9, -32, 1.9], [-4, -35, 2.1], [-4, -29, 1.6], [2, -37, 2], [2, -31, 1.8], [7, -33, 1.6]]) dot(c, x, y, q, '#a86a35'); },
    head: () => { c.strokeStyle = shade; c.lineWidth = 1.3; c.stroke(P('M0-3L-1-8M3-3L3-8')); shape(c, 'M-3 1C-4-4 1-6 5-3C9-1 12 1 12 3C12 6 8 5 5 5C2 5-2 5-3 1Z', coat, 0); shape(c, 'M-2-2Q-7-4-7-1Q-4 1-1 0Z', shade, 0); dot(c, 3.6, -0.6, 0.8, '#2c211d'); } }, poke));
}

function camels(c, t, { poke = 0 } = {}) {
  const coat = '#c08d57', shade = '#9c6f42'; shape(c, 'M-46 1C-30-9-14-5-2-7C14-11 32-6 46 1Z', '#e3c389', 0);
  for (const [i, x, s] of [[1, -19, 0.66], [0, 13, 0.78]]) group(c, x, i ? -2 : -1, 0, s, () => beastOnLand(c, t + i * 0.9, { coat, shade, hip: [-13, 10], len: 23, w: 3.4,
    body: 'M-19-26C-21-35-13-36-9-38C-5-49 3-49 6-38C12-39 17-35 17-29C16-22 9-21 4-21C-3-19-9-21-13-20C-17-20-19-22-19-26Z', neck: [[13, -30], [22, -27], [25, -36], [25, -45]], neckW: [10, 5],
    before: () => { c.strokeStyle = shade; c.lineWidth = 1.3; c.stroke(P('M-18-30Q-23-24-21-17')); },
    head: () => { shape(c, 'M-3 2C-5-4 1-6 6-4C11-3 14-1 14 2C14 6 9 6 6 5C2 5-2 6-3 2Z', coat, 0); shape(c, 'M-1-4L-4-8L1-5Z', shade, 0); dot(c, 4.4, -1, 0.9, '#2c211d'); } }, poke));
}

function llama(c, t, { poke = 0 } = {}) {
  const coat = '#efe3cb', shade = '#cdbb9a'; wander(c, t, 7, () => beastOnLand(c, t, { coat, shade, hip: [-11, 9], len: 17, w: 4,
    body: 'M-18-20C-20-30-12-32-4-31C4-32 14-32 15-25C16-17 10-14 4-14C-3-12-8-14-12-13C-16-13-18-16-18-20Z', neck: [[10, -26], [14, -36], [15, -47]], neckW: [12, 7.4],
    before: () => shape(c, 'M-17-28Q-23-29-21-22Q-19-23-16-24Z', shade, 0), after: () => shape(c, 'M-9-32Q-2-34 5-32L4-22Q-3-20-9-22Z', '#b9573f', 0),
    head: () => { shape(c, 'M-3-4Q-5-12-1-12Q1-9 1-4ZM2-4Q2-12 5-11Q6-8 5-3Z', shade, 0); shape(c, 'M-4 2C-5-5 1-7 6-4C10-3 12-1 12 1C12 5 8 5 5 5C1 6-3 6-4 2Z', coat, 0); dot(c, 4.4, -1, 0.9, '#2c211d'); } }, poke));
}

function elephant(c, t, { poke = 0 } = {}) {
  const coat = '#8b8f94', shade = '#6d7177', going = (t * 0.07) % 1 < 0.55, step = going ? sin(t * 2.4) * 1.6 : 0, lift = bell(poke);
  wander(c, t, 8, () => { ground(c, 27); for (const [x, d, f] of [[-13, -step, shade], [13, step, shade]]) limb(c, [[x + 4, -20], [x + 4 + d, -9], [x + 4 + d * 1.6, 0]], () => 8.5, f, 0);
    c.strokeStyle = shade; c.lineWidth = 1.4; c.stroke(P('M-23-29Q-28-22-26-14'));
    shape(c, 'M-24-20C-27-36-16-43-3-42C6-41 13-44 20-42C24-36 23-24 17-17C8-13-14-12-24-20Z', coat, 0);
    for (const [x, d] of [[-16, step], [9, -step]]) limb(c, [[x, -21], [x + d, -9], [x + d * 1.6, 0]], () => 9.5, coat, 0);
    group(c, 19, -35, sin(t * 0.7) * 0.03, 1, () => { limb(c, [[8, 0], [15, 7 - lift * 6], [15 + lift * 7, 17 - lift * 26], [12 + sin(t) * 1.5 + lift * 6, 27 - lift * 46]], (u) => 8.5 - 5 * u, coat, 0); shape(c, 'M-10-2C-9-14 6-17 13-7C16-1 13 6 7 7C-1 9-9 6-10-2Z', coat, 0); shape(c, 'M8 5Q14 11 20 9Q14 7 12 3Z', '#f4ecd9', 0); group(c, -3, -3, sin(t * 1.3) * 0.08, 1, () => shape(c, 'M2-8C-7-13-15-7-13 2C-12 10-6 13-1 9C3 5 5-3 2-8Z', shade, 0)); dot(c, 7, -4, 1.1, '#2c211d'); });
    if (lift > 0.05) { const a = c.globalAlpha; for (let i = 0; i < 9; i++) { const u = (t * 1.1 + i / 9) % 1; c.globalAlpha = a * lift * (1 - u); dot(c, 42 - u * (10 + (i % 3) * 9), -55 - 40 * u + 60 * u * u, 1.7, '#9fd0dc'); } c.globalAlpha = a; } });
}

function kangaroo(c, t, { poke = 0 } = {}) {
  const coat = '#b97b4b', shade = '#96603a', beat = (t * 0.2) % 1, on = beat < 0.4, hop = on ? Math.abs(sin((beat / 0.4) * Math.PI * 3)) : 0, up = hop * 11 + bell(poke) * 20, trip = Math.floor(t * 0.2) + (on ? beat / 0.4 : 1), air = Math.min(1, up / 8);
  roam(c, trip, 24, 0.37, () => { ground(c, 17 - air * 5); c.save(); c.translate(0, -up); c.rotate(-air * 0.12);
    limb(c, [[-7, -13], [-16, -9 + air * 1], [-25, -3 - air * 4], [-34, -2 - air * 9]], (u) => 8 - 6.4 * u, coat, 0);
    shape(c, 'M-12-15C-13-25-3-31 3-37C6-41 11-40 11-35C12-28 9-21 6-15C2-8-10-8-12-15Z', coat, 0);
    limb(c, [[-2, -14], [6, -9], [-1 - air * 4, -4]], (u) => 9 - 5 * u, shade, 0); limb(c, [[-2 - air * 4, -4], [3 - air * 4, -1.4 + air * 2], [13 - air * 6, -1 + air * 4]], (u) => 3.6 - 1.2 * u, shade, 0);
    limb(c, [[8, -31], [12, -25], [15, -26 + sin(t * 3)]], (u) => 3.4 - 1.4 * u, shade, 0);
    if (poke > 0) group(c, 6, -20 - 5 * peep(poke), 0, 1, () => { shape(c, 'M-3 3Q-4-3 0-4Q4-3 4 3ZM-2-3L-3-8L0-4ZM1-3L3-8L3-3Z', shade, 0); dot(c, 2, -1, 0.7, '#2c211d'); });
    group(c, 8, -38, sin(t * 0.9) * 0.05, 1, () => { shape(c, 'M-3-3Q-7-14-2-14Q1-10 1-4ZM2-4Q2-14 6-12Q7-8 5-3Z', shade, 0); shape(c, 'M-4 3C-6-4 1-7 6-4C10-3 13 0 13 2C13 5 9 5 6 5C2 6-3 7-4 3Z', coat, 0); dot(c, 5, -1, 0.9, '#2c211d'); dot(c, 12.6, 1.4, 1, '#4a352b'); }); c.restore(); });
}

/* ---- Now: the land is this century's, whatever is out at sea ------------- */

function turbine(c, t, { poke = 0 } = {}) {
  ground(c, 28); for (const [i, x, h, s] of [[1, -21, 37, 0.72], [2, 20, 33, 0.66], [0, 0, 52, 1]]) { shape(c, new Path2D(`M${x - 2.6 * s} 0L${x - 1.4 * s} ${-h}H${x + 1.4 * s}L${x + 2.6 * s} 0Z`), '#fbfaf5', 1.3); group(c, x, -h, t * (0.7 + i * 0.09) + i + whirl(poke, 26), s, () => { for (let k = 0; k < 3; k++) { c.rotate(TAU / 3); shape(c, 'M-1.8 0C-3.6-8-1.4-17 0-26C2-16 2-7 1.8 0Z', '#ffffff', 1.3); } }); dot(c, x, -h, 2 * s, '#dfe3e0', 0.7); }
}

function skyline(c, t, { v = 'glass', poke = 0 } = {}) {
  ground(c, 36); const tall = { glass: 46, gulf: 66, harbour: 50 }[v] || 46, tone = ['#8fb0bd', '#a9c3c9', '#7d9dae', '#bcced0'];
  for (const [i, [x, w, h]] of [[-31, 11, 24], [-20, 10, 36], [16, 11, 31], [27, 9, 21], [6, 11, 40]].entries()) { shape(c, new Path2D(`M${x} 0V${-h}H${x + w}V0Z`), tone[i % 4], 0.8); c.fillStyle = '#ffe9a6'; for (let r = 0; r < h / 6 - 1; r++) for (let k = 0; k < 3; k++) { const n = (i * 31 + r * 17 + k * 7) % 11, lit = poke > 0 ? ((r + Math.floor(t * 9)) % 3 ? 1 : 0.2) : sin(t * 0.25 + n) > 0.55 ? 0.9 : 0; if (lit) { const a = c.globalAlpha; c.globalAlpha = a * lit; c.fillRect(x + 1.8 + k * (w - 3) / 3, -h + 3 + r * 6, 1.7, 2.6); c.globalAlpha = a; } } }
  shape(c, new Path2D(v === 'gulf' ? `M-9 0L-7.6-26L-5.6-27L-4.6-45L-3.2-46L-2.4 ${-tall}L-1.6-46L-0.4-45L0.8-27L2.6-26L4 0Z` : `M-9 0V${-tall + 6}L3 ${-tall}V0Z`), '#6f93a6', 0.9); if (v !== 'gulf') line(c, `M-5 0V${-tall + 7}M-1 0V${-tall + 5}`, 0.7, '#a9c8d2'); if (poke > 0) sparks(c, t, poke, -2, -tall - 8, 18, ['#ffd35c', '#fff4cf']);
}

function tower(c, t, { v = 'lattice', poke = 0 } = {}) {
  ground(c, 18); if (v === 'lattice' || v === 'red') { const f = v === 'red' ? '#cf6247' : '#8d7663'; shape(c, 'M-17 0C-9-14-4-30-2-62H2C4-30 9-14 17 0H10C7-9-7-9-10 0Z', f, 0.8); c.strokeStyle = '#f2e6cf'; c.lineWidth = 0.8; c.stroke(P('M-9-15L6-24M9-15L-6-24M-5-29L4-37M5-29L-4-37M-3-43L2-50M3-43L-2-50')); shape(c, 'M-11-14H11V-17H-11ZM-6-27H6V-29.6H-6Z', f, 0.7); line(c, 'M0-62V-70', 1.6); }
  else { shape(c, 'M-4 0C-2-14-1.6-30-1.4-48H1.4C1.6-30 2 -14 4 0Z', '#d9dcd8', 0.8); if (v === 'ball') dot(c, 0, -48, 6.6, '#b9c8cc', 0.9); else shape(c, 'M-8-47Q-6-52 0-53Q6-52 8-47Q4-43 0-43Q-4-43-8-47Z', '#b9c8cc', 0.9); line(c, 'M0-53V-70', 1.6); }
  const on = sin(t * 1.7) > 0.5; dot(c, 0, -70, on || poke > 0 ? 1.7 : 1, on || poke > 0 ? '#e2523f' : '#9d5a4c'); if (poke > 0) { const a = c.globalAlpha; for (let i = 0; i < 14; i++) { c.globalAlpha = a * poke * (sin(t * 14 + i * 2.3) > 0 ? 1 : 0.1); const u = i / 14; dot(c, sin(i * 5) * (13 - 12 * u), -4 - u * 58, 1.3, '#fff0a8'); } c.globalAlpha = a; }
}

function bridge(c, t, { v = 'white', poke = 0 } = {}) {
  const f = v === 'red' ? '#c4553f' : '#e9e6dc'; shape(c, 'M-46 1C-30-3 30-3 46 1Q0 6-46 1Z', '#86c0ce', 0);
  c.strokeStyle = v === 'red' ? '#a94835' : '#8d9a9c'; c.lineWidth = 0.7; c.beginPath(); for (const x of [-18, 18]) for (let k = 1; k < 6; k++) for (const q of [-1, 1]) { c.moveTo(x, -38 + k * 2.4); c.lineTo(x + q * k * 4.2 * (x * q > 0 ? 1.1 : 0.72), -10); } c.stroke();
  for (const x of [-18, 18]) shape(c, new Path2D(`M${x - 2.6} 1L${x - 1} -40H${x + 1}L${x + 2.6} 1Z`), f, 0.8); shape(c, 'M-45-10.6H45V-7.6H-45Z', f, 0.8);
  for (const [i, col] of ['#d2604a', '#4f7f94', '#e0b04a'].entries()) { const u = ((t * 0.05 + i / 3 + whirl(poke, 7) * 0.12) % 1); c.fillStyle = col; c.fillRect(-43 + u * 82, -13, 4.6, 2.4); }
}

function train(c, t, { v = 'white', poke = 0 } = {}) {
  shape(c, 'M-44-9H44V-6H-44Z', '#cfc8b8', 0.8); for (const x of [-34, -12, 10, 32]) shape(c, new Path2D(`M${x} -6H${x + 4}V0H${x}Z`), '#b9b1a0', 0.7);
  c.save(); c.beginPath(); c.rect(-44, -30, 88, 21.4); c.clip(); const u = (t * 0.045 + 0.35 + (poke > 0 ? (1 - poke) * 2 : 0)) % 1, x = -110 + u * 220; group(c, x, 0, 0, 1, () => { const f = v === 'green' ? '#5f9b86' : v === 'red' ? '#c4553f' : '#f8f7f1'; for (const k of [-50, -25]) shape(c, new Path2D(`M${k} -10V-21H${k + 24}V-10Z`), f, 0.8); shape(c, 'M0-10V-21H14C24-20 33-14 36-10Z', f, 0.9); line(c, 'M-50-12.6H31', 1.6, v === 'white' ? '#4b7fa3' : '#f3ead4'); c.fillStyle = '#4d6673'; for (let k = -47; k < 12; k += 6) c.fillRect(k, -18.6, 3.8, 3); c.fill(P('M17-19Q24-18 27-15H17Z')); }); c.restore();
}

function wheel(c, t, { poke = 0 } = {}) {
  ground(c, 24); line(c, 'M-14 0L0-32L14 0', 2.4, '#8d9a9c'); const a = t * 0.12 + whirl(poke, 7); c.strokeStyle = '#7f979f'; c.lineWidth = 1.7; c.beginPath(); c.arc(0, -32, 26, 0, TAU); c.stroke(); c.lineWidth = 0.6; c.beginPath(); for (let i = 0; i < 12; i++) { c.moveTo(0, -32); c.lineTo(cos(a + i * TAU / 12) * 26, -32 + sin(a + i * TAU / 12) * 26); } c.stroke(); for (let i = 0; i < 12; i++) dot(c, cos(a + i * TAU / 12) * 28, -32 + sin(a + i * TAU / 12) * 28, 2.3, i % 2 ? '#f6f4ec' : '#d2604a', 0.6); dot(c, 0, -32, 2.6, '#f6f4ec', 0.8);
}

function opera(c, t, { poke = 0 } = {}) {
  shape(c, 'M-40 0V-6H40V0Z', '#c9a583', 0.8); for (const [i, [x, s]] of [[22, 0.62], [8, 0.82], [-9, 1], [-26, 0.7]].entries()) group(c, x, -6, -Math.max(0, sin((1 - poke) * 12 - i)) * bell(poke) * 0.2, s, () => { shape(c, 'M-10 0C-10-16-2-28 14-34C13-20 9-8 6 0Z', '#fbf8ef', 0.9); shape(c, 'M6 0C9-8 13-20 14-34C18-22 16-8 13 0Z', '#d9d3c4', 0.8); });
}

function cablecar(c, t, { poke = 0 } = {}) {
  mountains(c, t, {}); line(c, 'M-44-14L2-56', 1); const u = 0.5 + 0.5 * sin(t * 0.16 + (poke > 0 ? (1 - poke) * TAU : 0)); group(c, -44 + 46 * u, -14 - 42 * u, sin(t * 1.4) * 0.06 + sin(t * 9) * 0.2 * bell(poke), 1, () => { line(c, 'M0 0V4', 1.2); shape(c, 'M-5 4H5Q6 4 6 6V11Q6 13 4 13H-4Q-6 13-6 11V6Q-6 4-5 4Z', '#c4553f', 0.9); c.fillStyle = '#e4f1f2'; c.fillRect(-4, 6, 3.4, 3.4); c.fillRect(0.6, 6, 3.4, 3.4); });
}

function dish(c, t, { poke = 0 } = {}) {
  ground(c, 32); for (const [x, s, k] of [[-22, 0.62, 1], [22, 0.62, 2], [0, 1, 0]]) group(c, x, 0, 0, s, () => { shape(c, 'M-9 0L-3-20H3L9 0Z', '#d9dcd8', 0.9); group(c, 0, -24, sin(t * 0.13 + k * 0.2) * 0.4 - 0.5 + whirl(poke, 7), 1, () => { shape(c, 'M-20-6Q0 16 20-6Q0-1-20-6Z', '#fbf8ef', 1); line(c, 'M-10-4L0-18L10-4', 0.9); dot(c, 0, -18, 1.8, '#d2604a'); }); });
}

function rocket(c, t, { poke = 0 } = {}) {
  ground(c, 24); shape(c, 'M-16 0V-52H-11V0Z', '#a8a59c', 0.8); line(c, 'M-16-8L-11-16M-16-20L-11-28M-16-32L-11-40M-11-44H-5M-11-26H-5', 0.8); const u = 1 - poke, up = poke > 0 ? (u < 0.75 ? 120 * Math.max(0, u - 0.12) ** 2 : 0) : 0, a = c.globalAlpha; if (poke > 0 && u >= 0.75) c.globalAlpha = a * (u - 0.75) * 4; else if (poke > 0) c.globalAlpha = a * (1 - clamp01((u - 0.5) * 4.4));
  group(c, 2, -up, 0, 1, () => { if (up > 0.2) shape(c, `M-4 0Q0 ${20 + sin(t * 30) * 6} 4 0Z`, '#f3a13c', 0); shape(c, 'M-5-4L-10 0V-12L-5-20ZM5-4L10 0V-12L5-20Z', '#c4553f', 0.8); shape(c, 'M-5.4 0V-34Q-5-46 0-53Q5-46 5.4-34V0Z', '#f8f7f1', 0.9); line(c, 'M-5-30H5', 1.6, '#4b7fa3'); dot(c, 0, -38, 2, '#7fa9b8', 0.8); }); c.globalAlpha = a; if (poke > 0 && u < 0.8) for (let i = 0; i < 8; i++) { c.globalAlpha = a * (0.8 - u) * 0.7; dot(c, (i - 3.5) * (4 + u * 12), -2 - (i % 3) * 3, 4 + u * 6, '#eee9dc'); } c.globalAlpha = a;
}

function solar(c, t, { poke = 0 } = {}) {
  ground(c, 38); const tilt = sin(t * 0.2) * 1.4 + bell(poke) * 7; dot(c, 27, -41 - bell(poke) * 5, 6.5 + bell(poke) * 2, '#ecb24a'); for (const [x, y, s] of [[-13, -8, 0.8], [19, -8, 0.8], [-24, 0, 1], [6, 0, 1]]) group(c, x, y, 0, s, () => { line(c, 'M8-8V0', 1.8, '#8d9a9c'); const d = new Path2D(`M-6 -4L2 ${-18 - tilt * 0.4}H25L17 -4Z`); shape(c, d, '#41698a', 0.9); line(c, new Path2D(`M1.7-4L9.7 ${-18 - tilt * 0.4}M9.4-4L17.4 ${-18 - tilt * 0.4}M-2.4-10.6H21`), 0.7, '#a9c8d8'); });
}

function sheep(c, t, { poke = 0 } = {}) {
  shape(c, 'M-42 2Q-30-15-8-10Q10-24 28-10Q38-8 44 2Z', '#93ad68', 1.3); line(c, 'M-30-4l2-4 2 4M12-10l2-4 2 4M30-2l2-4 2 4', 0.9, '#5c7a42');
  for (const [i, [x, y, s]] of [[-22, -5, 0.8], [22, -7, 0.74], [1, 1, 1]].entries()) { const hop = poke > 0 ? Math.max(0, sin((1 - poke) * 16 - i * 1.3)) * 15 * Math.min(1, poke * 2) : 0, graze = Math.max(0, sin(t * 0.6 + i * 2)) * 5 * (poke > 0 ? 0 : 1); group(c, x, y - hop, 0, [i === 1 ? -s : s, s], () => {
    line(c, 'M-7-6V0M-3-6V0M4-6V0M8-6V0', 2.2); const d = 'M-12-7Q-17-11-13-16Q-13-22-7-21Q-3-26 2-22Q8-25 11-20Q17-18 14-12Q15-6 9-6Q4-3 0-6Q-6-3-12-7Z'; shape(c, d, '#fbf7ea', 1.3); group(c, 14, -14 + graze, graze * 0.06, 1, () => { shape(c, 'M-5-5Q2-9 6-3Q9 3 5 5Q-2 5-5-5Z', '#4a4147', 1.1); shape(c, 'M-4-5Q-10-6-10-2Q-6 0-3-2Z', '#4a4147', 0.9); dot(c, 2, -1.6, 1.5, '#fff'); dot(c, 2.5, -1.5, 0.8, INK); }); }); }
}


function panda(c, t, { poke = 0 } = {}) {
  ground(c, 30); for (const [x, k] of [[-27, 0], [-33, 1.5], [30, 0.7]]) { const s = sin(t + k) * 2; line(c, `M${x} 0Q${x + s} -22 ${x + s * 2} -46`, 4); line(c, `M${x} 0Q${x + s} -22 ${x + s * 2} -46`, 2.4, '#7fa957'); shape(c, `M${x + s * 1.6} -36Q${x + 11} -44 ${x + 16} -37Q${x + 9} -33 ${x + s * 1.6} -36ZM${x + s} -24Q${x - 11} -32 ${x - 15} -25Q${x - 8} -21 ${x + s} -24Z`, '#7fa957', 0.9); }
  const roll = poke > 0 ? (1 - poke) * TAU * 1 : 0, off = poke > 0 ? sin((1 - poke) * TAU) * 9 : 0; group(c, off, -20, roll, 1, () => { c.translate(0, 20); const chew = sin(t * 4) * 1.2;
    shape(c, 'M-19-2Q-23-25 0-26Q23-25 19-2Q0 4-19-2Z', '#fbf7ea', 1.4); shape(c, 'M-18-6Q-25 2-15 3Q-6 2-9-6ZM18-6Q25 2 15 3Q6 2 9-6Z', '#383a42', 1.2); dot(c, -11, -44, 5.4, '#383a42', 1.1); dot(c, 11, -44, 5.4, '#383a42', 1.1); shape(c, 'M-17-33Q-17-48 0-48Q17-48 17-33Q15-20 0-20Q-15-20-17-33Z', '#fbf7ea', 1.4);
    for (const q of [-1, 1]) group(c, 7 * q, -34, 0.5 * q, 1, () => { c.fillStyle = '#383a42'; c.beginPath(); c.ellipse(0, 0, 4, 5.4, 0, 0, TAU); c.fill(); dot(c, 0, -0.6, 2, '#fff'); dot(c, 0.4, -0.4, 1.1, INK); }); dot(c, 0, -28.6, 1.9, INK); line(c, 'M-3-25Q0-23 3-25', 1); blush(c, 12, -27, 2.4);
    line(c, `M2 ${-18 + chew}L19 ${-29 + chew}`, 3.8); line(c, `M2 ${-18 + chew}L19 ${-29 + chew}`, 2.2, '#9cc36c'); shape(c, `M-17-19Q-6-22 5 ${-18 + chew}Q8 ${-13 + chew} 2 ${-11 + chew}Q-10-10-17-19Z`, '#383a42', 1.2); });
}

function balloon(c, t, { poke = 0 } = {}) {
  shape(c, 'M-40 0Q-38-15-33-22L-28 0ZM-22 0Q-18-22-12-31L-3 0ZM16 0Q22-17 26-24L36 0Z', '#d3a679', 1.2); shape(c, 'M-37-14L-33-24L-28-14ZM-20-20L-12-34L-5-20ZM20-14L26-26L31-14Z', '#a9744e', 1.1); ground(c, 34);
  for (const [i, [x, y, s, a, b]] of [[-19, -56, 0.5, '#e0a93f', '#fbf0d8'], [11, -36, 1, '#c94f3a', '#fbf0d8']].entries()) { const up = sin(t * 0.7 + i * 2) * 3 + bell(poke) * (20 + i * 9); group(c, x + sin(t * 0.4 + i) * 4, y - up, sin(t * 0.5 + i) * 0.05, s, () => {
    const d = 'M0 6Q-8 0-15-12Q-22-34 0-36Q22-34 15-12Q8 0 0 6Z'; shape(c, d, a, 0); within(c, d, () => { c.fillStyle = b; c.fill(P('M-4 8Q-13-14-7-38H-15Q-24-14-9 8ZM4 8Q13-14 7-38H15Q24-14 9 8Z')); }); shape(c, d, '', 1.4); line(c, 'M-4 4L-3.4 13M4 4L3.4 13', 0.9); if (poke > 0) shape(c, `M-3 11Q0 ${1 - sin(t * 20) * 3} 3 11Z`, '#ffb03c', 0.7); shape(c, 'M-4.6 13H4.6L4 20H-4Z', '#a4713f', 1.1);
    if (i && poke > 0) { eye(c, -5, -20, 3.4, t, { iris: '#fff' }); eye(c, 5, -20, 3.4, t, { iris: '#fff' }); line(c, 'M-3-12Q0-9 3-12', 1.2); } }); }
}

export const LANDMARKS = { windmill, lighthouse, mountains, pines, castle, pagoda, fuji, pyramids, camels, temple, volcano, elephant, kangaroo, savanna, steps, clocktower, turbine, skyline, tower, bridge, train, wheel, opera, cablecar, dish, rocket, solar, reindeer, sheep, llama, panda, balloon };

/** A compass rose for open water; `spin` is the needle's angle. */
export function rose(c, t, spin = 0) {
  c.globalAlpha *= 0.9; for (const r of [40, 37]) { c.beginPath(); c.arc(0, 0, r, 0, TAU); c.strokeStyle = '#2f5a6b'; c.lineWidth = r === 40 ? 1.3 : 0.7; c.stroke(); }
  c.beginPath(); for (let i = 0; i < 72; i++) { const a = i * TAU / 72; c.moveTo(cos(a) * 37, sin(a) * 37); c.lineTo(cos(a) * (i % 6 ? 35.4 : 33), sin(a) * (i % 6 ? 35.4 : 33)); } c.lineWidth = 0.7; c.stroke();
  for (const [n, len, w, off, a1, a2] of [[8, 25, 3.6, TAU / 16, '#d9c79c', '#8aa9ab'], [4, 33, 6, TAU / 8, '#f7ead0', '#5d8794'], [4, 47, 8, 0, '#fbf1da', '#b8493a']]) for (let i = 0; i < n; i++) { c.save(); c.rotate(off + i * TAU / n); for (const s of [-1, 1]) { c.beginPath(); c.moveTo(0, -len); c.lineTo(s * w, -w); c.lineTo(0, 0); c.closePath(); c.fillStyle = s < 0 ? a1 : a2; c.fill(); c.strokeStyle = INK; c.lineWidth = 0.8; c.stroke(); } c.restore(); }
  c.save(); c.rotate(spin + sin(t * 0.9) * 0.05); shape(c, 'M0-29L3 0L0 7L-3 0Z', '#e0a93f', 0.9); c.restore(); dot(c, 0, 0, 3.4, '#f7ead0', 1);
  c.fillStyle = INK; c.font = '600 11px Fraunces, Georgia, serif'; c.textAlign = 'center'; c.fillText('N', 0, -50);
}

export function gull(c, t) { const f = sin(t * 7) * 6 * (sin(t * 0.9) > -0.2 ? 1 : 0.15); for (const [lw, ink] of [[3.4, INK], [2, '#fffdf6']]) { c.strokeStyle = ink; c.lineWidth = lw; c.beginPath(); c.moveTo(-11, -f); c.quadraticCurveTo(-5, -5 - f * 0.3, 0, 0); c.quadraticCurveTo(5, -5 - f * 0.3, 11, -f); c.stroke(); } }
