// A refreshable tactile pin array (a "shape display") drawn in isometric SVG + SMIL.
// Each touch pattern makes every pin's height a function of one coordinate (distance from the
// touch point, or position along a sweep), so pins are grouped into buckets: one animated column
// per bucket in <defs>, and every pin is a <use> of its bucket. Colour follows height: tops via an
// animated fill, sides via a gradient fixed in the column's own frame.
import { ISO_X as C, ISO_Y as SN, mix, norm, lambert } from './geo.js';

export const T = 6;            // loop, s
const FPS = 20;
const FRAMES = T * FPS;
export const H0 = 0.56;        // rest height of a pin (world units)
const HMAX = 2.2;              // top of the side gradient
const PIN = 0.8;               // pin width (pitch 1)

export const PATTERNS = ['tap', 'press', 'heartbeat', 'wave', 'buzz', 'braille'];
export const INFO = {
  tap: { label: 'TAP', note: '2 × 20 ms pulse', kind: 'radial' },
  press: { label: 'PRESS', note: 'static load · 0.9 N', kind: 'radial' },
  heartbeat: { label: 'HEARTBEAT', note: 'lub-dub · 50 bpm', kind: 'radial' },
  wave: { label: 'WAVE', note: 'swipe · 120 mm/s', kind: 'sweep' },
  buzz: { label: 'BUZZ', note: '175 Hz LRA · 3 bursts', kind: 'radial' },
  braille: { label: 'BRAILLE', note: 'reads · HELLO', kind: 'braille' },
};

// Braille: dots 1-2-3 down the left column of a cell, 4-5-6 down the right.
const LETTERS = { H: [1, 2, 5], E: [1, 5], L: [1, 2, 3], O: [1, 3, 5] };
const WORD = 'HELLO';
const BR_I0 = 1, BR_J0 = 6;          // where the word starts on the big array (cells 2 x 3, 1 column apart)
/** Which braille dot (1..6) pin (i, j) is, or 0. Big arrays spell WORD; small ones show one cell. */
export function brailleDot(i, j, n) {
  if (n >= 14) {
    const k = Math.floor((i - BR_I0) / 3), c = (i - BR_I0) % 3, r = j - BR_J0;
    if (i < BR_I0 || k >= WORD.length || c > 1 || r < 0 || r > 2) return 0;
    const dot = c * 3 + r + 1;
    return LETTERS[WORD[k]].includes(dot) ? dot : 0;
  }
  // small array: one cell, dots on every other pin, centred
  const c = (i - 2) / 2, r = (j - 1) / 2;
  if (![0, 1].includes(c) || ![0, 1, 2].includes(r)) return 0;
  return c * 3 + r + 1;
}
export const BRAILLE_ROW = BR_J0 + 1;
const brRise = (i) => 0.6 + 0.13 * (i - BR_I0);
const brProbeX = (t) => BR_I0 + 0.5 + (t - 0.95) / 0.13;
const brEnd = BR_I0 + 3 * WORD.length - 2.5;

const g = (x, s) => Math.exp(-(x / s) * (x / s));
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** A ring wave leaving the touch point at t0 (also its copy from the previous loop, for a seamless wrap). */
function ripple(q, t, t0, amp, v = 6.5, decay = 1.4) {
  let h = 0;
  for (const s of [t0, t0 - T]) {
    const tau = t - s;
    if (tau <= 0) continue;
    const x = q - v * tau;
    h += (amp * Math.exp(-tau / decay)) / (1 + 0.16 * q) * (g(x, 0.72) - 0.5 * g(x + 1.5, 0.85));
  }
  return h;
}

const TAPS = [1.1, 3.7];
const BEATS = [[1.25, 1.6], [1.52, 1.0], [2.45, 1.6], [2.72, 1.0], [3.65, 1.6], [3.92, 1.0]];
const BURSTS = [[1.1, 1.55], [1.85, 2.3], [2.6, 3.9]];
const burstEnv = (t) => BURSTS.reduce((m, [a, b]) => Math.max(m, sstep(a, a + 0.06, t) * (1 - sstep(b - 0.1, b, t))), 0);
const pressDepth = (t) => (t < 3.3 ? sstep(1.25, 1.9, t) * (0.46 + 0.02 * Math.sin(2 * Math.PI * 6 * t)) : 0.46 * (1 - sstep(3.3, 3.42, t)));
const sweepPos = (t, n) => -1.5 + (n + 3) * clamp((t - 0.9) / 2.7, 0, 1.25);
const sweepAmp = (t) => sstep(0.75, 1.1, t) * (1 - sstep(3.3, 3.9, t));

