/* The living atlas's cultures: things people make, build, light and tell
 * stories about, each set where it belongs, and the small boats of inland
 * waters. Same frame as the other landmarks. What is sacred or belongs to a
 * living community is only ever lit, or visited by a bird; it is never made to
 * pull a face. The one creature here is a troll, and it is a story already. */
import { INK, shape, line, within, dot, group, limb, bell, peep, ground, sparks, eye } from './atlas-art.js';

const { sin, cos, abs, max, min, PI } = Math, TAU = PI * 2;
const path = (d) => new Path2D(d);
const oval = (c, x, y, rx, ry, fill, lw = 0) => { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); if (fill) { c.fillStyle = fill; c.fill(); } if (lw) { c.strokeStyle = INK; c.lineWidth = lw * 0.72; c.stroke(); } };
/** A warm light behind something, for as long as the press lasts. */
const glow = (c, x, y, r, a, tone = '255,205,96') => { if (a <= 0.01) return; const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${tone},${0.75 * a})`); g.addColorStop(1, `rgba(${tone},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
const pine = (c, x, y, s) => group(c, x, y, 0, s, () => { line(c, 'M0 0V-6', 2.4, '#7a573f'); shape(c, 'M-9-4L0-17L9-4ZM-7-12L0-25L7-12Z', '#6f9468', 1); });

/* North-west coast: a carved cedar pole, and the raven that leaves it. */
function totem(c, t, { poke = 0 } = {}) {
  ground(c, 24); pine(c, -22, 0, 1.1); pine(c, 23, 0, 0.9); const red = '#b8473a', black = '#33343c', teal = '#5f9c98', wood = '#c99a66';
  shape(c, 'M-7 0L-6-58H6L7 0Z', wood, 1.3);
  for (const [y, a] of [[-10, red], [-27, teal], [-44, red]]) { shape(c, path(`M-7.4 ${y + 9}V${y - 6}Q0 ${y - 10} 7.4 ${y - 6}V${y + 9}Z`), wood, 1); for (const q of [-1, 1]) { oval(c, 3.4 * q, y - 2.4, 2.8, 2, '#f7ecd4', 0.9); dot(c, 3.3 * q, y - 2.4, 1.2, black); line(c, path(`M${6.4 * q} ${y - 5.4}Q${3.4 * q} ${y - 7} ${0.8 * q} ${y - 5}`), 1.4, black); } shape(c, path(`M-5 ${y + 3}Q0 ${y + 0.6} 5 ${y + 3}Q0 ${y + 6.4}-5 ${y + 3}Z`), a, 0.9); }
  shape(c, 'M0-27L5-22.6L0-21Z', black, 0.8); shape(c, 'M-6-50Q-17-55-19-47Q-12-46-6-43Z', black, 1); shape(c, 'M6-50Q17-55 19-47Q12-46 6-43Z', black, 1); line(c, 'M-15-49L-8-46.6M15-49L8-46.6', 1.3, red);
  const u = poke > 0 ? 1 - poke : 0, fly = poke > 0 && poke < 0.9 ? min(1, (u - 0.1) * 1.2) : 0, a = c.globalAlpha; c.globalAlpha = a * (fly ? max(0, 1 - fly ** 3) : 1);
  group(c, fly * 40, -58 - fly * 26 - sin(fly * PI) * 8, 0, 1, () => { if (fly) { const f = sin(t * 13); shape(c, path(`M-2-4Q-9 ${-8 - f * 9}-18 ${-4 - f * 11}Q-11 ${1 - f * 2}-1-1Z`), black, 0.9); shape(c, path(`M2-4Q9 ${-8 - f * 9} 17 ${-4 - f * 11}Q11 ${1 - f * 2} 1-1Z`), black, 0.9); } shape(c, 'M-10 0Q-7-9 1-9Q4-14 8-11L14-8.6L8-7Q7 0-1 0Z', black, 1); dot(c, 6.4, -9, 1, '#f7ecd4'); }); c.globalAlpha = a;
}

function inuksuk(c, t, { poke = 0 } = {}) {
  if (poke > 0) { const a = c.globalAlpha; for (let i = 0; i < 3; i++) { c.globalAlpha = a * bell(poke) * 0.6; c.strokeStyle = ['#7fd6a8', '#8fc7e8', '#c79be0'][i]; c.lineWidth = 5; c.beginPath(); for (let x = -42; x <= 42; x += 6) c.lineTo(x, -54 - i * 6 + sin(x * 0.09 + t * 1.6 + i) * 6); c.stroke(); } c.globalAlpha = a; }
  shape(c, 'M-34 2Q-16-5 2-3Q22-6 36 2Z', '#eef2ee', 1); for (const [d, f] of [['M-14-2L-12-18L-4-19L-5-2Z', '#9c9a93'], ['M5-2L4-19L12-18L14-2Z', '#aba89f'], ['M-15-18L-13-25H14L15-18Z', '#8d8b86'], ['M-9-25V-33L9-34L10-25Z', '#b1aea4'], ['M-26-33L-23-40L25-41L27-34Z', '#9c9a93'], ['M-6-40L-5-50Q0-53 6-50L7-41Z', '#b1aea4']]) shape(c, d, f, 1.2);
}

function frontenac(c, t, { poke = 0 } = {}) {
  ground(c, 40); const brick = '#d08a63', roof = '#6fa08f'; for (const [x, w, h, r] of [[-27, 9, 24, 13], [27, 9, 24, 13], [-13, 8, 27, 11], [14, 8, 27, 11]]) { shape(c, path(`M${x - w} 0V${-h}H${x + w}V0Z`), brick, 1.1); shape(c, path(`M${x - w - 1} ${-h}L${x - w * 0.45} ${-h - r}H${x + w * 0.45}L${x + w + 1} ${-h}Z`), roof, 1.1); }
  shape(c, 'M-9 0V-44H9V0Z', '#dc9b72', 1.2); shape(c, 'M-11-44L-6-61H6L11-44Z', roof, 1.2); line(c, 'M0-61V-70', 1.3); shape(c, path(`M0-70Q6 ${-72 + sin(t * 4)} 13-69V-62Q6 ${-64 + sin(t * 4)} 0-62.6Z`), '#4f7fc0', 0.8); line(c, 'M0-66.4H13M6-70V-63', 1.1, '#fff');
  for (const x of [-31, -23, -14, -4, 4, 14, 23, 31]) for (const y of [-6, -14, -21]) { c.fillStyle = poke > 0 && sin(x * 3 + y + (1 - poke) * 20) > -0.2 ? '#fbdc7a' : '#6b4a43'; c.fillRect(x - 1.2, y - 2.4, 2.4, 3.6); }
  if (poke > 0) { const a = c.globalAlpha; for (let i = 0; i < 22; i++) { const u = (t * 0.22 + i * 0.137) % 1; c.globalAlpha = a * peep(poke) * sin(u * PI); dot(c, -38 + ((i * 31) % 78) + sin(t + i) * 4, -72 + u * 74, 1.4, '#fff', 0.3); } c.globalAlpha = a; }
}

function wharenui(c, t, { poke = 0 } = {}) {
  glow(c, 0, -14, 40, bell(poke)); ground(c, 40); const red = '#a8412f'; shape(c, 'M-30 0V-17L0-39L30-17V0Z', '#e9d8b4', 1.2); within(c, 'M-30 0V-17L0-39L30-17V0Z', () => { for (let x = -28; x <= 28; x += 8) { c.fillStyle = red; c.fillRect(x - 1.4, -40, 2.8, 40); } });
  shape(c, 'M-7 0V-15H3V0Z', poke > 0 ? '#fbd36b' : '#5d3a33', 1.1); shape(c, 'M8-5V-14H18V-5Z', poke > 0 ? '#fbd36b' : '#5d3a33', 1.1); for (const x of [-29, 29]) shape(c, path(`M${x - 3} 0V-19H${x + 3}V0Z`), red, 1.1);
  shape(c, 'M-41-12L0-44L41-12L38-7L0-36L-38-7Z', red, 1.3); for (const q of [-1, 1]) for (let i = 1; i < 6; i++) { const x = q * i * 6.6, y = -40 + i * 5.2; c.strokeStyle = '#fbf0d8'; c.lineWidth = 1.2; c.beginPath(); c.arc(x, y + 0.6, 1.9, q > 0 ? 2 : -1, q > 0 ? 6 : 4); c.stroke(); } shape(c, 'M-3-38L0-55L3-38Z', red, 1.1); dot(c, 0, -43, 2.4, '#5fa9a0', 0.8);
}

function koinobori(c, t, { poke = 0 } = {}) {
  ground(c, 14); line(c, 'M-20 0V-62', 2.6, '#8a6a4c'); dot(c, -20, -63, 2.6, '#e0b250', 0.9); const wind = 1 + bell(poke) * 2.4;
  for (const [i, [y, L, f, g]] of [[-56, 46, '#3f4a68', '#8fa3c8'], [-41, 38, '#d8553c', '#f5b3a2'], [-27, 30, '#4f94b8', '#b8dcea']].entries()) { const at = (u) => y + 5 + sin(u * 5 - t * 3.4 * (poke > 0 ? 2 : 1) + i) * (1 + u * 3) * (0.6 + 0.4 * wind) - u * bell(poke) * 7 + u * (1 - bell(poke)) * 5; const pts = [0, 0.2, 0.4, 0.6, 0.8, 1].map((u) => [-19 + u * L, at(u)]);
    limb(c, pts, (u) => 11 - 4 * u, f, 1.2); const [ex, ey] = pts[5]; shape(c, path(`M${ex - 2} ${ey - 3}L${ex + 8} ${ey - 7}L${ex + 5} ${ey}L${ex + 8} ${ey + 7}L${ex - 2} ${ey + 3}Z`), f, 1.1); for (let k = 1; k < 5; k++) { const u = k * 0.18 + 0.1; c.strokeStyle = g; c.lineWidth = 1.5; c.beginPath(); c.arc(-19 + u * L, at(u), 3.4, -1.3, 1.3); c.stroke(); } dot(c, -14, at(0.1) - 0.6, 2.9, '#fff', 0.8); dot(c, -14, at(0.1) - 0.6, 1.4, INK); }
}

function lanterns(c, t, { poke = 0 } = {}) {
  const lit = 0.35 + bell(poke) * 0.65; ground(c, 34); line(c, 'M-34 0V-46M34 0V-46', 2.6, '#7a573f'); c.strokeStyle = INK; c.lineWidth = 1; c.beginPath(); c.moveTo(-34, -46); c.quadraticCurveTo(0, -34, 34, -46); c.stroke();
  for (const [i, [x, f, r]] of [[-24, '#e2573f', 6], [-12, '#f0b23f', 7], [1, '#5fa98f', 6.4], [13, '#e07fa0', 7], [25, '#5f8fc4', 6]].entries()) { const up = poke > 0 ? max(0, (1 - poke) * 1.3 - i * 0.08) : 0, y = -39.5 + (1 - (x / 34) ** 2) * 6 - 6, fly = peep(poke) * min(30, up * 46); group(c, x, y + 6 - fly, sin(t * 1.2 + i) * 0.09, 1, () => { glow(c, 0, 8, 17, lit); if (!fly) line(c, 'M0-5V1', 1); oval(c, 0, 8, r, r * 1.05, f, 1.1); for (const q of [-0.45, 0, 0.45]) { c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 0.9; c.beginPath(); c.ellipse(0, 8, abs(q) * r, r, 0, 0, TAU); c.stroke(); } c.fillStyle = '#8a4a34'; c.fillRect(-3, 0.6, 6, 1.7); c.fillRect(-3, 13.8, 6, 1.7); line(c, 'M-1.4 15V20M1.4 15V20', 1, f); }); }
}

function diya(c, t, { poke = 0 } = {}) {
  ground(c, 34); for (let k = 0; k < 8; k++) group(c, 0, -2, 0, [1, 0.34], () => group(c, 0, 0, k / 8 * TAU, 1, () => shape(c, 'M8 0Q20-9 32 0Q20 9 8 0Z', ['#f08aa0', '#f5b13f'][k % 2], 0.9)));
  for (const [i, [x, y, s]] of [[-22, -3, 0.75], [22, -3, 0.75], [0, 1, 1.25]].entries()) { const lit = min(1, max(0, poke > 0 ? (1 - poke) * 5 - i : 1)); group(c, x, y, 0, s, () => { glow(c, 0, -15, 24, 0.4 + bell(poke) * 0.6); group(c, 5, -10, sin(t * 3 + i) * 0.08, 0.2 + lit * (0.9 + sin(t * 10 + i * 2) * 0.08), () => { shape(c, 'M-3.6 0Q-5-6 0-14Q5-6 3.6 0Z', '#f29a3c', 0.9); shape(c, 'M-1.6 0Q-2-4 0-7Q2-4 1.6 0Z', '#fff0b0', 0); }); shape(c, 'M-13-10Q0-7 13-12Q11 0 0 0Q-11 0-13-10Z', '#c0693f', 1.2); line(c, 'M-9-5Q0-2 9-6', 1.4, '#f6d27a'); }); }
  if (poke > 0) sparks(c, t, poke, 0, -34, 30, ['#f7c65a', '#f08aa0', '#fbe9a8']);
}

function maypole(c, t, { poke = 0 } = {}) {
  ground(c, 26); shape(c, 'M-34 2Q0-7 34 2Z', '#9dbb73', 0.9); line(c, 'M0 0V-60', 4.6); line(c, 'M0 0V-60', 3, '#7fa861'); shape(c, 'M-20-46H20V-42.6H-20Z', '#7fa861', 1.1); for (let y = -8; y > -58; y -= 8) line(c, path(`M-1.6 ${y}L1.6 ${y - 3}`), 1.5, '#f6d96a');
  const turn = t * 0.6 + (poke > 0 ? (1 - poke ** 2) * 14 : 0); for (const x of [-16, 16]) group(c, x, -42.6, sin(t * 1.3 + x) * 0.06, 1, () => { line(c, 'M0 0V3', 1.2); c.strokeStyle = INK; c.lineWidth = 4.6; c.beginPath(); c.ellipse(0, 11, 7, 8, 0, 0, TAU); c.stroke(); c.strokeStyle = '#7fa861'; c.lineWidth = 3.2; c.stroke(); for (let i = 0; i < 7; i++) dot(c, cos(turn + i / 7 * TAU) * 7, 11 + sin(turn + i / 7 * TAU) * 8, 1.8, ['#fff', '#f08aa0', '#f6d96a'][i % 3], 0.5); });
  for (let i = 0; i < 5; i++) dot(c, -3 + i * 1.6, -60 - (i % 2) * 2, 2, ['#fff', '#f08aa0', '#6a9fd0'][i % 3], 0.5); for (const q of [-1, 1]) shape(c, path(`M0-58Q${12 * q} ${-66 + sin(t * 3) * 2} ${17 * q} ${-57 + sin(t * 3 + 1) * 2}Q${9 * q}-56 0-55Z`), q > 0 ? '#5f8fc4' : '#f6d96a', 0.8);
}

function sauna(c, t, { poke = 0 } = {}) {
  shape(c, 'M-40 3Q-12-4 12-1L40 3Z', '#a9c98a', 0.9); shape(c, 'M10 3Q24-3 42 3Z', '#8fcbdc', 0.9); pine(c, -30, 0, 1.2); const a = c.globalAlpha; for (let i = 0; i < 6; i++) { const u = (t * (0.18 + peep(poke) * 0.2) + i / 6) % 1; c.globalAlpha = a * (1 - u) * (0.6 + peep(poke) * 0.4); dot(c, 6 + sin(u * 5 + i) * 4 + u * 9, -35 - u * 30, 3 + u * (6 + 8 * peep(poke)), '#fdfaf2', 0.5); } c.globalAlpha = a;
  shape(c, 'M4-26V-36H9V-24Z', '#8d8b86', 1); shape(c, 'M-18 0V-18H16V0Z', '#b0774b', 1.2); line(c, 'M-18-4.6H16M-18-9.2H16M-18-13.8H16', 1.1, '#85552f'); shape(c, 'M-23-16L-1-33L21-16Z', '#6d8f5c', 1.2); shape(c, 'M-3 0V-13H6V0Z', poke > 0 ? '#fbd36b' : '#7a4c2e', 1); shape(c, 'M-13-6V-12H-7V-6Z', poke > 0 ? '#fbd36b' : '#f3e2b8', 1); shape(c, 'M16 1H36V-1.6H16Z', '#c99a66', 1); if (poke > 0) { const u = 1 - poke, j = min(1, u * 2.2); if (u > 0.3) for (let i = 0; i < 6; i++) { const q = (u - 0.3) * 1.9; if (q < 1) dot(c, 37 + (i - 2.5) * 6 * q, 1 - 26 * q * (1 - q) * (1 + (i % 3) * 0.4), 1.7, '#8fcbdc', 0.5); } else group(c, 8 + j * 28, -6 - sin(j * PI) * 13, j * 3, 1, () => { dot(c, 0, -4, 3, '#f3c7a4', 0.9); shape(c, 'M-3-1H3L2 6H-2Z', '#e0785c', 0.9); }); }
}

function stave(c, t, { poke = 0 } = {}) {
  glow(c, 0, -14, 36, bell(poke)); ground(c, 28); const wood = '#8a5c3d', dark = '#5b3f33'; shape(c, 'M-24 0V-9H24V0Z', wood, 1.1); for (let x = -21; x <= 21; x += 6) shape(c, path(`M${x - 1.6} 0V-5Q${x} -8 ${x + 1.6} -5V0Z`), poke > 0 ? '#fbd36b' : '#40302b', 0);
  for (const [w, y, h, i] of [[29, -8, 9, 14], [20, -20, 10, 9], [12, -33, 9, 5]]) { shape(c, path(`M${-i} ${y}V${y - h - 4}H${i}V${y}Z`), wood, 1); shape(c, path(`M${-w} ${y}Q${-i - 2} ${y - 3} ${-i} ${y - h}H${i}Q${i + 2} ${y - 3} ${w} ${y}Z`), dark, 1.2); } shape(c, 'M-6-41L0-62L6-41Z', dark, 1.2); line(c, 'M0-62V-68M-2.4-65.6H2.4', 1.2, '#e0b250'); for (const q of [-1, 1]) for (const [x, y] of [[13, -29], [7, -42]]) line(c, path(`M${x * q} ${y}Q${(x + 6) * q} ${y - 2} ${(x + 6) * q} ${y - 7}`), 1.8, dark);
}

/* It is a boulder until it is not. */
function troll(c, t, { poke = 0 } = {}) {
  const up = peep(poke), y = -8 * up; ground(c, 34); shape(c, 'M20 1Q24-8 32-6Q38-4 39 1Z', '#aaa79c', 1); const moss = '#7f9f62';
  if (up > 0) for (const q of [-1, 1]) group(c, 25 * q, -14 + y, q * (0.3 + sin(t * 9) * 0.25 * up), up, () => { limb(c, [[0, 6], [7 * q, 0], [9 * q, -10]], () => 7, '#97958c', 1.2); for (const k of [-1, 0, 1]) dot(c, 9 * q + k * 2.6, -13, 1.9, '#97958c', 0.8); });
  shape(c, path(`M-28 1Q-34 ${-20 + y}-18 ${-32 + y}Q-4 ${-42 + y} 14 ${-34 + y}Q31 ${-24 + y} 28 1Z`), '#97958c', 1.3); shape(c, path(`M-25 ${-24 + y}Q-14 ${-40 + y} 2 ${-39 + y}Q17 ${-38 + y} 25 ${-24 + y}Q17 ${-29 + y} 12 ${-23 + y}Q6 ${-31 + y} 0 ${-25 + y}Q-6 ${-32 + y}-12 ${-24 + y}Q-18 ${-30 + y}-25 ${-24 + y}Z`), moss, 1.1); group(c, 4, -38 + y, sin(t) * 0.08, 0.5, () => pine(c, 0, 0, 1)); group(c, -7, -37 + y, sin(t + 1) * 0.08, 0.36, () => pine(c, 0, 0, 1));
  shape(c, path(`M-4 ${-17 + y}Q0 ${-21 + y} 5 ${-17 + y}Q9 ${-8 + y} 1 ${-7 + y}Q-7 ${-8 + y}-4 ${-17 + y}Z`), '#aeaba0', 1.1); if (up > 0.1) { for (const q of [-1, 1]) eye(c, 11 * q, -17 + y, 4 * up, t, { iris: '#fbe7a0' }); line(c, path(`M-10 ${-4 + y}Q0 ${2 + y} 11 ${-5 + y}`), 1.4); shape(c, path(`M-6 ${-2.6 + y}l1.5-4 2 4.4Z`), '#fff8e4', 0.8); } else line(c, 'M-14-16Q-11-14-8-16M8-16Q11-14 14-16', 1.2);
}

function hanok(c, t, { poke = 0 } = {}) {
  const lit = poke > 0 ? '#fbdf8c' : '#f7ecd2'; glow(c, 0, -10, 40, bell(poke) * 0.8); ground(c, 40); shape(c, 'M-33 0V-4H33V0Z', '#b9b3a4', 1); shape(c, 'M-28-4V-19H28V-4Z', '#f4e6c6', 1.1); for (const x of [-21, -7, 7, 21]) { shape(c, path(`M${x - 5} -4V-16H${x + 5}V-4Z`), lit, 0.9); line(c, path(`M${x} -4V-16M${x - 5} -8H${x + 5}M${x - 5} -12H${x + 5}`), 0.8, '#9a7250'); } for (const x of [-28, -14, 0, 14, 28]) line(c, path(`M${x} -4V-19`), 2.6, '#a9573f');
  shape(c, 'M-42-22Q-30-19-24-27L-18-36H18L24-27Q30-19 42-22Q36-15 28-16H-28Q-36-15-42-22Z', '#56616e', 1.3); line(c, 'M-20-34L-28-19M-12-35L-16-18M-4-35.6L-5-18M4-35.6L5-18M12-35L16-18M20-34L28-19', 1, '#7c8894'); shape(c, 'M-20-36Q0-33 20-36L21-39Q0-36-21-39Z', '#434c58', 1);
  if (poke > 0) group(c, 0, -50 - peep(poke) * 4, sin(t * 3) * 0.12, peep(poke), () => { shape(c, 'M0-9L8 0L0 11L-8 0Z', '#fdf6e6', 1.1); dot(c, 0, 0, 3.2, '#d8553c'); shape(c, 'M-3.2 0A3.2 3.2 0 0 0 3.2 0A1.6 1.6 0 0 0 0 0A1.6 1.6 0 0 1-3.2 0Z', '#4f7fc0', 0); line(c, path(`M0 11Q${sin(t * 5) * 5} 18 ${sin(t * 5 + 1) * 4} 27`), 1.4, '#d8553c'); });
}

function djenne(c, t, { poke = 0 } = {}) {
  glow(c, 0, -22, 44, bell(poke) * 0.8); ground(c, 42); const mud = '#dca569', dark = '#a8703f'; shape(c, 'M-40 0V-19H40V0Z', mud, 1.2); for (let x = -36; x <= 36; x += 8) shape(c, path(`M${x - 2} -18V-23L${x} -27L${x + 2} -23V-18Z`), mud, 0.9);
  for (const [x, h] of [[-21, 36], [21, 36], [0, 44]]) { shape(c, path(`M${x - 6.4} 0L${x - 5} ${-h}Q${x - 3} ${-h - 7} ${x} ${-h - 11}Q${x + 3} ${-h - 7} ${x + 5} ${-h}L${x + 6.4} 0Z`), '#e6b57b', 1.2); dot(c, x, -h - 12.4, 1.9, '#fbf6e8', 0.8); for (let y = -9; y > -h; y -= 8) line(c, path(`M${x - 8.4} ${y}H${x - 4.6}M${x + 4.6} ${y}H${x + 8.4}`), 1.5, '#6d4a34'); line(c, path(`M${x} -4V${-h + 4}`), 1.6, dark, 0.7); } for (const x of [-32, -10.6, 10.6, 32]) shape(c, path(`M${x - 2} 0V-8Q${x} -11 ${x + 2} -8V0Z`), poke > 0 ? '#fbd36b' : '#6d4a34', 0.6);
}

function ofrenda(c, t, { poke = 0 } = {}) {
  ground(c, 32); glow(c, 0, -20, 38, 0.2 + bell(poke) * 0.8); shape(c, 'M-30 0V-10H30V0Z', '#a74a86', 1.1); shape(c, 'M-21-10V-20H21V-10Z', '#e07a3c', 1.1); shape(c, 'M-12-20V-29H12V-20Z', '#4f94a8', 1.1); c.strokeStyle = INK; c.lineWidth = 7; c.beginPath(); c.arc(0, -29, 27, PI, 0); c.stroke(); for (let i = 0; i <= 14; i++) { const a = PI + i / 14 * PI; dot(c, cos(a) * 27, -29 + sin(a) * 27, 4.2, i % 2 ? '#f59a2f' : '#f7b944', 0.7); }
  for (const [x, y] of [[-24, -10], [24, -10], [-16, -20], [16, -20]]) { shape(c, path(`M${x - 1.6} ${y}V${y - 6}H${x + 1.6}V${y}Z`), '#fdf6e6', 0.8); group(c, x, y - 6, 0, 1 + sin(t * 11 + x) * 0.1 + bell(poke) * 0.5, () => shape(c, 'M-1.6 0Q-2-3 0-6Q2-3 1.6 0Z', '#f5b13f', 0.6)); } shape(c, 'M-7-29V-41H7V-29Z', '#c99a5a', 1); shape(c, 'M-5-31V-39H5V-31Z', '#f7ecd2', 0); dot(c, 0, -36, 2, '#b98a66'); shape(c, 'M-3.6-31Q0-35 3.6-31Z', '#b98a66', 0); for (const x of [-7, 0, 7]) dot(c, x, -12.6, 2.4, '#f7b944', 0.6);
  if (poke > 0) for (let i = 0; i < 5; i++) { const u = (1 - poke) * 1.2 - i * 0.08; if (u > 0 && u < 1) { const a = c.globalAlpha, f = abs(sin(t * 12 + i)); c.globalAlpha = a * sin(u * PI); group(c, (i - 2) * (8 + u * 11) + sin(u * 8 + i) * 4, -34 - u * 36, (i - 2) * 0.2, 1, () => { for (const q of [-1, 1]) group(c, 0, 0, 0, [q * (0.35 + 0.65 * f), 1], () => { shape(c, 'M0 0Q6-9 9-3Q8 2 0 0Q6 2 5 6Q1 6 0 0Z', '#f08a2c', 0.9); }); line(c, 'M0-3V4', 1.4); }); c.globalAlpha = a; } }
}

function ger(c, t, { poke = 0 } = {}) {
  shape(c, 'M-42 2Q0-6 42 2Z', '#a9c07a', 0.9); const a = c.globalAlpha; for (let i = 0; i < 5; i++) { const u = (t * 0.16 + i / 5) % 1; c.globalAlpha = a * (1 - u) * (0.4 + peep(poke) * 0.6); dot(c, 2 + sin(u * 5 + i) * 3 + u * 9, -39 - u * 24, 2 + u * 5, '#fdfaf2', 0.4); } c.globalAlpha = a; line(c, 'M1-32V-39', 2.6); shape(c, 'M-27 0V-17H27V0Z', '#fdf8ea', 1.3); shape(c, 'M-30-16Q-12-33-5-33H5Q12-33 30-16Z', '#f3e8cf', 1.3); shape(c, 'M-6-32H6L4-36H-4Z', '#d0603f', 1); line(c, 'M-27-12H27', 2, '#4f8fb0'); line(c, 'M-27-5H27', 1.2, '#c9b78e'); const open = peep(poke); shape(c, 'M-6 0V-15H6V0Z', open ? '#fbd36b' : '#d0603f', 1.1); if (open) shape(c, path(`M6 0V-15L${6 + 9 * open} -13V2Z`), '#d0603f', 1); else line(c, 'M0 0V-15M-6-7.6H6', 1, '#f6cf6a');
}

function baobab(c, t, { poke = 0 } = {}) {
  ground(c, 26); const sway = sin(t * 0.8) * 0.02 + sin(t * 18) * 0.04 * bell(poke); group(c, 0, 0, sway, 1, () => { for (const [x, y, w] of [[-25, -50, 6], [-12, -57, 6], [3, -60, 6], [17, -55, 6], [27, -47, 5.4]]) limb(c, [[x * 0.25, -34], [x * 0.55, -42], [x, y]], (u) => w * (1 - u * 0.7), '#b98a66', 1.1); shape(c, 'M-13 0Q-16-20-10-37Q0-42 10-37Q16-20 13 0Q0 3-13 0Z', '#b98a66', 1.3); line(c, 'M-6-4Q-8-20-4-33M3-3Q5-20 3-34M9-8Q9-20 7-30', 1.1, '#93683f'); for (const [x, y, r] of [[-27, -53, 8], [-12, -61, 8], [4, -64, 9], [19, -59, 8], [29, -50, 7]]) { oval(c, x, y, r, r * 0.55, '#7fa45c', 1.1); } });
  if (poke > 0) { const u = min(1, (1 - poke) * 1.8); group(c, 16, -48 + u * u * 47, u * 5, 1, () => oval(c, 0, 0, 3, 4.6, '#8a9a5a', 1)); }
}

function moai(c, t, { poke = 0 } = {}) {
  shape(c, 'M-42 2Q-20-7 0-5Q24-8 42 2Z', '#9dbb73', 0.9); if (poke > 0) { const u = bell(poke), a = c.globalAlpha; c.globalAlpha = a * u; dot(c, 0, -30 - u * 12, 17, '#f9c45c'); c.globalAlpha = a; } for (const [x, s] of [[-24, 0.76], [24, 0.8], [0, 1]]) group(c, x, -1, 0, s, () => { shape(c, 'M-11 0Q-13-14-9-21Q-11-36-7-46Q0-49 7-46Q11-36 9-21Q13-14 11 0Z', '#a29d92', 1.3); shape(c, 'M-9-37Q0-41 9-37L8-33Q0-36-8-33Z', '#827d74', 0); shape(c, 'M-2-34L-3.6-22Q0-19 3.6-22L2-34Z', '#b5b0a4', 0.9); line(c, 'M-4-16.6Q0-18 4-16.6M-3-14.6H3', 1.2, '#6d6961'); shape(c, 'M-7-46V-54Q0-57 7-54V-46Q0-49-7-46Z', '#b8604a', 1.1); });
}

function pueblo(c, t, { poke = 0 } = {}) {
  ground(c, 42); const adobe = ['#dba06c', '#e6b281', '#d0925d']; for (const [i, [x, y, W, h]] of [[-14, 0, 26, 12], [17, 0, 24, 11], [-18, -12, 18, 11], [4, -11, 22, 11], [24, -11, 11, 9], [-12, -23, 14, 10], [6, -22, 13, 9], [-9, -33, 9, 8]].entries()) { const w = W * 0.8; shape(c, path(`M${x - w} ${y}V${y - h + 2}Q${x - w} ${y - h} ${x - w + 2} ${y - h}H${x + w - 2}Q${x + w} ${y - h} ${x + w} ${y - h + 2}V${y}Z`), adobe[i % 3], 1.1); const lit = poke > 0 && (1 - poke) * 12 > i; for (const q of [-0.5, 0.35]) { c.fillStyle = lit ? '#fbdc7a' : q < 0 ? '#5fa9a8' : '#7a4c36'; c.fillRect(x + w * q - 1.6, y - h * 0.62, 3.2, 4); } for (const q of [-0.7, 0, 0.7]) dot(c, x + w * q, y - h + 2.4, 0.8, '#7a4c36'); }
  line(c, 'M-29 1L-24-15M-25.6 1L-20.6-15M-28-3H-24.6M-26.8-7H-23.4M-25.6-11H-22M14-10L18-25M17-10L21-25M15-14H18M16-18H19M17-22H20', 1.3, '#8a5c3d');
}

function machu(c, t, { poke = 0 } = {}) {
  shape(c, 'M-44 2L-22-24L-14-20L2-60Q6-65 11-58L22-30L30-34L44 2Z', '#7f9f72', 1.3); shape(c, 'M6-63L11-58L22-30L30-34L44 2H18Z', '#64835e', 0); for (let i = 0; i < 5; i++) { const y = -2 - i * 5, w = 34 - i * 4.6; shape(c, path(`M${-w} ${y + 2}Q-4 ${y - 2} ${w * 0.7} ${y + 1}V${y - 2}Q-4 ${y - 5} ${-w} ${y - 1}Z`), i % 2 ? '#a8c283' : '#c4baa0', 0.8); } for (const [x, y] of [[-16, -24], [-6, -26], [5, -25], [-1, -31]]) { shape(c, path(`M${x - 4} ${y}V${y - 5}L${x} ${y - 9}L${x + 4} ${y - 5}V${y}Z`), '#d6ccb2', 1); c.fillStyle = '#6d6350'; c.fillRect(x - 1, y - 4, 2, 4); }
  const a = c.globalAlpha; for (const [i, y] of [-14, -40].entries()) { c.globalAlpha = a * 0.75 * (1 - bell(poke)); const x = sin(t * 0.25 + i * 2) * 9 + (i ? 8 : -8) + bell(poke) * (i ? 30 : -30); oval(c, x, y, 17, 4, '#fdfbf4'); oval(c, x + 7, y - 3, 9, 3.6, '#fdfbf4'); } c.globalAlpha = a;
  if (poke > 0) group(c, -40 + (1 - poke) * 84, -62 - sin((1 - poke) * PI) * 8, 0, peep(poke), () => { const f = sin(t * 3) * 3; shape(c, path(`M0 0Q-9 ${-5 - f}-20 ${-2 - f}Q-10 2 0 3Q10 2 20 ${-2 - f}Q9 ${-5 - f} 0 0Z`), '#3b3a40', 0.9); dot(c, 0, -1, 1.8, '#fdf6e6', 0.6); });
}

export const CULTURE = { totem, inuksuk, frontenac, wharenui, koinobori, lanterns, diya, maypole, sauna, stave, troll, hanok, djenne, ofrenda, ger, baobab, moai, pueblo, machu };

/* ---- Small craft of lakes and lagoons: facing right, waterline at y = 0 --- */

const ripples = (c, t, w) => { const a = c.globalAlpha; c.strokeStyle = '#f8fcf4'; c.lineWidth = 1.5; for (let i = 0; i < 2; i++) { const u = (t * 0.35 + i / 2) % 1; c.globalAlpha = a * (1 - u) * 0.8; c.beginPath(); c.moveTo(-w - u * 14, 2 + u * 3); c.lineTo(-w * 0.2 - u * 10, 2 + u * 2.4); c.stroke(); } c.globalAlpha = a; };
/** A paddler: round head, a coat, and a paddle that dips in time. */
const paddler = (c, t, x, coat, hair, i, hat = '') => { const a = sin(t * 3.4 + i * 0.5) * 0.45; group(c, x, -4, a * 0.16, 1, () => { shape(c, 'M-4.4 2Q-5-9 0-10Q5-9 4.4 2Z', coat, 1); dot(c, 0.6, -13, 4, '#d9a37c', 1); if (hat) shape(c, 'M-7-14.4L.6-20L8-14.4Z', hat, 0.9); else shape(c, 'M-3.6-13Q-4-18 .8-17.6Q4.6-17.6 4.4-14.4Q0-15.6-1-12.4Z', hair, 0.7); group(c, 4, -5, a - 0.35, 1, () => { line(c, 'M0-9V10', 1.7, '#8a5c3d'); oval(c, 0, 12, 2, 4, '#c99a66', 0.8); }); }); };
const afloat = (c, t, poke, w, draw) => { ripples(c, t, w); const spin = poke > 0 ? 1 - 2 * abs(((1 - poke ** 2) * 2) % 2 - 1) : 1; group(c, 0, sin(t * 1.9) * 0.9 - bell(poke) * 4, sin(t * 1.4) * 0.03, [poke > 0 ? (abs(spin) < 0.15 ? 0.15 : spin) : 1, 1], draw); if (poke > 0) for (let i = 0; i < 8; i++) { const u = ((1 - poke) * 2.4 + i * 0.13) % 1; dot(c, (i - 3.5) * 9 * (0.6 + u * 0.6), -22 * u * (1 - u) * 3, 1.7, '#d9f1f5', 0.4); } };

function canoe(c, t, { poke = 0 } = {}) { afloat(c, t, poke, 30, () => { paddler(c, t, -13, '#c4573f', '#33272a', 0); paddler(c, t, 11, '#4f8a88', '#33272a', 1); shape(c, 'M-31-11Q-29-4-23-4H22Q29-4 31-11Q34-1 23 4H-23Q-34-1-31-11Z', '#dcb27a', 1.3); line(c, 'M-24-1.6H24M-14-4V4M0-4V4M14-4V4', 1, '#94663d'); }); }
function gondola(c, t, { poke = 0 } = {}) { afloat(c, t, poke, 32, () => { shape(c, 'M-8-3V-13Q1-17 10-13V-3Z', '#c4473f', 1); group(c, -22, -6, sin(t * 1.7) * 0.06, 1, () => { shape(c, 'M-4 3V-10H4V3Z', '#fdf8ea', 1); line(c, 'M-4-8H4M-4-5H4M-4-2H4', 1.2, '#3f5f94'); dot(c, 0, -13.6, 3.8, '#e3b38c', 1); shape(c, 'M-6-15.6H6V-17H3V-19H-3V-17H-6Z', '#f0d48a', 0.9); line(c, 'M4-7L18 9', 1.8, '#8a5c3d'); }); shape(c, 'M-34-14Q-30-4-20-4H22Q30-4 33-20L36-19Q36 0 22 4H-20Q-36 1-34-14Z', '#3b3a40', 1.2); line(c, 'M34-16H38M34-12.6H37.6M33.6-9H37', 1.4, '#d9d5c6'); }); }
function dugout(c, t, { poke = 0 } = {}) { afloat(c, t, poke, 28, () => { line(c, 'M-2-4V-37', 1.8, '#7a573f'); shape(c, path(`M-1-36Q${19 + sin(t) * 1.6}-22 20-8L-1-7Z`), '#fdf6e6', 1.2); shape(c, path(`M-1-24Q${14 + sin(t)}-18 17.4-14L18.6-10.6L-1-13Z`), '#e0893c', 0); paddler(c, t, -15, '#3f8a72', '#2a2226', 0); shape(c, 'M-31-8Q-24-4-18-4H20Q27-5 32-9Q30 1 20 4H-19Q-29 2-31-8Z', '#94603c', 1.3); line(c, 'M-22-1L-18 2L-14-1L-10 2L-6-1L-2 2L2-1L6 2L10-1L14 2L18-1', 1.2, '#f6cf6a'); }); }
function kayak(c, t, { poke = 0 } = {}) { afloat(c, t, poke, 26, () => { group(c, 0, -3, 0, 1, () => { shape(c, 'M-5 2Q-5-9 0-10Q5-9 5 2Z', '#e0783c', 1); dot(c, 0, -13, 4, '#e3b38c', 1); shape(c, 'M-4.4-13.6Q-4-18.4 0-18.4Q4-18.4 4.4-13.6Z', '#5f8fc4', 0.9); group(c, 0, -6, sin(t * 3.2) * 0.5, 1, () => { line(c, 'M-17 0H17', 1.6, '#5b4038'); for (const q of [-1, 1]) oval(c, 18 * q, 0, 4, 2, '#f6d96a', 0.8); }); }); shape(c, 'M-32-3Q-14-7 0-6Q14-7 32-3Q16 4 0 4Q-16 4-32-3Z', '#e2573f', 1.2); line(c, 'M-26-1.6H26', 1.2, '#fdf6e6'); }); }
function dragonboat(c, t, { poke = 0 } = {}) { afloat(c, t, poke, 36, () => { for (let i = 0; i < 4; i++) paddler(c, t, -19 + i * 10.6, i % 2 ? '#f0b23f' : '#d8453c', '#2a2226', 0); shape(c, 'M-36-14Q-33-4-26-4H26Q31-5 31-13Q30-21 37-21Q44-20 45-14L39-13Q37 1 26 4H-26Q-40 0-36-14Z', '#3f9a72', 1.3); line(c, 'M-28 0Q-24-3-20 0Q-16-3-12 0Q-8-3-4 0Q0-3 4 0Q8-3 12 0Q16-3 20 0Q24-3 28 0', 1.3, '#f6d96a'); dot(c, 38, -17.6, 1.9, '#fff', 0.8); dot(c, 38.5, -17.6, 0.9, INK); shape(c, 'M31-18L26-25L34-21.6ZM35-21L33-28L38-21.4Z', '#f0b23f', 0.8); }); }

export const BOATS = { canoe, gondola, dugout, kayak, dragonboat };
