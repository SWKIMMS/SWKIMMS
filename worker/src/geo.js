// Isometric geometry, flat shading and SVG helpers shared by the hero scene and the keys.
// World units: x, y on the floor grid (cells), z up. View direction (toward the viewer) is (1,1,1).

export const ISO_X = 0.8660254;
export const ISO_Y = 0.5;

export const THEMES = {
  dark: {
    bg: '#0b0e12', grid: '#151a20', line: '#232a32', ink: '#edf1f4', muted: '#98a3ad', soft: '#5f6b76',
    accent: '#7df9b8', accentInk: '#7df9b8', warn: '#ffb86b',
    shadeLo: '#161b20', shadeHi: '#c3ccd5', mintLo: '#1f5a43', mintHi: '#b9ffdc', plate: '#14181c',
    pinTop: '#232b34', pinDent: '#1a2747', pinEdge: '#303a46',
    pinRamp: [[0, '#232b34'], [0.16, '#1a4a3b'], [0.42, '#22966a'], [0.72, '#7df9b8'], [1.0, '#dcfff0'], [1.3, '#ffffff']],
    sideY: [[0, '#07090c'], [0.21, '#1a212a'], [0.4, '#153a2e'], [0.62, '#1e8a5d'], [0.85, '#5fe0a2'], [1, '#c8ffe6']],
    sideX: [[0, '#040608'], [0.21, '#11161d'], [0.4, '#0f2a21'], [0.62, '#166446'], [0.85, '#43b382'], [1, '#9ef0c8']],
    chassisTop: '#151b21', chassisY: '#0c1014', chassisX: '#080b0e', chassisEdge: '#2b343e',
    probeLo: '#353e48', probeHi: '#f1f4f7', glow: '#7df9b8', glowOp: 0.75, well: '#0c1014',
  },
  light: {
    bg: '#f3f5f7', grid: '#e4e8ec', line: '#d3d9df', ink: '#111417', muted: '#56616b', soft: '#8f99a2',
    accent: '#7df9b8', accentInk: '#0b8a57', warn: '#c26a00',
    shadeLo: '#4f5a65', shadeHi: '#eef1f4', mintLo: '#2c9c6a', mintHi: '#c8ffe4', plate: '#e4e8ec',
    pinTop: '#e7ebef', pinDent: '#bcc8e8', pinEdge: '#d5dce2',
    pinRamp: [[0, '#e7ebef'], [0.16, '#c6f2dd'], [0.42, '#6cdfab'], [0.72, '#1fbf7d'], [1.0, '#0b9a61'], [1.3, '#06774a']],
    sideY: [[0, '#97a2ad'], [0.21, '#c3cbd3'], [0.4, '#a3e4c6'], [0.62, '#48cd92'], [0.85, '#15a46a'], [1, '#0a7e50']],
    sideX: [[0, '#84909c'], [0.21, '#afb9c3'], [0.4, '#8ad2b1'], [0.62, '#34b57e'], [0.85, '#0f905b'], [1, '#076b44']],
    chassisTop: '#dfe4e9', chassisY: '#c9d0d7', chassisX: '#b5bfc8', chassisEdge: '#fbfcfd',
    probeLo: '#56616c', probeHi: '#ffffff', glow: '#1fbf7d', glowOp: 0.3, well: '#cdd4db',
  },
};

// light from the front-left and above: tops brightest, +y (screen-left) faces mid, +x faces dark
const LIGHT = norm([0.25, 0.7, 1]);

export function norm(v) {
  const l = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / l, v[1] / l, v[2] / l];
}

export function mix(a, b, t) {
  t = Math.max(0, Math.min(1, t));
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return '#' + pa.map((x, i) => Math.round(x + (pb[i] - x) * t).toString(16).padStart(2, '0')).join('');
}

/** Flat shade for a face normal: 0 (in shadow) .. 1 (facing the light). */
export function lambert(n) {
  const d = n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2];
  return 0.18 + 0.82 * Math.max(0, d);
}

export function makeProjector(ox, oy, s) {
  return (x, y, z) => [ox + (x - y) * s * ISO_X, oy + (x + y) * s * ISO_Y - z * s];
}

export const f1 = (v) => (Math.round(v * 10) / 10).toString();

export function poly(pts) {
  return 'M' + pts.map((p) => f1(p[0]) + ' ' + f1(p[1])).join('L') + 'Z';
}

export function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/**
 * The three visible faces of a box whose footprint is the rectangle centred at (cx, cy) with
 * half extents (a along u, b along v), u = (cos t, sin t), from z0 to z1.
 * Always returns [faceU, faceV, top] with 4 points each and a normal, so a sequence of frames
 * can be morphed with SMIL (a side face swaps ends only when it is edge-on, i.e. invisible).
 */
