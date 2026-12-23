/* The living atlas's animals: round, big-headed and small on the map. Each is
 * drawn facing right with its feet at y = 0, about 46 units tall. atlas-life.js
 * walks them about their own country; `walk` is 1 while one is under way, and
 * `poke` falls from 1 to 0 after a press, when each does its own trick. */
import { INK, shape, line, dot, group, limb, bell, peep, ground, sparks } from './atlas-art.js';

const { sin, cos, abs, PI } = Math, TAU = PI * 2;
const NIGHT = '#33272a';
const oval = (c, x, y, rx, ry, fill, lw = 0, rot = 0) => { c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, TAU); if (fill) { c.fillStyle = fill; c.fill(); } if (lw) { c.strokeStyle = INK; c.lineWidth = lw * 0.72; c.stroke(); } };
const twin = (draw) => { draw(-1); draw(1); };

/** Two bright eyes, blushing cheeks and a nose, turned a little to the right. */
function face(c, t, { x = 3, y = 0, gap = 6.2, r = 2, nose = NIGHT, noseY = 4.4, noseR = 1.7, muzzle = '', mw = 6, mh = 4.4, smile = true, glad = 0, cheek = 9.6 } = {}) {
  if (muzzle) oval(c, x + 0.8, y + noseY + 1.6, mw, mh, muzzle);
  const shut = glad > 0.15 || sin(t * 0.9) > 0.985;
  twin((q) => { const ex = x + q * gap * (q < 0 ? 0.95 : 0.85); if (shut) { c.strokeStyle = NIGHT; c.lineWidth = 1.3; c.beginPath(); c.arc(ex, y + 0.8, r, PI + 0.2, -0.2); c.stroke(); } else { dot(c, ex, y, r, NIGHT); dot(c, ex + r * 0.3, y - r * 0.38, r * 0.4, '#fff'); } });
  const a = c.globalAlpha; c.globalAlpha = a * 0.55; if (cheek) twin((q) => oval(c, x + q * cheek * 0.92, y + 4, 2.3, 1.5, '#f08f86')); c.globalAlpha = a;
  oval(c, x + 0.8, y + noseY, noseR * 1.2, noseR * 0.85, nose);
  if (smile) { c.strokeStyle = NIGHT; c.lineWidth = 0.95; c.beginPath(); c.moveTo(x - 2, y + noseY + 2.6); c.quadraticCurveTo(x - 0.4, y + noseY + 4.6, x + 0.8, y + noseY + 1.9); c.quadraticCurveTo(x + 2, y + noseY + 4.6, x + 3.6, y + noseY + 2.6); c.stroke(); }
}

/** Four stubby legs, a loaf of a body and a big head. Everything on the animal
    that makes it itself is passed in as drawing: tail, coat, ears and extras. */
function beast(c, t, { coat, shade, leg = 9, lw = 6.4, foot = shade, bw = 17, bh = 11.5, hx = 13, hy = -27, hr = 11.5, hw = hr * 1.08, tail, back, over, ears, head, look = {}, turn = 0, gait = 8 }, { walk = 0, poke = 0 }) {
  const s = walk ? sin(t * gait) : 0, hop = abs(sin((1 - poke) * 9.4)) * bell(poke) * 9, bob = walk ? abs(cos(t * gait)) * 1.3 : sin(t * 1.7) * 0.5, by = -leg - bh * 0.78;
  ground(c, bw * 1.05 - hop * 0.5); c.save(); c.translate(0, -hop);
  const pin = (x, d, fill, f) => { const lift = Math.max(0, d) * 1.6; limb(c, [[x, -leg - 3], [x + d * 1.4, -leg * 0.5], [x + d * 3.2, -1.6 - lift]], () => lw, fill, 1.2); oval(c, x + d * 3.2 + 0.8, -1.6 - lift, lw * 0.56, 1.9, f, 0); };
  pin(-bw * 0.42, -s, shade, foot); pin(bw * 0.62, s, shade, foot);
  c.save(); c.translate(0, -bob); if (tail) group(c, -bw * 0.92, by - 1, sin(t * (poke > 0 ? 16 : 2.4)) * 0.16, 1, () => tail(c)); back?.(c);
  oval(c, 0, by, bw, bh, coat, 1.3); over?.(c, by); c.restore();
  pin(-bw * 0.68, s, coat, foot); pin(bw * 0.36, -s, coat, foot); oval(c, -bw * 0.68, -leg - 1, lw * 0.52, 3.4, coat); oval(c, bw * 0.36, -leg - 1, lw * 0.52, 3.4, coat);
  group(c, hx, hy - bob * 1.5, turn + sin(t * 0.9) * 0.05 + s * 0.03, 1, () => { ears?.(c); oval(c, 0, 0, hw, hr, coat, 1.3); head?.(c); face(c, t, { glad: bell(poke), ...look }); });
  c.restore();
}
const roundEars = (c, fill, inner, r = 4.4, x = 8, y = -9) => twin((q) => { dot(c, x * q, y, r, fill, 1.2); dot(c, x * q, y + 0.6, r * 0.5, inner); });
const pointEars = (c, fill, inner, h = 12) => twin((q) => group(c, 7 * q, -7, 0.28 * q, 1, () => { shape(c, new Path2D(`M-5 1Q-3 ${-h * 0.7} 0 ${-h}Q3 ${-h * 0.7} 5 1Z`), fill, 1.2); shape(c, new Path2D(`M-2.4 0Q-1 ${-h * 0.5} 0 ${-h * 0.65}Q1 ${-h * 0.5} 2.4 0Z`), inner, 0); }));
const sideEars = (c, fill, w = 9) => twin((q) => group(c, 10 * q, -4, 0.35 * q, 1, () => oval(c, w * 0.4 * q, 0, w * 0.6, 3, fill, 1.1)));
const heart = (c, x, y, s, a) => { const g = c.globalAlpha; c.globalAlpha = g * a; group(c, x, y, 0, s, () => shape(c, 'M0 4C-7-1-5-7 0-3.4C5-7 7-1 0 4Z', '#e2675d', 0.8)); c.globalAlpha = g; };
const love = (c, poke, x, y) => { for (let i = 0; i < 3; i++) { const u = (1 - poke) * 1.5 - i * 0.2; if (poke > 0 && u > 0 && u < 1) heart(c, x + (i - 1) * 8 + sin(u * 6 + i) * 3, y - u * 20, 0.8 + 0.2 * i, 1 - u * u); } };