/** Height of a pin (world units). q = bucket coordinate, par = +-1 checkerboard parity, f = frame. */
export function height(pattern, q, par, t, f, n) {
  let h = H0 + 0.035 * Math.sin(2 * Math.PI * (2 * t / T) - 0.55 * q);
  switch (pattern) {
    case 'tap':
      for (const t0 of TAPS) {
        h += ripple(q, t, t0, 1.75);
        if (q < 1.2) h -= 0.22 * g(t - t0 - 0.06, 0.07);
      }
      break;
    case 'press': {
      const d = pressDepth(t);
      h += -d * g(q, 1.35) + 0.9 * d * g(q - 2.5, 0.85);
      h += ripple(q, t, 3.4, 1.4, 6.0);
      break;
    }
    case 'heartbeat':
      for (const [t0, a] of BEATS) h += ripple(q, t, t0, a, 5.5, 1.1);
      break;
    case 'wave': {
      const y = q + 0.5 - sweepPos(t, n);
      h += sweepAmp(t) * (1.3 * g(y, 0.8) - 0.45 * g(y + 1.9, 0.9) + 0.15 * g(y + 3.7, 1.0));
      break;
    }
    case 'buzz': {
      const e = burstEnv(t);
      h += e * (0.3 * g(q, 2.2) + 0.6 * par * (f % 2 ? 1 : -1) * Math.exp(-q / 2.6));
      break;
    }
    case 'braille': {
      if (!par) break;
      if (n >= 14) {
        const a = brRise(q), b = 4.3 + 0.05 * q;
        h += 0.95 * sstep(a, a + 0.2, t) * (1 - sstep(b, b + 0.3, t)) + 0.14 * g(t - a - 0.24, 0.07);
      } else {
        [...WORD].forEach((ch, k) => {
          if (!LETTERS[ch].includes(par)) return;
          const a = 0.4 + k * 1.05, b = a + 0.85;
          h += 0.95 * sstep(a, a + 0.15, t) * (1 - sstep(b - 0.15, b, t));
        });
      }
      break;
    }
  }
  return Math.max(0.06, h);
}

/** Probe tip height above the pin surface under it, and (for the sweep) its x. */
export function probe(pattern, t, n) {
  const hover = 2.4;
  const down = (a, b) => 1 - sstep(a, b, t);   // hover -> touching
  const up = (a, b) => sstep(a, b, t);         // touching -> hover
  let k = 1;
  let x = null;
  switch (pattern) {
    case 'tap':
      if (t < 1.1) k = down(0.55, 1.1);
      else if (t < 3.2) k = (0.9 / hover) * sstep(1.1, 1.45, t);
      else if (t < 3.7) k = (0.9 / hover) * down(3.2, 3.7);
      else k = up(3.7, 4.6);
      break;
    case 'press': k = t < 1.25 ? down(0.5, 1.25) : t < 3.3 ? 0 : up(3.3, 4.4); break;
    case 'heartbeat': k = t < 1.0 ? down(0.4, 1.0) : t < 4.6 ? 0 : up(4.6, 5.5); break;
    case 'buzz': k = t < 1.0 ? down(0.45, 1.0) : t < 4.0 ? 0 : up(4.0, 4.9); break;
    case 'braille': {
      const x0 = brProbeX(0.95);
      k = t < 0.95 ? down(0.4, 0.95) : t < 2.95 ? 0 : up(2.95, 3.5);
      x = t < 0.95 ? x0 : t < 3.6 ? Math.min(brProbeX(t), brEnd) : brEnd + (x0 - brEnd) * sstep(3.6, 5.4, t);
      break;
    }
    case 'wave': {
      k = t < 0.9 ? down(0.3, 0.9) : t < 3.5 ? 0 : up(3.5, 4.1);
      const x0 = sweepPos(0.9, n), x1 = sweepPos(3.5, n);
      x = t < 0.9 ? x0 : t < 3.5 ? sweepPos(t, n) : t < 4.1 ? x1 : x1 + (x0 - x1) * sstep(4.1, 5.7, t);
      x = clamp(x, 0.5, n - 0.5);
      break;
    }
  }
  return { lift: hover * k, x };
}

