/* More of the living atlas's animals, so that each country can have several of
 * its own: the same small, big-headed style and the same frame as
 * atlas-animals.js. A `v` recolours one drawing for a cousin elsewhere. */
import { INK, shape, line, dot, group, limb, bell, peep, ground, sparks } from './atlas-art.js';
import { NIGHT, oval, twin, face, beast, bird, roundEars, pointEars, sideEars, love } from './atlas-animals.js';

const { sin, cos, abs, max, min, PI } = Math, TAU = PI * 2;
const CREAM = '#fbf1de';
/** Little puffs of dust, or of breath. */
const puffs = (c, t, poke, x, y, fill = '#dcc59a') => { if (poke <= 0) return; const a = c.globalAlpha; for (let i = 0; i < 5; i++) { const u = (t * 1.1 + i / 5) % 1; c.globalAlpha = a * peep(poke) * (1 - u) * 0.6; dot(c, x + (i - 2) * u * 7, y - u * 9, 2 + u * 3.4, fill); } c.globalAlpha = a; };
/** Something small held up or tossed after a press. */
const treat = (c, poke, x, y, draw) => { if (poke > 0) group(c, x, y - 4 * peep(poke), 0, peep(poke), draw); };

/* ---- Woods, fields and hedges -------------------------------------------- */

function wolf(c, t, { v = 'grey', walk, poke = 0 } = {}) {
  const [coat, shade] = { grey: ['#98a0a8', '#727a84'], dingo: ['#dba863', '#b58144'], jackal: ['#c9a873', '#8c7355'], dog: ['#4b4a52', '#33323a'] }[v], howl = bell(poke);
  beast(c, t, { coat, shade, leg: 10, lw: 5.4, bw: 16, bh: 9.4, hx: 12, hy: -26 - howl * 3, hr: 10, hw: 11.4, gait: 10, turn: -howl * 0.6, tail: () => shape(c, 'M2-2C-6-2-16 2-18 11C-10 12-3 8 3 4Z', coat, 1.2), over: (_, y) => oval(c, 8, y + 2, 6.4, 6.4, CREAM), ears: () => pointEars(c, coat, shade, 11), head: () => shape(c, 'M-10 1Q-5 1-2 5Q3 1 11 0Q9 10 2 10Q-8 10-10 1Z', CREAM, 0), look: { noseY: 4.6 } }, { walk, poke: 0 });
  if (howl > 0) { const a = c.globalAlpha; c.strokeStyle = '#7b8794'; c.lineWidth = 1.3; for (let i = 0; i < 3; i++) { const u = (t * 0.9 + i / 3) % 1; c.globalAlpha = a * howl * (1 - u); c.beginPath(); c.arc(22, -36, 4 + u * 15, -1.3, 0.1); c.stroke(); } c.globalAlpha = a; }
}

function cat(c, t, { v = 'lynx', walk, poke = 0 } = {}) {
  const [coat, shade, spot] = { lynx: ['#d3a069', '#a97b4b', '#7f5636'], leopard: ['#edbb5f', '#c39042', '#7a4a2c'], jaguar: ['#e0a548', '#b27a30', '#5a3524'], snow: ['#e6e4df', '#bdbbb8', '#7e7c80'], puma: ['#cf9a66', '#a87547', ''], cheetah: ['#f0c677', '#c89a4e', '#5b4030'] }[v], lynx = v === 'lynx';
  beast(c, t, { coat, shade, leg: lynx ? 9 : 8, bw: 16, bh: 9.6, hx: 12, hy: -24, hr: 10.6, hw: 11.6, gait: 9, tail: () => { if (lynx) limb(c, [[3, 0], [-3, -3], [-6, -7]], () => 4.4, NIGHT, 1.1); else limb(c, [[3, 2], [-9, 2], [-15, -6], [-12, -14]], () => (v === 'snow' ? 6 : 4), coat, 1.1); },
    over: (_, y) => { if (spot) for (const [x, q] of [[-11, -2], [-6, -5], [-7, 3], [-1, -1], [1, -6], [4, 4], [-13, 3]]) { if (lynx || v === 'cheetah') dot(c, x, y + q, 1.2, spot); else { c.strokeStyle = spot; c.lineWidth = 1.2; c.beginPath(); c.arc(x, y + q, 1.7, 0.6, 5.4); c.stroke(); } } },
    ears: () => { if (lynx) { pointEars(c, coat, CREAM, 11); twin((q) => line(c, `M${10 * q} -17L${12 * q} -23`, 1.8, NIGHT)); twin((q) => shape(c, new Path2D(`M${9 * q} 3L${15 * q} 10L${7 * q} 10Z`), CREAM, 1)); } else roundEars(c, coat, CREAM, 3.9); }, head: () => { if (spot) for (const [x, y] of [[-3, -7], [3, -7.6], [0, -5]]) dot(c, x, y, 0.9, spot); if (v === 'cheetah') twin((q) => line(c, `M${3 + 4 * q} 2L${3 + 5 * q} 7`, 1.2, NIGHT)); }, look: { muzzle: CREAM } }, { walk, poke });
  love(c, poke, 13, -38);
}

function deer(c, t, { v = 'red', walk, poke = 0 } = {}) {
  const [coat, shade, belly] = { red: ['#b9744a', '#8f5535', '#ecd2ae'], sika: ['#cb8a55', '#a06a3e', '#fbf1de'], gazelle: ['#dca468', '#b57f48', '#fffaf0'], oryx: ['#f7f1e4', '#8a6a52', '#fffaf0'], ibex: ['#a58b6f', '#7c6650', '#dccbb0'], chamois: ['#9a6f4c', '#6e4c35', '#ead6b6'], goat: ['#fbf6e8', '#cfc4b0', '#fffaf0'], kudu: ['#b48f6c', '#8b6c50', '#e6d2b4'] }[v], horned = !/red|sika/.test(v), horn = horned ? '#6b5545' : '#dcb98a', up = bell(poke) * 5;
  beast(c, t, { coat, shade, foot: '#4a352f', leg: 11, lw: 4.4, bw: 14, bh: 8.4, hx: 12, hy: -32 - up, hr: 8.6, hw: 9.2, gait: 9, tail: () => oval(c, -1, -1, 2.6, 3.6, '#fffaf0', 1), over: (_, y) => { limb(c, [[8, y + 2], [11, y - 5], [12, -30 - up]], (u) => 9 - 2.4 * u, coat, 1.2); oval(c, 6, y, 6, 6, coat); oval(c, 1, y + 5, 8, 2.8, belly); if (v === 'sika') for (const [x, q] of [[-9, -2], [-5, -4], [-6, 1], [-1, -3], [2, 0]]) dot(c, x, y + q, 1.1, CREAM); if (v === 'gazelle') line(c, `M-10 ${y + 2.4}Q0 ${y + 5} 8 ${y + 1}`, 2, '#7a4a2c'); if (v === 'kudu') for (const x of [-8, -4, 0]) line(c, `M${x} ${y - 7}V${y + 3}`, 1, CREAM); },
    ears: () => { twin((q) => { c.lineCap = 'round'; const d = { red: `M${3 * q} -7Q${10 * q} -12 ${9 * q} -23M${7.6 * q} -13L${14 * q} -17M${9.4 * q} -18L${4 * q} -22M${9 * q} -18L${14 * q} -23`, sika: `M${3 * q} -7Q${8 * q} -11 ${7 * q} -19M${6.6 * q} -13L${11 * q} -17`, gazelle: `M${2.6 * q} -7Q${6 * q} -13 ${4 * q} -20`, oryx: `M${2.4 * q} -7L${6 * q} -28`, chamois: `M${2.4 * q} -7V-15Q${3 * q} -18 ${6 * q} -16`, goat: `M${3 * q} -7Q${5 * q} -13 ${10 * q} -13`, kudu: `M${3 * q} -7Q${11 * q} -11 ${5 * q} -16Q${2 * q} -20 ${9 * q} -25`, ibex: `M${3 * q} -6Q${4 * q} -20 ${14 * q} -17Q${18 * q} -15 ${18 * q} -9` }[v]; for (const [w, f] of [[(v === 'ibex' ? 4.4 : 2.4) + 1.2, INK], [v === 'ibex' ? 4.4 : 2.4, horn]]) { c.strokeStyle = f; c.lineWidth = w; c.stroke(new Path2D(d)); } c.lineCap = 'butt'; }); sideEars(c, coat, 8); },
    head: () => { if (v === 'oryx') shape(c, 'M1-7L5-1L3 4L-1-1Z', '#6b4d3c', 0); if (v === 'goat' || v === 'ibex') shape(c, 'M1 8Q3 16 5 8Z', shade, 0.9); }, look: { muzzle: belly, gap: 5, r: 1.8, cheek: 7, mw: 5 } }, { walk, poke });
}