/* ---- Four legs ----------------------------------------------------------- */

function fox(c, t, { walk, poke = 0 } = {}) {
  beast(c, t, { coat: '#e08a4a', shade: '#b9683a', foot: '#5b4038', bw: 15, bh: 9, hx: 12, hy: -23, hr: 10.5, hw: 12.5, gait: 10,
    tail: () => { shape(c, 'M2 2C-8 5-21 0-20-13C-19-21-12-22-10-16C-9-9-5-6 3-5Z', '#e08a4a', 1.2); shape(c, 'M-20-12C-20-21-12-22-10-16C-13-17-17-15-20-12Z', '#fbf1de', 0); },
    ears: () => pointEars(c, '#e08a4a', '#5b4038'), head: () => shape(c, 'M-11 1Q-6 1-2.6 5Q3 1 11.6 0Q10 10 2 10.2Q-9 10-11 1Z', '#fbf1de', 0), look: { noseY: 4.6 } }, { walk, poke });
  sparks(c, t, poke, 2, -34, 26, ['#e8a24a', '#d8693c', '#b5a14b']);
}

function bear(c, t, { v = 'brown', walk, poke = 0 } = {}) {
  const white = v === 'polar', coat = white ? '#f6f1e4' : '#a87450', shade = white ? '#d5d2c6' : '#7f543a', up = bell(poke) * 6;
  beast(c, t, { coat, shade, leg: 8, lw: 7.6, bw: 18, bh: 13, hx: 12, hy: -28 - up, hr: 12, tail: () => dot(c, 0, 0, 3.4, coat, 1.2), ears: () => roundEars(c, coat, white ? '#e6c5bd' : '#e2b48f'), look: { muzzle: white ? '#fffdf6' : '#e6c39d' } }, { walk, poke });
  if (poke > 0) { const w = sin(t * 13) * 0.3; group(c, 15, -14 - up, 0.6 + w, 1, () => { limb(c, [[0, 0], [4, -5], [7, -11]], () => 7, coat, 1.2); dot(c, 7.6, -12, 1.6, white ? '#e6c5bd' : '#e2b48f'); }); }
}

function lion(c, t, { walk, poke = 0 } = {}) {
  const coat = '#e3b260', roar = peep(poke); beast(c, t, { coat, shade: '#bd8a44', bw: 17, bh: 10.5, hx: 12, hy: -26, hr: 10.4,
    tail: () => { line(c, 'M2 2Q-13 3-13-10', 2.4, '#bd8a44'); dot(c, -13, -12, 3.4, '#8e5534', 1); },
    ears: () => { c.beginPath(); const n = 13; for (let i = 0; i <= n * 6; i++) { const a = i / (n * 6) * TAU, r = 16 + 1.8 * abs(sin(a * n / 2)) + roar * (4 + sin(t * 30 + i) * 0.6); c[i ? 'lineTo' : 'moveTo'](cos(a) * r, sin(a) * r); } c.closePath(); c.fillStyle = '#a9633a'; c.fill(); c.strokeStyle = INK; c.lineWidth = 0.9; c.stroke(); roundEars(c, coat, '#a9633a', 3.6, 8, -9); },
    look: { muzzle: '#f7e4bd', smile: !roar } }, { walk, poke: 0 });
  if (roar > 0) { oval(c, 15.8, -17.6, 3.2 * roar, 3.8 * roar, '#7a2f35', 1); c.strokeStyle = '#a9633a'; c.lineWidth = 1.5; const a = c.globalAlpha; for (let i = 0; i < 3; i++) { const u = (t * 1.6 + i / 3) % 1; c.globalAlpha = a * roar * (1 - u); c.beginPath(); c.arc(18, -18, 16 + u * 20, -0.5, 0.6); c.stroke(); } c.globalAlpha = a; }
}