/** Moments a touch lands or releases (for the light rings), with strength. */
export function events(pattern) {
  return {
    tap: TAPS.map((t) => [t, 1]),
    press: [[1.25, 0.5], [3.4, 1]],
    heartbeat: BEATS.map(([t, a]) => [t, a / 1.6]),
    wave: [],
    buzz: BURSTS.map(([a]) => [a, 0.7]),
    braille: [],
  }[pattern];
}

/** Overall intensity 0..1 (glow) and the drive signal drawn in the scope. */
export function energy(pattern, t) {
  switch (pattern) {
    case 'tap': return Math.max(...TAPS.map((t0) => (t >= t0 ? Math.exp(-(t - t0) / 0.5) : 0)));
    case 'press': return 0.55 * pressDepth(t) / 0.46 + (t >= 3.4 ? Math.exp(-(t - 3.4) / 0.45) : 0);
    case 'heartbeat': return Math.max(...BEATS.map(([t0, a]) => (t >= t0 ? (a / 1.6) * Math.exp(-(t - t0) / 0.3) : 0)));
    case 'wave': return 0.8 * sweepAmp(t);
    case 'buzz': return burstEnv(t);
    case 'braille': return 0.45 * sstep(0.6, 0.9, t) * (1 - sstep(4.2, 4.8, t));
  }
  return 0;
}

export function drive(pattern, t) {
  const car = Math.sin(2 * Math.PI * 9 * t);
  switch (pattern) {
    case 'tap': return car * Math.max(...TAPS.map((t0) => (t >= t0 ? Math.exp(-(t - t0) / 0.09) : 0)));
    case 'press': return 0.85 * pressDepth(t) / 0.48 * (1 - 0.6 * sstep(1.25, 1.9, t)) + 0.1 * car * (g(t - 1.3, 0.05) + g(t - 3.38, 0.05)) - 0.25 * g(t - 3.42, 0.06);
    case 'heartbeat': return car * Math.max(...BEATS.map(([t0, a]) => (t >= t0 ? (a / 1.6) * Math.exp(-(t - t0) / 0.07) : 0)));
    case 'wave': return car * sweepAmp(t) * (0.55 + 0.45 * Math.sin(Math.PI * clamp((t - 0.9) / 2.6, 0, 1)));
    case 'buzz': return Math.sin(2 * Math.PI * 14 * t) * burstEnv(t);
    case 'braille': {
      let v = 0;
      for (let i = BR_I0; i < BR_I0 + 3 * WORD.length - 1; i++) {
        if ((i - BR_I0) % 3 === 2) continue;
        v += Math.sin(2 * Math.PI * 30 * (t - brRise(i))) * g(t - brRise(i) - 0.05, 0.035);
      }
      return v;
    }
  }
  return 0;
}

// ---------------------------------------------------------------------------------------------

/** Colour of a pin top for a height. */
export function topColor(th, h) {
  if (h < H0) return mix(th.pinTop, th.pinDent, (H0 - h) / 0.4);
  const e = (h - H0) / 1.25;
  const st = th.pinRamp; // [[pos, colour], ...]
  for (let k = 1; k < st.length; k++) {
    if (e <= st[k][0]) return mix(st[k - 1][1], st[k][1], (e - st[k - 1][0]) / (st[k][0] - st[k - 1][0]));
  }
  return st[st.length - 1][1];
}

/** Keep only the frames that linear interpolation cannot reproduce within tol. */
export function keyframes(vals, tol) {
  const keep = [0];
  let a = 0;
  for (let b = 2; b < vals.length; b++) {
    let ok = true;
    for (let k = a + 1; k < b; k++) {
      const lin = vals[a] + ((vals[b] - vals[a]) * (k - a)) / (b - a);
      if (Math.abs(lin - vals[k]) > tol) { ok = false; break; }
    }
    if (!ok) { keep.push(b - 1); a = b - 1; }
  }
  keep.push(vals.length - 1);
  return keep;
}