function boar(c, t, { v = 'boar', walk, poke = 0 } = {}) {
  const pig = v === 'pig', coat = pig ? '#f0b3a6' : '#76594a', shade = pig ? '#d18c80' : '#553f35';
  beast(c, t, { coat, shade, leg: 6, lw: 5, bw: 17, bh: 11, hx: 13, hy: -20, hr: 10, hw: 11, gait: 11, tail: () => line(c, 'M2-2Q-4-5-5 0Q-5 3-2 1', 1.8, shade), back: () => { if (!pig) shape(c, 'M-15-19L-12-28L-8-25L-5-31L-1-27L3-32L6-27L10-29L12-20Z', shade, 1); }, ears: () => pointEars(c, coat, shade, 8), look: { noseR: 0, smile: false, gap: 6 }, head: () => {} }, { walk, poke });
  const y = -20 - abs(sin((1 - poke) * 9.4)) * bell(poke) * 9; oval(c, 18, y + 4, 5, 3.9, pig ? '#dd8f86' : '#a37e6c', 1.1); twin((q) => dot(c, 18.2 + q * 1.7, y + 4, 0.9, NIGHT)); if (!pig) twin((q) => shape(c, new Path2D(`M${16.6 + q * 5} ${y + 8}Q${16.6 + q * 7.4} ${y + 6} ${16.6 + q * 6.4} ${y + 2.4}L${16.6 + q * 4} ${y + 6}Z`), CREAM, 0.8));
  puffs(c, t, poke, -14, -2);
}

function badger(c, t, { v = 'badger', walk, poke = 0 } = {}) {
  const racoon = v === 'raccoon', coat = racoon ? '#9a9ca2' : '#7f848b', mask = '#3b3b44';
  beast(c, t, { coat, shade: mask, foot: mask, leg: 5, lw: 5.6, bw: 15, bh: 9.6, hx: 12, hy: -19, hr: 9.6, hw: 11, tail: () => { if (racoon) { limb(c, [[3, 1], [-8, 0], [-15, -8], [-15, -16]], () => 7, coat, 1.2); line(c, 'M-6-3L-7 4M-12-7L-17-3M-19-12L-11-12', 2.6, mask); } else oval(c, -2, 0, 5, 3, CREAM, 1); }, ears: () => roundEars(c, racoon ? coat : mask, CREAM, 3.2, 8, -8),
    head: () => { if (racoon) { oval(c, 1, 4, 9.4, 5.4, CREAM); twin((q) => oval(c, 3 + q * 5.6, 0.4, 4.6, 3.3, mask, 0, 0.35 * q)); } else { oval(c, 0.5, 0.6, 10.2, 9, CREAM); twin((q) => shape(c, new Path2D(`M${3 + 2 * q} 7Q${3 + 3 * q} -3 ${1 + 2.4 * q} -9.4L${1 + 7 * q} -8Q${3 + 8 * q} 0 ${3 + 5 * q} 6Z`), mask, 0)); } }, look: { cheek: 0, r: 1.6, muzzle: racoon ? CREAM : '', mw: 4.6 } }, { walk, poke });
  twin((q) => { const y = -19 - abs(sin((1 - poke) * 9.4)) * bell(poke) * 9; dot(c, 15 + q * 5.6, y - 0.6, 0.8, '#fff'); });
  treat(c, poke, 27, -16, () => { if (racoon) { shape(c, 'M-3 4L-1-4H3L5 4Z', '#e7e2d6', 0.9); dot(c, 1, -5, 2.4, '#e2675d', 0.8); } else { dot(c, 0, 0, 2.6, '#c4573f', 0.8); dot(c, 4, 2, 2.6, '#c4573f', 0.8); line(c, 'M0-2Q2-7 4 0', 0.9); } });
}

function hare(c, t, { v = 'brown', walk = 0, poke = 0 } = {}) {
  const coat = v === 'arctic' ? '#fbf8f0' : '#bd946a', shade = v === 'arctic' ? '#d6d4cc' : '#936e4b', p = walk ? abs(sin(t * 6)) : 0, up = p * 8 + abs(sin((1 - poke) * 12.6)) * bell(poke) * 20, air = min(1, up / 7);
  ground(c, 11 - air * 3); c.save(); c.translate(0, -up); c.rotate(-air * 0.12); dot(c, -12, -9, 3.6, '#fffaf0', 1.1); limb(c, [[-9, -2 + air * 2], [-2, -2 + air * 2]], () => 4.4, shade, 1.1); oval(c, -2, -9, 11, 8.6, coat, 1.3); oval(c, -5, -6.4, 6.4, 5.6, coat, 1); limb(c, [[6, -6], [8, -1.8 - air]], () => 3.6, coat, 1.1);
  group(c, 7, -18, sin(t) * 0.05, 1, () => { for (const [x, r] of [[-3.4, -0.28], [2, 0.06]]) group(c, x, -6, r - air * 0.5 + sin(t * 1.4 + x) * 0.05, 1, () => { oval(c, 0, -8, 2.9, 9.6, coat, 1.2); oval(c, 0, -7.4, 1.3, 6.6, '#f0c3b0'); if (v !== 'brown') dot(c, 0, -16, 1.6, NIGHT); }); oval(c, 0, 0, 8.4, 7.6, coat, 1.3); face(c, t, { x: 2, gap: 4.6, r: 1.7, noseY: 2.8, noseR: 1.2, muzzle: CREAM, mw: 4, mh: 3, cheek: 6.6, glad: bell(poke) }); }); c.restore();
}

function hedgehog(c, t, { v = 'hedgehog', walk, poke = 0 } = {}) {
  const ball = poke > 0 ? min(1, peep(poke) * 1.4) : 0, coat = v === 'echidna' ? '#5b4438' : '#8b6a50', s = walk ? sin(t * 12) : 0; ground(c, 13); c.save(); if (ball) { c.translate(sin((1 - poke) * PI) * 14, -9); c.rotate((1 - poke) * TAU * 1.5); c.translate(0, 9); }
  for (const [x, d] of [[-6, s], [6, -s]]) oval(c, x + d * 1.6, -1.6, 3, 1.8, '#d9ae84', 1); const pts = []; for (let i = 0; i <= 26; i++) { const a = PI * 0.98 + i / 26 * PI * (1.1 + ball * 0.92), r = i % 2 ? 1 : 1.24; pts.push(`${i ? 'L' : 'M'}${-2 + cos(a) * 12.6 * r} ${-9 + sin(a) * 9.6 * r}`); }
  if (ball < 0.6) { shape(c, 'M-11-3Q0-1 8-3Q18-3 18-6Q12-14 4-14L-10-10Z', '#eed0a6', 1.2); } shape(c, new Path2D(pts.join('') + (ball > 0.6 ? 'Z' : 'Q4-6-13-6Z')), coat, 1.1); for (let i = 0; i < 6; i++) line(c, `M${-10 + i * 3} ${-9 - (i % 2) * 4}l-1.4-2.6`, 1, v === 'echidna' ? '#e9d3a4' : '#5f4536');
  if (ball < 0.6) { dot(c, 18.4, -6, 1.8, NIGHT); dot(c, 11, -8.6, 1.5, NIGHT); dot(c, 11.5, -9.1, 0.5, '#fff'); oval(c, 9.6, -5.4, 1.8, 1.1, '#f0a090'); if (v === 'echidna') limb(c, [[15, -6], [22, -4.4]], () => 2.4, '#7a5a48', 0.9); } c.restore();
}

