/* The living atlas's heritage: places a reader may know, most of them on the
 * UNESCO World Heritage List. Same frame as the other landmarks (feet at y = 0,
 * about 80 wide and 60 tall), and the same rule: a press gets a small trick. */
import { INK, shape, line, within, dot, group, limb, bell, peep, ground, sparks, eye } from './atlas-art.js';

const { sin, cos, abs, max, min, PI } = Math, TAU = PI * 2;
const path = (d) => new Path2D(d);
/** A pointed or round-shouldered dome on a drum, base at (x, y). */
const dome = (c, x, y, r, h, fill, tip = '#e0b250') => { shape(c, path(`M${x - r * 0.8} ${y}C${x - r * 1.5} ${y - h * 0.55} ${x - r * 0.35} ${y - h * 0.72} ${x} ${y - h}C${x + r * 0.35} ${y - h * 0.72} ${x + r * 1.5} ${y - h * 0.55} ${x + r * 0.8} ${y}Z`), fill, 1.2); line(c, path(`M${x} ${y - h}V${y - h - 5}`), 1.4, tip); dot(c, x, y - h - 5, 1.3, tip); };

function stonehenge(c, t, { poke = 0 } = {}) {
  const u = bell(poke); if (u > 0) { const a = c.globalAlpha; c.globalAlpha = a * u; for (let i = 0; i < 9; i++) group(c, 0, -12 - u * 20, PI + i / 8 * PI + sin(t) * 0.05, 1, () => line(c, 'M15 0H23', 2, '#f0a53c')); dot(c, 0, -12 - u * 20, 11, '#f7c65a', 1); c.globalAlpha = a; }
  shape(c, 'M-44 2Q0-9 44 2Z', '#9db673', 1);
  const stone = (x, h, w, i, f) => group(c, x, -max(0, sin((1 - poke) * 15 - i)) * 6 * min(1, poke * 3), 0, 1, () => { shape(c, path(`M${-w} 0L${-w + 1} ${-h}Q0 ${-h - 2} ${w - 0.6} ${-h + 0.6}L${w} 0Z`), f, 1.2); });
  for (const [i, x] of [-17, 0, 17].entries()) { stone(x - 5, 21, 3, i, '#a6a49c'); stone(x + 5, 21, 3, i, '#b4b1a7'); group(c, x, -21 - max(0, sin((1 - poke) * 15 - i)) * 9 * min(1, poke * 3), 0, 1, () => shape(c, 'M-9 0L-8.6-5Q0-6.4 9-5L8.6 0Z', '#c2bfb4', 1.2)); }
  stone(-34, 17, 4, 3, '#bfbcb1'); stone(33, 14, 4.4, 4, '#bfbcb1'); shape(c, 'M-25 1Q-24-5-15-4Q-12-3-13 1Z', '#cbc8bd', 1.1);
}

function taj(c, t, { poke = 0 } = {}) {
  const u = bell(poke), white = u > 0.02 ? `rgb(253,${248 - 40 * u},${238 - 34 * u})` : '#fdf8ee', shadeOf = '#e6dcc8'; ground(c, 42); shape(c, 'M-42 0V-5H42V0Z', shadeOf, 1.1);
  for (const x of [-37, 37]) { shape(c, path(`M${x - 2.2} -5L${x - 1.6} -36H${x + 1.6}L${x + 2.2} -5Z`), white, 1.1); line(c, path(`M${x - 2.6} -16H${x + 2.6}M${x - 2.6} -27H${x + 2.6}`), 1.2); dome(c, x, -36, 2.4, 6, white); }
  shape(c, 'M-24-5V-25H24V-5Z', white, 1.3); for (const x of [-17, 17]) { shape(c, path(`M${x - 3.4} -5V-12Q${x} -18 ${x + 3.4} -12V-5Z`), '#b9c6cc', 0.9); dome(c, x, -25, 5, 11, white); }
  shape(c, 'M-8-29H8V-33H-8Z', shadeOf, 1); dome(c, 0, -33, 10.5, 24, white); shape(c, 'M-9-5V-28H9V-5Z', white, 1.2); shape(c, 'M-6-5V-17Q0-26 6-17V-5Z', '#93a9b5', 1);
  sparks(c, t, poke, 0, -40, 40, ['#f3b8c4', '#f7d98a', '#ffffff']);
}