function tiger(c, t, { walk, poke = 0 } = {}) {
  const coat = '#e99b4c'; beast(c, t, { coat, shade: '#c0733a', bw: 18, bh: 10.5, hx: 13, hy: -25, hr: 11.4,
    tail: () => { limb(c, [[3, 2], [-8, 1], [-14, -7], [-11, -15]], () => 4, coat, 1.1); line(c, 'M-9-1L-7 3M-15-6L-11-6M-14-12L-9-12', 1.7, NIGHT); }, over: () => line(c, 'M-11-27Q-9-22-11-18M-5-28.4Q-3-23-5-18M1-28.4Q3-23 1-18M-15-23Q-13-20-14-16', 1.9, NIGHT),
    ears: () => roundEars(c, coat, '#fbf1de', 4), head: () => { line(c, 'M0-11V-6.6M-4-10.4L-3-7M4-10.4L3-7M-12-1L-8.6 0M-11.6 3L-8.8 3', 1.5, NIGHT); }, look: { muzzle: '#fbf1de', mw: 7 } }, { walk, poke });
  love(c, poke, 14, -40);
}

function elephant(c, t, { walk, poke = 0 } = {}) {
  const coat = '#a3adb8', shade = '#7f8a96', lift = bell(poke); beast(c, t, { coat, shade, foot: '#d8d5cc', leg: 9, lw: 8.6, bw: 19, bh: 14, hx: 14, hy: -30, hr: 12, gait: 5.5, tail: () => line(c, 'M2 0Q-7 3-6 10', 1.8, shade),
    ears: () => { const f = sin(t * 1.5) * 0.12 + lift * 0.3; group(c, -8, -1, f, 1, () => { oval(c, -7, 1, 9.4, 11, shade, 1.2); oval(c, -6.4, 1.6, 5.8, 7.4, '#e3b7b0'); }); group(c, 10, -3, -f, 1, () => oval(c, 3, 1, 5, 9, shade, 1.2)); },
    look: { noseR: 0, smile: false, gap: 6, x: 2 } }, { walk, poke: 0 });
  const sway = sin(t * 1.1) * 1.4; limb(c, [[17, -28], [23, -23], [26 + sway * 0.4 + lift * 4, -16 - lift * 13], [25 + sway + lift * 11, -8 - lift * 30], [29 + sway + lift * 4, -5 - lift * 40]], (u) => 8 - 4 * u, coat, 1.2); shape(c, 'M13-22Q16-16 21-17Q18-19 18-23Z', '#fdf6e6', 0.9);
  if (lift > 0.05) { const a = c.globalAlpha; for (let i = 0; i < 12; i++) { const u = (t * 1.1 + i / 12) % 1; c.globalAlpha = a * lift * (1 - u); dot(c, 33 - u * (4 + (i % 4) * 11), -47 - 34 * u + 60 * u * u, 1.9, '#8fcbe0', 0.4); } c.globalAlpha = a; }
}

function panda(c, t, { walk, poke = 0 } = {}) {
  const ink = '#3c3d46', roll = poke > 0 ? (1 - (poke ** 2)) * TAU : 0; c.save(); if (roll) { c.translate(sin(roll) * 9, -17); c.rotate(roll); c.translate(0, 17); }
  beast(c, t, { coat: '#fbf7ea', shade: ink, foot: ink, leg: 7, lw: 7.6, bw: 17, bh: 13, hx: 11, hy: -27, hr: 12, hw: 13.6, gait: 6, tail: () => dot(c, 1, 2, 3, '#fbf7ea', 1.1),
    over: () => shape(c, 'M2-29C9-29 13-25 14-18C14-12 11-7 7-6C2-9 0-20 2-29Z', ink, 0), ears: () => roundEars(c, ink, ink, 4.6, 9.4, -9.4), head: () => twin((q) => oval(c, 3 + q * 5.8, 0.4, 3.7, 4.6, ink, 0, 0.5 * q)), look: { r: 1.5, noseY: 5 } }, { walk, poke: 0 });
  if (!walk && !roll) { const chew = sin(t * 5) * 0.8; group(c, 19, -19 + chew, -0.5, 1, () => { line(c, 'M-7 3L10-3', 3, INK); line(c, 'M-7 3L10-3', 1.9, '#8dbb5c'); shape(c, 'M9-3Q12-11 18-10Q16-4 9-3ZM8-3Q16-2 18 3Q11 3 8-3Z', '#8dbb5c', 0.8); }); } c.restore();
  love(c, poke, 8, -42);
}