function squirrel(c, t, { v = 'red', walk, poke = 0 } = {}) {
  const [coat, shade] = { red: ['#c76a3b', '#9b4d2a'], grey: ['#a3a3a3', '#7c7c80'], chipmunk: ['#c08850', '#6b4630'], marmot: ['#a8845e', '#7d5f42'], meerkat: ['#dcb98a', '#a98458'] }[v], slim = v === 'meerkat' || v === 'marmot', f = sin(t * 3) * 0.08 + (poke > 0 ? sin(t * 20) * 0.14 * poke : 0);
  bird(c, t, { coat, foot: shade, leg: 2, rx: slim ? 7 : 7.6, ry: slim ? 12 : 9.6, look: null, back: () => { if (slim) line(c, 'M-4-3Q-12-1-15-5', 2.6, shade); else group(c, -5, -4, f, 1, () => shape(c, 'M0 2C-13 4-17-7-13-16C-11-24-2-27 1-21C3-16-3-15-4-11C-5-7-1-6 2-4Z', shade, 1.2)); }, belly: () => { oval(c, 2, slim ? -10 : -8, 4.6, slim ? 8.6 : 6.6, CREAM); if (v === 'chipmunk') line(c, 'M-5-14Q-7-8-5-3', 1.6, shade); },
    front: () => { const y = slim ? -26 : -21; twin((q) => (slim ? dot(c, 2 + 5.4 * q, y - 4.4, 2.2, shade, 0.9) : shape(c, new Path2D(`M${2 + 6 * q} ${y - 3}L${2 + 6.6 * q} ${y - 12}L${2 + 2 * q} ${y - 6}Z`), coat, 1))); oval(c, 2, y, 7.6, 6.8, coat, 1.2); if (v === 'meerkat') twin((q) => oval(c, 3.6 + 3.4 * q, y - 0.4, 2.6, 2.2, '#5a4436')); face(c, t, { x: 3.4, y: y - 0.6, gap: 3.8, r: 1.6, noseY: 2.8, noseR: 1, muzzle: CREAM, mw: 3.6, mh: 2.6, cheek: 5.8, glad: bell(poke) }); for (const x of [2, 7]) limb(c, [[x - 1, -13], [x + 3, -11 + (poke > 0 ? sin(t * 22) * 1 : 0)]], () => 2.6, coat, 0.9); if (!slim) { dot(c, 8.4, -12, 2.6, '#b98048', 0.9); shape(c, 'M5.6-13Q8.4-17 11.2-13Z', '#7a4f2f', 0.8); } } }, { walk, poke });
}

function beaver(c, t, { v = 'beaver', walk, poke = 0 } = {}) {
  const otter = v === 'otter', platypus = v === 'platypus', coat = otter ? '#8d6b54' : platypus ? '#7a5c4a' : '#98643e', shade = '#65452f', slap = poke > 0 ? abs(sin(t * 12)) * bell(poke) : 0;
  beast(c, t, { coat, shade, leg: 4.6, lw: 5, bw: otter ? 17 : 15, bh: otter ? 7.4 : 9.6, hx: 13, hy: otter ? -18 : -18, hr: 8.8, hw: 9.8, tail: () => group(c, 0, 4, -slap * 0.7, 1, () => { if (otter) limb(c, [[3, 0], [-9, 2], [-18, 0]], (u) => 6 - 4 * u, coat, 1.1); else { oval(c, -9, 1, 10, 4.6, shade, 1.2); if (!platypus) line(c, 'M-16-1L-4 4M-12-3L-2 2M-16 3L-5-3', 0.8, '#8b6448'); } }), ears: () => roundEars(c, coat, shade, 2.6, 7, -7), look: { muzzle: platypus ? '' : '#e3c39c', gap: 5, r: 1.7, noseR: platypus ? 0 : 1.8, smile: !platypus, mw: 5.4, cheek: 7.4 }, head: () => { if (platypus) oval(c, 7, 5, 8, 3.4, '#4f525c', 1.1); } }, { walk, poke: 0 });
  if (v === 'beaver') shape(c, 'M12.4-9.6H16.6V-6.4H12.4Z', '#fffaf0', 0.8); if (poke > 0) { if (otter) treat(c, poke, 14, -33, () => { shape(c, 'M-6 0Q0-5 6 0L10-3V3L6 0Q0 5-6 0Z', '#8fb9c9', 0.9); dot(c, -3, -0.6, 0.8, NIGHT); }); puffs(c, t, poke, -20, -2, '#a9d6dd'); }
}

/* ---- Farm and steppe ----------------------------------------------------- */

function horse(c, t, { v = 'bay', walk, poke = 0 } = {}) {
  const [coat, shade, mane] = { bay: ['#a9683f', '#7e4a2c', '#4a2f26'], white: ['#faf6ea', '#d2cdbf', '#dcd3bd'], pony: ['#d9a868', '#ab7c42', '#fbf1de'], zebra: ['#fdf9ee', '#d3cfc4', '#3a3a42'], donkey: ['#9c9691', '#746e6b', '#4c4745'], wild: ['#d3a56d', '#9f7443', '#5b4030'] }[v], donkey = v === 'donkey', rear = bell(poke) * 0.34;
  c.save(); if (rear) { c.translate(-10, 0); c.rotate(-rear); c.translate(10, 0); }
  beast(c, t, { coat, shade, foot: '#4a352f', leg: 11, lw: 5, bw: 15, bh: 9, hx: 14, hy: -32, hr: 8.8, hw: 9.8, gait: 9, tail: () => (donkey || v === 'zebra' ? (line(c, 'M2 0Q-5 3-5 10', 1.7, shade), dot(c, -5, 11, 2, mane)) : shape(c, 'M3-3Q-10-4-10 11Q-4 9-1 4Z', mane, 1.1)),
    over: (_, y) => { limb(c, [[8, y + 1], [12, y - 6], [14, -31]], (u) => 11 - 3 * u, coat, 1.2); oval(c, 6, y, 7, 7, coat); shape(c, new Path2D(`M4 ${y - 8}Q5 -33 11 -40L14 -37Q8 -31 9 ${y - 6}Z`), mane, 1); if (v === 'zebra') { for (const x of [-11, -7, -3, 1]) line(c, `M${x} ${y - 8}Q${x + 2} ${y} ${x - 1} ${y + 7}`, 1.8, mane); line(c, `M8 ${y - 5}L14 ${y - 7}M9 ${y - 9}L15 ${y - 11}`, 1.7, mane); } },
    ears: () => { twin((q) => (donkey ? group(c, 4.4 * q, -7, 0.2 * q, 1, () => { oval(c, 0, -7, 2.8, 8.6, coat, 1.1); oval(c, 0, -6, 1.2, 5.6, '#f0d3cd'); }) : shape(c, new Path2D(`M${3 * q} -6L${5 * q} -15L${7.6 * q} -5Z`), coat, 1))); shape(c, 'M-3-9Q1-14 5-8Q3-2 0-3Q-2-5-3-9Z', mane, 0.9); }, head: () => { if (v === 'zebra') twin((q) => line(c, `M${9 * q} -2L${5.6 * q} -1M${9 * q} 2L${6 * q} 2`, 1.4, mane)); }, look: { muzzle: v === 'zebra' ? '#6d6a70' : donkey ? CREAM : shade, gap: 5, r: 1.8, cheek: 7.4, mw: 5.8 } }, { walk, poke: 0 }); c.restore(); puffs(c, t, poke, -12, -2);
}