export function boxFaces(cx, cy, a, b, t, z0, z1) {
  const u = [Math.cos(t), Math.sin(t)];
  const v = [-Math.sin(t), Math.cos(t)];
  const su = u[0] + u[1] >= 0 ? 1 : -1;
  const sv = v[0] + v[1] >= 0 ? 1 : -1;
  const at = (p, q) => [cx + u[0] * p + v[0] * q, cy + u[1] * p + v[1] * q];
  const fu = [at(su * a, -b), at(su * a, b)];
  const fv = [at(-a, sv * b), at(a, sv * b)];
  const top = [at(-a, -b), at(a, -b), at(a, b), at(-a, b)];
  return [
    { pts: [[...fu[0], z0], [...fu[1], z0], [...fu[1], z1], [...fu[0], z1]], n: [su * u[0], su * u[1], 0] },
    { pts: [[...fv[0], z0], [...fv[1], z0], [...fv[1], z1], [...fv[0], z1]], n: [sv * v[0], sv * v[1], 0] },
    { pts: top.map((p) => [...p, z1]), n: [0, 0, 1] },
  ];
}

/** Static polyhedron: vertices + faces (index lists). Returns visible faces sorted back to front. */
export function polyhedron(verts, faces) {
  const out = [];
  for (const f of faces) {
    const p = f.map((i) => verts[i]);
    const e1 = [p[1][0] - p[0][0], p[1][1] - p[0][1], p[1][2] - p[0][2]];
    const e2 = [p[2][0] - p[0][0], p[2][1] - p[0][1], p[2][2] - p[0][2]];
    let n = norm([e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]);
    const c = p.reduce((s, q) => [s[0] + q[0] / p.length, s[1] + q[1] / p.length, s[2] + q[2] / p.length], [0, 0, 0]);
    if (n[0] * c[0] + n[1] * c[1] + n[2] * c[2] < 0) n = n.map((x) => -x); // outward
    if (n[0] + n[1] + n[2] <= 0.02) continue; // back face
    out.push({ pts: p, n, depth: c[0] + c[1] + c[2] });
  }
  return out.sort((a, b) => a.depth - b.depth);
}

const PHI = (1 + Math.sqrt(5)) / 2;
const ICO_V = [[-1, PHI, 0], [1, PHI, 0], [-1, -PHI, 0], [1, -PHI, 0], [0, -1, PHI], [0, 1, PHI], [0, -1, -PHI], [0, 1, -PHI],
  [PHI, 0, -1], [PHI, 0, 1], [-PHI, 0, -1], [-PHI, 0, 1]].map((v) => norm(v));
const ICO_F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
  [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];

function prism(sides, r, h, rot = 0) {
  const v = [];
  for (let k = 0; k < sides; k++) {
    const a = rot + (2 * Math.PI * k) / sides;
    v.push([r * Math.cos(a), r * Math.sin(a), 0]);
  }
  for (let k = 0; k < sides; k++) v.push([v[k][0], v[k][1], h]);
  const f = [[...Array(sides).keys()].reverse(), [...Array(sides).keys()].map((k) => k + sides)];
  for (let k = 0; k < sides; k++) f.push([k, (k + 1) % sides, ((k + 1) % sides) + sides, k + sides]);
  return { v, f };
}

/** Low-poly objects, centred on their own origin, sitting on z = 0. size = grasp width in cells. */
export const OBJECTS = {
  cube: { label: 'CUBE', force: 1.2, width: 0.62, height: 0.62, contact: 'flat',
    shape: () => { const s = 0.31; const v = [[-s, -s, 0], [s, -s, 0], [s, s, 0], [-s, s, 0], [-s, -s, 2 * s], [s, -s, 2 * s], [s, s, 2 * s], [-s, s, 2 * s]];
      return { v, f: [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]] }; } },
  cup: { label: 'CUP', force: 0.8, width: 0.56, height: 0.74, contact: 'line',
    shape: () => prism(8, 0.29, 0.74, Math.PI / 8) },
  ball: { label: 'BALL', force: 0.6, width: 0.6, height: 0.6, contact: 'dot',
    shape: () => ({ v: ICO_V.map((p) => [p[0] * 0.31, p[1] * 0.31, p[2] * 0.31 + 0.31]), f: ICO_F }) },
  egg: { label: 'EGG', force: 0.4, width: 0.46, height: 0.66, contact: 'oval',
    shape: () => ({ v: ICO_V.map((p) => [p[0] * 0.23, p[1] * 0.23, p[2] * (p[2] > 0 ? 0.37 : 0.29) + 0.29]), f: ICO_F }) },
};

export const COMMANDS = ['tap', 'press', 'heartbeat', 'wave', 'buzz', 'braille'];