function koala(c, t, { walk, poke = 0 } = {}) {
  const coat = '#a9aeb4', shade = '#868c94'; beast(c, t, { coat, shade, leg: 6, lw: 7, bw: 14, bh: 12, hx: 8, hy: -25, hr: 12, hw: 13.4, gait: 6, over: (_, y) => oval(c, 5, y + 4, 7, 7, '#ece8de'),
    ears: () => twin((q) => { const f = sin(t * 2 + q) * 0.3 * (poke > 0 ? 1 : 0.2); group(c, 12 * q, -7, f, 1, () => { dot(c, 0, 0, 7.4, coat, 1.2); dot(c, 0.4 * q, 0.8, 4.4, '#f0d3cd'); }); }), look: { nose: '#3c3d46', noseY: 3, noseR: 0, smile: true, gap: 7 } }, { walk, poke });
  const y = -25 - abs(sin((1 - poke) * 9.4)) * bell(poke) * 9; oval(c, 11.6, y + 2.6, 3, 4.3, '#3c3d46'); oval(c, 12.6, y + 0.8, 0.8, 1.2, '#8f929c');
  if (poke > 0) group(c, 23, y + 8 + sin(t * 14), 0.2, peep(poke), () => { line(c, 'M-6 4Q0 1 5-8', 1.6, '#6d8a4e'); shape(c, 'M0 0Q8-1 11 6Q3 7 0 0ZM3-4Q12-8 16-3Q9 1 3-4ZM5-8Q8-17 14-16Q13-8 5-8Z', '#8dbb7c', 0.9); });
}

function kangaroo(c, t, { walk = 0, poke = 0 } = {}) {
  const coat = '#cf8d5a', shade = '#a86a40', pale = '#f3dcbb', p = walk ? abs(sin(t * 4.2)) : 0, up = p * 11 + abs(sin((1 - poke) * 9.4)) * bell(poke) * 20, air = Math.min(1, up / 8);
  ground(c, 16 - air * 5); c.save(); c.translate(0, -up); c.rotate(-air * 0.08);
  limb(c, [[-6, -10], [-15, -6 - air], [-23, -3 - air * 5], [-30, -5 - air * 10]], (u) => 8 - 5 * u, coat, 1.2);
  oval(c, -1, -16, 11.4, 14, coat, 1.3, 0.14); oval(c, 3.4, -14, 7, 10, pale, 0, 0.14);
  if (poke > 0) group(c, 5, -15 - 6 * peep(poke), 0, 1, () => { twin((q) => oval(c, 2.6 * q, -5.4, 1.4, 3.4, coat, 0.9, 0.2 * q)); dot(c, 0, 0, 4.6, coat, 1); twin((q) => dot(c, 0.6 + q * 1.8, -0.4, 0.8, NIGHT)); dot(c, 0.8, 1.2, 0.7, NIGHT); });
  c.beginPath(); c.arc(4, -12, 6.6, 0.1, PI - 0.1); c.closePath(); c.fillStyle = shade; c.fill(); c.strokeStyle = INK; c.lineWidth = 0.8; c.stroke();
  for (const [x, f] of [[3, shade], [-3, coat]]) { oval(c, x - 1, -6, 5.6, 5, f, 1.1); limb(c, [[x - 4, -1.8 + air * 2], [x + 3, -1.6 + air * 2], [x + 10, -1.8 + air * 5]], () => 3.8, f, 1.1); }
  for (const x of [6, 11]) limb(c, [[x - 1, -23], [x + 3, -19], [x + 5, -20 + sin(t * 3) * 0.6]], () => 3.4, shade, 1);
  group(c, 6, -36, sin(t * 0.9) * 0.06, 1, () => { twin((q) => group(c, 5 * q, -8, 0.2 * q + sin(t * 1.3 + q) * 0.06, 1, () => { oval(c, 0, -7, 3.4, 9, coat, 1.2); oval(c, 0, -6.4, 1.6, 6, '#f0c3b0'); })); oval(c, 0, 0, 10.8, 10, coat, 1.3); face(c, t, { muzzle: pale, mw: 6, glad: bell(poke) }); }); c.restore();
}