function wall(c, t, { poke = 0 } = {}) {
  shape(c, 'M-46 2Q-34-22-16-16Q-2-34 16-26Q34-30 46 2Z', '#8fae6c', 1.1); shape(c, 'M-46 2Q-30-8-8-5Q18-14 46 2Z', '#a7c07d', 0);
  const pts = [[-43, -3], [-27, -14], [-10, -13], [6, -25], [24, -22], [42, -4]]; limb(c, pts, () => 8, '#dcc9a2', 1.2); const top = pts.map(([x, y]) => [x, y - 4]); c.setLineDash([2.6, 2]); c.strokeStyle = '#b39a6d'; c.lineWidth = 2.6; c.beginPath(); top.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); c.stroke(); c.setLineDash([]);
  for (const [i, [x, y]] of [[-27, -14], [6, -25], [33, -13]].entries()) { shape(c, path(`M${x - 6} ${y + 7}L${x - 5} ${y - 9}H${x + 5}L${x + 6} ${y + 7}Z`), '#e6d5b0', 1.2); shape(c, path(`M${x - 6.4} ${y - 9}V${y - 13}H${x - 3.6}V${y - 11}H${x - 1.4}V${y - 13}H${x + 1.4}V${y - 11}H${x + 3.6}V${y - 13}H${x + 6.4}V${y - 9}Z`), '#cdb78a', 1); shape(c, path(`M${x - 1.6} ${y - 1}V${y - 4}Q${x} ${y - 6} ${x + 1.6} ${y - 4}V${y - 1}Z`), '#6d5743', 0);
    const lit = min(1, max(0, (1 - poke) * 5 - i * 0.9)) * min(1, poke * 4); if (poke > 0 && lit > 0) { group(c, x, y - 13, 0, lit * (1 + sin(t * 22 + i) * 0.12), () => { shape(c, 'M-4 0Q-5-6 0-13Q5-6 4 0Z', '#f08a3c', 0.9); shape(c, 'M-2 0Q-2-4 0-7Q2-4 2 0Z', '#fbdc7a', 0); }); } }
}

function colosseum(c, t, { poke = 0 } = {}) {
  sparks(c, t, poke, 0, -36, 38, ['#e2675d', '#f0b14a', '#6aa3c4', '#8dbb5c']); ground(c, 40); const d = 'M-37-3V-29Q-37-40-10-41L-8-36L2-37L4-31L14-32L16-24L30-23Q37-22 37-19V-3Q0 7-37-3Z'; shape(c, 'M-33-30Q0-44 33-22L30-14H-30Z', '#a98459', 1); shape(c, d, '#ecd3a4', 1.3);
  within(c, d, () => { for (const [y, h, top] of [[-3, 8, 37], [-15, 7, 37], [-27, 6.4, 14]]) for (let x = -32; x <= top - 4; x += 8) { const s = 1 - abs(x) / 110, yy = y + (1 - (x / 37) ** 2) * 3.4; shape(c, path(`M${x - 2.5 * s} ${yy}V${yy - h + 2}Q${x} ${yy - h - 2} ${x + 2.5 * s} ${yy - h + 2}V${yy}Z`), poke > 0 && sin(t * 9 + x + y) > 0.2 ? '#fbdc7a' : '#8d6a4b', 0.6); } for (const y of [-13.6, -25.4]) { c.beginPath(); c.moveTo(-38, y); c.quadraticCurveTo(0, y + 7, 38, y); c.strokeStyle = '#b8935f'; c.lineWidth = 1.2; c.stroke(); } }); shape(c, d, '', 1.3);
}

function sagrada(c, t, { poke = 0 } = {}) {
  ground(c, 30); const spire = (x, h, w, i) => { const y = -h - bell(min(1, max(0, poke * 1.4 - i * 0.08))) * 7; shape(c, path(`M${x - w} 0C${x - w} ${y * 0.6} ${x - w * 0.6} ${y * 0.85} ${x} ${y}C${x + w * 0.6} ${y * 0.85} ${x + w} ${y * 0.6} ${x + w} 0Z`), i % 2 ? '#dcb98a' : '#ebcfa4', 1.2); for (let k = 0; k < 4; k++) line(c, path(`M${x - w * 0.5} ${y * (0.35 + k * 0.12)}H${x + w * 0.5}`), 1.4, '#9b7550'); dot(c, x, y - 2, 2.2, ['#e2675d', '#f0b14a', '#8dbb5c', '#6aa3c4'][i % 4], 0.9); };
  for (const [i, a] of [[0, 62, 5], [-10, 50, 4.4], [10, 52, 4.4], [-20, 42, 4.4], [20, 42, 4.4]].entries()) spire(...a, i); shape(c, 'M-26 0V-18L-14-26L0-20L14-26L26-18V0Z', '#e4c496', 1.2); for (const x of [-15, 0, 15]) shape(c, path(`M${x - 4} 0V-8Q${x} -17 ${x + 4} -8V0Z`), '#7d5b44', 0.9); dot(c, 0, -21, 3.2, poke > 0 ? '#f7c65a' : '#6aa3c4', 1);
}

