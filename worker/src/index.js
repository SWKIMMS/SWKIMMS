// swkimms-lab: renders the live profile hero and takes key presses from the README.
//   GET /hero.svg?theme=dark|light   one view = one trial (add &peek=1 to not count)
//   GET /press/<egg|cube|cup|ball|poke>   record a visitor command, then go back to the profile
//   GET /status                      counters as JSON
// Nothing personal is stored: no IPs, no names. A salted, daily-rotating hash of the IP lives only
// in memory for a few seconds to stop a single client from hammering /press.
import { DurableObject } from 'cloudflare:workers';
import { renderHero } from './hero.js';
import { COMMANDS } from './geo.js';

const PROFILE = 'https://github.com/SWKIMMS';
const COMMAND_WINDOW_S = 90;   // a press steers the trials shown for this long
const PRESS_COOLDOWN_MS = 3000;
const N = 6;
const WEATHER_URL = 'https://api.open-meteo.com/v1/forecast?latitude=37.297&longitude=126.835&current=temperature_2m,weather_code&timezone=Asia%2FSeoul';
const OBJECTS = ['egg', 'cube', 'cup', 'ball'];

function hash32(n) {
  let x = (n ^ 0x9e3779b9) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0;
  return (x ^ (x >>> 16)) >>> 0;
}

function kst(now) {
  const d = new Date(now + 9 * 3600 * 1000);
  return { day: d.toISOString().slice(0, 10), hour: d.getUTCHours(), clock: d.toISOString().slice(11, 16) };
}

// floor cells the arm reaches comfortably (it stands behind cell 0,0)
const CELLS = [];
for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
  const d = Math.hypot(i + 1, j + 1);
  if (i + j >= 1 && d <= 8.1) CELLS.push([i, j]);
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

  /** One view: advance the trial counter and decide what the arm does. */
  async trial(peek) {
    const now = Date.now();
    const { day, hour, clock } = kst(now);
    const s = this.get('stats', { trials: 0, slips: 0 });
    const today = this.get('today', { day, n: 0, trace: {} });
    if (today.day !== day) Object.assign(today, { day, n: 0, trace: {} });
    const trial = s.trials + (peek ? 0 : 1);
    const h = hash32(trial);
    const last = this.get('cmd', null);
    const ago = last ? Math.round((now - last.at) / 1000) : null;
    const commanded = last && ago <= COMMAND_WINDOW_S;
    const cmd = commanded ? last.name : OBJECTS[h % OBJECTS.length];
    const cell = CELLS[hash32(h) % CELLS.length];
    const slip = cmd !== 'poke' && hash32(h ^ 0x5bd1e995) % 100 < 6;
    if (!peek) {
      s.trials = trial;
      if (slip) s.slips += 1;
      today.n += 1;
      const key = cell[0] * N + cell[1];
      today.trace[key] = (today.trace[key] || 0) + 1;
      this.set('stats', s);
      this.set('today', today);
    }
    const w = await this.weather(now);
    return {
      scenario: { cmd, cell, slip },
      trace: today.trace,
      info: {
        trial, today: today.n, slipRate: s.trials ? (Math.round((1000 * s.slips) / s.trials) / 10).toFixed(1) : '0.0',
        commandedAgo: commanded ? ago : null, clock, temp: w.temp, rain: w.rain,
        night: hour < 7 || hour >= 19, lightsOff: hour >= 2 && hour < 8,
      },
    };
  }

  async press(name, client) {
    const now = Date.now();
    for (const [k, t] of this.recent) if (now - t > PRESS_COOLDOWN_MS) this.recent.delete(k);
    if (this.recent.has(client)) return false;
    this.recent.set(client, now);
    this.set('cmd', { name, at: now });
    const c = this.get('presses', {});
    c[name] = (c[name] || 0) + 1;
    this.set('presses', c);
    return true;
  }

  async status() {
    return { stats: this.get('stats', {}), today: this.get('today', {}), presses: this.get('presses', {}), cmd: this.get('cmd', null) };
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
      const svg = renderHero(theme, r.scenario, r.info, r.trace);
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

    if (url.pathname === '/status') {
      return Response.json(await lab.status(), { headers: NO_CACHE });
    }

    return Response.redirect(PROFILE, 302);
  },
};