function giraffe(c, t, { walk, poke = 0 } = {}) {
  const coat = '#edbd62', spot = '#b87a3c', up = bell(poke) * 8; beast(c, t, { coat, shade: '#c99746', foot: '#8a5a34', leg: 14, lw: 5, bw: 13, bh: 8.6, hx: 14, hy: -50 - up, hr: 8.6, hw: 9.4, gait: 6, tail: () => { line(c, 'M2 0Q-5 3-5 10', 1.6, '#c99746'); dot(c, -5, 11, 1.7, '#8a5a34'); },
    over: () => { limb(c, [[8, -20], [11, -31], [13, -46 - up]], (u) => 11 - 4.4 * u, coat, 1.3); limb(c, [[6, -20], [10.4, -30], [12, -38]], (u) => 9.4 - 3.4 * u, coat, 0); for (const [x, y, r] of [[-7, -23, 2.6], [-1, -25, 2.4], [-3, -18.6, 2.2], [5, -21, 2.4], [9, -29, 2.2], [12.4, -35 - up * 0.4, 1.8]]) dot(c, x, y, r, spot); },
    ears: () => { twin((q) => { line(c, `M${3 * q} -7L${3.6 * q} -13`, 2, '#c99746'); dot(c, 3.6 * q, -13.6, 1.9, '#8a5a34', 0.8); }); twin((q) => oval(c, 9.6 * q, -4, 4, 2.2, coat, 1, -0.4 * q)); }, look: { muzzle: '#f9e6bd', gap: 5, cheek: 7.4, r: 1.8, mw: 5.4 } }, { walk, poke: 0 });
  love(c, poke, 16, -62);
}

function camel(c, t, { walk, poke = 0 } = {}) {
  const coat = '#d9a767', shade = '#b0814a'; beast(c, t, { coat, shade, leg: 12, lw: 5.2, bw: 16, bh: 9.4, hx: 19, hy: -35, hr: 8.8, hw: 9.8, gait: 5.5, tail: () => line(c, 'M2 0Q-5 3-4 9', 1.7, shade),
    back: () => shape(c, 'M-12-24Q-9-41-1-41Q7-41 9-24Z', coat, 1.3), over: () => { limb(c, [[10, -20], [17, -21], [19, -31]], (u) => 9 - 3 * u, coat, 1.3); oval(c, 7, -20, 7, 6.6, coat); shape(c, 'M-11-28Q-1-32 8-28L10-19Q-1-16-13-19Z', '#c4573f', 1); line(c, 'M-12-22Q-1-19 9.6-22', 1.2, '#f2cf78'); },
    ears: () => { twin((q) => oval(c, 6.6 * q, -7.6, 2.2, 3.2, coat, 1)); oval(c, 0, -8, 4, 2.6, shade); }, look: { muzzle: '#f0d3a3', gap: 5, cheek: 7.6, r: 1.8, mw: 5.6 } }, { walk, poke }); love(c, poke, 20, -48);
}

function llama(c, t, { walk, poke = 0 } = {}) {
  const coat = '#f6ecd6', shade = '#d5c2a0'; beast(c, t, { coat, shade, leg: 9, lw: 5.4, bw: 14, bh: 10, hx: 12, hy: -39, hr: 9, hw: 9.6, tail: () => dot(c, 0, -1, 4, coat, 1.2),
    over: () => { limb(c, [[7, -18], [10, -27], [12, -36]], (u) => 13 - 3 * u, coat, 1.3); oval(c, 4, -17, 8, 7, coat); shape(c, 'M-10-26Q-2-29 5-26L6-15Q-3-12-12-16Z', '#d0603f', 1); line(c, 'M-11-21L-7-18L-3-21L1-18L5.6-21', 1.3, '#f6cf6a'); },
    ears: () => twin((q) => group(c, 4.8 * q, -7, 0.14 * q, 1, () => oval(c, 0, -5, 2.4, 6, coat, 1.1))), head: () => { for (const [x, y] of [[-5, -7], [0, -8.4], [5, -7]]) dot(c, x, y, 3.8, coat); twin((q) => dot(c, 10 * q, 4 + sin(t * 3), 1.9, q > 0 ? '#4f9a94' : '#e2675d', 0.6)); }, look: { muzzle: '#fffaf0', gap: 5, cheek: 7.4, r: 1.8, mw: 5.4 } }, { walk, poke });
  if (poke > 0.55) { const u = (1 - poke) / 0.45; dot(c, 25 + u * 22, -34 - u * 10 + u * u * 26, 2, '#a9d6dd', 0.8); }
}

