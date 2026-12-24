/* The living atlas's sea: one small shader on its own canvas, between the globe
 * and the figures. A soft swell rolls through, drawn waves rear up, curl and
 * spill, and surf runs up the beach and drains. Nothing in it follows a line of
 * equal distance for long, or it reads as depth contours on a chart.
 *
 * It knows nothing of the sphere. atlas-life.js surveys the water on screen and
 * hands over a field: how far each point is from a shore, and whether it is sea.
 * `from` is where the pattern starts, so that it can go along with the map. */

const VS = 'attribute vec2 a; varying vec2 v; void main(){ v = vec2(a.x * .5 + .5, .5 - a.y * .5); gl_Position = vec4(a, 0., 1.); }';
const FS = `
precision highp float;
varying vec2 v; uniform vec2 uSize, uFrom; uniform vec4 uSpan; uniform float uTime, uFine, uAlpha; uniform sampler2D uField;
float hash(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y); }
float fbm(vec2 p){ return noise(p) * .55 + noise(p * 2.03 + 17.) * .3 + noise(p * 4.1 + 5.) * .15; }
void main(){
  vec4 f = texture2D(uField, v * uSpan.xy + uSpan.zw);
  float sea = smoothstep(.42, .78, f.g);
  if (sea < .01) { gl_FragColor = vec4(0.); return; }
  vec2 p = v * uSize - uFrom; float t = uTime, d = f.r * 64.;
  float light = 0., deep = 0.;
  vec2 wind = vec2(.93, .37), across = vec2(-.37, .93);

  // The swell: broad soft backs that roll under everything, in step with t.
  float bend = (fbm(p / 150. + t * .02) - .5) * 5.5;
  float roll = sin(dot(p, wind) / 13. + bend - t * 1.15), roll2 = sin(dot(p, vec2(.6, .8)) / 21. - bend * .7 - t * .7);
  float swell = roll * .6 + roll2 * .4, far = smoothstep(3., 20., d);
  light += max(swell, 0.) * .19 * far; deep += max(-swell, 0.) * .2 * far;

  // Waves: small pen-drawn crests. Each is born flat, rears up, curls over,
  // spills a little foam and is gone, riding downwind all the while.
  for (int k = 0; k < 2; k++) {
    float fk = float(k); vec2 size = vec2(84., 46.) * (1. - fk * .27), q = p - wind * t * (7.5 - fk * 2.) + fk * vec2(19., 11.);
    vec2 cell = floor(q / size); float stagger = mod(cell.y, 2.) * .5; cell.x = floor(q.x / size.x + stagger);
    float h1 = hash(cell + fk * 31.), life = t * (.24 + h1 * .1) + h1 * 9., n = floor(life), a = fract(life), h2 = hash(cell + n * 1.7 + 3.);
    if (h2 > .57) continue;
    vec2 c = (cell + vec2(.5 - stagger, .5) + (vec2(hash(cell + n), h2 * 1.6) - .5) * vec2(.24, .3)) * size;
    vec2 e = q - c; float grow = sin(3.1416 * a), half_ = (13. + 9. * h1) * (1. - fk * .3) * smoothstep(0., .4, a), fade = smoothstep(0., .18, a) * (1. - smoothstep(.72, 1., a)) * smoothstep(9., 24., d);
    // Sharp crests over round troughs, running through the stroke as it rides.
    float taper = max(0., 1. - pow(abs(e.x) / (half_ + .1), 2.)), hump = pow(1. - abs(sin(e.x / 4.6 - t * .95 + h1 * 6.)), 1.35) * 6.4 * grow * taper, y = e.y + hump - 1.5;
    float inside = 1. - smoothstep(half_ - 1., half_, abs(e.x)), wide = .5 + 1.1 * grow * taper;
    light += inside * fade * .95 * (1. - smoothstep(wide * .5, wide * .5 + uFine * 1.1, abs(y)));
    deep += inside * fade * .3 * smoothstep(0., 1.2, y) * (1. - smoothstep(1., 1. + hump * .9 + .5, y));
    // Spilled foam, left behind as it breaks.
    float spill = smoothstep(.45, .7, a) * inside * fade; light += spill * .42 * smoothstep(.45, .8, noise(vec2(q.x / 3.4, q.y / 1.5) + n)) * (1. - smoothstep(.6, 2.6, abs(e.y - .6)));
  }

  // The shore: one wave at a time runs up, breaks to lace, and drains back.
  float place = noise(p / 46.) * 2. + noise(p / 19.) * .6, beat = t * .3 + place, q2 = fract(beat), set = .45 + .55 * hash(vec2(floor(beat), floor(place * 2.)));
  float run = mix(10.5, 1.2, 1. - pow(1. - min(q2 / .55, 1.), 2.)), drain = smoothstep(.55, 1., q2), lace = noise(p / 3.2 + vec2(0., t * .6));
  float edge = abs(d - run - (lace - .5) * 2.4), rise = smoothstep(0., .16, q2) * (1. - drain);
  light += set * rise * .85 * (1. - smoothstep(.5, 1.5 + uFine, edge)) * smoothstep(.22, .5, noise(p / 9. + floor(beat)) + q2 * .4);
  light += set * (1. - drain) * smoothstep(.2, .55, q2) * step(d, run + 6. * drain + 4.) * smoothstep(.5, .78, lace) * .55 * smoothstep(11., 3., d);
  light += (1. - smoothstep(1., 3., d)) * (.2 + .22 * lace);

  // Sunlight winking on the backs of the swell.
  vec2 g = p - wind * t * 4., gc = floor(g / 15.); float gh = hash(gc + 7.); vec2 gp = (gc + .2 + .6 * vec2(hash(gc), hash(gc + 41.))) * 15. - g;
  float wink = pow(max(0., sin(t * (.9 + gh) + gh * 60.)), 14.) * step(.6, gh) * smoothstep(.1, .8, swell) * smoothstep(10., 20., d);
  light += wink * .8 * (1. - smoothstep(.4, .9 + uFine, abs(gp.y))) * (1. - smoothstep(1.6, 3., abs(gp.x)));

  light = min(light, .8); deep = min(deep, .5) * (1. - light);
  vec3 ink = vec3(.972, .988, .955) * light + vec3(.07, .37, .48) * deep;
  gl_FragColor = vec4(ink, light + deep) * sea * uAlpha * .84;
}`;

