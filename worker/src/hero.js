// The live hero: a SCARA arm with a parallel gripper picks a low-poly object off a tactile floor.
// Fingertip taxels light up on contact, the contact becomes a haptic waveform for the operator,
// and the floor ripples when the object is set down. Everything is SMIL so it plays inside a
// GitHub README; each request gets a different trial.
import {
  THEMES, OBJECTS, boxFaces, polyhedron, makeProjector, lambert, mix, poly, f1, esc, ISO_X, ISO_Y,
} from './geo.js';
import { FONT_CSS } from './fonts.js';

export const W = 1200;
export const H = 600;
const S = 44;                 // px per cell
const N = 6;                  // floor is N x N cells
const P = makeProjector(862, 262, S);
const BASE = [-0.5, -0.5];
const L1 = 4.4, L2 = 4.2;
const ZB = 3.1;               // pedestal height
const Z1 = ZB + 0.25;         // link 1 bottom
const Z2 = Z1 + 0.42;         // link 2 bottom
const FINGER = 0.62;          // finger length
const T = 6.4;                // loop length, s
const DT = 0.1;
const FRAMES = Math.round(T / DT);
const HOME = [1.3, 0.7];
const HOVER = 2.1;

const smooth = (x) => x * x * (3 - 2 * x);

function ik([tx, ty]) {
  const rx = tx - BASE[0], ry = ty - BASE[1];
  const d = Math.min(Math.max(Math.hypot(rx, ry), Math.abs(L1 - L2) + 0.05), L1 + L2 - 0.05);
  const c2 = (d * d - L1 * L1 - L2 * L2) / (2 * L1 * L2);
  const t2 = -Math.acos(Math.max(-1, Math.min(1, c2)));
  const t1 = Math.atan2(ry, rx) - Math.atan2(L2 * Math.sin(t2), L1 + L2 * Math.cos(t2));
  return [t1, t2];
}

function floorTop(i, j) {
  return 0.16 + 0.06 * (0.5 + 0.5 * Math.sin(i * 1.3 + j * 0.7));
}

/** Keyframes -> a function t -> arm state. */
function timeline(cmd, cell, slip) {
  const target = [cell[0] + 0.5, cell[1] + 0.5];
  const z0 = floorTop(...cell);
  const obj = OBJECTS[cmd];
  const poke = cmd === 'poke';
  const zGrasp = poke ? z0 + FINGER - 0.08 : z0 + 0.06 + FINGER;
  const gOpen = 1.05;
  const gShut = poke ? 0.16 : obj.width + 0.14;
  const drop = slip ? 0.22 : 0;
  // [time, where, zg, grip, holding]
  const K = poke ? [
    [0.0, HOME, HOVER, gShut, 0], [1.0, target, HOVER, gShut, 0], [1.55, target, zGrasp, gShut, 0],
    [1.9, target, zGrasp, gShut, 0], [2.5, target, HOVER, gShut, 0], [2.6, target, HOVER, gShut, 0],
    [3.6, HOME, HOVER, gShut, 0], [T, HOME, HOVER, gShut, 0],
  ] : [
    [0.0, HOME, HOVER, gOpen, 0], [0.95, target, HOVER, gOpen, 0], [1.45, target, zGrasp, gOpen, 0],
    [1.72, target, zGrasp, gShut, 1], [2.45, target, zGrasp + 0.9, gShut, 1], [3.35, target, zGrasp + 0.9, gShut - (slip ? 0.03 : 0), 1],
    [3.95, target, zGrasp + drop, gShut, 1], [4.25, target, zGrasp + drop, gOpen, 0], [4.7, target, HOVER, gOpen, 0],
    [5.7, HOME, HOVER, gOpen, 0], [T, HOME, HOVER, gOpen, 0],
  ];
  const poses = K.map((k) => ik(k[1]));
  return (t) => {
    let s = 0;
    while (s < K.length - 2 && t > K[s + 1][0]) s++;
    const [ta, , za, ga] = K[s];
    const [tb, , zb, gb] = K[s + 1];
    const u = smooth(Math.min(1, Math.max(0, (t - ta) / (tb - ta || 1))));
    const th1 = poses[s][0] + (poses[s + 1][0] - poses[s][0]) * u;
    const th2 = poses[s][1] + (poses[s + 1][1] - poses[s][1]) * u;
    const zg = za + (zb - za) * u;
    const g = ga + (gb - ga) * u;
    let held = !poke && t >= 1.72 && t < 4.25;
    // object height above its resting place while held; slip drops it relative to the fingers
    let slipOff = 0;
    if (slip && t > 2.7) slipOff = Math.min(1, (t - 2.7) / 0.15) * drop;
    const objZ = held ? Math.max(0, zg - zGrasp - slipOff) : 0;
    return { th1, th2, zg, g, objZ, z0, target };
  };
}