function mont(c, t, { poke = 0 } = {}) {
  const tide = bell(poke) * 7; shape(c, 'M-38 1Q-30-14-18-17L-6-28H8L19-16Q32-12 38 1Z', '#9aa588', 1.2); for (const [x, y, w] of [[-26, -7, 8], [-14, -10, 8], [0, -9, 9], [13, -10, 8], [25, -6, 7]]) { shape(c, path(`M${x - w / 2} ${y + 6}V${y}H${x + w / 2}V${y + 6}Z`), '#f0e2c6', 0.9); shape(c, path(`M${x - w / 2 - 1} ${y}L${x} ${y - 5}L${x + w / 2 + 1} ${y}Z`), '#6f8494', 0.9); }
  shape(c, 'M-14-20V-33H14V-20Z', '#e2d0ac', 1.2); shape(c, 'M-15-33L-10-39H11L15-33Z', '#6f8494', 1.1); shape(c, 'M-4-33V-46H4V-33Z', '#ecdcba', 1.2); shape(c, 'M-5-46L0-66L5-46Z', '#6f8494', 1.2); dot(c, 0, -67, 1.8, '#e0b250', 0.8); for (const x of [-9, -4, 4, 9]) shape(c, path(`M${x - 1.2} -23V-28Q${x} -30 ${x + 1.2} -28V-23Z`), poke > 0 ? '#fbdc7a' : '#7d6a58', 0.5);
  for (let i = 0; i < 2; i++) { c.beginPath(); c.moveTo(-45, 4); for (let x = -45; x <= 45; x += 5) c.lineTo(x, -1 - tide * (1 - i * 0.4) + i * 2 + sin(x * 0.3 + t * (1.6 + i)) * 1.1); c.lineTo(45, 4); c.closePath(); c.fillStyle = i ? '#9fd8e4' : '#79bccd'; c.fill(); }
}

function liberty(c, t, { poke = 0 } = {}) {
  const green = '#7fb8a2', dark = '#5b9683'; ground(c, 20); shape(c, 'M-17 0L-13-6H13L17 0Z', '#cbb48c', 1.1); shape(c, 'M-9-6L-7-22H7L9-6Z', '#e6d2aa', 1.2); shape(c, 'M-9-22H9V-25H-9Z', '#cbb48c', 1);
  const lift = bell(poke) * 0.18; group(c, 5, -44, lift, 1, () => { limb(c, [[0, 0], [5, -7], [6, -15]], () => 4, green, 1.1); shape(c, 'M3-15H9L8-19H4Z', '#d9ab4b', 0.9); const f = 1 + bell(poke) * 1.1 + sin(t * 9) * 0.08; group(c, 6, -19, 0, f, () => shape(c, 'M-3 0Q-4-4 0-9Q4-4 3 0Z', '#f5b13f', 0.9)); });
  shape(c, 'M-8-25Q-10-38-6-46Q0-50 6-46Q10-38 8-25Z', green, 1.2); line(c, 'M-4-27Q-5-37-2-44M0-27V-40M4-27Q5-37 3-44', 1, dark); group(c, -7, -36, -0.2, 1, () => shape(c, 'M-4-5H3V5H-4Z', dark, 1)); dot(c, 0, -52, 5.4, green, 1.2); for (let i = -3; i <= 3; i++) group(c, 0, -53, i * 0.42, 1, () => shape(c, 'M-1.1-5L0-12L1.1-5Z', green, 0.8)); for (const q of [-1, 1]) dot(c, 1.9 * q, -52, 0.9, '#2f4f47'); line(c, 'M-1.6-49.6Q0-48.4 1.6-49.6', 0.9, '#2f4f47');
  if (poke > 0) sparks(c, t, poke, 11, -72, 26, ['#f7c65a', '#e2675d', '#6aa3c4']);
}