function ox(c, t, { v = 'bull', walk, poke = 0 } = {}) {
  const [coat, shade, horn] = { bull: ['#4a4347', '#322d31', '#f3e4c4'], dairy: ['#fdf9ee', '#cfc8b8', '#e9d6b0'], yak: ['#574139', '#3c2c27', '#e0cda6'], buffalo: ['#6e7078', '#4d4f57', '#b9b2a4'], zebu: ['#efe3cb', '#c5b594', '#8a7a62'], alpine: ['#c3a184', '#98775c', '#f3e4c4'] }[v];
  beast(c, t, { coat, shade, foot: '#3c2f2b', leg: v === 'yak' ? 6 : 8, lw: 6.4, bw: 18, bh: 11.6, hx: 14, hy: -25, hr: 10.2, gait: 5.5, tail: () => { line(c, 'M2 0Q-6 2-6 11', 1.8, shade); dot(c, -6, 12, 2.2, shade); }, back: () => { if (v === 'zebu') oval(c, 6, -29, 5.6, 6, coat, 1.2); }, over: (_, y) => { if (v === 'dairy') { oval(c, -7, y - 3, 5.6, 4.6, NIGHT); oval(c, 3, y + 3, 4.4, 3.8, NIGHT); } if (v === 'yak') { const h = []; for (let i = 0; i < 9; i++) h.push(`L${-17 + i * 4} ${y + (i % 2 ? 9 : 14)}`); shape(c, new Path2D(`M-17 ${y}${h.join('')}L17 ${y}Z`), coat, 0.9); } if (v === 'alpine') { line(c, `M9 ${y - 4}Q12 ${y + 3} 17 ${y + 2}`, 2, '#c4573f'); } },
    ears: () => { twin((q) => group(c, 7 * q, -6, 0, [q, 1], () => shape(c, v === 'buffalo' ? 'M-3-2C6-6 14 0 15-9C19 4 6 6-2 3Z' : 'M0-2C6 0 10-3 10-11C14-3 9 5 0 3Z', horn, 1.1))); sideEars(c, coat, 9); }, head: () => { if (v === 'yak') for (const x of [-5, -1, 3, 7]) dot(c, x, -8, 4, shade); if (v === 'dairy') oval(c, -6, -2, 4, 5, NIGHT); }, look: { muzzle: v === 'bull' ? '#8d7f80' : '#f0c7a8', mw: 7, mh: 5, noseY: 5 } }, { walk, poke });
  if (v === 'alpine' || v === 'dairy') { const y = -10; group(c, 17, y, poke > 0 ? sin(t * 18) * 0.5 : sin(t * 2) * 0.05, 1, () => shape(c, 'M-3 0Q-3-5 0-5Q3-5 3 0Z', '#e0b250', 0.9)); }
  if (v === 'bull') treat(c, poke, 28, -20, () => { for (let i = 0; i < 5; i++) dot(c, cos(i / 5 * TAU) * 3, sin(i / 5 * TAU) * 3, 2.2, '#e2675d', 0.7); dot(c, 0, 0, 1.8, '#f7c65a'); });
}

/* ---- Warm countries ------------------------------------------------------ */

function monkey(c, t, { v = 'snow', walk, poke = 0 } = {}) {
  const [coat, skin] = { snow: ['#b9a690', '#e58f80'], langur: ['#d9d3c6', '#4b4650'], capuchin: ['#6b4c3a', '#f3dcbb'], barbary: ['#b18f5d', '#e8bfa0'], lemur: ['#aaa6a3', '#fdf9ee'], orangutan: ['#c9622f', '#a98a78'], gorilla: ['#54535c', '#3c3b43'], gibbon: ['#e3c98f', '#4b4650'] }[v], ape = /orang|goril/.test(v), up = bell(poke), s = walk ? sin(t * 8) : 0;
  bird(c, t, { coat, foot: skin, leg: 3, rx: ape ? 11.6 : 8.4, ry: ape ? 11 : 9, look: null, back: () => { if (!ape && v !== 'barbary' && v !== 'snow' && v !== 'gibbon') limb(c, [[-4, -3], [-14, -4], [-17, -14], [-12, -20 + sin(t * 2) * 2]], () => (v === 'lemur' ? 4 : 2.6), coat, 1); if (v === 'lemur') line(c, 'M-8-6V0M-13-7L-10-2M-19-10L-13-10M-19-15L-13-14', 2, NIGHT); }, belly: () => { oval(c, 1.4, -8, ape ? 7.4 : 5.4, ape ? 7.6 : 6, v === 'gorilla' ? '#6d6c76' : CREAM); }, front: () => {
    const y = ape ? -25 : -22; for (const q of [-1, 1]) limb(c, [[q * (ape ? 9.4 : 6.6) + 1, -15], [q * (ape ? 14 : 11) + 1, -9 - up * 12 + s * q], [q * (ape ? 13 : 9) + 1, -3 - up * (v === 'gorilla' ? 9 + abs(sin(t * 16 + q)) * 4 : 27)]], () => (ape ? 5 : 3.4), coat, 1.1);
    twin((q) => dot(c, 1 + 8.6 * q, y + 0.4, 3, skin, 1)); oval(c, 1, y, ape ? 10 : 8.8, ape ? 9.4 : 8.4, coat, 1.3); oval(c, 2.4, y + 1.6, ape ? 7.4 : 6.6, ape ? 6 : 5.6, skin); if (v === 'orangutan') twin((q) => oval(c, 2.4 + 7 * q, y + 1, 2.6, 4.6, '#b39482', 0.8)); face(c, t, { x: 2.6, y: y + 0.2, gap: 3.6, r: 1.7, noseY: 3, noseR: 0.8, cheek: 0, muzzle: v === 'gorilla' || v === 'langur' || v === 'gibbon' ? '#6b6670' : '', mw: 4, mh: 2.8, glad: up }); } }, { walk, poke: 0 });
  if (v === 'snow' && poke > 0) puffs(c, t, poke, 2, -32, '#ffffff'); else if (!ape) treat(c, poke, 2, -52, () => shape(c, 'M-7-3Q0 6 8-3Q5 8-2 7Q-7 4-7-3Z', '#f5cf52', 1)); else love(c, poke, 2, -42);
}

function redpanda(c, t, { walk, poke = 0 } = {}) {
  beast(c, t, { coat: '#c9633a', shade: '#4b332d', foot: '#3c2a26', leg: 6, lw: 5.6, bw: 14, bh: 9, hx: 11, hy: -22, hr: 9.8, hw: 11.4, tail: () => { limb(c, [[3, 1], [-10, 1], [-18, -7], [-19, -17]], () => 8, '#c9633a', 1.2); line(c, 'M-7-4L-8 5M-13-6L-15 3M-23-9L-14-10', 2.4, '#f2c08a'); }, ears: () => { pointEars(c, '#fffaf0', '#c9633a', 10); }, head: () => twin((q) => { oval(c, 3 + 7.4 * q, 3, 3.4, 3.6, '#fffaf0'); oval(c, 3 + 5.6 * q, -4.6, 2, 1.4, '#fffaf0'); }), look: { muzzle: '#fffaf0', mw: 5, cheek: 0 } }, { walk, poke });
  if (poke > 0) twin((q) => group(c, 12 + 10 * q, -20 - 6 * peep(poke), 0.4 * q, peep(poke), () => limb(c, [[0, 4], [q * 2, -6]], () => 5, '#4b332d', 1.1)));
}

