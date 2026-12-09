// The live hero: a refreshable tactile pin array. Each view plays one touch pattern (TAP, PRESS,
// HEARTBEAT, WAVE, BUZZ) at a random spot; a visitor's key press decides the pattern for a while.
// Everything is SMIL/CSS so it plays inside a GitHub README image.
import { THEMES, esc } from './geo.js';
import { FONT_CSS } from './fonts.js';
import {
  pinArray, probe, probeSvg, events, energy, drive, INFO, T, H0, sample, anim, keyframes, FRAMES, FPS, BRAILLE_ROW,
} from './field.js';

export const W = 1200;
export const H = 600;
const N = 16;          // pins per side
const S = 23;          // px per pin pitch
const OX = 790;        // screen position of the back corner of the pin grid
const OY = 112;
const M = 0.6;         // chassis margin around the pins
const ZC = 0.62;       // chassis height (below the pin floor)
const C = 0.8660254, SN = 0.5;

const P = (x, y, z) => [OX + (x - y) * S * C, OY + (x + y) * S * SN - z * S];
const pt = (p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
const poly = (ps) => 'M' + ps.map(pt).join('L') + 'Z';

function chassis(th, en) {
  const a = -M, b = N + M;
  const top = poly([P(a, a, 0), P(b, a, 0), P(b, b, 0), P(a, b, 0)]);
  const fx = poly([P(b, a, 0), P(b, b, 0), P(b, b, -ZC), P(b, a, -ZC)]);
  const fy = poly([P(a, b, 0), P(b, b, 0), P(b, b, -ZC), P(a, b, -ZC)]);
  const well = poly([P(-0.12, -0.12, 0), P(N + 0.12, -0.12, 0), P(N + 0.12, N + 0.12, 0), P(-0.12, N + 0.12, 0)]);
  // LED strip on the right face, brightness follows the pattern energy
  const l0 = P(b, 1.2, -0.24), l1 = P(b, N - 1.2, -0.24);
  const op = sample((t) => +(0.25 + 0.75 * Math.min(1, energy_(t))).toFixed(2));
  const keys = keyframes(op, 0.04);
  const led = `<path d="M${pt(l0)}L${pt(l1)}" stroke="${th.accentInk}" stroke-width="2.2" stroke-linecap="round" opacity="${op[0]}">${anim('opacity', op, keys)}</path>`;
  // engraved label on the left face
  const [tx, ty] = P(0.7, b, -0.42);
  const label = `<text transform="matrix(${C} ${SN} 0 1 ${tx.toFixed(1)} ${ty.toFixed(1)})" class="m" font-size="8.5" letter-spacing="1.6" fill="${th.soft}">SWKIMMS · TACTILE ARRAY ${N}×${N} · 2.5 MM PITCH</text>`;
  const edge = `<path d="M${pt(P(a, b, 0))}L${pt(P(b, b, 0))}L${pt(P(b, a, 0))}" fill="none" stroke="${th.chassisEdge}" stroke-width="1"/>`;
  return `<path d="${fy}" fill="${th.chassisY}"/><path d="${fx}" fill="${th.chassisX}"/><path d="${top}" fill="${th.chassisTop}"/>`
    + `<path d="${well}" fill="${th.well}"/>${edge}${led}${label}`;
}

let energy_ = () => 0;

function scope(th, pattern, x0, y0, w, h) {
  const pts = [];
  const n = 420;
  let mx = 0;
  const v = [];
  for (let k = 0; k <= n; k++) { const s = drive(pattern, (k / n) * T); v.push(s); mx = Math.max(mx, Math.abs(s)); }
  for (let k = 0; k <= n; k++) pts.push(`${(x0 + (k / n) * w).toFixed(1)} ${(y0 + h / 2 - (v[k] / (mx || 1)) * (h / 2) * 0.86).toFixed(1)}`);
  const ph = `<g><animateTransform attributeName="transform" type="translate" values="0 0;${w} 0" dur="${T}s" repeatCount="indefinite"/>`
    + `<path d="M${x0} ${y0 - 4}V${y0 + h + 4}" stroke="${th.ink}" stroke-width="1" opacity=".55"/></g>`;
  return `<rect x="${x0}" y="${y0}" width="${w}" height="${h}" fill="none" stroke="${th.line}"/>`
    + `<path d="M${x0} ${y0 + h / 2}H${x0 + w}" stroke="${th.line}" stroke-dasharray="2 3"/>`
    + `<path d="M${pts.join('L')}" fill="none" stroke="${th.accentInk}" stroke-width="1.1" stroke-linejoin="round"/>${ph}`;
}

const CSS = `
.d{font-family:Disp,'Barlow Condensed','Arial Narrow',sans-serif;font-weight:600}
.m{font-family:Mono,ui-monospace,SFMono-Regular,Menlo,monospace}
.t{font-size:11.5px;letter-spacing:1.4px}
.blink{animation:blink 1.1s steps(2,start) infinite}@keyframes blink{to{visibility:hidden}}
@media (max-width:640px){
 .meta{display:none}
 .head{transform:translate(-26px,-30px) scale(1.45)}
 .live{transform:translate(-40px,-300px) scale(1.75)}
 .scene{transform:translate(170px,70px)}
}`;

/**
 * scenario: { pattern, src: [i, j] }
 * info: { touch, today, todaySent, commandedAgo (s|null), clock 'HH:MM', temp }
 */
export function renderHero(themeName, scenario, info) {
  const th = THEMES[themeName] || THEMES.dark;
  const { pattern } = scenario;
  const src = pattern === 'wave' ? [0, scenario.src[1]] : pattern === 'braille' ? [1, BRAILLE_ROW] : scenario.src;
  energy_ = (t) => energy(pattern, t);

  const arr = pinArray({ n: N, S, ox: OX, oy: OY, pattern, src, theme: th, id: 'p' });

  // ---- probe path
  const pos = sample((t, f) => {
    const pr = probe(pattern, t, N);
    const x = pr.x ?? src[0] + 0.5;
    const y = src[1] + 0.5;
    const hs = arr.bucketHeights(Math.max(0, Math.min(N - 1, Math.floor(x))), src[1]);
    const surf = hs[f];
    let [sx, sy] = P(x, y, surf + pr.lift);
    if (pattern === 'buzz' && pr.lift < 0.01) sx += (f % 2 ? 1 : -1) * 1.3 * energy(pattern, t);
    const [gx, gy] = P(x, y, surf);
    return { sx, sy, gx, gy, lift: pr.lift };
  });
  const kx = keyframes(pos.map((p) => p.sx), 0.4), ky = keyframes(pos.map((p) => p.sy), 0.4);
  const pk = [...new Set([...kx, ...ky])].sort((a, b) => a - b);
  const tv = pos.map((p) => `${p.sx.toFixed(1)} ${p.sy.toFixed(1)}`);
  const probeG = `<g transform="translate(${tv[0]})">${anim('transform', tv, pk, ' type="translate"', 'animateTransform')}${probeSvg(S, th)}</g>`;
  const gv = pos.map((p) => `${p.gx.toFixed(1)} ${p.gy.toFixed(1)}`);
  const gk = [...new Set([...keyframes(pos.map((p) => p.gx), 0.4), ...keyframes(pos.map((p) => p.gy), 0.4)])].sort((a, b) => a - b);
  const sop = pos.map((p) => +(0.5 * Math.max(0, 1 - p.lift / 2.6)).toFixed(2));
  const shadow = `<g transform="translate(${gv[0]})">${anim('transform', gv, gk, ' type="translate"', 'animateTransform')}`
    + `<ellipse rx="${(0.75 * S * 1.2247).toFixed(1)}" ry="${(0.75 * S * 0.7071).toFixed(1)}" fill="#000" opacity="${sop[0]}">${anim('opacity', sop, keyframes(sop, 0.03))}</ellipse></g>`;

  // ---- glow + light rings
  const en = sample((t) => +Math.min(1, energy(pattern, t)).toFixed(2));
  const glow = `<g transform="translate(${gv[0]})" style="mix-blend-mode:${themeName === 'light' ? 'multiply' : 'screen'}">${anim('transform', gv, gk, ' type="translate"', 'animateTransform')}`
    + `<ellipse rx="${(6.5 * S * 1.2247).toFixed(0)}" ry="${(6.5 * S * 0.7071).toFixed(0)}" fill="url(#glow)" opacity="${en[0]}">${anim('opacity', en, keyframes(en, 0.03))}</ellipse></g>`;
  const [cx, cy] = P(src[0] + 0.5, src[1] + 0.5, H0);
  const rings = events(pattern).map(([t0, a]) => {
    const R = 9, life = 1.5;
    const k0 = t0 / T, k1 = Math.min(0.999, (t0 + life) / T);
    const kt = `0;${(k0 - 0.0005).toFixed(4)};${k0.toFixed(4)};${k1.toFixed(4)};1`;
    const r = `0;0;${(0.6 * S).toFixed(0)};${(R * S * 1.2247).toFixed(0)};${(R * S * 1.2247).toFixed(0)}`;
    return `<circle r="0" fill="none" stroke="${th.accentInk}" stroke-width="1.6" vector-effect="non-scaling-stroke" opacity="0">`
      + `<animate attributeName="r" values="${r}" keyTimes="${kt}" dur="${T}s" repeatCount="indefinite"/>`
      + `<animate attributeName="opacity" values="0;0;${(0.9 * a).toFixed(2)};0;0" keyTimes="${kt}" dur="${T}s" repeatCount="indefinite"/></circle>`;
  }).join('');
  // sparks thrown up by strong touches
  let seed = 7 + src[0] * 31 + src[1] * 17;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const sparks = events(pattern).filter(([, a]) => a >= 0.9).map(([t0]) => {
    let out = '';
    for (let k = 0; k < 9; k++) {
      const vx = (rnd() - 0.5) * 260, vy = -(170 + rnd() * 170), life = 0.6 + rnd() * 0.35, sz = 3 + rnd() * 2.5;
      const steps = 6;
      const ts = [0], vs = ['0 0'], ops = [0];
      for (let q = 0; q <= steps; q++) {
        const tt = (q / steps) * life;
        ts.push((t0 + tt) / T);
        vs.push(`${(vx * tt).toFixed(0)} ${(vy * tt + 0.5 * 520 * tt * tt).toFixed(0)}`);
        ops.push(q === steps ? 0 : +(1 - q / steps).toFixed(2));
      }
      ts.push(1); vs.push(vs[vs.length - 1]); ops.push(0);
      ts[1] = Math.max(ts[1], 0.0001);
      const kt = ts.map((v) => v.toFixed(4)).join(';');
      out += `<rect x="${(-sz / 2).toFixed(1)}" y="${(-sz / 2).toFixed(1)}" width="${sz.toFixed(1)}" height="${sz.toFixed(1)}" fill="${k % 3 ? th.accentInk : th.ink}" opacity="0">`
        + `<animateTransform attributeName="transform" type="translate" values="${vs.join(';')}" keyTimes="${kt}" dur="${T}s" repeatCount="indefinite"/>`
        + `<animate attributeName="opacity" values="${ops.join(';')}" keyTimes="${kt}" dur="${T}s" repeatCount="indefinite"/></rect>`;
    }
    return out;
  }).join('');
  const [px0, py0] = P(src[0] + 0.5, src[1] + 0.5, H0 + 0.3);
  const sparksG = sparks ? `<g transform="translate(${px0.toFixed(1)} ${py0.toFixed(1)})">${sparks}</g>` : '';
  const ringsG = rings ? `<g transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)}) scale(1 .5774)">${rings}</g>` : '';

  // ---- assemble the scene in painter's order
  const sd = src[0] + src[1];
  let pins = '';
  let placed = false;
  for (const p of arr.pins) {
    if (!placed && INFO[pattern].kind === 'radial' && p.d > sd) { pins += shadow + probeG; placed = true; }
    pins += p.svg;
  }
  if (!placed) pins += shadow + probeG;

  const [bx, by] = P(N / 2, N / 2, -ZC);
  const under = `<ellipse cx="${bx.toFixed(0)}" cy="${(by + 10).toFixed(0)}" rx="${(N * S * 0.95).toFixed(0)}" ry="${(N * S * 0.42).toFixed(0)}" fill="${th.glow}" opacity="${themeName === 'light' ? 0.10 : 0.07}" filter="url(#soft)"/>`;
  const scene = under + chassis(th) + pins + ringsG + glow + sparksG;

  // ---- text
  const label = INFO[pattern].label;
  const ago = info.commandedAgo;
  const who = ago != null ? `sent by a visitor ${ago < 60 ? ago + 's' : Math.round(ago / 60) + 'm'} ago` : 'auto-play · pick a pattern below';
  const weather = info.temp != null ? ` · ${Math.round(info.temp)}°C` : '';
  const grid = `<pattern id="g" width="${(2 * S * C).toFixed(2)}" height="${S}" patternUnits="userSpaceOnUse" x="${(OX % (2 * S * C)).toFixed(2)}" y="${OY % S}">`
    + `<path d="M0 0L${(2 * S * C).toFixed(2)} ${S}M0 ${S}L${(2 * S * C).toFixed(2)} 0" stroke="${th.grid}" stroke-width="1"/></pattern>`;
  const defs = `<defs>${grid}${arr.defs}
<radialGradient id="glow"><stop offset="0" stop-color="${th.glow}" stop-opacity="${th.glowOp}"/><stop offset="1" stop-color="${th.glow}" stop-opacity="0"/></radialGradient>
<radialGradient id="vig" cx="${(OX / W).toFixed(3)}" cy=".52" r=".62"><stop offset="0" stop-color="${th.bg}" stop-opacity="0"/><stop offset="1" stop-color="${th.bg}"/></radialGradient>
<filter id="soft" x="-30%" y="-60%" width="160%" height="220%"><feGaussianBlur stdDeviation="28"/></filter>
<clipPath id="frame"><rect x="21" y="21" width="${W - 42}" height="${H - 42}"/></clipPath></defs>`;

  const body = `${defs}
<rect width="${W}" height="${H}" fill="${th.bg}"/><rect width="${W}" height="${H}" fill="url(#g)"/><rect width="${W}" height="${H}" fill="url(#vig)"/>
<rect x="20.5" y="20.5" width="${W - 41}" height="${H - 41}" fill="none" stroke="${th.line}"/>
<g clip-path="url(#frame)"><g class="scene">${scene}</g></g>
<g class="meta">
<text x="952" y="458" class="d" font-size="26" fill="${th.ink}">${label}</text>
<text x="1150" y="458" class="m t" fill="${th.soft}" text-anchor="end">DRIVE</text>
${scope(th, pattern, 952, 470, 198, 62)}
<text x="952" y="550" class="m t" fill="${th.soft}">${esc(INFO[pattern].note.toUpperCase())}</text>
</g>
<g class="head">
<text x="56" y="70" class="m t" fill="${th.muted}">SWKIMMS <tspan fill="${th.soft}">·</tspan> MINSS</text>
<text x="52" y="160" class="d" font-size="78" fill="${th.ink}">TOUCH IS</text>
<text x="52" y="238" class="d" font-size="78" fill="${th.ink}">AN INTERFACE<tspan fill="${th.accentInk}">.</tspan></text>
<text x="56" y="284" class="m" font-size="16" fill="${th.muted}">haptics × robotics</text>
<text x="56" y="308" class="m meta" font-size="14.5" fill="${th.soft}">tactile feedback · teleoperation · HRI</text>
</g>
<g class="live">
<circle cx="61" cy="${H - 146}" r="4.5" fill="${th.accentInk}" class="blink"/>
<text x="76" y="${H - 141}" class="m" font-size="15" fill="${th.ink}">TOUCH #${info.touch.toLocaleString('en-US')} <tspan fill="${th.soft}">·</tspan> <tspan fill="${th.accentInk}">${label}</tspan></text>
<text x="76" y="${H - 116}" class="m" font-size="13" fill="${th.muted}">${esc(who)}</text>
<text x="76" y="${H - 82}" class="m t meta" fill="${th.soft}">${info.today} TOUCHES TODAY · ${info.todaySent} SENT BY VISITORS</text>
<text x="76" y="${H - 60}" class="m t meta" fill="${th.soft}">ANSAN ${info.clock}${esc(weather)}</text>
</g>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Touch is an interface. Haptics and robotics. Touch ${info.touch}: a ${label.toLowerCase()} pattern ripples across a tactile pin array.">`
    + `<title>Touch is an interface: touch #${info.touch}, ${label}</title><style>${FONT_CSS}${CSS}</style>${body}</svg>`;
}

export { FRAMES, FPS };
