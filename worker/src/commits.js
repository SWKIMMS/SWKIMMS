// GitHub contributions of the last year as a tactile surface: one pin per day (weeks run left to
// right, Sunday at the back), height and glow by the day's count. A scan passes every loop and the
// active days bounce as it crosses them.
import { THEMES, esc } from './geo.js';
import { FONT_CSS } from './fonts.js';
import { topColor } from './field.js';

export const W = 1200;
export const H = 340;
const S = 16.4, C = 0.8660254, SN = 0.5, K = Math.SQRT1_2;
const OX = 80, OY = 212, PIN = 0.62, ZC = 0.55, M = 0.9, HMAX = 3.0;
const T2 = 8, SWEEP = 4;
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

const P = (x, y, z) => [OX + (x - y) * S * C, OY + (x + y) * S * SN - z * S];
// lattice coordinates: w = week (screen right), d = weekday (screen down)
const L = (w, d, z = 0) => P((w + d) * K, (d - w) * K, z);
const pt = (p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;

export function stats(days) {
  let total = 0, active = 0, best = null, run = 0, longest = 0;
  for (const [date, c] of days) {
    total += c;
    if (c > 0) { active += 1; run += 1; longest = Math.max(longest, run); } else run = 0;
    if (c > 0 && (!best || c > best[1])) best = [date, c];
  }
  return { total, active, best, longest, current: run };
}

/** data: { days: [[ 'YYYY-MM-DD', count ], ...] oldest first, starting on a Sunday } */
export function renderCommits(themeName, data) {
  const th = THEMES[themeName] || THEMES.dark;
  const days = data.days.length ? data.days : [];
  const st = stats(days);
  const mx = Math.max(1, ...days.map((d) => d[1]));
  const hOf = (c) => (c ? 0.5 + 2.3 * Math.sqrt(c / mx) : 0.09);
  const colOf = (c) => (c ? topColor(th, 0.56 + 1.25 * (0.18 + 0.9 * Math.sqrt(c / mx))) : th.pinTop);
  const weeks = Math.max(1, Math.ceil(days.length / 7));

  // one column symbol per distinct count
  const w = PIN * S;
  const topD = `M0 0L${(w * C).toFixed(1)} ${(w * SN).toFixed(1)}L0 ${(2 * w * SN).toFixed(1)}L${(-w * C).toFixed(1)} ${(w * SN).toFixed(1)}Z`;
  const hpx = (HMAX * S).toFixed(0);
  let defs = `<linearGradient id="gy" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="${hpx}">${th.sideY.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>`
    + `<linearGradient id="gx" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="${hpx}">${th.sideX.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>`;
  const sym = new Map();
  for (const [, c] of days) {
    if (sym.has(c)) continue;
    const hp = (hOf(c) * S).toFixed(1);
    const id = `c${sym.size}`;
    sym.set(c, id);
    defs += c
      ? `<g id="${id}"><rect width="${w.toFixed(1)}" height="${hp}" fill="url(#gy)" transform="matrix(${C} ${SN} 0 -1 ${(-w * C).toFixed(1)} ${(w * SN).toFixed(1)})"/>`
        + `<rect width="${w.toFixed(1)}" height="${hp}" fill="url(#gx)" transform="matrix(${-C} ${SN} 0 -1 ${(w * C).toFixed(1)} ${(w * SN).toFixed(1)})"/>`
        + `<path d="${topD}" fill="${colOf(c)}" stroke="${th.pinEdge}" stroke-width=".6" transform="translate(0 -${hp})"/></g>`
      : `<path id="${id}" d="${topD}" fill="${th.pinTop}" transform="translate(0 -${hp})"/>`;
  }

  // pins, back row (Sunday) first
  const order = days.map((d, i) => ({ i, w: Math.floor(i / 7), d: i % 7, c: d[1], date: d[0] })).sort((a, b) => a.d - b.d || a.w - b.w);
  let pins = '';
  for (const p of order) {
    const [x, y] = L(p.w, p.d);
    const o = P(0, 0, 0);
    const [bx, by] = [x - (o[0] - P(-PIN / 2, -PIN / 2, 0)[0]), y - (o[1] - P(-PIN / 2, -PIN / 2, 0)[1])];
    const use = `<use href="#${sym.get(p.c)}" x="${bx.toFixed(1)}" y="${by.toFixed(1)}"/>`;
    if (!p.c) { pins += use; continue; }
    const tw = (SWEEP * p.w) / Math.max(1, weeks - 1);
    const k = (t) => Math.min(0.999, Math.max(0.001, t / T2)).toFixed(4);
    const kt = `0;${k(tw - 0.12)};${k(tw + 0.05)};${k(tw + 0.45)};1`;
    const flash = `<path d="${topD}" transform="translate(${bx.toFixed(1)} ${(by - hOf(p.c) * S).toFixed(1)})" fill="${th.ink}" opacity="0">`
      + `<animate attributeName="opacity" values="0;0;.55;0;0" keyTimes="${kt}" dur="${T2}s" repeatCount="indefinite"/></path>`;
    pins += `<g><animateTransform attributeName="transform" type="translate" values="0 0;0 0;0 -6;0 0;0 0" keyTimes="${kt}" dur="${T2}s" repeatCount="indefinite"/>${use}${flash}</g>`;
  }

  // plate under the lattice
  const a = -M, b = weeks - 1 + M, dd = 6 + M;
  const plate = `<path d="M${pt(L(a, a))}L${pt(L(b, a))}L${pt(L(b, dd))}L${pt(L(a, dd))}Z" fill="${th.chassisTop}"/>`
    + `<path d="M${pt(L(a, dd))}L${pt(L(b, dd))}L${pt(L(b, dd, -ZC))}L${pt(L(a, dd, -ZC))}Z" fill="${th.chassisY}"/>`
    + `<path d="M${pt(L(a, dd))}L${pt(L(b, dd))}" stroke="${th.chassisEdge}"/>`;

  // month labels under the plate
  let months = '';
  for (let wk = 0; wk < weeks; wk++) {
    const first = days[wk * 7];
    if (!first) continue;
    const dom = +first[0].slice(8, 10);
    if (dom <= 7 && wk > 0) {
      const x = L(wk, dd, -ZC)[0];
      months += `<text x="${x.toFixed(1)}" y="${(L(a, dd, -ZC)[1] + 22).toFixed(1)}" class="m" font-size="10.5" letter-spacing="1.2" fill="${th.soft}">${MONTHS[+first[0].slice(5, 7) - 1]}</text>`;
    }
  }

  // today marker
  let today = '';
  if (days.length) {
    const li = days.length - 1;
    const [tx, ty] = L(Math.floor(li / 7), li % 7, hOf(days[li][1]) + 0.3);
    today = `<path d="M${tx.toFixed(1)} ${ty.toFixed(1)}V${(OY - 62).toFixed(1)}" stroke="${th.accentInk}" stroke-width="1" stroke-dasharray="2 3"/>`
      + `<circle cx="${tx.toFixed(1)}" cy="${ty.toFixed(1)}" r="3" fill="${th.accentInk}" class="blink"/>`
      + `<text x="${(tx - 6).toFixed(1)}" y="${(OY - 66).toFixed(1)}" class="m t aux" fill="${th.accentInk}" text-anchor="end">TODAY · ${days[li][1]}</text>`;
  }

  // scan band
  const x0 = L(a, 0)[0], x1 = L(b, 0)[0];
  const yTop = L(a, a)[1], yBot = L(a, dd)[1];
  const band = `<g clip-path="url(#plate)"><rect x="${(x0 - 140).toFixed(0)}" y="${yTop.toFixed(0)}" width="140" height="${(yBot - yTop).toFixed(0)}" fill="url(#scan)" style="mix-blend-mode:${themeName === 'light' ? 'multiply' : 'screen'}">`
    + `<animateTransform attributeName="transform" type="translate" values="0 0;${(x1 - x0 + 140).toFixed(0)} 0;${(x1 - x0 + 140).toFixed(0)} 0" keyTimes="0;${(SWEEP / T2 + 0.04).toFixed(3)};1" dur="${T2}s" repeatCount="indefinite"/></rect></g>`;

  // legend: less -> more
  let legend = `<text x="${1144 - 128}" y="92" class="m t" fill="${th.soft}" text-anchor="end">LESS</text>`;
  [0, 0.1, 0.35, 0.65, 1].forEach((f, k) => {
    const cx = 1144 - 110 + k * 17;
    const c = f ? colOf(f * mx || 1) : th.pinTop;
    legend += `<path d="M${cx} 81l6 3.5l-6 3.5l-6 -3.5z" fill="${f ? topColor(th, 0.56 + 1.25 * (0.18 + 0.9 * Math.sqrt(f))) : c}" stroke="${th.pinEdge}" stroke-width=".6"/>`;
  });
  legend += `<text x="1144" y="92" class="m t" fill="${th.soft}" text-anchor="end">MORE</text>`;

  const best = st.best ? `${MONTHS[+st.best[0].slice(5, 7) - 1]} ${+st.best[0].slice(8, 10)}` : '—';
  const stat = (x, big, small, color = th.ink) => `<text x="${x}" y="126" class="d" font-size="52" fill="${color}">${esc(big)}</text>`
    + `<text x="${x + 2}" y="148" class="m t" fill="${th.soft}">${small}</text>`;

  const body = `<defs>${defs}<linearGradient id="scan" x1="0" x2="1"><stop offset="0" stop-color="${th.accent}" stop-opacity="0"/><stop offset=".75" stop-color="${th.accent}" stop-opacity="${themeName === 'light' ? 0.25 : 0.18}"/><stop offset="1" stop-color="${th.accent}" stop-opacity="0"/></linearGradient>
<clipPath id="plate"><rect x="${(L(-M, 0)[0]).toFixed(0)}" y="${(L(-M, -M)[1]).toFixed(0)}" width="${(L(Math.max(1, Math.ceil(days.length / 7)) - 1 + M, 0)[0] - L(-M, 0)[0]).toFixed(0)}" height="${(L(-M, 6 + M)[1] - L(-M, -M)[1]).toFixed(0)}"/></clipPath></defs>
<rect width="${W}" height="${H}" fill="${th.bg}"/>
<rect x="20.5" y="20.5" width="${W - 41}" height="${H - 41}" fill="none" stroke="${th.line}"/>
<text x="56" y="58" class="m t" fill="${th.muted}">ACTIVITY</text>
<text x="1144" y="58" class="m t aux" fill="${th.soft}" text-anchor="end">GITHUB CONTRIBUTIONS · LAST 12 MONTHS</text>
<g class="stats">${stat(56, st.total.toLocaleString('en-US'), 'CONTRIBUTIONS', th.accentInk)}
${stat(256, String(st.active), 'ACTIVE DAYS')}
${stat(436, st.best ? String(st.best[1]) : '0', `BUSIEST DAY · ${best}`)}
<g class="aux">${stat(676, String(st.longest), 'LONGEST STREAK')}</g></g>
<g class="aux">${legend}</g>
${plate}${pins}${band}${today}${months}`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="GitHub activity: ${st.total} contributions in the last year, ${st.active} active days.">`
    + `<title>Activity: ${st.total} contributions in the last year</title><style>${FONT_CSS}
.d{font-family:Disp,'Barlow Condensed','Arial Narrow',sans-serif;font-weight:600}
.m{font-family:Mono,ui-monospace,SFMono-Regular,Menlo,monospace}
.t{font-size:11.5px;letter-spacing:1.4px}
.blink{animation:blink 1.1s steps(2,start) infinite}@keyframes blink{to{visibility:hidden}}
@media (max-width:640px){.aux{display:none}.stats{transform:translate(-28px,-48px) scale(1.5)}}</style>${body}</svg>`;
}