function rhino(c, t, { v = 'rhino', walk, poke = 0 } = {}) {
  const hippo = v === 'hippo', coat = hippo ? '#a68a97' : '#a5a5a3', shade = hippo ? '#83687a' : '#7d7d7c', wide = hippo ? peep(poke) : 0;
  beast(c, t, { coat, shade, leg: 6.4, lw: 8, bw: 19, bh: 12.4, hx: 15, hy: -22, hr: 10, hw: 11.6, gait: 5, tail: () => line(c, 'M2 0Q-4 2-4 8', 1.8, shade), over: (_, y) => { if (!hippo) line(c, `M8 ${y - 9}Q12 ${y} 8 ${y + 9}M-8 ${y - 9}Q-5 ${y} -8 ${y + 9}`, 1.1, shade); }, ears: () => roundEars(c, coat, '#e3b7b0', hippo ? 2.6 : 3.4, 7, -9), look: { noseR: 0, smile: false, gap: 5.6, y: -2 }, head: () => {} }, { walk, poke: 0 });
  if (hippo) { if (wide > 0) { oval(c, 22, -12, 9, 5 + wide * 6, '#8f3f4a', 1.1); for (const x of [17, 26]) shape(c, new Path2D(`M${x - 1.6} ${-10 + wide * 6}V${-15 + wide * 4}H${x + 1.6}V${-10 + wide * 6}Z`), '#fffaf0', 0.7); } oval(c, 22, -17 - wide * 7, 9.4, 5.6, coat, 1.2); twin((q) => dot(c, 22 + q * 3.4, -19.4 - wide * 7, 1.2, '#5a4552')); } else { oval(c, 23, -17, 7, 5.6, coat, 1.2); shape(c, 'M23-21Q28-28 30-35Q33-26 29-19Z', '#efe6d2', 1.1); shape(c, 'M17-26Q20-30 21-34Q24-28 22-24Z', '#efe6d2', 1); dot(c, 26, -16, 1, shade); treat(c, poke, 31, -38, () => { shape(c, 'M0 4Q-7-1-5-6Q0-7 0-1Q1-7 6-6Q7-1 0 4Z', '#f0a03c', 0.8); }); }
}

function croc(c, t, { v = 'croc', walk, poke = 0 } = {}) {
  const [coat, shade] = { croc: ['#7f9a5d', '#5c7343'], komodo: ['#8c8468', '#655e49'], iguana: ['#6fb06a', '#478248'] }[v], s = walk ? sin(t * 7) : 0, snap = poke > 0 ? abs(sin(t * 11)) * bell(poke) : 0; ground(c, 25);
  for (const [x, d] of [[-9, s], [9, -s]]) limb(c, [[x, -5], [x + 4 + d * 2, -1.6]], () => 4.4, shade, 1.1); limb(c, [[14, -7], [0, -7.4], [-12, -6], [-24, -4 + sin(t * 2) * 1.4], [-34, -6 + sin(t * 2 + 1) * 2.4]], (u) => 11 - 9 * u, coat, 1.3); for (let i = 0; i < 7; i++) shape(c, new Path2D(`M${9 - i * 5} ${-12 + i * 0.7}l-2-3.4l-2 3.8Z`), v === 'iguana' ? '#f0a03c' : shade, 0.6); for (const [x, d] of [[-14, -s], [5, s]]) limb(c, [[x, -5], [x + 4 + d * 2, -1.6]], () => 4.6, coat, 1.1);
  group(c, 14, -8, 0.14 * snap, 1, () => shape(c, 'M-2 2L20 2Q22 5 18 5.6L-1 6Z', shade, 1.1)); if (v === 'croc') for (const x of [20, 25, 30]) shape(c, new Path2D(`M${x} -6l1.6 3l1.6-3Z`), '#fffaf0', 0.5); group(c, 14, -8, -0.5 * snap, 1, () => { shape(c, 'M-4 2Q-4-7 5-7Q9-3 18-2Q22-1 20 2Z', coat, 1.2); dot(c, 3, -6.6, 3.2, coat, 1.1); dot(c, 3.8, -6.8, 1.7, NIGHT); dot(c, 4.3, -7.4, 0.6, '#fff'); dot(c, 17.6, -1.4, 0.8, shade); oval(c, 6, -1, 2, 1.2, '#f08f86'); }); if (v === 'komodo' && poke > 0) line(c, 'M34-5L41-5M41-5L44-7M41-5L44-3', 1.3, '#e2675d');
}

function tortoise(c, t, { v = 'tortoise', walk, poke = 0 } = {}) {
  const arma = v === 'armadillo', s = walk ? sin(t * 4) : 0, hide = arma ? 0 : bell(poke), roll = arma && poke > 0 ? (1 - poke) * TAU * 2 : 0, skin = arma ? '#cfa58e' : '#a3b06e'; ground(c, 15); if (roll) { group(c, sin((1 - poke) * PI) * 16, -9, roll, 1, () => { dot(c, 0, 0, 9, '#b98f76', 1.3); line(c, 'M-8-3Q0-6 8-3M-9 1Q0-2 9 1M-7 5Q0 3 7 5', 1.1, '#8d6852'); }); return; }
  for (const [x, d] of [[-8, s], [8, -s]]) limb(c, [[x, -5], [x + d * 2, -1.6]], () => 5 * (1 - hide * 0.5), skin, 1.1); if (arma) limb(c, [[-12, -5], [-22, -2]], (u) => 4 - 3 * u, skin, 1); group(c, 13 - hide * 9, -11 + hide * 3, sin(t) * 0.05, 1 - hide * 0.3, () => { if (arma) { twin((q) => oval(c, 1 + 3 * q, -6, 1.8, 4, skin, 0.9)); limb(c, [[2, 1], [11, 4]], (u) => 6 - 4 * u, skin, 1); } oval(c, 2, 0, 6.6, 5.8, skin, 1.2); face(c, t, { x: 3.6, y: -0.6, gap: 3, r: 1.5, noseR: 0, noseY: 1.4, cheek: 4.4, smile: !arma }); });
  shape(c, 'M-15-4Q-14-20 0-20Q14-20 15-4Q0-1-15-4Z', arma ? '#b98f76' : '#9a7a4c', 1.3); if (arma) line(c, 'M-7-18Q-10-10-7-3M-2-19.6Q-4-10-2-2.6M4-19Q3-10 4-2.6', 1.1, '#8d6852'); else line(c, 'M-6-19L-4-12L4-12L6-19M-4-12L-9-4M4-12L9-4M-14-9L-5.6-10M14-9L5.6-10', 1.1, '#6f5633');
}

function wombat(c, t, { v = 'wombat', walk, poke = 0 } = {}) {
  const devil = v === 'devil', coat = devil ? '#3f3a40' : '#94796a'; beast(c, t, { coat, shade: devil ? '#2b272c' : '#72594c', leg: 5, lw: 6.6, bw: 16, bh: 11, hx: 11, hy: -20, hr: 10.6, hw: 12.4, gait: 7, tail: () => { if (devil) limb(c, [[3, 1], [-10, 0]], () => 4, coat, 1); }, over: (_, y) => { if (devil) shape(c, new Path2D(`M2 ${y + 1}Q8 ${y + 6} 13 ${y + 1}L12 ${y + 5}Q7 ${y + 9} 3 ${y + 5}Z`), '#fffaf0', 0); }, ears: () => (devil ? roundEars(c, coat, '#e58f80', 4) : pointEars(c, coat, '#d9b7a8', 7)), look: { muzzle: devil ? '#6b5d62' : '#b59a8a', noseR: 2.6, mw: 6.4, r: devil ? 1.7 : 1.9 } }, { walk, poke }); if (devil) twin((q) => { const y = -20.6 - abs(sin((1 - poke) * 9.4)) * bell(poke) * 9; dot(c, 14 + q * 5.4, y, 0.9, '#fff'); });
  love(c, poke, 12, -34);
}