export function anim(attr, values, keys, extra = '', kind = 'animate') {
  const kt = keys.map((k) => +(k / (FRAMES)).toFixed(4));
  return `<${kind} attributeName="${attr}" values="${keys.map((k) => values[k]).join(';')}" keyTimes="${kt.join(';')}" dur="${T}s" repeatCount="indefinite"${extra}/>`;
}

/** Sample f(t) at every frame (frame FRAMES = frame 0, so loops close). */
export function sample(fn) {
  const out = [];
  for (let f = 0; f <= FRAMES; f++) out.push(fn((f % FRAMES) / FPS, f % FRAMES));
  return out;
}

/**
 * The array. opts: { n, S, ox, oy, pattern, src: [i, j], theme, id, probeAt: bool }
 * ox, oy = screen position of world (0, 0, 0) (the back corner of the pin grid).
 * Returns { defs, pins (array of {d: diag, svg}), P, top(i,j,t) }.
 */
export function pinArray({ n, S, ox, oy, pattern, src, theme: th, id = 'p' }) {
  const P = (x, y, z) => [ox + (x - y) * S * C, oy + (x + y) * S * SN - z * S];
  const kind = INFO[pattern].kind;
  const keyOf = (i, j) => {
    if (kind === 'sweep') return { key: `${i}`, q: i, par: 1 };
    if (kind === 'braille') {
      const dot = brailleDot(i, j, n);
      return n >= 14 || !dot ? { key: `${i}${dot ? 'd' : 'n'}`, q: i, par: dot } : { key: `d${dot}`, q: i, par: dot };
    }
    const d = Math.round(Math.hypot(i - src[0], j - src[1]) * 2) / 2;
    const par = (i + j) % 2 ? 1 : -1;
    return pattern === 'buzz' ? { key: `${d}${par > 0 ? 'a' : 'b'}`, q: d, par } : { key: `${d}`, q: d, par: 1 };
  };

  const w = PIN * S;
  const topD = `M0 0L${(w * C).toFixed(1)} ${(w * SN).toFixed(1)}L0 ${(2 * w * SN).toFixed(1)}L${(-w * C).toFixed(1)} ${(w * SN).toFixed(1)}Z`;
  const buckets = new Map();
  const pins = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const b = keyOf(i, j);
    if (!buckets.has(b.key)) buckets.set(b.key, { ...b, idx: buckets.size });
    const [x, y] = P(i + (1 - PIN) / 2, j + (1 - PIN) / 2, 0);
    pins.push({ i, j, d: i + j, svg: `<use href="#${id}${buckets.get(b.key).idx}" x="${x.toFixed(1)}" y="${y.toFixed(1)}"/>` });
  }
  pins.sort((a, b) => a.d - b.d || a.i - b.i);

  const hpx = (HMAX * S).toFixed(0);
  let defs = `<linearGradient id="${id}gy" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="${hpx}">${th.sideY.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>`
    + `<linearGradient id="${id}gx" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="${hpx}">${th.sideX.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>`;

  const heights = new Map();
  for (const b of buckets.values()) {
    const hs = sample((t, f) => height(pattern, b.q, b.par, t, f, n));
    heights.set(b.key, hs);
    const px = hs.map((h) => h * S);
    const keys = keyframes(px, 0.55);
    const hv = px.map((v) => Math.round(v));
    const ty = hv.map((v) => `0 ${-v}`);
    const fill = hs.map((h) => topColor(th, h));
    const k = b.idx;
    defs += `<rect id="${id}r${k}" width="${w.toFixed(1)}" height="${hv[0]}">${anim('height', hv, keys)}</rect>`
      + `<g id="${id}${k}">`
      + `<use href="#${id}r${k}" fill="url(#${id}gy)" transform="matrix(${C} ${SN} 0 -1 ${(-w * C).toFixed(1)} ${(w * SN).toFixed(1)})"/>`
      + `<use href="#${id}r${k}" fill="url(#${id}gx)" transform="matrix(${-C} ${SN} 0 -1 ${(w * C).toFixed(1)} ${(w * SN).toFixed(1)})"/>`
      + `<path d="${topD}" fill="${fill[0]}" stroke="${th.pinEdge}" stroke-width=".7" transform="translate(${ty[0]})">`
      + anim('transform', ty, keys, ' type="translate"', 'animateTransform') + anim('fill', fill, keys) + '</path></g>';
  }

  const bucketHeights = (i, j) => heights.get(keyOf(i, j).key);
  return { defs, pins, P, bucketHeights };
}