function shade(t, theme, k = 1) {
  return mix(theme.shadeLo, theme.shadeHi, t * k);
}

/** SMIL animation over the loop, dropping frames that a linear tween reproduces (runs of equal values). */
function anim(attr, values, extra = '', kind = 'animate') {
  if (values.every((v) => v === values[0])) return '';
  const keep = values.map((v, i) => i === 0 || i === values.length - 1 || !(values[i - 1] === v && values[i + 1] === v));
  const vs = values.filter((_, i) => keep[i]);
  const kt = values.map((_, i) => i).filter((i) => keep[i]).map((i) => (i / (values.length - 1)).toFixed(4));
  return `<${kind} attributeName="${attr}" values="${vs.join(';')}" keyTimes="${kt.join(';')}" dur="${T}s" repeatCount="indefinite"${extra}/>`;
}

const polyI = (pts) => 'M' + pts.map((p) => Math.round(p[0]) + ' ' + Math.round(p[1])).join('L') + 'Z';

/** A box that changes every frame: morphing faces (all three, or a subset) with animated shading. */
function morphBox(frames, theme, k = 1, fillFor = null, faces = [0, 1, 2]) {
  // frames: array of boxFaces() results
  let out = '';
  for (const f of faces) {
    const ds = frames.map((fr) => polyI(fr[f].pts.map((p) => P(...p))));
    const fills = frames.map((fr, idx) => (fillFor ? fillFor(idx, fr[f].n) : shade(lambert(fr[f].n), theme, k)));
    const fillAnim = new Set(fills).size > 1 ? anim('fill', fills) : '';
    out += `<path d="${ds[0]}" fill="${fills[0]}">${anim('d', ds)}${fillAnim}</path>`;
  }
  return out;
}

function staticSolid(faces, theme, k = 1, color = null) {
  return faces.map((fc) => `<path d="${poly(fc.pts.map((p) => P(...p)))}" fill="${color ? color(fc.n) : shade(lambert(fc.n), theme, k)}"/>`).join('');
}

function prismFaces(cx, cy, r, z0, z1, sides = 8) {
  const v = [];
  for (let k = 0; k < sides; k++) {
    const a = Math.PI / sides + (2 * Math.PI * k) / sides;
    v.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  const faces = [];
  for (let k = 0; k < sides; k++) {
    const a = v[k], b = v[(k + 1) % sides];
    const n = [(a[1] - b[1]), (b[0] - a[0]), 0];
    const l = Math.hypot(n[0], n[1]);
    const nn = [n[0] / l, n[1] / l, 0];
    // outward normal check against centre
    const mid = [(a[0] + b[0]) / 2 - cx, (a[1] + b[1]) / 2 - cy];
    const out = mid[0] * nn[0] + mid[1] * nn[1] > 0 ? nn : nn.map((x) => -x);
    if (out[0] + out[1] > 0) faces.push({ pts: [[...a, z0], [...b, z0], [...b, z1], [...a, z1]], n: out, depth: mid[0] + mid[1] });
  }
  faces.sort((p, q) => p.depth - q.depth);
  faces.push({ pts: v.map((p) => [...p, z1]), n: [0, 0, 1] });
  return faces;
}

function pulse(tau) {
  return tau < 0 ? 0 : Math.exp(-(((tau - 0.18) / 0.13) ** 2)) - 0.3 * Math.exp(-(((tau - 0.48) / 0.15) ** 2));
}

function floor(theme, at, cell, rippleAt, trace) {
  const ts = [...Array(FRAMES + 1).keys()].map((k) => k * DT);
  const order = [];
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) order.push([i, j]);
  order.sort((a, b) => a[0] + a[1] - (b[0] + b[1]) || a[0] - b[0]);
  const maxTrace = Math.max(1, ...Object.values(trace));
  const sideL = shade(lambert([0, 1, 0]), theme, 0.55);
  const sideR = shade(lambert([1, 0, 0]), theme, 0.55);
  const topBase = shade(lambert([0, 0, 1]), theme, 0.55);
  const m = 0.07, a = 1 - 2 * m;
  const w = a * S * ISO_X;
  let out = '';
  for (const [i, j] of order) {
    const base = floorTop(i, j);
    const dist = Math.hypot(i - cell[0], j - cell[1]);
    const hs = ts.map((t) => {
      let h = base;
      for (const r of rippleAt) h += r.a * Math.exp(-dist / 3) * pulse((t - r.t - dist / 4 + T) % T);
      if (r0(i, j, cell) && at.pressDip) h -= at.pressDip(t);
      return f1(Math.max(0.05, h) * S);
    });
    const tr = trace[i * N + j] || 0;
    const top = tr ? mix(topBase, theme.accent, 0.12 + 0.38 * (tr / maxTrace)) : topBase;
    const id = `f${i}${j}`;
    const [fx, fy] = P(i + 1 - m, j + 1 - m, 0); // front-bottom vertex of the footprint
    const c = [[i + m, j + m], [i + 1 - m, j + m], [i + 1 - m, j + 1 - m], [i + m, j + 1 - m]];
    const sk = (deg) => `translate(${f1(fx)} ${f1(fy)}) skewY(${deg}) scale(1 -1)`;
    out += `<defs><rect id="${id}" width="${f1(w)}" height="${hs[0]}">${anim('height', hs)}</rect></defs>`
      + `<use href="#${id}" x="${f1(-w)}" transform="${sk(30)}" fill="${sideL}"/>`
      + `<use href="#${id}" transform="${sk(-30)}" fill="${sideR}"/>`
      + `<path d="${poly(c.map((p) => P(p[0], p[1], 0)))}" fill="${top}" transform="translate(0 -${hs[0]})">`
      + `${anim('transform', hs.map((h) => `0 -${h}`), ' type="translate"', 'animateTransform')}</path>`;
  }
  return out;
}