/* The sea is a background: it keeps a slower time than the things on
   it. Waves drift little but rise and fall plainly: drift is what looks hasty. */
const PACE = 0.66;

/** null where there is no WebGL; the caller keeps its own plain waves then. */
export function createWater() {
  const canvas = document.createElement('canvas');
  canvas.className = 'world__water'; canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const sh = gl.createShader(type); gl.shaderSource(sh, source); gl.compileShader(sh); gl.attachShader(program, sh); }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(program, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  const at = Object.fromEntries(['uSize', 'uFrom', 'uSpan', 'uTime', 'uFine', 'uAlpha'].map((n) => [n, gl.getUniformLocation(program, n)]));
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  for (const [k, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, value);
  let w = 1, h = 1, scale = 1, span = [1, 1, 0, 0], ready = false, lost = false;
  canvas.addEventListener('webglcontextlost', () => { lost = true; canvas.style.display = 'none'; });
  return {
    canvas,
    get ok() { return ready && !lost; },
    get lost() { return lost; },
    /** `dist` in pixels from a shore and `sea` 0…1, on a grid `cell` pixels apart. */
    survey(W, H, gw, gh, cell, dist, sea) {
      if (lost) return; w = W; h = H; scale = Math.min(1.5, window.devicePixelRatio || 1);
      canvas.width = Math.round(W * scale); canvas.height = Math.round(H * scale); gl.viewport(0, 0, canvas.width, canvas.height);
      const px = new Uint8Array(gw * gh * 4);
      for (let k = 0; k < gw * gh; k++) { px[k * 4] = Math.min(255, dist[k] * 4); px[k * 4 + 1] = sea[k] * 255; px[k * 4 + 3] = 255; }
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gw, gh, 0, gl.RGBA, gl.UNSIGNED_BYTE, px); span = [W / cell / gw, H / cell / gh, 0.5 / gw, 0.5 / gh]; ready = true; // sample k sits at pixel k * cell
    },
    draw(t, alpha, from = [0, 0]) {
      if (!ready || lost) return; gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); if (alpha < 0.004) return;
      gl.uniform2f(at.uSize, w, h); gl.uniform2f(at.uFrom, ...from); gl.uniform4f(at.uSpan, ...span); gl.uniform1f(at.uTime, t * PACE); gl.uniform1f(at.uFine, 1 / scale); gl.uniform1f(at.uAlpha, alpha); gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    destroy() { gl.getExtension('WEBGL_lose_context')?.loseContext(); canvas.remove(); },
  };
}