function reindeer(c, t, { v = 'reindeer', walk, poke = 0 } = {}) {
  const moose = v === 'moose', coat = moose ? '#8a614a' : '#b58561', shade = moose ? '#674536' : '#8d6346', horn = '#e2c493';
  beast(c, t, { coat, shade, foot: '#4a352f', leg: moose ? 12 : 10.5, lw: 5, bw: moose ? 17 : 15, bh: moose ? 11 : 9.4, hx: 13, hy: moose ? -33 : -30, hr: 9.8, hw: 10.4, tail: () => oval(c, -1, -2, 3.2, 4, moose ? shade : '#fbf1de', 1), over: (_, y) => { if (!moose) oval(c, 8, y - 1, 6, 7, '#f0e0c6'); },
    ears: () => { if (moose) twin((q) => group(c, 5 * q, -8, 0, [q, 1], () => shape(c, 'M0 0C2-5 4-6 6-8C5-13 6-17 8-19C9-15 10-14 12-14C13-17 15-19 17-19C17-15 17-13 18-11C20-12 22-12 23-11C21-4 11 1 0 0Z', horn, 1.1))); else twin((q) => { c.strokeStyle = horn; c.lineWidth = 2.1; c.lineCap = 'round'; c.stroke(new Path2D(`M${4 * q} -8Q${11 * q} -13 ${9 * q} -24M${8.6 * q} -14L${14 * q} -18M${10 * q} -19L${5 * q} -23`)); c.lineCap = 'butt'; }); sideEars(c, coat); },
    look: { muzzle: moose ? '#b58b6c' : '#e6cba9', mw: moose ? 8 : 6, mh: moose ? 6 : 4.4, gap: 5.6, nose: poke > 0 && !moose ? '#e2402f' : NIGHT, noseR: moose ? 2.2 : 1.8 + bell(poke) * 1.4 } }, { walk, poke });
  if (moose && poke > 0) for (const q of [-1, 1]) group(c, 13 + 15 * q, -52 - 4 * peep(poke) - abs(sin(t * 8 + q)) * 2, 0, peep(poke), () => { oval(c, 0, 0, 4, 3.4, '#6aa3c4', 0.9); dot(c, 1.6, -1, 0.7, NIGHT); shape(c, 'M4-1L7 0L4 1Z', '#eeb04c', 0.6); });
}

function sheep(c, t, { walk, poke = 0 } = {}) {
  const wool = '#fdf8ea', dark = '#5a4f55', puff = 1 + bell(poke) * 0.35; beast(c, t, { coat: wool, shade: dark, foot: dark, leg: 7, lw: 4, bw: 13, bh: 10, hx: 13, hy: -22, hr: 8.4, hw: 8.8,
    back: () => group(c, 0, -15, 0, puff, () => { const n = 10; for (let i = 0; i < n; i++) dot(c, cos(i / n * TAU) * 12, sin(i / n * TAU) * 8, 5.4, wool, 1.3); oval(c, 0, 0, 14, 10, wool); }), over: () => group(c, 0, -15, 0, puff, () => { oval(c, 0, 0, 14.4, 10.6, wool); line(c, 'M-8-3q2-3 4 0M0-5q2-3 4 0M-4 3q2-3 4 0', 0.9, '#cfc4ac'); }),
    ears: () => sideEars(c, dark, 7), head: () => { oval(c, 0, 0.6, 8.8, 8.4, '#efdfc8', 1.1); for (const x of [-5, 0, 5]) dot(c, x, -7, 4, wool, 0); }, look: { gap: 5, r: 1.8, cheek: 7 } }, { walk, poke });
}

function cow(c, t, { walk, poke = 0 } = {}) {
  const coat = '#c9753f', shade = '#9d552d', flip = bell(poke); beast(c, t, { coat, shade, foot: '#6b4334', leg: 7, lw: 7.4, bw: 18, bh: 12.4, hx: 13, hy: -26, hr: 11, gait: 5.5, tail: () => { line(c, 'M2 0Q-6 3-5 12', 1.8, shade); dot(c, -5, 13, 2.4, shade); }, over: (_, y) => { for (let i = -3; i < 4; i++) line(c, `M${i * 4.6} ${y + 5}q-1.6 5 .4 8`, 1.3, shade); },
    ears: () => { twin((q) => group(c, 8 * q, -6, 0, [q, 1], () => shape(c, 'M0-2C7 0 12-3 13-12C17-3 11 5 0 3Z', '#f3e4c4', 1.1))); sideEars(c, coat, 10); }, look: { muzzle: '#f0c7a8', mw: 7, mh: 5, noseY: 5 } }, { walk, poke });
  const y = -26 - abs(sin((1 - poke) * 9.4)) * flip * 9; group(c, 13, y - 9, 0, [1, 1 - flip * 0.75], () => { for (let i = 0; i < 6; i++) { const x = -7 + i * 3.4; limb(c, [[x * 0.6, -3], [x, 4], [x + sin(t * 1.6 + i) * 0.8, 10 + (i % 2) * 2]], (u) => 5 - 3 * u, i % 2 ? coat : '#dc8a50', 0); } });
}