function r0(i, j, cell) {
  return i === cell[0] && j === cell[1];
}

/** Fingertip taxel arrays (4 x 6 each) as tiny iso columns that rise on contact. */
function taxels(theme, cmd, slip, x0, y0) {
  const obj = OBJECTS[cmd];
  const kind = cmd === 'poke' ? 'poke' : obj.contact;
  const [tc, tr] = cmd === 'poke' ? [1.55, 1.9] : [1.72, 4.25];
  const cols = 4, rows = 6, s = 12;
  const intensity = (r, c) => {
    const cx = (c - 1.5) / 2, cy = (r - 2.5) / 3;
    switch (kind) {
      case 'flat': return 0.75 - 0.2 * (Math.abs(cx) > 0.6 || Math.abs(cy) > 0.7);
      case 'line': return Math.exp(-((cx / 0.35) ** 2)) * 0.95;
      case 'dot': return Math.exp(-((cx / 0.5) ** 2) - ((cy / 0.4) ** 2));
      case 'oval': return Math.exp(-((cx / 0.45) ** 2) - ((cy / 0.65) ** 2)) * 0.8;
      case 'poke': return r === 0 && (c === 1 || c === 2) ? 1 : r === 1 && (c === 1 || c === 2) ? 0.4 : 0;
      default: return 0;
    }
  };
  let out = '';
  for (const [side, dx] of [['L', 0], ['R', 122]]) {
    const cells = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) cells.push([r, c]);
    cells.sort((a, b) => a[0] + a[1] - (b[0] + b[1]) || a[0] - b[0]);
    for (const [r, c] of cells) {
      const p = intensity(r, c);
      const cx = x0 + dx + (c - r) * s * ISO_X, cy = y0 + (c + r) * s * ISO_Y;
      const w = s * 0.42 * 2 * ISO_X / 2 * 1.0, d = s * 0.42 * 2 * ISO_Y / 2;
      const hRest = 2, hOn = 2 + 24 * p;
      const kt = [0, tc / T, (tc + 0.08) / T, tr / T, (tr + 0.08) / T, 1];
      let hv = [hRest, hRest, hOn, hOn, hRest, hRest];
      let ktv = kt;
      if (slip && cmd !== 'poke') { // shear flicker during the slip
        ktv = [0, tc / T, (tc + 0.08) / T, 2.7 / T, 2.78 / T, 2.9 / T, tr / T, (tr + 0.08) / T, 1];
        hv = [hRest, hRest, hOn, hOn, hRest + (hOn - hRest) * 0.35, hOn * 0.9, hOn * 0.9, hRest, hRest];
      }
      const keyT = ` keyTimes="${ktv.map((x) => x.toFixed(4)).join(';')}"`;
      const top = mix(shade(0.5, theme, 0.6), theme.accent, p);
      const tops = hv.map((h) => (h > 3 ? top : shade(0.5, theme, 0.6)));
      const id = `x${side}${r}${c}`;
      const sk = (deg) => `translate(${f1(cx)} ${f1(cy + d)}) skewY(${deg}) scale(1 -1)`;
      const ha = p > 0.02 ? `<animate attributeName="height" values="${hv.map(f1).join(';')}"${keyT} dur="${T}s" repeatCount="indefinite"/>` : '';
      const ta = p > 0.02 ? `<animateTransform attributeName="transform" type="translate" values="${hv.map((h) => '0 -' + f1(h)).join(';')}"${keyT} dur="${T}s" repeatCount="indefinite"/>`
        + `<animate attributeName="fill" values="${tops.join(';')}"${keyT} dur="${T}s" repeatCount="indefinite" calcMode="discrete"/>` : '';
      out += `<defs><rect id="${id}" width="${f1(w)}" height="${hRest}">${ha}</rect></defs>`
        + `<use href="#${id}" x="${f1(-w)}" transform="${sk(30)}" fill="${shade(lambert([0, 1, 0]), theme, 0.6)}"/>`
        + `<use href="#${id}" transform="${sk(-30)}" fill="${shade(lambert([1, 0, 0]), theme, 0.6)}"/>`
        + `<path d="${poly([[cx, cy - d], [cx + w, cy], [cx, cy + d], [cx - w, cy]])}" fill="${tops[0]}" transform="translate(0 -${hRest})">${ta}</path>`;
    }
    out += `<text x="${x0 + dx - 4}" y="${y0 + 86}" class="m t" fill="${theme.soft}" text-anchor="middle">${side}</text>`;
  }
  return out;
}

