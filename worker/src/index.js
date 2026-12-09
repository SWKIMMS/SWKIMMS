// swkimms-lab: renders the live profile hero and takes key presses from the README.
//   GET /hero.svg?theme=dark|light   one view = one touch on the tactile array (add &peek=1 to not count)
//   GET /press/<tap|press|heartbeat|wave|buzz|braille>   record a visitor's pattern, then go back to the profile
//   GET /log.svg?theme=              today on the array: touches per half hour + patterns visitors sent
//   GET /commits.svg?theme=          last year's GitHub contributions as a pin surface (cached 6 h)
//   GET /status                      counters as JSON
// Nothing personal is stored: no IPs, no names. A salted, daily-rotating hash of the IP lives only
// in memory for a few seconds to stop a single client from hammering /press.
import { DurableObject } from 'cloudflare:workers';
import { renderHero } from './hero.js';
import { renderLog } from './log.js';
import { renderCommits } from './commits.js';
import { COMMANDS } from './geo.js';

const PROFILE = 'https://github.com/SWKIMMS';
const COMMAND_WINDOW_S = 90;   // a press decides the pattern shown for this long
const PRESS_COOLDOWN_MS = 3000;
const CONTRIB_URL = 'https://github.com/users/SWKIMMS/contributions';
const CONTRIB_TTL = 6 * 3600 * 1000;
const MAX_PRESSES = 400;
const WEATHER_URL = 'https://api.open-meteo.com/v1/forecast?latitude=37.297&longitude=126.835&current=temperature_2m,weather_code&timezone=Asia%2FSeoul';

function hash32(n) {
  let x = (n ^ 0x9e3779b9) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0;
  return (x ^ (x >>> 16)) >>> 0;
}

function kst(now) {
  const d = new Date(now + 9 * 3600 * 1000);
  return { day: d.toISOString().slice(0, 10), hour: d.getUTCHours(), clock: d.toISOString().slice(11, 16), min: d.getUTCHours() * 60 + d.getUTCMinutes() };
}

/** Daily counts from the public contributions calendar: [[date, count], ...] oldest first. */
export function parseContrib(html) {
  const idDate = {};
  for (const m of html.matchAll(/<td\b[^>]*>/g)) {
    const date = /data-date="(\d{4}-\d{2}-\d{2})"/.exec(m[0]);
    const id = /id="(contribution-day-component-[\d-]+)"/.exec(m[0]);
    if (date && id) idDate[id[1]] = date[1];
  }
  const counts = {};
  for (const m of html.matchAll(/<tool-tip\b[^>]*for="(contribution-day-component-[\d-]+)"[^>]*>([^<]*)<\/tool-tip>/g)) {
    const d = idDate[m[1]];
    if (!d) continue;
    const n = /^\s*(\d+) contribution/.exec(m[2]);
    counts[d] = n ? +n[1] : 0;
  }
  for (const d of Object.values(idDate)) if (!(d in counts)) counts[d] = 0;
  return Object.entries(counts).sort((a, b) => (a[0] < b[0] ? -1 : 1));
}

