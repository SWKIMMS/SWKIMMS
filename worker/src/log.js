// "Today on the array": a seismograph of the day. Grey bars = touches (profile views) per half
// hour, mint glyphs = patterns sent by visitors, each drawn as a tiny trace of its drive signal.
// Yesterday shows as a ghost outline. Counts only, nothing personal.
import { THEMES, esc } from './geo.js';
import { FONT_CSS } from './fonts.js';
import { PATTERNS, INFO } from './field.js';

export const W = 1200;
export const H = 300;
const X0 = 56, X1 = 1144, BASE = 250, TOP = 186;
const xAt = (min) => X0 + ((X1 - X0) * min) / 1440;

/** A small trace for each pattern, drawn upward from (x, BASE), height h. */
function glyph(p, x, h) {
  const P = (dx, dy) => `${(x + dx).toFixed(1)} ${(BASE - dy * h).toFixed(1)}`;
  switch (p) {
    case 'tap': return `M${P(-6, 0)}L${P(-4, 0)}L${P(-3, 1)}L${P(-2, 0)}L${P(2, 0)}L${P(3, 0.8)}L${P(4, 0)}L${P(6, 0)}`;
    case 'press': return `M${P(-6, 0)}L${P(-4, 0.62)}L${P(3, 0.62)}L${P(4, -0.12)}L${P(6, 0)}`;
    case 'heartbeat': return `M${P(-7, 0)}L${P(-5, 0)}L${P(-4, 1)}L${P(-3, -0.2)}L${P(-2, 0)}L${P(0, 0)}L${P(1, 0.62)}L${P(2, -0.1)}L${P(3, 0)}L${P(7, 0)}`;
    case 'wave': return `M${P(-7, 0)}C${P(-3, 0)} ${P(-3, 0.8)} ${P(0, 0.8)}C${P(3, 0.8)} ${P(3, 0)} ${P(7, 0)}`;
    case 'buzz': { let d = `M${P(-6, 0)}`; for (let k = -5; k <= 5; k++) d += `L${P(k, k % 2 ? 0.75 : 0.08)}`; return d + `L${P(6, 0)}`; }
    case 'braille': return [0.3, 0.55, 0.8].map((v) => `M${P(-1.6, v)}a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0 -3.2 0`).join('');
  }
  return '';
}

/** Small key for the three marks, right-aligned above the timeline. */
function key(th, yday) {
  const items = [['sent', 'SENT'], ['bar', 'TOUCHES']];
  if (yday) items.push(['ghost', 'YESTERDAY']);
  let x = X1, out = '';
  const y = 158;
  for (const [kind, label] of items) {
    const tw = label.length * 7.2 + 4;
    x -= tw;
    out += `<text x="${x.toFixed(1)}" y="${y}" class="m" font-size="10" letter-spacing="1.2" fill="${th.soft}">${label}</text>`;
    x -= 14;
    if (kind === 'sent') out += `<path d="M${x} ${y}l2 -9l2 9l2 -6l2 6" fill="none" stroke="${th.accentInk}" stroke-width="1.2"/>`;
    if (kind === 'bar') out += `<rect x="${x + 1}" y="${y - 9}" width="7" height="9" fill="${th.pinTop}" stroke="${th.pinEdge}"/>`;
    if (kind === 'ghost') out += `<rect x="${x + 1.5}" y="${y - 8.5}" width="7" height="8.5" fill="none" stroke="${th.line}"/>`;
    x -= 20;
  }
  return out;
}

/**
 * data: { n, sent, bins: [48], presses: [[minute, patternIndex], ...], yday: { bins } | null,
 *         nowMin, clock, lastAgo (s | null) }
 */