/** Operator-side haptic drive: contact transient, force-proportional texture, slip buzz, release tick. */
function operatorScope(theme, cmd, slip, x0, y0, w, h) {
  const obj = OBJECTS[cmd];
  const force = cmd === 'poke' ? 0.9 : obj.force;
  const [tc, tr] = cmd === 'poke' ? [1.55, 1.9] : [1.72, 4.25];
  const env = (t) => {
    let e = 0;
    const tau = t - tc;
    if (tau >= 0) e = Math.max(e, Math.exp(-tau / 0.06) * (0.55 + 0.35 * force));
    if (t > tc && t < tr) e = Math.max(e, 0.08 + 0.12 * force);
    if (slip && cmd !== 'poke' && t > 2.7 && t < 3.0) e = Math.max(e, 0.75);
    if (t >= tr) e = Math.max(e, Math.exp(-(t - tr) / 0.05) * 0.35);
    return Math.min(1, e);
  };
  const mid = y0 + h / 2;
  const pts = [];
  for (let px = 0; px <= w; px += 1) {
    const t = (px / w) * T;
    pts.push(`${x0 + px} ${f1(mid - (h / 2 - 4) * env(t) * Math.sin(px * 1.9))}`);
  }
  let slipMark = '';
  if (slip && cmd !== 'poke') {
    const a = x0 + (2.7 / T) * w, b = x0 + (3.0 / T) * w;
    slipMark = `<rect x="${f1(a)}" y="${y0}" width="${f1(b - a)}" height="${h}" fill="${theme.warn}" opacity=".14"/>`;
  }
  return `<rect x="${x0}" y="${y0}" width="${w}" height="${h}" fill="${theme.plate}" stroke="${theme.line}"/>`
    + slipMark
    + `<path d="M${x0} ${mid}H${x0 + w}" stroke="${theme.line}"/>`
    + `<polyline points="${pts.join(' ')}" fill="none" stroke="${theme.accentInk}" stroke-width="1.1"/>`
    + `<line x1="${x0}" y1="${y0}" x2="${x0}" y2="${y0 + h}" stroke="${theme.ink}" stroke-width="1" opacity=".7">`
    + `<animateTransform attributeName="transform" type="translate" values="0 0;${w} 0" dur="${T}s" repeatCount="indefinite"/></line>`;
}