function sloth(c, t, { walk, poke = 0 } = {}) {
  const wave = poke > 0 ? sin(t * 3) * 0.35 : 0; bird(c, t, { coat: '#b39b7a', foot: '#8a7355', leg: 2, rx: 11, ry: 10, sway: 0.05, look: null, belly: () => oval(c, 1.6, -8, 7, 7, '#d9c6a4'), front: () => { limb(c, [[-8, -13], [-14, -7], [-11, -2]], () => 5, '#b39b7a', 1.1); group(c, 9, -14, poke > 0 ? -1.9 * peep(poke) + wave : 0, 1, () => { limb(c, [[0, 0], [5, 6], [3, 12]], () => 5, '#b39b7a', 1.1); line(c, 'M1 13V17M3 13.6V17.6M5 13V17', 1.2, '#efe6d2'); }); oval(c, 1, -23, 10, 8.8, '#b39b7a', 1.3); oval(c, 2, -22, 7.6, 6.4, '#f3e3c3'); twin((q) => oval(c, 3 + 4.6 * q, -22, 3.6, 2, '#7d6347', 0, 0.5 * q)); face(c, t, { x: 3, y: -22.6, gap: 4.2, r: 1.5, noseY: 2.8, noseR: 1.5, cheek: 0, glad: walk ? 0 : 1 }); } }, { walk, poke: 0 });
}

/* ---- Shore ---------------------------------------------------------------- */

function seal(c, t, { v = 'grey', walk, poke = 0 } = {}) {
  const [coat, shade, belly] = { grey: ['#a7b0b8', '#7f8a94', '#d9dee0'], pup: ['#fdfaf2', '#d8d6ce', '#fffdf8'], walrus: ['#b07d64', '#8b5d49', '#cfa28b'], lion: ['#8b6a55', '#664a3b', '#b3927b'] }[v], s = walk ? abs(sin(t * 5)) * 2 : 0, clap = poke > 0 ? sin(t * 16) * bell(poke) : 0; ground(c, 20);
  group(c, -17, -4, sin(t * 2) * 0.12, 1, () => shape(c, 'M4-2Q-6-8-11-6Q-7-2-11 3Q-5 5 4 2Z', shade, 1.1)); c.save(); c.translate(0, -s * 0.6); shape(c, 'M-19-3Q-12-13 0-15Q3-27 12-28Q22-26 20-14Q18-2 8-1Q-10 1-19-3Z', coat, 1.3); shape(c, 'M4-3Q8-14 18-15Q17-4 9-2Z', belly, 0); for (const q of [0, 1]) group(c, 4 + q * 9, -6, 0.5 - q * 0.9 - clap * (q ? 0.5 : -0.5), 1, () => oval(c, 0, 5, 3, 6.4, shade, 1.1));
  if (v === 'walrus') { for (const x of [13, 18]) shape(c, new Path2D(`M${x} -16L${x + 0.6} -5L${x + 2.6} -16Z`), '#fffaf0', 0.9); } face(c, t, { x: 13, y: -21, gap: 4.6, r: 2, noseY: 3, noseR: 1.6, muzzle: belly, mw: v === 'walrus' ? 6.4 : 4.8, mh: 3.4, cheek: 6.4, glad: bell(poke) }); if (v !== 'walrus') line(c, 'M9-16.6L5-15.6M18-16.6L23-15.6', 0.7); c.restore();
  if (poke > 0) { const u = (1 - poke) * 3 % 1; dot(c, 14, -33 - sin(u * PI) * 15, 4.6, '#e2675d', 1.1); c.save(); c.beginPath(); c.arc(14, -33 - sin(u * PI) * 15, 4.6, -0.6, 1.2); c.strokeStyle = '#fbe08a'; c.lineWidth = 1.8; c.stroke(); c.restore(); }
}

/* ---- Birds that walk ----------------------------------------------------- */

function wader(c, t, { v = 'flamingo', walk, poke = 0 } = {}) {
  const [coat, wing, bill, leg, cap] = { flamingo: ['#f3a2a4', '#e27b83', '#3c3a40', '#e27b83', ''], crane: ['#fdf9ee', '#3b3d47', '#8b8a6c', '#4a4a50', '#d8453c'], heron: ['#a9b8c4', '#728494', '#e5b04a', '#a08a5a', '#3b3d47'], ibis: ['#e2574a', '#b93d36', '#4a3a36', '#c9685c', ''], crowned: ['#8f979f', '#c26a3f', '#4a4a50', '#4a4a50', '#f0c04e'] }[v], fan = bell(poke);
  bird(c, t, { coat, foot: leg, leg: 17, rx: 10.6, ry: 7.6, sway: 0.03, look: null, wing: () => { if (fan > 0) for (const q of [-1, 1]) group(c, q * 3, -10, q * (0.3 + fan * 0.6) + sin(t * 9) * 0.1, fan, () => shape(c, new Path2D(`M0 2Q${q * 6} -12 ${q * 5} -20Q${q * 15} -11 ${q * 9} 3Z`), wing, 1)); shape(c, 'M5-9Q-5-13-16-4Q-8 0 1-2Q6-4 5-9Z', wing, 1.1); },
    front: () => { const n = v === 'flamingo' ? [[8, -8], [14, -14], [7, -23], [10, -32]] : [[7, -8], [11, -17], [8, -25], [10, -32]]; limb(c, n, (u) => 5 - 1.6 * u, coat, 1.1); if (v === 'crowned') for (let i = -3; i < 4; i++) line(c, `M9-36L${9 + i * 3 - 2} ${-46 + abs(i)}`, 1.1, cap); dot(c, 11, -33, 5, coat, 1.2); if (cap && v !== 'crowned') shape(c, 'M6.6-35Q9-39.6 14-37Q12-35 6.6-35Z', cap, 0); shape(c, v === 'flamingo' ? 'M15-35Q22-35 21-26Q18-28 15-30.6Z' : v === 'ibis' ? 'M15-35Q25-33 24-24Q21-30 15-31Z' : 'M15-35L28-31.6L15-31Z', bill, 0.9); face(c, t, { x: 12, y: -33.6, gap: 2.2, r: 1.3, smile: false, noseR: 0, cheek: 3.6, glad: fan }); } }, { walk, poke: 0 });
}