export function renderLog(themeName, data) {
  const th = THEMES[themeName] || THEMES.dark;
  const counts = Object.fromEntries(PATTERNS.map((p) => [p, 0]));
  for (const [, pi] of data.presses) if (PATTERNS[pi]) counts[PATTERNS[pi]] += 1;
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  const most = top && top[1] > 0 ? INFO[top[0]].label : '—';

  // bars: today (filled, up to now) and yesterday (ghost)
  const bw = (X1 - X0) / 48;
  const mx = Math.max(1, ...data.bins, ...(data.yday ? data.yday.bins : [0]));
  const bh = (c) => (c ? 6 + 52 * Math.sqrt(c / mx) : 0);
  let ghost = '', bars = '';
  if (data.yday) {
    let d = '';
    data.yday.bins.forEach((c, k) => { if (c) d += `M${(X0 + k * bw + 2).toFixed(1)} ${BASE}v${(-bh(c)).toFixed(1)}h${(bw - 4).toFixed(1)}v${bh(c).toFixed(1)}`; });
    if (d) ghost = `<path d="${d}" fill="none" stroke="${th.line}" stroke-width="1"/>`;
  }
  data.bins.forEach((c, k) => {
    if (c && k * 30 <= data.nowMin) bars += `<rect x="${(X0 + k * bw + 3).toFixed(1)}" y="${(BASE - bh(c)).toFixed(1)}" width="${(bw - 6).toFixed(1)}" height="${bh(c).toFixed(1)}" fill="${th.pinTop}" stroke="${th.pinEdge}"/>`;
  });

  // visitor signals
  let sig = '';
  data.presses.forEach(([min, pi], k) => {
    const p = PATTERNS[pi];
    if (!p) return;
    const last = k === data.presses.length - 1;
    const d = glyph(p, xAt(min), 46);
    const fill = p === 'braille' ? th.accentInk : 'none';
    sig += `<path d="${d}" fill="${fill}" stroke="${th.accentInk}" stroke-width="1.4" stroke-linejoin="round" opacity="${last ? 1 : 0.7}">`
      + (last ? '<animate attributeName="opacity" values="1;.35;1" dur="1.6s" repeatCount="indefinite"/>' : '') + '</path>';
  });

  // hour axis
  let axis = `<path d="M${X0} ${BASE}H${xAt(data.nowMin).toFixed(1)}" stroke="${th.soft}" stroke-width="1"/>`
    + `<path d="M${xAt(data.nowMin).toFixed(1)} ${BASE}H${X1}" stroke="${th.line}" stroke-width="1" stroke-dasharray="2 4"/>`;
  for (let h = 0; h <= 24; h++) {
    const x = xAt(h * 60).toFixed(1);
    axis += `<path d="M${x} ${BASE}v${h % 3 ? 3 : 6}" stroke="${th.soft}"/>`;
    if (h % 3 === 0) axis += `<text x="${x}" y="${BASE + 22}" class="m" font-size="10.5" letter-spacing="1" fill="${th.soft}" text-anchor="${h === 0 ? 'start' : h === 24 ? 'end' : 'middle'}">${String(h).padStart(2, '0')}</text>`;
  }

  // now marker + a sweep that runs from midnight to now
  const nx = xAt(data.nowMin);
  const now = `<path d="M${nx.toFixed(1)} ${TOP - 6}V${BASE}" stroke="${th.accentInk}" stroke-width="1" stroke-dasharray="3 3"/>`
    + `<circle cx="${nx.toFixed(1)}" cy="${BASE}" r="4" fill="${th.accentInk}" class="blink"/>`
    + `<text x="${(nx + (nx > X1 - 90 ? -8 : 8)).toFixed(1)}" y="${TOP + 6}" class="m t" fill="${th.accentInk}" text-anchor="${nx > X1 - 90 ? 'end' : 'start'}">NOW ${data.clock}</text>`;
  const sweepW = 120;
  const sweep = `<rect x="${X0 - sweepW}" y="${TOP - 10}" width="${sweepW}" height="${BASE - TOP + 10}" fill="url(#sw)" clip-path="url(#past)">`
    + `<animateTransform attributeName="transform" type="translate" values="0 0;${(nx - X0 + sweepW).toFixed(0)} 0;${(nx - X0 + sweepW).toFixed(0)} 0" keyTimes="0;.6;1" dur="5s" repeatCount="indefinite"/></rect>`;

  // legend: per-pattern counts with their glyphs
  let legend = '';
  PATTERNS.forEach((p, k) => {
    const cx = 760 + (k % 3) * 132, cy = 94 + Math.floor(k / 3) * 30;
    const on = counts[p] > 0;
    legend += `<g transform="translate(0 ${cy - BASE})"><path d="${glyph(p, cx + 8, 18)}" fill="${p === 'braille' && on ? th.accentInk : 'none'}" stroke="${on ? th.accentInk : th.soft}" stroke-width="1.2" stroke-linejoin="round"/></g>`
      + `<text x="${cx + 24}" y="${cy}" class="m" font-size="12" letter-spacing="1" fill="${on ? th.ink : th.soft}">${INFO[p].label} <tspan fill="${on ? th.accentInk : th.soft}">${counts[p]}</tspan></text>`;
  });

  const lastTxt = data.lastAgo == null ? 'NO SIGNALS YET · PRESS A KEY ABOVE'
    : `LAST SIGNAL ${data.lastAgo < 60 ? data.lastAgo + ' S' : data.lastAgo < 3600 ? Math.round(data.lastAgo / 60) + ' MIN' : Math.round(data.lastAgo / 3600) + ' H'} AGO`;

  const stat = (x, big, small, color = th.ink) => `<text x="${x}" y="126" class="d" font-size="52" fill="${color}">${esc(big)}</text>`
    + `<text x="${x + 2}" y="148" class="m t" fill="${th.soft}">${small}</text>`;

  const body = `<defs><linearGradient id="sw" x1="0" x2="1"><stop offset="0" stop-color="${th.accent}" stop-opacity="0"/><stop offset="1" stop-color="${th.accent}" stop-opacity="${themeName === 'light' ? 0.22 : 0.14}"/></linearGradient>
<clipPath id="past"><rect x="${X0}" y="0" width="${(nx - X0).toFixed(1)}" height="${H}"/></clipPath></defs>
<rect width="${W}" height="${H}" fill="${th.bg}"/>
<rect x="20.5" y="20.5" width="${W - 41}" height="${H - 41}" fill="none" stroke="${th.line}"/>
<text x="56" y="58" class="m t" fill="${th.muted}">TODAY ON THE ARRAY</text>
<text x="${X1}" y="58" class="m t aux" fill="${th.soft}" text-anchor="end">${lastTxt}</text>
<g class="stats">${stat(56, data.n.toLocaleString('en-US'), 'TOUCHES')}
${stat(236, data.sent.toLocaleString('en-US'), 'SENT BY VISITORS', data.sent ? th.accentInk : th.ink)}
${stat(440, most, 'MOST SENT')}</g>
<g class="aux">${legend}${key(th, !!data.yday)}</g>
${ghost}${bars}${sweep}${axis}${sig}${now}`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Today on the tactile array: ${data.n} touches, ${data.sent} patterns sent by visitors.">`
    + `<title>Today on the array: ${data.n} touches, ${data.sent} sent</title><style>${FONT_CSS}
.d{font-family:Disp,'Barlow Condensed','Arial Narrow',sans-serif;font-weight:600}
.m{font-family:Mono,ui-monospace,SFMono-Regular,Menlo,monospace}
.t{font-size:11.5px;letter-spacing:1.4px}
.blink{animation:blink 1.1s steps(2,start) infinite}@keyframes blink{to{visibility:hidden}}
@media (max-width:640px){.aux{display:none}.stats{transform:translate(-28px,-50px) scale(1.5)}}</style>${body}</svg>`;
}