function rain(theme) {
  let out = '';
  for (let k = 0; k < 26; k++) {
    const x = 600 + ((k * 137) % 560), d = 0.7 + ((k * 53) % 40) / 100, b = ((k * 29) % 70) / 100;
    out += `<line x1="${x}" y1="-20" x2="${x - 6}" y2="-4" stroke="${theme.soft}" stroke-width="1.2" opacity=".6">`
      + `<animateTransform attributeName="transform" type="translate" values="0 0;-40 620" dur="${d}s" begin="-${b}s" repeatCount="indefinite"/></line>`;
  }
  return out;
}

const CSS = `
.d{font-family:Disp,'Barlow Condensed','Arial Narrow',sans-serif;font-weight:600}
.m{font-family:Mono,ui-monospace,SFMono-Regular,Menlo,monospace}
.t{font-size:11.5px;letter-spacing:1.4px}
.blink{animation:blink 1.1s steps(2,start) infinite}@keyframes blink{to{visibility:hidden}}
@media (max-width:640px){
 .meta{display:none}
 .head{transform:translate(-30px,-40px) scale(1.42)}
 .live{transform:translate(-36px,-262px) scale(1.7)}
 .scene{opacity:.5;transform:translate(40px,30px)}
}`;

/**
 * scenario: { cmd: 'egg'|'cube'|'cup'|'ball'|'poke', cell: [i, j], slip: bool }
 * info: { trial, today, slipRate, commandedAgo (s|null), clock 'HH:MM', temp, rain, night, lightsOff }
 * trace: { cellIndex: count } grasps today
 */
