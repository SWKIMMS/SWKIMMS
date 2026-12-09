// Static keycap images for the README (one per command). Each key carries its low-poly object
// (POKE carries a probe) and idles by pressing itself. Writes ../assets/key-<cmd>-<theme>.svg with a
// /*FONTS*/ placeholder that scripts/build_all.py fills with a per-file font subset.
import { writeFileSync } from 'node:fs';
import { THEMES, OBJECTS, COMMANDS, polyhedron, makeProjector, lambert, mix, poly, f1, ISO_X, ISO_Y } from './src/geo.js';

const KW = 240, KH = 250, S = 92;
const P = makeProjector(120, 118, S);
const HALF = 0.46, CAP = 0.34, TRAVEL = 0.07;

function keySvg(theme, cmd, idx) {
  const t = THEMES[theme];
  const shade = (v, k = 1) => mix(t.shadeLo, t.shadeHi, v * k);
  const period = 3.2 + idx * 0.35;
  const press = `keyTimes="0;.62;.68;.8;1" dur="${period}s" begin="-${(idx * 0.6).toFixed(1)}s" repeatCount="indefinite"`;
  // housing
  const hw = HALF + 0.12;
  const housing = [
    [[-hw, hw, 0], [hw, hw, 0], [hw, hw, 0.1], [-hw, hw, 0.1]],
    [[hw, -hw, 0], [hw, hw, 0], [hw, hw, 0.1], [hw, -hw, 0.1]],
    [[-hw, -hw, 0.1], [hw, -hw, 0.1], [hw, hw, 0.1], [-hw, hw, 0.1]],
  ];
  const hn = [[0, 1, 0], [1, 0, 0], [0, 0, 1]];
  let out = housing.map((f, k) => `<path d="${poly(f.map((p) => P(...p)))}" fill="${shade(lambert(hn[k]), 0.45)}"/>`).join('');
  // keycap body: rect/use columns so only a height animates
  const [fx, fy] = P(HALF, HALF, 0.1);
  const hUp = CAP * S, hDown = (CAP - TRAVEL) * S;
  const hv = `values="${f1(hUp)};${f1(hUp)};${f1(hDown)};${f1(hUp)};${f1(hUp)}"`;
  const tv = `values="0 -${f1(hUp)};0 -${f1(hUp)};0 -${f1(hDown)};0 -${f1(hUp)};0 -${f1(hUp)}"`;
  const sk = (deg) => `translate(${f1(fx)} ${f1(fy)}) skewY(${deg}) scale(1 -1)`;
  out += `<defs><rect id="k" width="${f1(HALF * 2 * S * ISO_X)}" height="${f1(hUp)}"><animate attributeName="height" ${hv} ${press}/></rect></defs>`
    + `<use href="#k" x="${f1(-HALF * 2 * S * ISO_X)}" transform="${sk(30)}" fill="${shade(lambert([0, 1, 0]))}"/>`
    + `<use href="#k" transform="${sk(-30)}" fill="${shade(lambert([1, 0, 0]))}"/>`;
  // top (cap face + dish + object) rides the press
  const top = [[-HALF, -HALF], [HALF, -HALF], [HALF, HALF], [-HALF, HALF]].map(([x, y]) => P(x, y, 0.1));
  const dish = [[-0.34, -0.34], [0.34, -0.34], [0.34, 0.34], [-0.34, 0.34]].map(([x, y]) => P(x, y, 0.1));
  let icon = '';
  if (cmd === 'poke') {
    // inverted square pyramid probe bobbing over the key
    const tip = [0, 0, 0.1 + 0.08], hgt = 0.5, r = 0.2;
    const v = [[-r, -r, tip[2] + hgt], [r, -r, tip[2] + hgt], [r, r, tip[2] + hgt], [-r, r, tip[2] + hgt], tip];
    const faces = polyhedron(v, [[0, 1, 2, 3], [0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]]);
    icon = `<g><animateTransform attributeName="transform" type="translate" values="0 -10;0 -10;0 0;0 -10;0 -10" ${press}/>`
      + faces.map((fc) => `<path d="${poly(fc.pts.map((p) => P(...p)))}" fill="${mix(t.mintLo, t.mintHi, lambert(fc.n))}" stroke="${mix(t.mintLo, t.mintHi, 0.9)}" stroke-width=".6" stroke-linejoin="round"/>`).join('')
      + '</g>';
  } else {
    const sh = OBJECTS[cmd].shape();
    const k = 0.48 / Math.max(OBJECTS[cmd].width, OBJECTS[cmd].height);
    const faces = polyhedron(sh.v.map((p) => [p[0] * k, p[1] * k, p[2] * k + 0.1]), sh.f);
    icon = faces.map((fc) => `<path d="${poly(fc.pts.map((p) => P(...p)))}" fill="${mix(t.mintLo, t.mintHi, lambert(fc.n))}" stroke="${mix(t.mintLo, t.mintHi, 0.9)}" stroke-width=".6" stroke-linejoin="round"/>`).join('');
  }
  out += `<g transform="translate(0 -${f1(hUp)})"><animateTransform attributeName="transform" type="translate" ${tv} ${press}/>`
    + `<path d="${poly(top)}" fill="${shade(lambert([0, 0, 1]))}"/>`
    + `<path d="${poly(dish)}" fill="${shade(lambert([0, 0, 1]) * 0.9)}" stroke="${shade(0.35)}" stroke-width=".8"/>`
    + `${icon}</g>`;
  const label = cmd === 'poke' ? 'POKE' : OBJECTS[cmd].label;
  out += `<text x="${KW / 2}" y="${KH - 18}" class="d" font-size="34" fill="${t.ink}" text-anchor="middle" letter-spacing=".5">${label}</text>`;
  const alt = cmd === 'poke' ? 'Poke the floor' : `Pick the ${label.toLowerCase()}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${KW} ${KH}" width="${KW}" height="${KH}" role="img" aria-label="${alt}">`
    + `<title>${alt}</title><style>/*FONTS*/.d{font-family:Disp,'Barlow Condensed','Arial Narrow',sans-serif;font-weight:600}</style>${out}</svg>`;
}

COMMANDS.forEach((cmd, i) => {
  for (const theme of Object.keys(THEMES)) {
    writeFileSync(new URL(`../assets/key-${cmd}-${theme}.svg`, import.meta.url), keySvg(theme, cmd, i));
  }
});
console.log('keys written');