function fowl(c, t, { v = 'rooster', walk, poke = 0 } = {}) {
  const [coat, wing, neck, bill, foot] = { rooster: ['#c9693a', '#8f4128', '#f0b04a', '#e9b949', '#e2a23c'], swan: ['#fffdf6', '#e6e2d6', '#fffdf6', '#ee8a3c', '#4a4a50'], black: ['#3b3b44', '#54545e', '#3b3b44', '#d8453c', '#4a4a50'], goose: ['#b7aa98', '#8d8172', '#3b3d47', '#3b3d47', '#4a4a50'], turkey: ['#7a5340', '#5a3a2e', '#7da0b4', '#e2b45c', '#c98a6a'], peacock: ['#2f7f9e', '#c9a76a', '#2f6fa0', '#8b8a7c', '#7b7468'] }[v], long = /swan|black|goose/.test(v), fan = v === 'turkey' ? 1 : v === 'peacock' ? peep(poke) : 0;
  bird(c, t, { coat, foot, leg: long ? 4 : 7, rx: 12, ry: 8.6, sway: 0.07, look: null, back: () => { if (v === 'rooster') for (const [i, f] of ['#2f6b5e', '#1f4f58', '#4a8f6c'].entries()) shape(c, new Path2D(`M-7-8Q${-14 - i * 3} ${-27 + i * 4} ${-22 - i} ${-15 + i * 5}Q-16 ${-17 + i * 4}-8-3Z`), f, 1); if (v === 'peacock' && fan < 0.05) limb(c, [[-6, -7], [-18, -4], [-32, -1]], (u) => 8 - 3 * u, '#4b9a6c', 1.1); if (fan) for (let i = 0; i <= 10; i++) group(c, -5, -8, (i - 5) * 0.27 * fan - 0.2, fan, () => { const f = v === 'peacock'; shape(c, new Path2D(`M-3 0L-4.4 ${f ? -28 : -20}Q0 ${f ? -36 : -26} 4.4 ${f ? -28 : -20}L3 0Z`), f ? '#4b9a6c' : i % 2 ? '#8b5a3c' : '#6b4232', 0.8); if (f) { dot(c, 0, -28, 3, '#e3b23c'); dot(c, 0, -28, 1.7, '#2b5fa8'); } else line(c, 'M-4-20Q0-24 4-20', 1.6, CREAM); }); if (long) shape(c, 'M-8-9L-18-12L-10-3Z', coat, 1.1); },
    wing: (_, f) => group(c, -1, -9, -abs(f) * 0.9, 1, () => shape(c, 'M6-3Q-3-7-14 1Q-6 6 2 4Q7 2 6-3Z', wing, 1.1)), front: () => { const y = long ? -28 : -21; limb(c, long ? [[8, -7], [13, -13], [7, -21], [11, y]] : [[7, -9], [10, -15], [10, y]], (u) => (long ? 5.4 - 1.4 * u : 8 - 2 * u), neck, 1.1); if (v === 'rooster') { for (const [x, q] of [[8, -5.6], [11, -6.6], [14, -5]]) dot(c, x, y + q, 2.3, '#d8453c', 0.8); } if (v === 'peacock') for (const i of [-1, 0, 1]) { line(c, `M10 ${y - 5}l${i * 3} -6`, 1); dot(c, 10 + i * 3, y - 11, 1.2, '#2b5fa8'); } dot(c, 11, y, 5.4, neck, 1.2); if (v === 'goose') oval(c, 10, y + 2, 2.6, 2.2, CREAM); shape(c, new Path2D(`M15.6 ${y - 2.4}L23 ${y + 1}L15.6 ${y + 2.4}Z`), bill, 0.9); if (v === 'rooster' || v === 'turkey') oval(c, 15, y + 5.4, 1.8, 3, '#d8453c', 0.8); face(c, t, { x: 12, y: y - 0.8, gap: 2.4, r: 1.4, smile: false, noseR: 0, cheek: 3.8, glad: bell(poke) }); } }, { walk, poke: v === 'peacock' ? 0 : poke });
  if (v === 'rooster' && poke > 0) sparks(c, t, poke, 24, -26, 14, ['#f7c65a', '#f0a03c']); if (v === 'turkey') { const a = c.globalAlpha; c.globalAlpha = a; }
}

function emu(c, t, { v = 'emu', walk, poke = 0 } = {}) {
  const ostrich = v === 'ostrich', cassowary = v === 'cassowary', coat = ostrich ? '#3f3a40' : cassowary ? '#2f2d38' : '#7d6451', skin = ostrich ? '#e9b9a3' : cassowary ? '#3f8fc0' : '#8fa6b3', down = ostrich ? bell(poke) : 0;
  bird(c, t, { coat, foot: ostrich ? '#d99c86' : '#8a7a66', leg: 16, rx: 13, ry: 9.6, sway: 0.03, look: null, back: () => { if (ostrich) shape(c, 'M-9-12Q-20-15-19-7Q-22-3-14-1Q-9-4-9-12Z', '#fffaf0', 1); else shape(c, 'M-8-13Q-19-7-17 3Q-10 1-6-3Z', coat, 1); }, wing: (_, f) => { line(c, 'M-9-6l2 5M-4-4l2 5M2-6l2 5M-6-12l2 5M0-12l2 5', 1, ostrich ? '#67606a' : '#5b4638'); if (ostrich) shape(c, 'M4-7Q-4-9-10-2Q-3 1 3-1Z', '#fffaf0', 0.9); },
    front: () => group(c, 8, -10, down * 1.7, 1, () => { limb(c, [[0, 0], [3, -10], [1, -20], [3, -27]], (u) => 6 - 2 * u, skin, 1.1); dot(c, 4, -28, 5, ostrich ? skin : cassowary ? skin : '#6b5646', 1.2); if (cassowary) { shape(c, 'M1-32Q3-41 8-33Z', '#b98f5c', 1); oval(c, 4, -21, 1.6, 3, '#e2574a', 0.7); } else line(c, 'M2-33l-2-3M4-33.6v-3.6M6-33l2-3', 1); shape(c, 'M8-30L15-27L8-26Z', '#5b4f49', 0.9); face(c, t, { x: 5, y: -28.8, gap: 2.4, r: 1.6, smile: false, noseR: 0, cheek: 3.8 }); }) }, { walk, poke: ostrich ? 0 : poke });
}

function owl(c, t, { v = 'owl', walk, poke = 0 } = {}) {
  const snowy = v === 'snowy', coat = snowy ? '#fffdf6' : '#a77d55', spin = poke > 0 ? sin((1 - poke) * PI * 2) : 0; bird(c, t, { coat, foot: '#e2a23c', leg: 2, rx: 9.6, ry: 12, look: null, belly: () => { oval(c, 0.6, -8, 6, 8, snowy ? '#fffdf6' : '#ecd2a8'); line(c, 'M-3-10l1.6 2l1.6-2M1-10l1.6 2l1.6-2M-1-6l1.6 2l1.6-2', 0.9, snowy ? '#a9a7a4' : '#a77d55'); }, wing: (_, f) => twin((q) => group(c, 8.4 * q, -14, -q * (0.05 + abs(f) * 1.4), 1, () => oval(c, 0, 5.6, 3.4, 7.4, snowy ? '#ecebe4' : '#83603f', 1.1))),
    front: () => group(c, 0, -19, spin * 0.5, 1, () => { if (!snowy) twin((q) => shape(c, new Path2D(`M${4 * q} -6L${9 * q} -12L${9 * q} -3Z`), coat, 1)); oval(c, 0, 0, 9.6, 8, coat, 1.3); twin((q) => { dot(c, 1 + 4 * q, 0, 4.2, snowy ? '#fffdf6' : '#f6e3c0', 0.8); const shut = sin(t * 0.8) > 0.97; if (shut) line(c, `M${1 + 4 * q - 2.4} 0h4.8`, 1.2); else { dot(c, 1 + 4 * q, 0, 2.9, '#f0b83c'); dot(c, 1.2 + 4 * q, 0, 1.8, NIGHT); dot(c, 1.8 + 4 * q, -0.8, 0.6, '#fff'); } }); shape(c, 'M-.6 1.6L1 5.4L2.6 1.6Z', '#e2a23c', 0.8); }) }, { walk, poke });
}