export function renderHero(themeName, scenario, info, trace = {}) {
  const theme = THEMES[themeName];
  const { cmd, cell, slip } = scenario;
  const at = timeline(cmd, cell, slip);
  const frames = [...Array(FRAMES + 1).keys()].map((k) => at(k * DT));
  const poke = cmd === 'poke';
  const releaseT = poke ? 1.6 : 4.25;
  if (poke) at.pressDip = (t) => (t > 1.5 && t < 2.0 ? 0.06 * Math.sin(((t - 1.5) / 0.5) * Math.PI) : 0);

  // ---- arm geometry per frame
  const fk = (fr) => {
    const e = [BASE[0] + L1 * Math.cos(fr.th1), BASE[1] + L1 * Math.sin(fr.th1)];
    const w = [e[0] + L2 * Math.cos(fr.th1 + fr.th2), e[1] + L2 * Math.sin(fr.th1 + fr.th2)];
    return { e, w };
  };
  const link1 = frames.map((fr) => {
    const { e } = fk(fr);
    return boxFaces((BASE[0] + e[0]) / 2, (BASE[1] + e[1]) / 2, L1 / 2 + 0.32, 0.27, fr.th1, Z1, Z1 + 0.38);
  });
  const link2 = frames.map((fr) => {
    const { e, w } = fk(fr);
    return boxFaces((e[0] + w[0]) / 2, (e[1] + w[1]) / 2, L2 / 2 + 0.26, 0.22, fr.th1 + fr.th2, Z2, Z2 + 0.32);
  });
  const stem = frames.map((fr) => { const { w } = fk(fr); return boxFaces(w[0], w[1], 0.11, 0.11, 0, fr.zg + 0.22, Z2); });
  const palm = frames.map((fr) => { const { w } = fk(fr); return boxFaces(w[0], w[1], 0.5, 0.17, 0, fr.zg, fr.zg + 0.22); });
  const fingerAt = (sgn) => frames.map((fr) => { const { w } = fk(fr); return boxFaces(w[0] + (sgn * fr.g) / 2, w[1], 0.07, 0.15, 0, fr.zg - FINGER, fr.zg); });
  const padAt = (sgn) => frames.map((fr) => { const { w } = fk(fr); return boxFaces(w[0] + (sgn * (fr.g / 2 - 0.075)), w[1], 0.012, 0.13, 0, fr.zg - FINGER + 0.04, fr.zg - FINGER + 0.32); });
  const elbowCap = frames.map((fr) => { const { e } = fk(fr); return prismFaces(e[0], e[1], 0.3, Z1 + 0.38, Z2 + 0.02); });
  const wristCap = frames.map((fr) => { const { w } = fk(fr); return prismFaces(w[0], w[1], 0.24, Z2 + 0.32, Z2 + 0.44); });

  const tc = poke ? 1.55 : 1.72, tr = poke ? 1.9 : 4.25;
  const padFill = (idx, n) => {
    const t = idx * DT;
    const on = t >= tc && t < tr;
    return on ? mix(theme.mintLo, theme.mintHi, lambert(n)) : shade(lambert(n), theme, 0.5);
  };
  // prism caps: only the top face moves meaningfully; morph each face index that exists in every frame
  const capMorph = (fs) => {
    const ds = fs.map((x) => polyI(x[x.length - 1].pts.map((p) => P(...p))));
    return `<path d="${ds[0]}" fill="${shade(lambert([0, 0, 1]), theme)}" stroke="${shade(0.3, theme)}" stroke-width="1">${anim('d', ds)}</path>`;
  };

  // ---- object (static low-poly, translated per frame)
  let objSvg = '';
  if (!poke) {
    const o = OBJECTS[cmd];
    const sh = o.shape();
    const faces = polyhedron(sh.v, sh.f);
    const [tx, ty] = frames[0].target;
    const z0 = frames[0].z0;
    const body = faces.map((fc) => `<path d="${poly(fc.pts.map((p) => P(p[0] + tx, p[1] + ty, p[2] + z0)))}" fill="${mix(theme.mintLo, theme.mintHi, lambert(fc.n))}" stroke="${mix(theme.mintLo, theme.mintHi, 0.9)}" stroke-width=".6" stroke-linejoin="round"/>`).join('');
    const tv = frames.map((fr) => `0 ${f1(-fr.objZ * S)}`);
    const shadow = (() => { const [cx, cy] = P(tx, ty, z0); return `<ellipse cx="${f1(cx)}" cy="${f1(cy)}" rx="${f1(o.width * S * 0.62)}" ry="${f1(o.width * S * 0.34)}" fill="#000" opacity=".22"/>`; })();
    objSvg = shadow + `<g>${anim('transform', tv, ' type="translate"', 'animateTransform')}${body}</g>`;
  }

  // ---- static robot base
  const plate = boxFaces(BASE[0], BASE[1], 0.75, 0.75, 0, 0, 0.18);
  const pedestal = boxFaces(BASE[0], BASE[1], 0.42, 0.42, 0, 0.18, ZB);
  const shoulder = prismFaces(BASE[0], BASE[1], 0.46, ZB, Z1 + 0.06);

  // ---- ripples on the floor
  const ripples = poke ? [{ t: 1.6, a: 0.42 }] : [{ t: releaseT, a: 0.32 }];
  const floorSvg = floor(theme, at, cell, ripples, trace);

  // contact ring at the cell when the object is set down / poked
  const [rx, ry] = P(cell[0] + 0.5, cell[1] + 0.5, 0.2);
  const ringT = releaseT / T;
  const kt = ` keyTimes="0;${ringT.toFixed(4)};${(ringT + 0.001).toFixed(4)};${Math.min(0.999, ringT + 0.3).toFixed(4)};1"`;
  const ring = `<ellipse cx="${f1(rx)}" cy="${f1(ry)}" rx="0" ry="0" fill="none" stroke="${theme.accentInk}" stroke-width="1.4" opacity="0">`
    + `<animate attributeName="rx" values="0;0;0;${f1(3.2 * S * ISO_X * 1.41)};${f1(3.2 * S * ISO_X * 1.41)}"${kt} dur="${T}s" repeatCount="indefinite"/>`
    + `<animate attributeName="ry" values="0;0;0;${f1(3.2 * S * ISO_Y * 1.41)};${f1(3.2 * S * ISO_Y * 1.41)}"${kt} dur="${T}s" repeatCount="indefinite"/>`
    + `<animate attributeName="opacity" values="0;0;.85;0;0"${kt} dur="${T}s" repeatCount="indefinite"/></ellipse>`;

  // ---- assemble scene (painter's order)
  const scene = floorSvg + ring
    + staticSolid(plate, theme, 0.8) + staticSolid(pedestal, theme, 0.9) + staticSolid(shoulder, theme)
    + morphBox(link1, theme)
    + capMorph(elbowCap)
    + morphBox(fingerAt(-1), theme, 0.85) + morphBox(padAt(-1), theme, 1, padFill, [0])
    + objSvg
    + morphBox(fingerAt(1), theme, 0.85)
    + morphBox(palm, theme, 0.95) + morphBox(stem, theme, 0.9)
    + morphBox(link2, theme)
    + capMorph(wristCap);

  // ---- text
  const label = poke ? 'POKE' : OBJECTS[cmd].label;
  const force = poke ? '0.90 N' : `${OBJECTS[cmd].force.toFixed(2)} N`;
  const result = slip ? `<tspan fill="${theme.warn}">SLIP → REGRASP</tspan>` : `<tspan fill="${theme.accentInk}">OK</tspan>`;
  const who = info.commandedAgo != null
    ? `commanded by a visitor ${info.commandedAgo < 60 ? info.commandedAgo + 's' : Math.round(info.commandedAgo / 60) + 'm'} ago`
    : 'autonomous trial · press a key below';
  const weather = info.temp != null ? ` · ${Math.round(info.temp)}°C${info.rain ? ' rain' : ''}` : '';
  const lights = info.lightsOff ? 'lab lights off' : 'lab lights on';
  const grid = `<pattern id="g" width="${f1(2 * S * ISO_X)}" height="${S}" patternUnits="userSpaceOnUse" x="${f1(862 % (2 * S * ISO_X))}" y="${262 % S}">`
    + `<path d="M0 0L${f1(2 * S * ISO_X)} ${S}M0 ${S}L${f1(2 * S * ISO_X)} 0" stroke="${theme.grid}" stroke-width="1"/></pattern>`;

  const body = `<defs>${grid}<linearGradient id="fade" x1="0" x2="1"><stop offset="0" stop-color="${theme.bg}"/><stop offset=".42" stop-color="${theme.bg}"/><stop offset=".62" stop-color="${theme.bg}" stop-opacity="0"/></linearGradient></defs>
<rect width="${W}" height="${H}" fill="${theme.bg}"/><rect width="${W}" height="${H}" fill="url(#g)"/><rect width="${W}" height="${H}" fill="url(#fade)"/>
<rect x="20.5" y="20.5" width="${W - 41}" height="${H - 41}" fill="none" stroke="${theme.line}"/>
<g class="scene"${info.night ? ' opacity=".8"' : ''}>${scene}${info.rain ? rain(theme) : ''}</g>
<g class="meta">
<text x="1150" y="58" class="m t" fill="${theme.soft}" text-anchor="end">FINGERTIP TACTILE · 4×6 ×2</text>
${taxels(theme, cmd, slip, 1004, 92)}
<text x="1150" y="492" class="m t" fill="${theme.soft}" text-anchor="end">HAPTIC → OPERATOR</text>
${operatorScope(theme, cmd, slip, 990, 502, 160, 54)}
</g>
<g class="head">
<text x="56" y="70" class="m t" fill="${theme.muted}">SWKIMMS <tspan fill="${theme.soft}">·</tspan> MINSS</text>
<text x="52" y="178" class="d" font-size="104" fill="${theme.ink}">ROBOTS</text>
<text x="52" y="272" class="d" font-size="104" fill="${theme.ink}">THAT FEEL<tspan fill="${theme.accentInk}">.</tspan></text>
<text x="56" y="318" class="m" font-size="16" fill="${theme.muted}">robotics × haptics</text>
<text x="56" y="342" class="m meta" font-size="16" fill="${theme.soft}">tactile sensing · teleoperation · HRI</text>
</g>
<g class="live">
<circle cx="61" cy="${H - 150}" r="4.5" fill="${slip ? theme.warn : theme.accentInk}" class="blink"/>
<text x="76" y="${H - 145}" class="m" font-size="14" fill="${theme.ink}">TRIAL #${info.trial.toLocaleString('en-US')} <tspan fill="${theme.soft}">·</tspan> ${label} <tspan fill="${theme.soft}">·</tspan> ${force} <tspan fill="${theme.soft}">·</tspan> ${result}</text>
<text x="76" y="${H - 120}" class="m" font-size="13" fill="${theme.muted}">↳ ${esc(who)}</text>
<text x="76" y="${H - 84}" class="m t meta" fill="${theme.soft}">${info.today} TRIALS TODAY · ${info.slipRate}% SLIP</text>
<text x="76" y="${H - 62}" class="m t meta" fill="${theme.soft}">ANSAN ${info.clock}${esc(weather)} · ${lights}</text>
</g>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Robots that feel. Robotics and haptics. Trial ${info.trial}: the arm picks a ${label.toLowerCase()}.">`
    + `<title>Robots that feel: trial #${info.trial}, ${label}</title><style>${FONT_CSS}${CSS}</style>${body}</svg>`;
}