// ---------------------------------------------------------------------------------------------
// The probe: a long hexagonal rod with a pointed tip, coming down from above.

function hexRing(r, z, rot = Math.PI / 6) {
  return [...Array(6).keys()].map((k) => [r * Math.cos(rot + (k * Math.PI) / 3), r * Math.sin(rot + (k * Math.PI) / 3), z]);
}

/** Visible faces of a convex solid (outward normals from the solid's own centre), back to front. */
function solid(verts, faces) {
  const c0 = verts.reduce((s, v) => [s[0] + v[0] / verts.length, s[1] + v[1] / verts.length, s[2] + v[2] / verts.length], [0, 0, 0]);
  const out = [];
  for (const f of faces) {
    const p = f.map((i) => verts[i]);
    const e1 = [p[1][0] - p[0][0], p[1][1] - p[0][1], p[1][2] - p[0][2]];
    const e2 = [p[2][0] - p[0][0], p[2][1] - p[0][1], p[2][2] - p[0][2]];
    let nn = norm([e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]);
    const c = p.reduce((s, q) => [s[0] + q[0] / p.length, s[1] + q[1] / p.length, s[2] + q[2] / p.length], [0, 0, 0]);
    if (nn[0] * (c[0] - c0[0]) + nn[1] * (c[1] - c0[1]) + nn[2] * (c[2] - c0[2]) < 0) nn = nn.map((x) => -x);
    if (nn[0] + nn[1] + nn[2] <= 0.02) continue;
    out.push({ pts: p, n: nn, depth: c[0] + c[1] + c[2] });
  }
  return out.sort((a, b) => a.depth - b.depth);
}

function prismFaces(r0, r1, z0, z1) {
  const a = hexRing(r0, z0), b = hexRing(r1, z1);
  const v = [...a, ...b];
  const f = [[5, 4, 3, 2, 1, 0], [6, 7, 8, 9, 10, 11]];
  for (let k = 0; k < 6; k++) f.push([k, (k + 1) % 6, ((k + 1) % 6) + 6, k + 6]);
  return { v, f };
}

/** Static faces of the probe with its tip at the origin. Returns SVG (screen coords relative to tip). */
export function probeSvg(S, th) {
  const P = (x, y, z) => [(x - y) * S * C, (x + y) * S * SN - z * S];
  const parts = [];
  const tip = { v: [[0, 0, 0], ...hexRing(0.2, 0.62)], f: [[0, 1, 2], [0, 2, 3], [0, 3, 4], [0, 4, 5], [0, 5, 6], [0, 6, 1], [6, 5, 4, 3, 2, 1]] };
  parts.push({ s: tip, col: (n) => mix(th.probeLo, th.probeHi, lambert(n) * 0.85) });
  const collar = prismFaces(0.2, 0.28, 0.62, 0.78);
  parts.push({ s: collar, col: (n) => mix(th.probeLo, th.probeHi, lambert(n)) });
  const led = prismFaces(0.29, 0.29, 0.78, 0.92);
  parts.push({ s: led, col: (n) => mix(th.mintLo, th.mintHi, 0.35 + 0.65 * lambert(n)) });
  const rod = prismFaces(0.25, 0.25, 0.9, 14);
  parts.push({ s: rod, col: (n) => mix(th.probeLo, th.probeHi, lambert(n)) });
  let out = '';
  for (const p of parts) {
    for (const fc of solid(p.s.v, p.s.f)) {
      const d = 'M' + fc.pts.map((q) => P(...q).map((v) => v.toFixed(1)).join(' ')).join('L') + 'Z';
      out += `<path d="${d}" fill="${p.col(fc.n)}" stroke="${p.col(fc.n)}" stroke-width=".5" stroke-linejoin="round"/>`;
    }
  }
  return out;
}

export { norm, sstep, clamp, g, FRAMES, FPS };
