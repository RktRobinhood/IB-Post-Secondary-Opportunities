/**
 * Guards on how big a control is allowed to be, and how small type is.
 *
 * Issue #34 was not a bug anybody could have found by running the build. Every
 * page laid out correctly at 375px — `document.scrollWidth` was 375 on all of
 * them — and `npm run check` was green. What was wrong was that eighteen
 * selects rendered at 24px, thirty-seven checkboxes at 13x13, the chips at 30
 * and the header's icon buttons at 36x36, and that the site header set 10.31px
 * type on every page. None of that is an error state. It is ten components each
 * answering "how big is a control?" for itself, correctly as far as it knew.
 *
 * The 44px rule was not missing before #34. It was written down, with a good
 * comment, on `.world__btn` — one component, since #26. So the failure this
 * file exists to prevent is not "somebody forgets the number". It is "somebody
 * states the number again, somewhere else, slightly differently", which is
 * exactly what having it in one place stops being possible to notice by eye.
 *
 * So the checks are mostly refusals, in the manner of scripts/test-images.mjs,
 * and each one corresponds to a way the policy could be got round rather than
 * to a way it could crash:
 *
 *   - restating 44px (or 2.75rem) in a component instead of reading `--tap`;
 *   - narrowing the family of controls the policy names, so a new kind of
 *     control is outside it;
 *   - opting a control out under a coarse pointer with a smaller minimum;
 *   - setting type that resolves below the floor, or that is relative and can
 *     fall below it inside a smaller parent — which is how `small` reached
 *     11.375px thirty-two times on one page;
 *   - re-attaching a control's identity to the container it sits in, which is
 *     the precise cause of the unstyled subject checker: `appearance`, the
 *     border and the chevron were on `.field select`, and the picker is not a
 *     `.field`.
 *
 * What it deliberately does not check: anything that needs a browser. It reads
 * declarations, not geometry, so it cannot see a control that is too short
 * because of its padding rather than because of a declared height, and it
 * cannot see one that is too short because no rule reached it at all — which is
 * the shape of the original bug. Rendered sizes are measured by hand at 375,
 * 768 and desktop; this file's job is to stop the *policy* eroding between
 * those measurements.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(import.meta.dirname, '..');

const SHEETS = ['src/assets/css/site.css', 'src/assets/css/primitives.css'];

/** The one number, and where it is allowed to be written. */
const TAP_TOKEN = '--tap';
/** 44px said outright, anywhere. */
const TAP_LITERAL = /\b44px\b/;
/** 44px said in rem, which only reads as the minimum when it is sizing a control. */
const TAP_LITERAL_REM = /\b2\.75rem\b/;
const SIZE_PROPS = ['min-height', 'min-width', 'height', 'width', 'max-height', 'max-width'];

/** The floor under type, and where it is allowed to be written. */
const TYPE_TOKEN = '--type-floor';
const TYPE_FLOOR_PX = 12;

/**
 * Every kind of control the policy has to reach. A selector naming one of these
 * is a control selector as far as this file is concerned.
 */
const CONTROL_FAMILY = ['button', 'select', 'summary', 'textarea', 'input', '[role="button"]'];

/**
 * A control may keep its ink smaller than the minimum only by taking the
 * minimum somewhere else, and only with the reason written down beside it.
 */
const TAP_EXEMPT = [
  [
    '.shell__active button',
    'the × inside a 24px receipt chip: keeps its ink and takes its 44px as a ' +
      'transparent ::after overlay — see the note in primitives.css',
  ],
];

let failures = 0;
const check = (name, fn) => {
  try {
    fn();
    console.log(`  ok    ${name}`);
  } catch (e) {
    failures++;
    console.log(`  FAIL  ${name}\n          ${e.message}`);
  }
};

/* --- Reading the stylesheets back ----------------------------------------- */

/** Blank out comments, keeping every newline so line numbers stay true. */
const decomment = (css) => css.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '));

/**
 * Every declaration in a stylesheet, with the selector it belongs to and the
 * at-rules it is nested inside. Hand-written rather than regexed because this
 * repository's CSS nests a media query inside a rule (the dark-theme tokens),
 * and because a `content: "}"` would end a naive scan early.
 */
function declarations(css, file) {
  const text = decomment(css);
  const out = [];
  const stack = [];
  let buf = '';
  let line = 1;
  let bufLine = 1;

  const flush = () => {
    const raw = buf.trim();
    buf = '';
    if (!raw || !raw.includes(':')) return;
    const at = raw.indexOf(':');
    const prop = raw.slice(0, at).trim();
    const value = raw.slice(at + 1).trim();
    if (!/^[-\w]+$/.test(prop)) return; // a selector fragment, not a declaration
    out.push({
      file,
      line: bufLine,
      prop,
      value,
      selector: [...stack].reverse().find((s) => !s.startsWith('@')) || '',
      context: stack.filter((s) => s.startsWith('@')),
    });
  };

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '\n') line++;
    if (ch === '"' || ch === "'") {
      const quote = ch;
      buf += ch;
      for (i++; i < text.length && text[i] !== quote; i++) {
        if (text[i] === '\n') line++;
        buf += text[i];
      }
      buf += quote;
      continue;
    }
    if (ch === '{') {
      stack.push(buf.replace(/\s+/g, ' ').trim());
      buf = '';
      bufLine = line;
    } else if (ch === '}') {
      flush();
      stack.pop();
      bufLine = line;
    } else if (ch === ';') {
      flush();
      bufLine = line;
    } else {
      if (!buf.trim()) bufLine = line;
      buf += ch;
    }
  }
  return out;
}

const sheets = [];
for (const rel of SHEETS) {
  sheets.push({ rel, decls: declarations(await fs.readFile(path.join(ROOT, rel), 'utf8'), rel) });
}
const all = sheets.flatMap((s) => s.decls);
const where = (d) => `${d.file}:${d.line}`;