export class Lab extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT)');
    this.recent = new Map();
  }

  get(k, dflt) {
    const row = this.sql.exec('SELECT v FROM kv WHERE k = ?', k).toArray()[0];
    return row ? JSON.parse(row.v) : dflt;
  }

  set(k, v) {
    this.sql.exec('INSERT INTO kv (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v', k, JSON.stringify(v));
  }

  async weather(now) {
    const w = this.get('weather', null);
    if (w && now - w.at < 20 * 60 * 1000) return w;
    try {
      const r = await fetch(WEATHER_URL, { signal: AbortSignal.timeout(1500), headers: { 'User-Agent': 'swkimms-lab' } });
      const j = await r.json();
      const code = j.current.weather_code;
      const fresh = { at: now, temp: j.current.temperature_2m, rain: (code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95 };
      this.set('weather', fresh);
      return fresh;
    } catch {
      return w || { at: now, temp: null, rain: false };
    }
  }

  /** Today's record (rolls yesterday over at KST midnight). */
  loadDay(now) {
    const { day } = kst(now);
    let t = this.get('today2', null);
    if (!t || t.day !== day) {
      if (t && t.day) this.set('yday2', { day: t.day, n: t.n, sent: t.sent, bins: t.bins || Array(48).fill(0) });
      t = { day, n: 0, sent: 0 };
    }
    if (!t.bins) t.bins = Array(48).fill(0);
    if (!t.presses) t.presses = [];
    return t;
  }

  /** One view: count a touch and decide what the array plays. */
  async trial(peek) {
    const now = Date.now();
    const { clock, min } = kst(now);
    const s = this.get('touch', { n: 0 });
    const today = this.loadDay(now);
    const touch = s.n + (peek ? 0 : 1);
    const h = hash32(touch);
    const last = this.get('cmd2', null);
    const ago = last ? Math.round((now - last.at) / 1000) : null;
    const commanded = last && ago <= COMMAND_WINDOW_S;
    const pattern = commanded ? last.name : COMMANDS[h % COMMANDS.length];
    const src = [4 + (hash32(h) % 7), 4 + (hash32(h ^ 0x27d4eb2d) % 7)];
    if (!peek) {
      s.n = touch;
      today.n += 1;
      today.bins[Math.floor(min / 30)] += 1;
      this.set('touch', s);
      this.set('today2', today);
    }
    const w = await this.weather(now);
    return {
      scenario: { pattern, src },
      info: { touch, today: today.n, todaySent: today.sent, commandedAgo: commanded ? ago : null, clock, temp: w.temp },
    };
  }

  async press(name, client) {
    const now = Date.now();
    for (const [k, t] of this.recent) if (now - t > PRESS_COOLDOWN_MS) this.recent.delete(k);
    if (this.recent.has(client)) return false;
    this.recent.set(client, now);
    this.set('cmd2', { name, at: now });
    const c = this.get('presses2', {});
    c[name] = (c[name] || 0) + 1;
    this.set('presses2', c);
    const today = this.loadDay(now);
    today.sent += 1;
    today.presses.push([kst(now).min, COMMANDS.indexOf(name)]);
    if (today.presses.length > MAX_PRESSES) today.presses.splice(0, today.presses.length - MAX_PRESSES);
    this.set('today2', today);
    return true;
  }

  async log() {
    const now = Date.now();
    const t = this.loadDay(now);
    const { clock, min } = kst(now);
    const yd = this.get('yday2', null);
    const yesterday = kst(now - 86400000).day;
    const last = this.get('cmd2', null);
    return {
      n: t.n, sent: t.sent, bins: t.bins, presses: t.presses, nowMin: min, clock,
      yday: yd && yd.day === yesterday ? yd : null,
      lastAgo: last ? Math.round((now - last.at) / 1000) : null,
    };
  }

  async contrib() {
    const now = Date.now();
    const c = this.get('contrib', null);
    if (c && now - c.at < CONTRIB_TTL) return c;
    try {
      const r = await fetch(CONTRIB_URL, { signal: AbortSignal.timeout(3000), headers: { 'User-Agent': 'swkimms-lab', Accept: 'text/html' } });
      const days = parseContrib(await r.text());
      if (days.length >= 300) {
        const fresh = { at: now, days };
        this.set('contrib', fresh);
        return fresh;
      }
    } catch { /* keep the cached copy */ }
    return c || { at: 0, days: [] };
  }

  async status() {
    return { touch: this.get('touch', {}), today: this.get('today2', {}), presses: this.get('presses2', {}), cmd: this.get('cmd2', null) };
  }
}

async function clientKey(req) {
  const ip = req.headers.get('cf-connecting-ip') || '';
  const day = new Date().toISOString().slice(0, 10);
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`swkimms-lab:${day}:${ip}`));
  return [...new Uint8Array(buf).slice(0, 8)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

const NO_CACHE = {
  'cache-control': 'no-cache, no-store, must-revalidate, max-age=0',
  pragma: 'no-cache',
  expires: '0',
};

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const lab = env.LAB.get(env.LAB.idFromName('main'));

    if (url.pathname === '/hero.svg') {
      const theme = url.searchParams.get('theme') === 'light' ? 'light' : 'dark';
      const r = await lab.trial(url.searchParams.has('peek'));
      const svg = renderHero(theme, r.scenario, r.info);
      return new Response(svg, { headers: { 'content-type': 'image/svg+xml; charset=utf-8', ...NO_CACHE } });
    }

    const m = url.pathname.match(/^\/press\/([a-z]+)$/);
    if (m && COMMANDS.includes(m[1])) {
      await lab.press(m[1], await clientKey(req));
      if (url.searchParams.has('stay')) {
        return new Response(null, { status: 204, headers: { 'access-control-allow-origin': '*', ...NO_CACHE } });
      }
      return new Response(null, { status: 302, headers: { location: PROFILE, ...NO_CACHE } });
    }

    if (url.pathname === '/log.svg' || url.pathname === '/commits.svg') {
      const theme = url.searchParams.get('theme') === 'light' ? 'light' : 'dark';
      const svg = url.pathname === '/log.svg' ? renderLog(theme, await lab.log()) : renderCommits(theme, await lab.contrib());
      const cache = url.pathname === '/log.svg' ? NO_CACHE : { 'cache-control': 'public, max-age=1800' };
      return new Response(svg, { headers: { 'content-type': 'image/svg+xml; charset=utf-8', ...cache } });
    }

    if (url.pathname === '/status') {
      return Response.json(await lab.status(), { headers: NO_CACHE });
    }

    return Response.redirect(PROFILE, 302);
  },
};