function onion(c, t, { poke = 0 } = {}) {
  ground(c, 32); const tower = (x, h, r, a, b, i) => { const hop = max(0, sin((1 - poke) * 15 - i * 1.1)) * 7 * min(1, poke * 3); shape(c, path(`M${x - r * 0.75} 0V${-h}H${x + r * 0.75}V0Z`), '#c65f47', 1.2); shape(c, path(`M${x - r * 0.9} ${-h}L${x} ${-h - 5}L${x + r * 0.9} ${-h}Z`), '#f6ead2', 0.9); shape(c, path(`M${x - 1.6} ${-h * 0.35}V${-h * 0.7}Q${x} ${-h * 0.85} ${x + 1.6} ${-h * 0.7}V${-h * 0.35}Z`), '#f6ead2', 0.7); const y = -h - 2 - hop, H = r * 2.3, d = path(`M${x - r * 0.6} ${y}C${x - r * 1.7} ${y - H * 0.5} ${x - r * 0.3} ${y - H * 0.7} ${x} ${y - H}C${x + r * 0.3} ${y - H * 0.7} ${x + r * 1.7} ${y - H * 0.5} ${x + r * 0.6} ${y}Z`); shape(c, d, a, 0); within(c, d, () => { for (let k = -3; k < 4; k++) { const s = ((k * 5 + (t * (0.4 + poke * 20)) % 5)); c.strokeStyle = b; c.lineWidth = 1.7; c.beginPath(); c.moveTo(x + s - 5, y + 1); c.lineTo(x + s + 5, y - H); c.stroke(); } }); shape(c, d, '', 1.2); line(c, path(`M${x} ${y - H}V${y - H - 4}`), 1.3, '#e0b250'); };
  for (const [i, a] of [[-11, 27, 6, '#4f8fb0', '#f6ead2'], [11, 28, 6, '#5fa06a', '#f2cf64'], [-22, 17, 6, '#e0a93f', '#c65f47'], [22, 17, 6, '#7a6bb0', '#f2cf64']].entries()) tower(...a, i); shape(c, 'M-6 0V-40L0-58L6-40V0Z', '#c65f47', 1.2); line(c, 'M-5-30H5M-5.4-36H5.4M-3.6-46H3.6', 1.3, '#f6ead2'); dome(c, 0, -56, 3, 7, '#e0b250'); shape(c, 'M-29 0V-9H29V0Z', '#d9775c', 1.2); for (const x of [-20, -10, 0, 10, 20]) shape(c, path(`M${x - 2.6} 0V-4Q${x} -8 ${x + 2.6} -4V0Z`), '#6d3b35', 0.7);
}

function torii(c, t, { poke = 0 } = {}) {
  const red = '#dd5a3c'; c.fillStyle = 'rgba(121,188,205,.75)'; c.beginPath(); c.ellipse(0, 0, 40, 6, 0, 0, TAU); c.fill(); for (const x of [-20, 20]) { shape(c, path(`M${x - 8} 0V-15H${x - 5}V0ZM${x + 5} 0V-15H${x + 8}V0Z`), '#b8442e', 1); line(c, path(`M${x - 8} -10H${x + 8}`), 2, '#b8442e'); shape(c, path(`M${x - 3.4} 0L${x - 2.4} -42H${x + 2.4}L${x + 3.4} 0Z`), red, 1.2); }
  shape(c, 'M-29-31H29V-36H-29Z', red, 1.2); shape(c, 'M-4-36V-43H4V-36Z', '#f2cf64', 1); shape(c, 'M-34-42Q0-39 34-42L37-48Q0-44-37-48Z', red, 1.2); shape(c, 'M-37-48Q0-44 37-48L39-52Q0-47-39-52Z', '#4d4247', 1.1);
  for (let i = 0; i < 2; i++) { const u = (t * 0.25 + i / 2) % 1; c.strokeStyle = '#f8fcf4'; c.lineWidth = 1; const a = c.globalAlpha; c.globalAlpha = a * (1 - u) * 0.8; c.beginPath(); c.ellipse(0, 1, 22 + u * 18, 2.4 + u * 4, 0, 0, TAU); c.stroke(); c.globalAlpha = a; }
  if (poke > 0) { const a = c.globalAlpha; for (let i = 0; i < 18; i++) { const u = ((1 - poke) * 1.3 + i * 0.113) % 1; c.globalAlpha = a * peep(poke) * sin(u * PI); group(c, -36 + ((i * 29) % 74) + sin(t * 2 + i) * 6, -62 + u * 62, t * 2 + i, 1, () => shape(c, 'M0-2.6Q3-1 0 2.6Q-3-1 0-2.6Z', '#f5a9bd', 0.4)); } c.globalAlpha = a; }
}

