// Static key images for the README, one per touch pattern. Each key is a small 7x7 pin array that
// loops its own pattern, so visitors can see what they are about to send. Writes
// ../assets/key-<pattern>-<theme>.svg with a /*FONTS*/ placeholder that scripts/build_all.py fills.
import { writeFileSync } from 'node:fs';
import { THEMES, COMMANDS } from './src/geo.js';
import { pinArray, INFO } from './src/field.js';

const KW = 240, KH = 236;
const N = 7, S = 14.5, M = 0.55, ZC = 0.7;
const C = 0.8660254, SN = 0.5;
const OX = KW / 2, OY = 40;

const PHASE = { tap: 0.2, press: 1.1, heartbeat: 2.3, wave: 0.5, buzz: 2.9 };

function keySvg(themeName, pattern) {
  const th = THEMES[themeName];
  const src = pattern === 'wave' ? [0, 3] : [3, 3];
  const arr = pinArray({ n: N, S, ox: OX, oy: OY, pattern, src, theme: th, id: 'k' });
  const P = arr.P;
  const pt = (p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
  const poly = (ps) => 'M' + ps.map(pt).join('L') + 'Z';
  const a = -M, b = N + M;
  const chassis = `<path d="${poly([P(a, b, 0), P(b, b, 0), P(b, b, -ZC), P(a, b, -ZC)])}" fill="${th.chassisY}"/>`
    + `<path d="${poly([P(b, a, 0), P(b, b, 0), P(b, b, -ZC), P(b, a, -ZC)])}" fill="${th.chassisX}"/>`
    + `<path d="${poly([P(a, a, 0), P(b, a, 0), P(b, b, 0), P(a, b, 0)])}" fill="${th.chassisTop}"/>`
    + `<path d="${poly([P(-0.1, -0.1, 0), P(N + 0.1, -0.1, 0), P(N + 0.1, N + 0.1, 0), P(-0.1, N + 0.1, 0)])}" fill="${th.well}"/>`
    + `<path d="M${pt(P(a, b, 0))}L${pt(P(b, b, 0))}L${pt(P(b, a, 0))}" fill="none" stroke="${th.chassisEdge}"/>`
    + `<path d="M${pt(P(b, 1, -0.3))}L${pt(P(b, N - 1, -0.3))}" stroke="${th.accentInk}" stroke-width="1.8" stroke-linecap="round" opacity=".8"/>`;
  const [gx, gy] = P(N / 2, N / 2, -ZC);
  const under = `<ellipse cx="${gx.toFixed(0)}" cy="${(gy + 4).toFixed(0)}" rx="${(N * S * 1.0).toFixed(0)}" ry="${(N * S * 0.4).toFixed(0)}" fill="${th.glow}" opacity="${themeName === 'light' ? 0.12 : 0.08}" filter="url(#soft)"/>`;
  const label = INFO[pattern].label;
  const alt = `Send a ${label.toLowerCase()} to the tactile array`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${KW} ${KH}" width="${KW}" height="${KH}" role="img" aria-label="${alt}">`
    + `<title>${alt}</title><style>/*FONTS*/.d{font-family:Disp,'Barlow Condensed','Arial Narrow',sans-serif;font-weight:600}`
    + `.m{font-family:Mono,ui-monospace,Menlo,monospace}</style>`
    + `<defs>${arr.defs}<filter id="soft" x="-40%" y="-80%" width="180%" height="260%"><feGaussianBlur stdDeviation="12"/></filter></defs>`
    + under + chassis + arr.pins.map((p) => p.svg).join('')
    + `<text x="${KW / 2}" y="${KH - 22}" class="d" font-size="32" fill="${th.ink}" text-anchor="middle" letter-spacing=".5">${label}</text>`
    + `<text x="${KW / 2}" y="${KH - 4}" class="m" font-size="10.5" letter-spacing="1.6" fill="${th.soft}" text-anchor="middle">SEND ↗</text>`
    + '</svg>';
}

// start each key at a different point of its loop so the row never moves in lockstep
const phased = (svg, pattern) => svg.replaceAll('repeatCount="indefinite"', `begin="-${PHASE[pattern]}s" repeatCount="indefinite"`);

for (const pattern of COMMANDS) {
  for (const theme of Object.keys(THEMES)) {
    writeFileSync(new URL(`../assets/key-${pattern}-${theme}.svg`, import.meta.url), phased(keySvg(theme, pattern), pattern));
  }
}
console.log('keys written');
