/* The living atlas's sea: one small shader on its own canvas, between the globe
 * and the figures. Long swells travel, waves gather and roll in to the coast,
 * light and shade drift over open water. It is inked rather than realistic, and
 * never stronger than the map beneath it.
 *
 * It knows nothing of the sphere. atlas-life.js surveys the water on screen and
 * hands over a field: how far each point is from a shore, and whether it is sea. */

const VS = 'attribute vec2 a; varying vec2 v; void main(){ v = vec2(a.x * .5 + .5, .5 - a.y * .5); gl_Position = vec4(a, 0., 1.); }';
const FS = `
precision highp float;
varying vec2 v; uniform vec2 uSize; uniform vec4 uSpan; uniform float uTime, uFine, uAlpha; uniform sampler2D uField;
float hash(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y); }
float fbm(vec2 p){ return noise(p) * .55 + noise(p * 2.03 + 17.) * .3 + noise(p * 4.1 + 5.) * .15; }
void main(){
  vec4 f = texture2D(uField, v * uSpan.xy + uSpan.zw);
  float sea = smoothstep(.42, .78, f.g);
  if (sea < .01) { gl_FragColor = vec4(0.); return; }
  vec2 p = v * uSize; float t = uTime, d = f.r * 64.;
  float light = 0., deep = 0.;

  // Light and shade wander over the open sea, slowly folding into each other.
  vec2 fold = vec2(fbm(p / 130. + vec2(t * .021, -t * .013)), fbm(p / 130. + vec2(9. - t * .017, t * .019)));
  float tone = fbm(p / 105. + fold * 2.1 + vec2(-t * .024, t * .012)) - .5;
  light += max(tone, 0.) * .5; deep += max(-tone, 0.) * .5;

  // Swell: rows of pen strokes under way together, thickening and dying out.
  vec2 dir = vec2(.34, .94); vec2 side = vec2(dir.y, -dir.x);
  float s = dot(p, side), u = dot(p, dir) + (fold.x - .5) * 74. - t * 5.2, gap = 15.;
  float row = floor(u / gap), at = (fract(u / gap) - .5) * gap;
  float curl = 1.9 * sin(s / 8.5 + row * 2.4 + t * .7) + 1.1 * sin(s / 19. - t * .45 + row);
  float group = smoothstep(.38, .68, fbm(p / 170. + vec2(t * .03, t * .02)));
  float pen = smoothstep(.5, .82, noise(vec2(s / 44. + row * 5.37 - t * .06, row * .73 + t * .045)));
  float open = smoothstep(9., 26., d) * (.35 + .65 * group) * pen, wide = .35 + 1.0 * pen;
  light += open * .52 * (1. - smoothstep(wide * .45, wide * .45 + uFine, abs(at - curl)));
  deep += open * .34 * (1. - smoothstep(wide * .6, wide * .6 + uFine * 1.6, abs(at - curl - 2.1)));

  // Surf: sets roll in, steepen and break. No two waves are the same size.
  float shore = noise(p / 52. + t * .03), run = d / 11.5 + t * .3 + shore * 1.9 + .5 * noise(p / 17.);
  float wave = floor(run), q = fract(run), size = .3 + .7 * hash(vec2(wave, floor(shore * 3.) + 3.));
  float near = exp(-d / 13.) * smoothstep(0., 2.5, d), broken = .45 + .55 * smoothstep(.3, .6, noise(p / 8. + vec2(t * .1, wave)));
  light += near * size * broken * smoothstep(0., .1, q) * (1. - smoothstep(.1, .28, q)) * .95;
  light += near * size * smoothstep(.1, .2, q) * (1. - smoothstep(.2, .95, q)) * .3;
  deep += near * size * smoothstep(.72, .95, q) * .22;
  // The wash: a lace edge that runs up and drains away.
  float reach = 2.6 + 3.2 * size * (1. - q); light += (1. - smoothstep(reach - 1.6, reach, d)) * (.26 + .3 * noise(p / 5. - t * .25));

  // A glint here and there, where the light is.
  vec2 cell = floor(p / 23.), c = (cell + .2 + .6 * vec2(hash(cell), hash(cell + 41.))) * 23. - p; float h = hash(cell + 7.);
  float wink = pow(max(0., sin(t * (.35 + h * .5) + h * 60.)), 30.) * step(.55, h) * smoothstep(-.02, .14, tone) * smoothstep(12., 24., d);
  light += wink * (max(0., 1. - abs(c.x) / (.6 + uFine * .5) ) * max(0., 1. - abs(c.y) / 4.2) + max(0., 1. - abs(c.y) / (.6 + uFine * .5)) * max(0., 1. - abs(c.x) / 4.2)) * .9;

  light = min(light, .8); deep = min(deep, .5) * (1. - light);
  vec3 ink = vec3(.972, .988, .955) * light + vec3(.07, .37, .48) * deep;
  gl_FragColor = vec4(ink, light + deep) * sea * uAlpha * .84;
}`;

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
  const at = Object.fromEntries(['uSize', 'uSpan', 'uTime', 'uFine', 'uAlpha'].map((n) => [n, gl.getUniformLocation(program, n)]));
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
    draw(t, alpha) {
      if (!ready || lost) return; gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); if (alpha < 0.004) return;
      gl.uniform2f(at.uSize, w, h); gl.uniform4f(at.uSpan, ...span); gl.uniform1f(at.uTime, t); gl.uniform1f(at.uFine, 1 / scale); gl.uniform1f(at.uAlpha, alpha); gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    destroy() { gl.getExtension('WEBGL_lose_context')?.loseContext(); canvas.remove(); },
  };
}