function uluru(c, t, { poke = 0 } = {}) {
  const u = bell(poke); ground(c, 44); const d = 'M-44 0C-43-9-39-16-30-19C-20-24-8-22 4-23C17-25 29-21 36-14C41-9 44-5 44 0Z'; shape(c, d, u > 0.02 ? `rgb(${201 + 32 * u},${108 - 26 * u},${66 - 4 * u})` : '#c96c42', 0);
  within(c, d, () => { c.fillStyle = 'rgba(110,45,30,.28)'; c.fill(path('M12-26Q20-12 16 2H46V-26Z')); for (const x of [-32, -24, -15, -6, 3, 12, 22, 31]) line(c, path(`M${x} -24Q${x + 4} -12 ${x + 1} 0`), 1.3, '#9d4d30', 0.7); }); shape(c, d, '', 1.3); for (const x of [-41, -28, 26, 40]) shape(c, path(`M${x - 4} 2Q${x} -6 ${x + 4} 2Z`), '#93a35c', 0.8);
  if (u > 0) { const a = c.globalAlpha; for (let i = 0; i < 9; i++) { c.globalAlpha = a * u * (0.5 + 0.5 * sin(t * 5 + i * 2)); group(c, -34 + i * 8.6, -34 - ((i * 13) % 20), 0, 1, () => shape(c, 'M0-3.4L.9-.9L3.4 0L.9 .9L0 3.4L-.9 .9L-3.4 0L-.9-.9Z', '#f7d36a', 0.5)); } c.globalAlpha = a; }
}

function angkor(c, t, { poke = 0 } = {}) {
  ground(c, 42); shape(c, 'M-42 0V-6H42V0Z', '#a89a7e', 1.1); shape(c, 'M-35-6V-15H35V-6Z', '#c4b594', 1.2); for (let x = -31; x <= 31; x += 6.2) shape(c, path(`M${x - 1.5} -6V-12H${x + 1.5}V-6Z`), '#6f6350', 0);
  for (const [i, [x, y, h, w]] of [[-25, -15, 19, 6], [25, -15, 19, 6], [-13, -19, 22, 6.4], [13, -19, 22, 6.4], [0, -20, 36, 8.4]].entries()) { const hh = h + bell(min(1, max(0, poke * 1.4 - i * 0.07))) * 5; shape(c, path(`M${x - w} -14V${y}Q${x - w * 1.15} ${y - hh * 0.55} ${x} ${y - hh}Q${x + w * 1.15} ${y - hh * 0.55} ${x + w} ${y}V-14Z`), i === 4 ? '#d6c8a6' : '#c4b594', 1.2); for (let k = 1; k < 5; k++) line(c, path(`M${x - w * (1.02 - k * 0.15)} ${y - hh * k * 0.17}Q${x} ${y - hh * k * 0.17 + 2.4} ${x + w * (1.02 - k * 0.15)} ${y - hh * k * 0.17}`), 1, '#8f8166'); }
  for (const x of [-36, 0, 36]) group(c, x, 3, 0, 0.7 + peep(poke) * 0.7, () => { for (const r of [-0.8, 0.8, -0.35, 0.35, 0]) group(c, 0, 0, r, 1, () => shape(c, 'M0 0Q-3-4 0-9Q3-4 0 0Z', '#f0a3b6', 0.7)); });
}

function hagia(c, t, { poke = 0 } = {}) {
  ground(c, 42); for (const x of [-38, -29, 29, 38]) { const h = abs(x) > 30 ? 48 : 42; shape(c, path(`M${x - 1.9} 0V${-h}H${x + 1.9}V0Z`), '#f4ead6', 1.1); line(c, path(`M${x - 3} ${-h * 0.7}H${x + 3}`), 1.8); shape(c, path(`M${x - 2.2} ${-h}L${x} ${-h - 11}L${x + 2.2} ${-h}Z`), '#6f8494', 1); }
  shape(c, 'M-26 0V-17H26V0Z', '#d98d74', 1.2); shape(c, 'M-24-17Q-24-29-12-29V-17ZM24-17Q24-29 12-29V-17Z', '#8fa3ad', 1.1); shape(c, 'M-15-17V-31H15V-17Z', '#e6a58c', 1.2); c.save(); shape(c, 'M-17-32Q-16-50 0-50Q16-50 17-32Z', '#8fa3ad', 1.3); line(c, 'M-9-33Q-9-45 0-50M9-33Q9-45 0-50M0-33V-50', 0.9, '#6f8494'); line(c, 'M0-50V-56', 1.5, '#e0b250'); c.restore(); for (const x of [-19, -9.5, 0, 9.5, 19]) shape(c, path(`M${x - 2.4} 0V-7Q${x} -12 ${x + 2.4} -7V0Z`), '#6d4a48', 0.7); for (const x of [-9, 0, 9]) dot(c, x, -24, 2, '#fbe5b0', 0.8);
  if (poke > 0) for (let i = 0; i < 6; i++) { const u = t * 1.5 + i * 1.05, f = sin(t * 11 + i) * 2.6; group(c, cos(u) * 34, -52 + sin(u) * 8, 0, peep(poke), () => line(c, path(`M-5 ${-f}Q-2 -2.6 0 0Q2 -2.6 5 ${-f}`), 1.8, '#5b6570')); }
}