const isCoarse = (d) => d.context.some((c) => /pointer\s*:\s*coarse/.test(c));
const isPrint = (d) => d.context.some((c) => /^@media[^(]*\bprint\b/.test(c));

/** Split a selector list into its comma-separated members. */
const members = (sel) =>
  sel
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

/** Does this selector list target one of the controls the policy names? */
const targetsControl = (sel) =>
  members(sel).some((m) => {
    const last = m.split(/[\s>+~]+/).filter(Boolean).pop() || '';
    return (
      CONTROL_FAMILY.some((c) => last === c || last.startsWith(`${c}[`) || last.startsWith(`${c}:`)) ||
      /\.(btn|chip|icon-btn|world__btn)\b/.test(last)
    );
  });

/** Top-level whitespace split, respecting parentheses and quotes. */
function tokens(value) {
  const out = [];
  let depth = 0;
  let cur = '';
  for (let i = 0; i < value.length; i++) {
    const ch = value[i];
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (/\s/.test(ch) && depth === 0) {
      if (cur) out.push(cur);
      cur = '';
    } else cur += ch;
  }
  if (cur) out.push(cur);
  return out;
}

/**
 * The smallest number of pixels a length can resolve to, or null when this file
 * has no business guessing. `em` and `%` are reported as their factor so the
 * caller can insist on a floor around them.
 */
function smallestPx(token) {
  const t = token.trim();
  if (/var\(\s*--type-floor\s*\)/.test(t) || /var\(\s*--tap\s*\)/.test(t)) return { floored: true };
  if (/^max\(/i.test(t)) {
    // A max() carrying the floor is the sanctioned way to keep a relative size.
    if (new RegExp(`var\\(\\s*${TYPE_TOKEN}\\s*\\)`).test(t)) return { floored: true };
    return null;
  }
  if (/^clamp\(/i.test(t)) {
    const inner = t.slice(t.indexOf('(') + 1, t.lastIndexOf(')'));
    return smallestPx(tokens(inner.split(',')[0]).join(' '));
  }
  if (/^calc\(/i.test(t) || /^var\(/.test(t)) return null;
  const m = /^(-?[\d.]+)(px|rem|em|pt|%)$/.exec(t);
  if (!m) return null;
  const n = parseFloat(m[1]);
  if (m[2] === 'px') return { px: n };
  if (m[2] === 'rem') return { px: n * 16 };
  if (m[2] === 'pt') return { px: (n * 4) / 3 };
  if (m[2] === 'em') return { factor: n };
  if (m[2] === '%') return { factor: n / 100 };
  return null;
}

/** The size out of a `font-size` value or a `font` shorthand. */
function fontSizeToken(d) {
  if (d.prop === 'font-size') return d.value.split('/')[0].trim();
  if (d.prop !== 'font') return null;
  for (const t of tokens(d.value)) {
    const size = t.split('/')[0];
    if (/^(max|clamp|calc|var)\(/i.test(size) || /^-?[\d.]+(px|rem|em|pt|%)$/.test(size)) return size;
  }
  return null;
}

/* --- The number is written once ------------------------------------------- */

check('the touch minimum is declared once, as a token', () => {
  const decls = all.filter((d) => d.prop === TAP_TOKEN);
  assert.equal(decls.length, 1, `${TAP_TOKEN} is declared ${decls.length} times: ${decls.map(where).join(', ')}`);
  assert.equal(decls[0].value, '44px', `${TAP_TOKEN} is ${decls[0].value}, not 44px`);
});

check('no component restates the touch minimum', () => {
  // This is the whole issue in one check. The rule existed before #34, on one
  // component; what it could not do was stop the next component deciding for
  // itself. A second `44px` anywhere is that happening again.
  const strays = all
    .filter((d) => d.prop !== TAP_TOKEN)
    .filter(
      (d) =>
        TAP_LITERAL.test(d.value) ||
        // 2.75rem is 44px, and is only the minimum being restated when it is
        // sizing a control — `.logo-chip` and the card monogram are 2.75rem for
        // reasons that have nothing to do with a thumb.
        (TAP_LITERAL_REM.test(d.value) && SIZE_PROPS.includes(d.prop) && targetsControl(d.selector))
    )
    .map((d) => `${where(d)}  ${d.selector} { ${d.prop}: ${d.value} }`);
  assert.deepEqual(strays, [], `44px is written outside ${TAP_TOKEN}:\n          ${strays.join('\n          ')}`);
});

check('every kind of control is named in the policy', () => {
  // The policy is only inherited by what it names. Dropping `summary` from the
  // list would not fail anything else here, and would put every disclosure on
  // the site back to 21px.
  const named = all
    .filter((d) => isCoarse(d) && d.prop === 'min-height' && new RegExp(`var\\(\\s*${TAP_TOKEN}\\s*\\)`).test(d.value))
    .map((d) => d.selector)
    .join(' , ');
  assert.ok(named, 'no rule under (pointer: coarse) gives a control min-height: var(--tap)');
  const missing = [...CONTROL_FAMILY, 'label'].filter((c) => !named.includes(c));
  assert.deepEqual(missing, [], `the control policy no longer reaches: ${missing.join(', ')}`);
});

check('the policy outranks the components it has to raise', () => {
  // site.css loads before primitives.css, where `.world__btn` sets its own
  // 2rem. A policy written as a bare element list is one class selector too
  // weak to reach it and loses in silence — which is how the map's own first
  // attempt at this failed, per the note it left behind.
  const policy = all.filter(
    (d) => isCoarse(d) && d.prop === 'min-height' && new RegExp(`var\\(\\s*${TAP_TOKEN}\\s*\\)`).test(d.value)
  );
  const weak = policy.filter((d) => !/:root|:is\(|html/.test(d.selector)).map((d) => `${where(d)}  ${d.selector}`);
  assert.deepEqual(
    weak,
    [],
    `the policy is written at element specificity and will lose to a component:\n          ${weak.join('\n          ')}`
  );
});

/* --- Nothing opts out ------------------------------------------------------ */

check('no control opts out of the minimum under a coarse pointer', () => {
  const exempt = (sel) => TAP_EXEMPT.some(([s]) => sel.includes(s));
  const offenders = all
    .filter((d) => isCoarse(d) && ['min-height', 'min-width', 'height', 'width'].includes(d.prop))
    .filter((d) => targetsControl(d.selector) && !exempt(d.selector))
    .filter((d) => {
      const px = smallestPx(d.value);
      return px && px.px !== undefined && px.px < 44;
    })
    .map((d) => `${where(d)}  ${d.selector} { ${d.prop}: ${d.value} }`);
  assert.deepEqual(
    offenders,
    [],
    `a control is smaller than --tap under a thumb:\n          ${offenders.join('\n          ')}`
  );
});

check('every exemption from the minimum is still a real exemption', () => {
  // An allowlist entry for a selector that no longer exists is an allowlist
  // entry that will one day silently cover something else.
  const missing = [];
  for (const [sel] of TAP_EXEMPT) {
    const found = all.some((d) => isCoarse(d) && d.selector.includes(sel));
    if (!found) missing.push(sel);
  }
  assert.deepEqual(missing, [], `allowlisted but no longer present: ${missing.join(', ')}`);
});

/* --- The type floor -------------------------------------------------------- */

check('the type floor is declared once, as a token', () => {
  const decls = all.filter((d) => d.prop === TYPE_TOKEN);
  assert.equal(decls.length, 1, `${TYPE_TOKEN} is declared ${decls.length} times: ${decls.map(where).join(', ')}`);
  const px = smallestPx(decls[0].value);
  assert.equal(px?.px, TYPE_FLOOR_PX, `${TYPE_TOKEN} is ${decls[0].value}, which is not ${TYPE_FLOOR_PX}px`);
});

check('no absolute type size resolves below the floor', () => {
  const offenders = all
    .filter((d) => !isPrint(d))
    .map((d) => ({ d, token: fontSizeToken(d) }))
    .filter(({ token }) => token)
    .map(({ d, token }) => ({ d, token, px: smallestPx(token) }))
    .filter(({ px }) => px && px.px !== undefined && px.px < TYPE_FLOOR_PX)
    .map(({ d, token }) => `${where(d)}  ${d.selector} { ${d.prop}: … ${token} … }`);
  assert.deepEqual(
    offenders,
    [],
    `set below ${TYPE_FLOOR_PX}px:\n          ${offenders.join('\n          ')}`
  );
});

check('no relative type size can fall below the floor', () => {
  // `small { font-size: .875em }` is not a number anybody can check by reading
  // it. Inside `.prog__meta` at .8125rem it resolved to 11.375px, thirty-two
  // times on the programme finder. A size that shrinks against its parent has
  // to say where it stops.
  const offenders = all
    .filter((d) => !isPrint(d))
    .map((d) => ({ d, token: fontSizeToken(d) }))
    .filter(({ token }) => token)
    .map(({ d, token }) => ({ d, token, px: smallestPx(token) }))
    .filter(({ px }) => px && px.factor !== undefined && px.factor < 1)
    .map(
      ({ d, token }) =>
        `${where(d)}  ${d.selector} { ${d.prop}: … ${token} … }  — wrap it: max(var(${TYPE_TOKEN}), ${token})`
    );
  assert.deepEqual(
    offenders,
    [],
    `shrinks against its parent with no floor:\n          ${offenders.join('\n          ')}`
  );
});

/* --- The control carries its own styling ---------------------------------- */

/** Declarations on a selector list that contains the bare element `select`. */
const bareSelect = all.filter((d) => members(d.selector).includes('select'));

check('a select is styled as a select, not as the inside of a field', () => {
  // The whole of #34's worst symptom. `appearance`, the border, the radius and
  // the chevron were all written `.field select`; `/planner/` puts its eighteen
  // selects in `.picker__slot`, which is not a `.field`, so the site's primary
  // call to action rendered in the browser's default chrome.
  const props = new Set(bareSelect.map((d) => d.prop));
  const missing = ['appearance', 'background-image', 'border', 'border-radius', 'padding', 'font-size'].filter(
    (p) => !props.has(p)
  );
  assert.deepEqual(missing, [], `a select only gets these from its container: ${missing.join(', ')}`);
});

check('no container declares what a select is', () => {
  // A container may say how wide a control is; width is a fact about the
  // column. It may not say what the control is. `padding` is left out on
  // purpose: a narrow column legitimately tightens the chevron's reserve, and
  // `.picker__slot .p-grade` does exactly that.
  const identity = ['appearance', 'border', 'border-radius', 'background-image'];
  const offenders = all
    .filter((d) => identity.includes(d.prop))
    .filter((d) =>
      members(d.selector).some((m) => {
        const parts = m.split(/[\s>]+/).filter(Boolean);
        const last = parts.pop() || '';
        return parts.length > 0 && (last === 'select' || last.startsWith('select['));
      })
    )
    .map((d) => `${where(d)}  ${d.selector} { ${d.prop}: ${d.value} }`);
  assert.deepEqual(
    offenders,
    [],
    `a select's identity is attached to its container:\n          ${offenders.join('\n          ')}`
  );
});

check('a text input is styled as a text input, not as the inside of a field', () => {
  const props = new Set(
    all.filter((d) => members(d.selector).some((m) => /^input\[type="(text|search|number)"\]$/.test(m))).map((d) => d.prop)
  );
  const missing = ['border', 'padding', 'background'].filter((p) => !props.has(p));
  assert.deepEqual(missing, [], `a text input only gets these from its container: ${missing.join(', ')}`);
});

/* The device's theme is deliberately not the site's default (#80). Exercise
   first paint and the actual toggle with an OS that always asks for dark. */
const layoutSource = await fs.readFile(path.join(ROOT, 'src/lib/layout.mjs'), 'utf8');
const firstPaint = layoutSource.match(/<script>\s*([\s\S]*?)<\/script>/)?.[1];
const siteSource = await fs.readFile(path.join(ROOT, 'src/assets/js/site.js'), 'utf8');
const themeCode = siteSource.replace(/^import .*?;\r?\n/gm, '').split('/* --- Mobile navigation')[0];

function themeBrowser(saved, storageBlocked = false) {
  const attributes = new Map([['data-theme', 'light']]);
  const root = {
    dataset: { theme: 'light' },
    getAttribute: (key) => attributes.get(key) || null,
    setAttribute(key, value) {
      attributes.set(key, value);
      if (key === 'data-theme') this.dataset.theme = value;
    },
  };
  const meta = { scheme: {}, colour: {} };
  const source = { media: 'not all' };
  const events = new Map();
  const icons = { '.t-sun': {}, '.t-moon': {} };
  const toggle = {
    querySelector: (selector) => icons[selector],
    addEventListener: (event, callback) => events.set(event, callback),
    setAttribute: (key, value) => attributes.set(key, value),
  };
  const stored = new Map(saved === undefined ? [] : [['ibp-theme', saved]]);
  const context = {
    document: {
      documentElement: root,
      getElementById: () => toggle,
      querySelector: (selector) => selector.includes('color-scheme') ? meta.scheme : meta.colour,
      querySelectorAll: () => [source],
    },
    localStorage: {
      getItem(key) { if (storageBlocked) throw new Error('Storage blocked'); return stored.get(key) || null; },
      setItem(key, value) { if (storageBlocked) throw new Error('Storage blocked'); stored.set(key, value); },
    },
    getComputedStyle: () => ({ getPropertyValue: () => root.dataset.theme === 'dark' ? '#19251F' : '#FBF5EA' }),
    matchMedia: () => ({ matches: true }),
  };
  return { root, meta, source, events, stored, icons, context };
}

check('first paint is light on a dark device unless the visitor saved dark', () => {
  assert.match(layoutSource, /<html[^>]*data-theme="light"/, 'the non-script default is not light');
  assert.ok(firstPaint, 'the first-paint theme script is missing');
  for (const [saved, blocked, expected] of [
    [undefined, false, 'light'], ['dark', false, 'dark'], ['light', false, 'light'],
    ['system', false, 'light'], ['dark', true, 'light'],
  ]) {
    const browser = themeBrowser(saved, blocked);
    vm.runInNewContext(firstPaint, browser.context);
    assert.equal(browser.root.dataset.theme, expected, `saved=${saved}, blocked=${blocked}`);
    assert.equal(browser.meta.scheme.content, expected);
    assert.equal(browser.meta.colour.content, expected === 'dark' ? '#19251F' : '#FBF5EA');
  }
});

check('the site toggle updates the saved theme, browser chrome and globe still together', () => {
  for (const blocked of [false, true]) {
    const browser = themeBrowser(undefined, blocked);
    vm.runInNewContext(firstPaint, browser.context);
    vm.runInNewContext(themeCode, browser.context);
    assert.equal(browser.source.media, 'not all');
    assert.equal(browser.icons['.t-sun'].hidden, false);
    browser.events.get('click')();
    assert.equal(browser.root.dataset.theme, 'dark');
    assert.equal(browser.meta.scheme.content, 'dark');
    assert.equal(browser.meta.colour.content, '#19251F');
    assert.equal(browser.source.media, 'all');
    assert.equal(browser.icons['.t-moon'].hidden, false);
    if (!blocked) assert.equal(browser.stored.get('ibp-theme'), 'dark');
    browser.events.get('click')();
    assert.equal(browser.root.dataset.theme, 'light');
    assert.equal(browser.source.media, 'not all');
  }
});

/* Run the real discovery controller with a small DOM surface. These checks
   exercise first-load delivery and the choices sharing its history and globe. */
const discoverCode = (await fs.readFile(path.join(ROOT, 'src/assets/js/discover.js'), 'utf8'))
  .replace(/^import .*?;\r?\n/gm, '')
  .replace(/import\.meta\.url/g, JSON.stringify('https://example.test/assets/js/discover.js'));
const globeSource = await fs.readFile(path.join(ROOT, 'src/assets/js/globe.js'), 'utf8');
const globeHistorySource = globeSource
  .match(/  const onPop = \(e\) => \{[\s\S]*?\n  \};\n  window.addEventListener\('popstate', onPop\);/)[0]
  .replace(/\n  window.addEventListener\('popstate', onPop\);$/, '');
const globeChoiceSource = globeSource.match(/  function clearChoice\(\) \{[\s\S]*?\n  function select/)[0]
  .replace(/\n  function select$/, '');
const globeShowSource = globeSource.match(/    show\(spec, \{ push = true \} = \{\}\) \{[\s\S]*?\n    \},\n    destroy,/)[0]
  .replace(/,\n    destroy,$/, '');
const globeRegionSource = globeSource.match(/  function goToRegion\([\s\S]*?\n  \}/)[0];

function discoveryBrowser(search = '', lastDegree = {}, cardCount = 13, baseDegree = {}, home = 'dk') {
  const requests = [], timers = [], globalEvents = new Map(), documentEvents = [], photoCalls = [], painted = [];
  const element = (dataset = {}) => ({
    dataset, children: [], options: [], value: '', textContent: '', innerHTML: '', hidden: false,
    events: new Map(), attributes: new Map(), classList: { toggle() {}, remove() {} },
    addEventListener(name, fn) { this.events.set(name, fn); },
    setAttribute(name, value) { this.attributes.set(name, value); },
    toggleAttribute(name, value) { this.attributes.set(name, value); },
    removeAttribute(name) { this.attributes.delete(name); },
    querySelector() { return null; }, querySelectorAll() { return []; },
    replaceChildren(...children) { this.children = children; },
    dispatchEvent(event) { this.events.get(event.type)?.(event); },
    scrollIntoView() {}, focus() {},
  });
  const cards = Array.from({ length: cardCount }, (_, n) => ({ members: [{
    id: `degree-${n}`, f: n % 2 ? 'Business' : 'Engineering', d: 'dk', s: 'here',
    i: 'university', p: 'campus', q: `degree ${n}`, w: '', a: '', m: 0, x: 'grades', ...baseDegree,
  }] }));
  Object.assign(cards.at(-1).members[0], lastDegree);
  const pools = { Engineering: [{ src: '/stored-photo.webp' }] };
  const summary = { counts: { 'deg:dk': cardCount, university: cardCount, campus: cardCount, dk: 1 }, fields: { university: ['Engineering', 'Business'] } };
  const data = { cards: cards.slice(0, 12), total: cards.length, chunk: 48, summary, scopes: { dk: 'here', nl: 'nearby', ca: 'far' },
    regions: { europe: { name: 'Europe', nations: ['dk', 'nl'] } } };
  const ids = Object.fromEntries(['prog-count', 'prog-active', 'discover-results', 'discover-pager', 'discover-prev', 'discover-next-page', 'discover-page', 'f-field', 'f-where', 'f-decided', 'f-q', 'f-reset', 'prog-map', 'prog-filters', 'f-sheet', 'f-sheet-open'].map(id => [id, element()]));
  ids['discover-data'] = { textContent: JSON.stringify(data) };
  ids['place-data'] = { textContent: JSON.stringify({ campus: { name: 'Campus', country: 'dk' } }) };
  const initial = cards.slice(0, 12).map((card, n) => element({ card: String(n), subject: card.members[0].f }));
  ids['discover-results'].children = initial;
  const browser = element();
  ids['discover-results'].closest = () => browser;
  const presets = [['here', { country: 'dk' }], ['nearby', { region: 'europe' }], ['far', { camera: { lat: 0, lon: 0, alt: 99 } }]].map(([scope, view]) => element({ scope, view: JSON.stringify(view) }));
  const world = { figure: element(), setCounts(counts, options) { painted.push({ counts, ...options }); }, globe: null };
  ids['prog-map'].querySelector = () => world.figure;
  const location = new URL('https://example.test/' + search);
  const writes = [];
  const entries = [{ state: null, href: location.href }];
  const history = {
    state: null, cursor: 0,
    pushState(state, _, href) {
      writes.push('push'); this.state = state;
      if (href) location.href = new URL(href, location).href;
      entries.splice(++this.cursor, Infinity, { state, href: location.href });
    },
    replaceState(state, _, href) {
      writes.push('replace'); this.state = state;
      if (href) location.href = new URL(href, location).href;
      entries[this.cursor] = { state, href: location.href };
    },
  };
  const context = {
    document: {
      getElementById: id => ids[id] || null,
      querySelectorAll: selector => selector === '[data-card]' ? initial : selector === '.preset[data-scope]' ? presets : [],
      querySelector: () => null,
      addEventListener: (name, fn, capture = false) => documentEvents.push({ name, fn, capture }),
      createElement: tag => tag === 'template' ? { content: element() } : element(),
      documentElement: { dataset: { home: 'dk' } }, body: { classList: { toggle() {} } },
    },
    enhanceWorld: () => world,
    assignPhotos: (_, photos) => photoCalls.push(photos),
    lightKey: (m) => `${m.i}/${m.id}`,
    settings: () => ({ home }),
    fetch: async url => {
      requests.push(String(url));
      return { ok: true, json: async () => String(url).endsWith('index.json')
        ? { cards, order: cards.map((_, n) => n), names: { university: 'University' }, photos: pools }
        : cards.map(() => '<article>Degree</article>') };
    },
    location, history, URL, URLSearchParams, Event, scrollY: 0, scrollTo() {},
    addEventListener: (name, fn) => globalEvents.set(name, fn),
    setTimeout: fn => timers.push(fn), setInterval: fn => timers.push(fn), clearInterval() {},
    matchMedia: () => ({ matches: false }),
    requestIdleCallback: fn => timers.push(fn),
  };
  context.window = context;
  vm.runInNewContext(discoverCode, context);
  return { requests, timers, globalEvents, documentEvents, photoCalls, painted, ids, presets, location, history, entries, writes, world, pools, summary, context, browser };
}

/* Use globe.js's actual popstate listener, with its drawing operations replaced
   by a visible view value. This catches competing page/globe history handlers. */
function attachHistoryGlobe(browser) {
  let now = 100;
  const api = vm.runInNewContext(`(() => {
    let currentSel = null, restoring = false, popAt = 0, shownAt = -1, lastShowAt = -1;
    let view = 'world', card = false;
    const levels = true, figure = { id: 'discover-map' };
    const regions = new Map([['europe', {}], ['north-america', {}]]);
    const countryFor = id => ({ id });
    const linkedSel = () => null;
    const announceChoice = (sel, extra) => announce(sel ? { ...sel, ...extra } : { kind: null, ...extra });
    const closeCard = () => { card = false; };
    const goHome = () => { view = 'world'; card = false; currentSel = null; announceChoice(null); };
    const goToRegion = id => { view = 'region:' + id; card = true; };
    const goToCountry = country => { view = 'country:' + country.id; card = true; };
    const select = sel => { view = sel.kind + ':' + sel.id; card = true; return true; };
    ${globeHistorySource}
    return {
      pop(event) { popAt++; onPop(event); },
      show(spec) {
        shownAt = popAt; lastShowAt = performance.now();
        if (spec.country) view = 'country:' + spec.country;
        else if (spec.region) view = 'region:' + spec.region;
        else view = 'world';
        card = Boolean(spec.country || spec.region);
        return true;
      },
      reset: goHome,
      get view() { return view; }, get card() { return card; },
    };
  })()`, {
    performance: { now: () => ++now },
    setTimeout: fn => browser.timers.push(fn),
    announce: detail => browser.world.figure.events.get('world:choose')({ detail }),
  });
  browser.world.globe = api;
  const flush = () => { for (const callback of browser.timers.splice(0)) callback(); };
  const travel = async delta => {
    flush();
    browser.history.cursor += delta;
    const entry = browser.entries[browser.history.cursor];
    assert.ok(entry, 'history navigation left the test page');
    browser.history.state = entry.state;
    browser.location.href = entry.href;
    const event = { state: entry.state, timeStamp: ++now };
    browser.globalEvents.get('popstate')(event);
    // Native event dispatch can drain microtasks between listeners. Keep this
    // ordering so a page microtask cannot hide a later globe restoration.
    await Promise.resolve();
    api.pop(event);
  };
  browser.history.back = () => travel(-1);
  return { api, flush, back: browser.history.back, forward: () => travel(1) };
}

/* Execute the real choice memory, public show() and region navigation together.
   Only drawing is replaced, so a door can expose stale selection ownership. */
function attachSelectionGlobe(browser) {
  const pending = [], announced = [];
  const api = vm.runInNewContext(`(() => {
    let currentSel = null, shownAt = -1, popAt = 0, lastShowAt = -1;
    const restoring = false, levels = true, figure = { id: 'discover-map' };
    const view = { lat: 0, lon: 0, alt: 2 }, lv = { level: 'world', region: '', country: '' };
    let selectedCountry = null, lvCam = null, atlasFit = null;
    const countries = new Map(['dk', 'nl', 'ca'].map(id => [id, { id }]));
    const countryFor = id => countries.get(id), holdsSchools = c => countries.has(c.id);
    const geography = { byId: countries }, byId = new Map();
    const regions = new Map([['europe', { id: 'europe', name: 'Europe', members: [{ country: 'dk' }, { country: 'nl' }] }]]);
    const announceChoice = sel => announce(sel ? { ...sel } : { kind: null });
    const closeCard = () => {}, openOnly = () => {}, paintMask = () => {}, light = () => {};
    const setLevel = next => Object.assign(lv, next);
    const toWorldLevel = () => setLevel({ level: 'world', region: '', country: '' });
    const flyTo = target => Object.assign(view, target), regionFrame = () => ({ lat: 50, lon: 10, alt: 1 });
    const narrowMQ = { matches: false }, deskAlt = 2, focusedAtlas = true;
    const regionCard = () => {}; // presentation; this fixture retains real navigation and selection memory
    const goToCountry = (country, { push = true } = {}) => {
      if (push) remember({ kind: 'country', id: country.id });
      setLevel({ level: 'country', country: country.id });
    };
    ${globeChoiceSource}
    ${globeRegionSource}
    const controller = { ${globeShowSource} };
    return {
      show: controller.show,
      chooseCountry: id => goToCountry(countryFor(id)),
      get selection() { return currentSel; },
      get level() { return lv.level; },
    };
  })()`, {
    history: browser.history, performance: { now: () => 100 },
    setTimeout: fn => browser.timers.push(fn),
    announce: detail => { announced.push(detail); pending.push(browser.world.figure.events.get('world:choose')({ detail })); },
  });
  browser.world.globe = api;
  return { api, announced, async settle() {
    await Promise.all(pending.splice(0));
    await settleDiscovery();
    for (const callback of browser.timers.splice(0)) callback();
  } };
}

const settleDiscovery = async () => { for (let n = 0; n < 12; n++) await Promise.resolve(); };
async function discoveryCheck(name, fn) {
  try { await fn(); console.log(`  ok    ${name}`); }
  catch (error) { failures++; console.error(`  FAIL  ${name}\n        ${error.stack}`); }
}

await discoveryCheck('home first load keeps the full catalogue deferred and paints whole-catalogue totals', async () => {
  const browser = discoveryBrowser();
  await browser.world.figure.events.get('world:choose')({ detail: { kind: null } });
  await browser.world.figure.events.get('world:choose')({ detail: { kind: 'country', id: 'nl', restored: true } });
  for (const callback of browser.timers.splice(0)) callback();
  await settleDiscovery();
  assert.equal(browser.ids['prog-count'].innerHTML, '', 'a standing total');
  assert.deepEqual(browser.requests, [], 'a first visit downloaded a filter index or card chunk');
  assert.equal(browser.painted.at(-1).counts.get('deg:dk'), 13, 'the globe counted only the first result page');
  assert.deepEqual([...browser.painted.at(-1).fields.get('university')], ['Engineering', 'Business']);
});

await discoveryCheck('home choices fetch one index, update cards and globe, and Back restores the first page', async () => {
  const browser = discoveryBrowser();
  browser.ids['f-field'].value = 'Business';
  browser.ids['f-field'].events.get('change')({ target: browser.ids['f-field'] });
  await settleDiscovery();
  assert.equal(browser.requests.filter(url => url.endsWith('index.json')).length, 1);
  assert.equal(browser.ids['discover-results'].children.length, 6);
  assert.equal(browser.painted.at(-1).counts.get('deg:dk'), 6);
  assert.equal(browser.photoCalls.at(-1).Engineering[0].src, '/stored-photo.webp', 'loaded photos were not used');
  browser.location.search = '';
  browser.globalEvents.get('popstate')({ state: { page: 0 } });
  assert.equal(browser.ids['f-field'].value, '');
  assert.equal(browser.ids['discover-results'].children.length, 12);
  assert.equal(browser.painted.at(-1).counts.get('deg:dk'), 13);
  browser.presets[1].events.get('click')();
  await settleDiscovery();
  assert.equal(browser.requests.filter(url => url.endsWith('index.json')).length, 1, 'another choice fetched the index again');
  assert.equal(browser.ids['discover-results'].children.length, 0);
  assert.equal(browser.painted.at(-1).counts.get('deg:dk'), undefined);
});

const shownCards = (browser) => browser.ids['discover-results'].children.map((el) => Number(el.dataset.card));

await discoveryCheck('"How places are decided" filters by the ids behind the icons, and an old "open entry" link still works', async () => {
  for (const search of ['', '?open=1', '?decided=open']) {
    const browser = discoveryBrowser(search, { x: 'open' });
    if (!search) {
      browser.ids['f-decided'].value = 'open';
      browser.ids['f-decided'].events.get('change')({ target: browser.ids['f-decided'] });
    }
    await settleDiscovery();
    assert.deepEqual(shownCards(browser), [12], search || 'the control');
    assert.equal(browser.ids['prog-count'].innerHTML, '1 degree');
  }
});

await discoveryCheck('a search finds a word in what you study, after the degrees that have it in their name', async () => {
  const browser = discoveryBrowser('?q=volcanoes', { w: 'spend a summer studying volcanoes' });
  await settleDiscovery();
  assert.deepEqual(shownCards(browser), [12]);
  const both = discoveryBrowser('?q=degree', { q: 'volcanology', w: 'a degree on lava' });
  await settleDiscovery();
  assert.deepEqual(shownCards(both), Array.from({ length: 12 }, (_, n) => n), 'a name match must come first');
  assert.equal(both.ids['prog-count'].innerHTML, '13 degrees');
});

await discoveryCheck('the list starts from the chosen home: its own cards, or the nearest where it has none', async () => {
  const from = async (home, distances, last) => {
    const browser = discoveryBrowser('', last, 13, {}, home);
    assert.ok(browser.ids['discover-results'].attributes.has('data-waiting'), 'another home sees the default one first');
    for (const event of browser.documentEvents.filter((e) => e.name === 'ibp:starting-points')) event.fn({ detail: { distances, home: { code: home } } });
    await settleDiscovery();
    return browser;
  };
  const own = await from('nl', { nl: 'here', dk: 'nearby', ca: 'far' }, { d: 'nl', i: 'dutch-university' });
  assert.equal(shownCards(own)[0], 12, 'the home country does not lead');
  assert.equal(shownCards(own).length, 12);
  const near = await from('us', { dk: 'far', ca: 'nearby' }, { d: 'ca', i: 'canadian-university' });
  assert.equal(shownCards(near)[0], 12, 'a home with no degrees does not start nearby');
});

await discoveryCheck('a direct result-page URL loads its index and only the requested card chunk', async () => {
  const browser = discoveryBrowser('?page=2');
  await settleDiscovery();
  assert.equal(browser.requests.filter(url => url.endsWith('index.json')).length, 1);
  assert.equal(browser.requests.filter(url => /cards-\d+\.json$/.test(url)).length, 1);
  assert.equal(browser.ids['discover-results'].children.length, 1);
  assert.equal(browser.ids['discover-results'].children[0].dataset.card, '12');
});

await discoveryCheck('a region link filters the cards before a globe can start', async () => {
  const browser = discoveryBrowser('#region=europe', { d: 'ca', s: 'far', i: 'canadian-university' });
  await settleDiscovery();
  assert.equal(browser.world.globe, null, 'the test must exercise the list fallback');
  assert.equal(browser.requests.filter(url => url.endsWith('index.json')).length, 1);
  assert.equal(browser.ids['discover-results'].children.length, 12);
  assert.ok(browser.ids['discover-results'].children.every(el => el.dataset.card !== '12'), 'Europe included a Canadian degree');
  assert.match(browser.ids['prog-active'].innerHTML, /Europe/, 'the linked region is not named in the removable filter');
  assert.equal(browser.writes.length, 0, 'loading a region link created another history entry');
});

await discoveryCheck('a linked region keeps compatible distances and replaces an incompatible one', async () => {
  for (const [scope, expected] of [['here', 12], ['nearby', 1], ['far', 13]]) {
    const browser = discoveryBrowser(`?scope=${scope}#region=europe`, { d: 'nl', s: 'nearby', i: 'dutch-university' });
    await settleDiscovery();
    assert.equal(browser.ids['prog-count'].innerHTML, `${expected} degree${expected === 1 ? '' : 's'}`);
    assert.equal(browser.presets[2].attributes.get('aria-pressed'), 'false', 'an incompatible faraway distance stayed selected');
  }
});

await discoveryCheck('Back to a region link restores its filter without a globe', async () => {
  const browser = discoveryBrowser('#region=europe', { d: 'ca', s: 'far', i: 'canadian-university' });
  await settleDiscovery();
  browser.location.hash = '';
  browser.globalEvents.get('popstate')({ state: { page: 0 } });
  assert.equal(browser.ids['discover-results'].children.length, 12);
  assert.equal(browser.ids['prog-count'].innerHTML, '', 'the whole list says a total');
  browser.location.hash = '#region=europe';
  browser.globalEvents.get('popstate')({ state: { page: 0 } });
  assert.equal(browser.ids['prog-count'].innerHTML, '12 degrees');
  assert.match(browser.ids['prog-active'].innerHTML, /Europe/);
});

await discoveryCheck('both clear controls remove a linked region before a fallback reload', async () => {
  for (const resetControl of ['f-reset', 'data-clear-all']) {
    const browser = discoveryBrowser('#region=europe', { d: 'ca', s: 'far', i: 'canadian-university' });
    await settleDiscovery();
    if (resetControl === 'f-reset') browser.ids['f-reset'].events.get('click')();
    else for (const handler of browser.documentEvents.filter(event => event.name === 'click' && !event.capture)) {
      handler.fn({ target: { closest: selector => selector === '[data-clear-all]' ? {} : null } });
    }
    await settleDiscovery();
    assert.equal(browser.ids['prog-count'].innerHTML, '', 'the whole list says a total');
    assert.equal(browser.ids['discover-page'].textContent, 'Page 1');
    assert.equal(browser.location.hash, '', 'clearing left the linked region in the address');
    const reloaded = discoveryBrowser(browser.location.search + browser.location.hash, { d: 'ca', s: 'far', i: 'canadian-university' });
    await settleDiscovery();
    assert.deepEqual(reloaded.requests, [], 'a cleared region returned after reload');
  }
});

await discoveryCheck('a first globe choice finds a country or university beyond the initial cards', async () => {
  for (const detail of [
    { kind: 'country', id: 'nl' },
    { kind: 'place', id: 'remote-university', inst: 'remote-university', country: 'nl' },
  ]) {
    const browser = discoveryBrowser('', { d: 'nl', s: 'nearby', i: 'remote-university', p: 'remote-campus' });
    await browser.world.figure.events.get('world:choose')({ detail });
    await settleDiscovery();
    assert.equal(browser.requests.filter(url => url.endsWith('index.json')).length, 1);
    assert.equal(browser.ids['discover-results'].children.length, 1);
    assert.equal(browser.ids['discover-results'].children[0].dataset.card, '12');
    assert.equal(browser.location.searchParams.get('where'), detail.kind === 'country' ? 'dest:nl' : 'inst:remote-university');
    assert.deepEqual(browser.writes, ['replace'], 'one globe choice added another history action');
  }
});

await discoveryCheck('a distance replaces a precise country choice and Back restores that country', async () => {
  const browser = discoveryBrowser('', { d: 'nl', s: 'nearby', i: 'remote-university', p: 'remote-campus' });
  browser.location.hash = '#country=nl';
  await browser.world.figure.events.get('world:choose')({ detail: { kind: 'country', id: 'nl' } });
  await settleDiscovery();
  const preciseUrl = browser.location.href;
  browser.presets[0].events.get('click')();
  await settleDiscovery();
  assert.equal(browser.location.searchParams.get('scope'), 'here');
  assert.equal(browser.location.searchParams.get('where'), null);
  assert.equal(browser.ids['f-where'].value, '');
  assert.equal(browser.ids['discover-results'].children.length, 12);
  assert.equal(browser.writes.filter(action => action === 'push').length, 1);
  browser.location.href = preciseUrl;
  browser.globalEvents.get('popstate')({ state: { page: 0 } });
  assert.equal(browser.ids['f-where'].value, 'dest:nl');
  assert.equal(browser.ids['discover-results'].children.length, 1);
  assert.equal(browser.ids['discover-results'].children[0].dataset.card, '12');
});

await discoveryCheck('a newer distance wins while a first globe choice waits for its catalogue', async () => {
  const browser = discoveryBrowser('', { d: 'nl', s: 'nearby', i: 'remote-university', p: 'remote-campus' });
  const pendingChoice = browser.world.figure.events.get('world:choose')({ detail: { kind: 'country', id: 'nl' } });
  browser.presets[0].events.get('click')();
  await pendingChoice;
  await settleDiscovery();
  assert.equal(browser.location.searchParams.get('scope'), 'here');
  assert.equal(browser.location.searchParams.get('where'), null);
  assert.equal(browser.ids['discover-results'].children.length, 12);
});

await discoveryCheck('choosing Denmark after Nearby replaces its cards through the real globe choice memory', async () => {
  const browser = discoveryBrowser('', { d: 'nl', s: 'nearby', i: 'dutch-university' });
  const globe = attachSelectionGlobe(browser);
  globe.api.chooseCountry('dk');
  await globe.settle();
  browser.presets[1].events.get('click')();
  await globe.settle();
  assert.equal(browser.location.searchParams.get('scope'), 'nearby');
  assert.equal(browser.ids['discover-results'].children.length, 1);
  globe.api.chooseCountry('dk');
  await globe.settle();
  assert.equal(browser.location.searchParams.get('scope'), null, 'Nearby stayed active after Denmark was chosen');
  assert.equal(browser.location.searchParams.get('where'), 'dest:dk');
  assert.equal(browser.ids['discover-results'].children.length, 12);
  assert.equal(globe.announced.filter(choice => choice.kind === 'country' && choice.id === 'dk').length, 2);
});

await discoveryCheck('public globe views retain valid choice memory and announce when a camera clears it', async () => {
  const browser = discoveryBrowser();
  const globe = attachSelectionGlobe(browser);
  globe.api.chooseCountry('dk');
  await globe.settle();
  const pushes = browser.writes.filter(action => action === 'push').length;
  assert.equal(globe.api.show({ country: 'dk' }), true);
  assert.equal(browser.writes.filter(action => action === 'push').length, pushes, 'showing the same country duplicated history');
  assert.equal(globe.api.show({ country: 'unknown' }, { push: false }), false);
  assert.equal(globe.api.selection?.id, 'dk', 'an invalid view forgot the current country');
  assert.equal(globe.api.show({ region: 'unknown' }, { push: false }), false);
  assert.equal(globe.api.selection?.id, 'dk');
  assert.equal(globe.api.show({ camera: { lat: 0, lon: 0, alt: 2 } }), true);
  await globe.settle();
  assert.equal(globe.api.selection, null);
  assert.equal(globe.announced.at(-1).kind, null, 'a camera view did not clear the page filter');
  assert.equal(browser.location.searchParams.get('where'), null);
});

const chooseCountryOnGlobe = async (browser, globe, id = 'ca') => {
  globe.flush();
  browser.history.replaceState({ ...(browser.history.state || {}), world: 'discover-map', sel: browser.history.state?.sel || null }, '');
  browser.history.pushState({ world: 'discover-map', sel: { kind: 'country', id }, cam: null }, '', `#country=${id}`);
  globe.api.show({ country: id });
  await browser.world.figure.events.get('world:choose')({ detail: { kind: 'country', id } });
  await settleDiscovery();
};

await discoveryCheck('Back through subject and result pages keeps the selected door on the globe', async () => {
  for (const startAtCountry of [false, true]) {
    const browser = discoveryBrowser('', { d: 'ca', s: 'far', i: 'canadian-university' }, 30);
    const globe = attachHistoryGlobe(browser);
    if (startAtCountry) await chooseCountryOnGlobe(browser, globe);
    browser.presets[0].events.get('click')();
    globe.flush();
    await settleDiscovery();
    assert.equal(browser.history.state.sel, undefined, 'the door inherited an old country selection');
    browser.ids['f-field'].value = 'Engineering';
    browser.ids['f-field'].events.get('change')({ target: browser.ids['f-field'] });
    browser.browser.dataset.view = 'list'; // List changes the same elements, without a history entry.
    await settleDiscovery();
    await browser.ids['discover-next-page'].events.get('click')();
    await settleDiscovery();
    globe.back();
    await settleDiscovery();
    globe.flush();
    assert.equal(globe.api.view, 'country:dk', 'Back from Next reset the globe despite the same selected door');
    assert.equal(browser.ids['f-field'].value, 'Engineering');
    assert.equal(browser.browser.dataset.view, 'list');
    globe.back();
    await settleDiscovery();
    globe.flush();
    assert.equal(globe.api.view, 'country:dk', 'Back from the subject reset the globe despite the selected door');
    assert.equal(browser.ids['f-field'].value, '');
    assert.equal(browser.presets[0].attributes.get('aria-pressed'), 'true');
  }
});

await discoveryCheck('a country view survives subject and filter-sheet history without a hash', async () => {
  const browser = discoveryBrowser('', { d: 'ca', s: 'far', i: 'canadian-university' });
  const globe = attachHistoryGlobe(browser);
  await chooseCountryOnGlobe(browser, globe);
  browser.ids['f-field'].value = 'Engineering';
  browser.ids['f-field'].events.get('change')({ target: browser.ids['f-field'] });
  await settleDiscovery();
  assert.equal(browser.location.hash, '');
  assert.equal(browser.history.state.sel.id, 'ca');
  browser.ids['f-sheet-open'].events.get('click')();
  browser.ids['f-field'].value = '';
  browser.ids['f-field'].events.get('change')({ target: browser.ids['f-field'] });
  browser.history.back();
  await settleDiscovery();
  globe.flush();
  assert.equal(globe.api.view, 'country:ca');
  assert.equal(browser.history.state.sel.id, 'ca', 'Show dropped the globe source of the retained country');
  globe.back();
  await settleDiscovery();
  globe.flush();
  assert.equal(globe.api.view, 'country:ca');
  assert.equal(browser.ids['f-field'].value, 'Engineering');
  assert.equal(browser.painted.at(-1).counts.get('deg:dk'), 6, 'restored globe-owned geography was repainted as a manual filter');
});

await discoveryCheck('Back from a country result page retains its globe selection and subject', async () => {
  const browser = discoveryBrowser('', {}, 30, { d: 'ca', s: 'far', i: 'canadian-university' });
  const globe = attachHistoryGlobe(browser);
  await chooseCountryOnGlobe(browser, globe);
  browser.ids['f-field'].value = 'Engineering';
  browser.ids['f-field'].events.get('change')({ target: browser.ids['f-field'] });
  await settleDiscovery();
  await browser.ids['discover-next-page'].events.get('click')();
  await settleDiscovery();
  globe.back();
  await settleDiscovery();
  globe.flush();
  assert.equal(globe.api.view, 'country:ca');
  assert.equal(browser.history.state.sel.id, 'ca');
  assert.equal(browser.ids['f-field'].value, 'Engineering');
  assert.equal(browser.ids['discover-results'].children.length, 12);
});

await discoveryCheck('both clear controls reset a globe country, and sheet Show/Back/Forward retain that reset', async () => {
  for (const resetControl of ['f-reset', 'data-clear-all']) {
    const browser = discoveryBrowser('', { d: 'ca', s: 'far', i: 'canadian-university' });
    const globe = attachHistoryGlobe(browser);
    await chooseCountryOnGlobe(browser, globe);
    if (resetControl === 'f-reset') browser.ids['f-sheet-open'].events.get('click')();
    if (resetControl === 'f-reset') browser.ids['f-reset'].events.get('click')();
    else for (const handler of browser.documentEvents.filter(event => event.name === 'click' && !event.capture)) {
      handler.fn({ target: { closest: selector => selector === '[data-clear-all]' ? {} : null } });
    }
    await settleDiscovery();
    assert.equal(globe.api.view, 'world');
    assert.equal(globe.api.card, false);
    assert.equal(browser.history.state.sel, undefined, 'reset kept the obsolete country metadata');
    if (resetControl === 'f-reset') browser.history.back(); // The sheet's Show action.
    await settleDiscovery();
    globe.flush();
    assert.equal(browser.location.search, '');
    assert.equal(globe.api.view, 'world', 'closing the reset sheet reopened its old country');
    assert.equal(globe.api.card, false);
    assert.equal(browser.history.state.sel, undefined);
    globe.back();
    await settleDiscovery();
    globe.flush();
    assert.equal(globe.api.view, 'country:ca');
    assert.equal(browser.ids['f-where'].value, 'dest:ca');
    globe.forward();
    await settleDiscovery();
    globe.flush();
    assert.equal(globe.api.view, 'world', 'Forward to reset reopened the country');
    assert.equal(globe.api.card, false);
    assert.equal(browser.ids['f-where'].value, '');
  }
});

await discoveryCheck('a newer door choice cancels a pending sheet-close camera reset', async () => {
  const browser = discoveryBrowser('', { d: 'ca', s: 'far', i: 'canadian-university' });
  const globe = attachHistoryGlobe(browser);
  await chooseCountryOnGlobe(browser, globe);
  browser.ids['f-sheet-open'].events.get('click')();
  browser.ids['f-reset'].events.get('click')();
  await browser.history.back();
  browser.presets[0].events.get('click')();
  await settleDiscovery();
  globe.flush();
  assert.equal(browser.location.searchParams.get('scope'), 'here');
  assert.equal(globe.api.view, 'country:dk');
});

await discoveryCheck('a manual Where change stops inheriting the globe country', async () => {
  const browser = discoveryBrowser('', { d: 'ca', s: 'far', i: 'canadian-university' });
  const globe = attachHistoryGlobe(browser);
  await chooseCountryOnGlobe(browser, globe);
  browser.ids['f-where'].value = 'dest:dk';
  browser.ids['f-where'].events.get('change')({ target: browser.ids['f-where'] });
  await settleDiscovery();
  assert.equal(browser.history.state.sel, undefined);
  assert.equal(browser.painted.at(-1).counts.get('deg:ca'), undefined);
  assert.equal(browser.painted.at(-1).counts.get('deg:dk'), 12);
});

await discoveryCheck('Back retains ownership of a globe place when restoring its filter entry', async () => {
  const browser = discoveryBrowser('', { d: 'ca', s: 'far', p: 'remote-campus' });
  const globe = attachHistoryGlobe(browser);
  browser.history.pushState({ world: 'discover-map', sel: { kind: 'place', id: 'campus' } }, '', '#place=campus');
  await browser.world.figure.events.get('world:choose')({ detail: { kind: 'place', id: 'campus' } });
  await settleDiscovery();
  browser.ids['f-field'].value = 'Engineering';
  browser.ids['f-field'].events.get('change')({ target: browser.ids['f-field'] });
  await settleDiscovery();
  globe.back();
  await settleDiscovery();
  globe.flush();
  assert.equal(globe.api.view, 'place:campus');
  assert.equal(browser.painted.at(-1).counts.get('deg:ca'), 1, 'a restored globe place dimmed its neighbours as a manual filter');
});

// The narrow comparison-card layout must let long degree paths wrap. A
// long qualifier inside Basics previously overflowed a 390px dialogue.
check('mobile degree-path qualifiers wrap without widening the panel', () => {
  const rules = all.filter(d => d.selector === '.paths .paths__table small' &&
    d.context.some(c => /^@media\s*\(max-width:\s*52rem\)/.test(c)));
  const value = prop => rules.filter(d => d.prop === prop).at(-1)?.value;
  assert.equal(value('display'), 'block');
  assert.equal(value('white-space'), 'normal');
  assert.equal(value('overflow-wrap'), 'anywhere');
  assert.equal(value('margin-left'), '0');
});

console.log(failures ? `\n${failures} failing\n` : '\nAll control guards pass\n');
process.exit(failures ? 1 : 0);