function bison(c, t, { walk, poke = 0 } = {}) {
  const coat = '#8f6041', mane = '#5f3d2f', shake = poke > 0 ? sin(t * 26) * 0.12 * poke : 0; beast(c, t, { coat, shade: '#6d472f', foot: '#3f2b26', leg: 7, lw: 6, bw: 18, bh: 11, hx: 14, hy: -22, hr: 11, gait: 5.5, turn: shake, tail: () => { line(c, 'M2 0Q-6 2-6 9', 1.8, mane); dot(c, -6, 10, 2, mane); },
    back: () => oval(c, 6, -24, 13, 12, mane, 1.3), over: () => { oval(c, 7, -22, 12, 12, mane); }, ears: () => { twin((q) => group(c, 9 * q, -5, 0, [q, 1], () => shape(c, 'M0 0Q6 0 5-8Q10-2 5 3Q2 5 0 3Z', '#f3e4c4', 1))); }, head: () => { for (const x of [-6, -2, 2, 6]) dot(c, x, -8 + abs(x) * 0.3, 4.4, mane); oval(c, 1, 10, 4, 4, mane); }, look: { muzzle: '#b98a66', mw: 6.6 } }, { walk, poke: 0 });
  if (poke > 0) { const a = c.globalAlpha; for (let i = 0; i < 6; i++) { const u = (t * 1.2 + i / 6) % 1; c.globalAlpha = a * peep(poke) * (1 - u) * 0.6; dot(c, -20 + i * 8 + (i - 2.5) * u * 5, -u * 9, 3 + u * 4, '#dcc59a'); } c.globalAlpha = a; }
}

function capybara(c, t, { walk, poke = 0 } = {}) {
  const coat = '#b98a5e'; beast(c, t, { coat, shade: '#93683f', leg: 6, lw: 6, bw: 17, bh: 11, hx: 13, hy: -22, hr: 9.6, hw: 11.4, gait: 6, ears: () => roundEars(c, '#93683f', '#93683f', 2.8, 7, -8), look: { muzzle: '#a37548', mw: 7.4, mh: 5.6, noseY: 3.6, glad: walk ? 0 : 1 } }, { walk, poke: 0 });
  if (poke > 0) { const u = Math.min(1, (1 - poke) * 4), y = -34 - (1 - u) * 30, off = poke < 0.2 ? (0.2 - poke) * 90 : 0; group(c, 13 + off, y + off * 0.9, off * 0.1, 1, () => { dot(c, 0, 0, 4.8, '#f0953a', 1.1); shape(c, 'M0-4Q3-9 7-7Q5-4 0-4Z', '#6f9f4e', 0.8); }); }
}

/* ---- Two legs ------------------------------------------------------------ */

function bird(c, t, { coat, belly, foot, leg = 5, rx = 10, ry = 13, y = 0, back, wing, front, look = {}, sway = 0.09 }, { walk = 0, poke = 0 }) {
  const s = walk ? sin(t * 9) : 0, hop = abs(sin((1 - poke) * 9.4)) * bell(poke) * 9; ground(c, rx * 1.1); c.save(); c.translate(0, -hop);
  for (const [x, d] of [[-3.4, s], [4, -s]]) { line(c, `M${x} ${-leg - 3}L${x + d * 2} ${-1 - Math.max(0, d) * 2.4}`, 2.2, foot); oval(c, x + d * 2 + 1.6, -1 - Math.max(0, d) * 2.4, 3.6, 1.5, foot, 0.8); }
  group(c, 0, -leg - 1, s * sway + sin(t * 1.2) * 0.02, 1, () => { back?.(c); oval(c, 0, -ry + y, rx, ry, coat, 1.3); belly?.(c); wing?.(c, poke > 0 ? sin(t * 30) * bell(poke) : 0); if (look) face(c, t, { x: 2.4, y: -ry * 1.35, gap: 4.4, r: 1.7, smile: false, noseR: 0, cheek: 6.4, ...look }); front?.(c); }); c.restore();
}
const flipper = (c, x, y, f, fill, h = 13) => twin((q) => group(c, x * q, y, (-0.12 - Math.abs(f) * 1.5) * q, 1, () => oval(c, 0.6 * q, h * 0.45, 2.8, h * 0.5, fill, 1.1)));