function pisa(c, t, { poke = 0 } = {}) {
  ground(c, 22); shape(c, 'M-16 1V-3H16V1Z', '#cdbd9b', 1); const sway = poke > 0 ? sin((1 - poke) * 13) * poke * 0.3 : 0; group(c, 0, -2, 0.1 + sway, 1, () => { for (let i = 0; i < 7; i++) { const w = i === 6 ? 7 : 10, y = -i * 8.4; shape(c, path(`M${-w} ${y}V${y - 8.4}H${w}V${y}Z`), i % 2 ? '#f3e8cf' : '#fdf6e6', 1.1); for (let k = -2; k <= 2; k++) shape(c, path(`M${k * w * 0.38 - 1.1} ${y}V${y - 4.6}Q${k * w * 0.38} ${y - 7} ${k * w * 0.38 + 1.1} ${y - 4.6}V${y}Z`), '#b8a481', 0); line(c, path(`M${-w - 1} ${y - 8.4}H${w + 1}`), 1.5, '#cdbd9b'); } if (poke > 0) { eye(c, -4, -29, 2.6, t, { iris: '#fff' }); eye(c, 4, -29, 2.6, t, { iris: '#fff' }); dot(c, 0, -23, 1.6, INK); } line(c, 'M0-59V-66', 1.2); shape(c, path(`M0-66Q5 ${-68 + sin(t * 4)} 9-64Q5-62 0-61.4Z`), '#d8553c', 0.8); });
}

function petra(c, t, { poke = 0 } = {}) {
  const d = 'M-42 2L-38-30L-30-52L-16-60L4-57L22-62L36-46L42 2Z'; shape(c, d, '#d98c66', 0); within(c, d, () => { for (let i = 0; i < 8; i++) { c.strokeStyle = i % 2 ? '#e7a681' : '#c27452'; c.lineWidth = 2.4; c.beginPath(); for (let x = -44; x <= 44; x += 6) c.lineTo(x, -4 - i * 8 + sin(x * 0.09 + i) * 3); c.stroke(); } }); shape(c, d, '', 1.3);
  const stone = '#f0b893', door = poke > 0 ? '#fbd36b' : '#7a4335'; shape(c, 'M-22 0V-24H22V0Z', stone, 1.2); for (const x of [-18, -10, 10, 18]) shape(c, path(`M${x - 1.7} 0V-22H${x + 1.7}V0Z`), '#fbd0ae', 0.9); shape(c, 'M-24-24H24V-27H-24ZM-14-27L0-34L14-27Z', '#fbd0ae', 1.1); shape(c, 'M-20-34V-46H-12V-34ZM12-34V-46H20V-34Z', stone, 1); shape(c, 'M-21-46L-12-52V-46ZM21-46L12-52V-46Z', '#fbd0ae', 1); shape(c, 'M-6-34V-47H6V-34Z', stone, 1.1); shape(c, 'M-8-47L0-55L8-47Z', '#fbd0ae', 1.1); shape(c, 'M-5 0V-17H5V0Z', door, 1); if (poke > 0) group(c, 0, 0, 0, [1, peep(poke)], () => { eye(c, -2, -10, 1.7, t, { iris: '#fff' }); eye(c, 2, -10, 1.7, t, { iris: '#fff' }); });
  for (const x of [-30, -26, 26, 30]) { dot(c, x, 0, 1.6, '#f6e3c4', 0.6); if (poke > 0) dot(c, x, -3 + sin(t * 12 + x) * 0.4, 1.6 * peep(poke), '#fbc04f'); }
}

export const SITES = { stonehenge, taj, wall, colosseum, sagrada, mont, liberty, onion, torii, uluru, angkor, hagia, pisa, petra };