function toucan(c, t, { v = 'toucan', walk, poke = 0 } = {}) {
  const [coat, chest, bill, tail] = { toucan: ['#33343e', '#fffaf0', '#f0a03c', '#33343e'], macaw: ['#d8453c', '#d8453c', '#f3e6cc', '#2b6fb0'], cockatoo: ['#fffdf4', '#fffdf4', '#5a5760', '#fffdf4'], kea: ['#7f8f4a', '#8fa058', '#6a665c', '#5e7a4a'], hornbill: ['#3c3b43', '#fffaf0', '#f2c14a', '#fffaf0'], kookaburra: ['#8a6a52', '#fdf6e6', '#55504e', '#a8653c'] }[v], big = v === 'toucan' || v === 'hornbill';
  bird(c, t, { coat, foot: '#7b8790', leg: 2.6, rx: 8, ry: 10.6, look: null, back: () => shape(c, 'M-5-7L-17 3L-12 5L-2-2Z', tail, 1.1), belly: () => { oval(c, 3, -13, 5, 6, chest); }, wing: (_, f) => group(c, -3, -13, 0.2 - abs(f) * 1.5, 1, () => { shape(c, 'M4-3Q-6-3-9 9Q0 9 4 3Z', coat, 1.1); if (v === 'macaw') { shape(c, 'M-3 2Q-7 5-9 9Q-2 9 1 5Z', '#2b6fb0', 0); line(c, 'M-4 1L2 3', 2, '#f0c04e'); } if (v === 'kookaburra') dot(c, -2, 2, 1.8, '#6fb0c8'); }),
    front: () => { if (v === 'cockatoo') for (const i of [0, 1, 2]) group(c, 0, -26, -0.5 + i * 0.36 - peep(poke) * 0.2, 1 + peep(poke) * 0.3, () => shape(c, 'M-1.8 1Q-4-9 2-12Q3-5 1.8 1Z', '#f3cf4e', 0.9)); dot(c, 2, -22, 7, coat, 1.2); if (v === 'macaw') oval(c, 4.4, -21, 3.6, 3.8, '#fffaf0'); if (v === 'toucan') oval(c, 4, -20, 4.4, 5, '#fffaf0'); group(c, 7, -22, 0, 1, () => { if (big) { shape(c, 'M0-4Q14-7 19 2Q20 5 17 5Q12 1 0 4Z', bill, 1.1); if (v === 'toucan') shape(c, 'M16-1Q20 2 17 5L14 2Z', '#33343e', 0); else shape(c, 'M-2-5Q5-10 11-5Z', bill, 1); } else shape(c, v === 'kookaburra' ? 'M0-2.6L12 1L0 3Z' : 'M0-4Q8-4 6 5Q3 2 0 3Z', bill, 1); }); face(c, t, { x: 3.4, y: -23, gap: 2.8, r: 1.6, smile: false, noseR: 0, cheek: 4.2, glad: bell(poke) }); } }, { walk, poke });
  if (v === 'kookaburra' && poke > 0) { const a = c.globalAlpha; c.strokeStyle = '#8a6a52'; c.lineWidth = 1.2; for (let i = 0; i < 3; i++) { const u = (t * 1.6 + i / 3) % 1; c.globalAlpha = a * (1 - u) * peep(poke); c.beginPath(); c.arc(20, -23, 3 + u * 11, -0.7, 0.7); c.stroke(); } c.globalAlpha = a; }
}

export const FAUNA = { wolf, cat, deer, boar, badger, hare, hedgehog, squirrel, beaver, horse, ox, monkey, redpanda, rhino, croc, tortoise, wombat, sloth, seal, wader, fowl, emu, owl, toucan };

/* ---- Birds on the wing --------------------------------------------------- */

/* [body, wing, wing tip, bill, half span, neck, flaps a second, glide 0–1] */
const PLUMAGE = {
  gull: ['#fffdf6', '#dfe3e4', '#4a4c55', '#eeb04c', 13, 0, 1.2, 0.5], stork: ['#fffdf6', '#fffdf6', '#3b3d47', '#d8553c', 17, 7, 0.7, 0.6], goose: ['#a99b88', '#8d8172', '#5f564b', '#3b3d47', 14, 6, 1.5, 0], swan: ['#fffdf6', '#f1eee4', '#f1eee4', '#ee8a3c', 17, 9, 0.9, 0], crane: ['#f3f1ea', '#e4e2da', '#3b3d47', '#8b8a6c', 17, 9, 0.8, 0.3],
  eagle: ['#7a563c', '#69482f', '#4a3325', '#eeb04c', 18, 0, 0.45, 0.85], bald: ['#5b4234', '#4c362b', '#3a2a22', '#f2c14a', 18, 0, 0.45, 0.85], condor: ['#33323a', '#33323a', '#f3efe4', '#e3c9b4', 21, 0, 0.3, 0.95], vulture: ['#8b7560', '#7a6450', '#4a3b30', '#5a5760', 19, 0, 0.35, 0.92], swallow: ['#34507a', '#2f4468', '#22324e', '#3b3d47', 9, 0, 2.6, 0.35],
  macaw: ['#d8453c', '#d8453c', '#2b6fb0', '#f3e6cc', 13, 0, 1.8, 0.1], cockatoo: ['#fffdf4', '#fffdf4', '#f3e7a6', '#5a5760', 13, 0, 1.6, 0.15], galah: ['#e78f98', '#a9a7b0', '#8b8995', '#efe6d2', 11, 0, 1.9, 0.1], flamingo: ['#f3a2a4', '#ef8f94', '#3b3a42', '#3c3a40', 15, 10, 1.1, 0], ibis: ['#e2574a', '#e2574a', '#3b3a42', '#4a3a36', 14, 6, 1.2, 0.2], puffin: ['#363b48', '#363b48', '#2a2e38', '#ee8a3c', 9, 0, 3.2, 0], hoopoe: ['#e2a36c', '#3b3a42', '#fffaf0', '#4a3a36', 11, 0, 1.4, 0.1], albatross: ['#fffdf6', '#7c7f86', '#3b3d47', '#eeb48c', 22, 0, 0.25, 0.97],
};
export const FLYERS = Object.keys(PLUMAGE);
/** One bird in the air, seen from above and flying right: a small shape with a
    wing to each side, which beat, or are held out by the birds that soar. */
export function flight(c, t, { v = 'gull' } = {}) {
  const [body, wing, tip, bill, span, neck, rate, glide] = PLUMAGE[v] || PLUMAGE.gull, soar = glide && sin(t * 0.6) > 1 - glide * 2 ? 0.1 : 1, beat = 0.8 + 0.24 * sin(t * rate * TAU) * soar, long = span * 1.12 * beat, back = 5 + (1 - beat) * 9;
  if (neck > 6 && v !== 'swan') line(c, 'M-7-.8L-18-1M-7 .8L-18 1', 1.2, bill);
  shape(c, v === 'swallow' ? 'M-5-1.6L-15-5L-10 0L-15 5L-5 1.6Z' : 'M-5-1.8L-14-3.6Q-15.4 0-14 3.6L-5 1.8Z', v === 'bald' ? '#fffaf0' : v === 'macaw' ? '#2b6fb0' : v === 'stork' || v === 'swan' ? body : tip, 0.9);
  twin((q) => { shape(c, new Path2D(`M5 ${q}Q6 ${q * long * 0.5} ${1 - back * 0.4} ${q * long}Q${-back * 0.9} ${q * long * 0.98} ${-back} ${q * long * 0.8}Q${-4 - back * 0.2} ${q * long * 0.45}-5 ${q}Z`), wing, 1); shape(c, new Path2D(`M${3.4 - back * 0.28} ${q * long * 0.7}Q${2 - back * 0.4} ${q * long * 0.9} ${1 - back * 0.4} ${q * long}Q${-back * 0.9} ${q * long * 0.98} ${-back} ${q * long * 0.8}Z`), tip, 0); });
  oval(c, 0, 0, 7.6, 3.1, body, 1); if (neck) limb(c, [[6, 0], [7 + neck, 0]], () => 2.6, v === 'goose' ? '#3b3d47' : body, 0.9);
  const x = 8 + neck; dot(c, x, 0, 2.9, v === 'bald' ? '#fffaf0' : v === 'condor' || v === 'vulture' ? '#e6b7a0' : v === 'goose' ? '#3b3d47' : body, 1); shape(c, new Path2D(`M${x + 2.2} -1.3L${x + 5.6 + (neck > 5 ? 2 : 0)} 0L${x + 2.2} 1.3Z`), bill, 0.7);
}