function puffin(c, t, { walk, poke = 0 } = {}) {
  bird(c, t, { coat: '#363b48', foot: '#ee8a3c', belly: () => { oval(c, 2, -9.6, 7.4, 8.6, '#fdf8ea'); twin((q) => oval(c, 2.4 + q * 4, -17.4, 4.4, 4.8, '#fdf8ea')); }, wing: (_, f) => flipper(c, 9.4, -16, f, '#363b48'),
    front: () => { shape(c, 'M-.4-19Q4-22 8-18Q11-15 11.6-12Q4-11-.4-14Z', '#ee8a3c', 1.1); shape(c, 'M-.4-19Q1.6-20.4 3-20L3.4-12.4Q1-12.6-.4-14Z', '#5c7c92', 0); line(c, 'M5.4-20Q6.6-16 5.8-12.2', 1, '#fbe08a'); if (poke > 0) for (const i of [0, 1]) group(c, 9 + i * 2, -11 + i, 1.2 + i * 0.4 + sin(t * 9 + i) * 0.2, peep(poke), () => shape(c, 'M0 0Q4-3 8 0L11-2.4V2.4L8 0Q4 3 0 0Z', '#b9d3dc', 0.8)); } }, { walk, poke });
}
function penguin(c, t, { walk, poke = 0 } = {}) {
  const slide = peep(poke); c.save(); if (slide) { c.translate(sin((1 - poke) * PI) * 12, -4 * slide); c.rotate(slide * 1.25); }
  bird(c, t, { coat: '#3d4350', foot: '#4a4a50', rx: 10.4, ry: 14, leg: 3, sway: 0.16, belly: () => { oval(c, 1.6, -11, 7.6, 10.6, '#fdf8ea'); c.strokeStyle = '#3d4350'; c.lineWidth = 1.7; c.beginPath(); c.arc(1.6, -8, 6.6, PI * 1.06, PI * 1.94); c.stroke(); oval(c, 2.4, -19, 6.8, 5.6, '#fdf8ea'); oval(c, 2.2, -23, 4, 3, '#3d4350'); }, wing: (_, f) => flipper(c, 10, -18, f || slide * 0.4, '#3d4350', 15), front: () => shape(c, 'M.6-18.4Q5-20 8.6-16.6Q4-15 .6-16Z', '#4a4a50', 0.8) }, { walk, poke: 0 }); c.restore();
}
function kiwi(c, t, { walk, poke = 0 } = {}) {
  const peck = !walk && poke <= 0 ? Math.max(0, sin(t * 1.3)) ** 6 * 0.5 : 0;
  bird(c, t, { coat: '#a5764f', foot: '#d9b07a', leg: 7, rx: 13, ry: 11, belly: () => line(c, 'M-8-8l2 4M-3-6l2 4M-9-14l2 4M-4-13l2 4M2-9l2 4', 1.1, '#7f5638'), look: null,
    front: () => group(c, 9, -17, peck, 1, () => { limb(c, [[3, 1], [12, 5], [22, 12]], (u) => 3 - 1.8 * u, '#f0d9b0', 1); dot(c, 0, -1, 7.4, '#a5764f', 1.2); oval(c, -4, 4, 6, 6, '#a5764f'); face(c, t, { x: 1.6, y: -1.6, gap: 3.4, r: 1.6, smile: false, noseR: 0, cheek: 5.4, glad: bell(poke) }); }) }, { walk, poke });
  if (poke > 0) group(c, -17, -5 * peep(poke), sin(t * 16) * 0.12, peep(poke), () => { oval(c, 0, 0, 5.4, 6.8, '#f4f0dd', 1.1); line(c, 'M-4-1L-1-3L1 0L4-2', 0.9); });
}
function stork(c, t, { walk, poke = 0 } = {}) {
  bird(c, t, { coat: '#fdf9ee', foot: '#d8553c', leg: 15, rx: 12, ry: 8.4, sway: 0.03, look: null, back: () => limb(c, [[6, -8], [10, -17], [9, -26]], (u) => 7 - 2 * u, '#fdf9ee', 1.2), wing: (_, f) => group(c, -2, -11, -f * 0.8, 1, () => { shape(c, 'M4-3Q-6-6-17 3Q-10 7 0 5Q6 3 4-3Z', '#fdf9ee', 1.1); shape(c, 'M-17 3Q-10 7-3 5.4L-8 1Z', '#363b48', 0); }),
    front: () => { shape(c, 'M13-29L28-24L13-25Z', '#d8553c', 1); if (poke > 0) group(c, 26, -23, sin(t * 7) * 0.2, peep(poke), () => { line(c, 'M0 0L-3 6M0 0L3 6', 1); shape(c, 'M-6 5Q0 1 6 5Q8 15 0 16Q-8 15-6 5Z', '#fbf3df', 1.1); line(c, 'M-3 8L3 14', 0.8, '#d2bf95'); }); dot(c, 9.6, -28, 6.4, '#fdf9ee', 1.2); face(c, t, { x: 10.6, y: -28.6, gap: 3, r: 1.5, smile: false, noseR: 0, cheek: 4.6 }); } }, { walk, poke });
}

export const ANIMALS = { fox, bear, lion, tiger, elephant, panda, koala, kangaroo, giraffe, camel, llama, reindeer, sheep, cow, bison, capybara, puffin, penguin, kiwi, stork };

export { NIGHT, oval, twin, face, beast, bird, roundEars, pointEars, sideEars, love };
