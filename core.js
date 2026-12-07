// Núcleo puro (sin DOM ni three): geometría de trazos, comandos, serialización.
// Vectores como [x,y,z]. Unidades de escena arbitrarias (~metros).

export const EPS = 1e-9;

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const scale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const norm = (a) => { const l = len(a); return l > EPS ? scale(a, 1 / l) : null; };

/** Vector unitario perpendicular a v (v unitario). */
function anyPerp(v) {
  const t = Math.abs(v[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
  return norm(cross(v, t));
}

/**
 * Tubo de radio variable a lo largo de pts.
 * pre: pts.length === radii.length >= 1, radii > 0, n unitario (normal del plano de dibujo).
 * post: {positions: Float32Array(3*V), indices: Uint32Array}; tapas en ambos extremos.
 */
export function buildTube(pts, radii, n, segs = 6) {
  if (pts.length === 0 || pts.length !== radii.length) throw new Error('buildTube: entrada inválida');
  if (pts.length === 1) { // punto aislado → segmento mínimo
    const u = anyPerp(n) || [1, 0, 0];
    const d = scale(u, radii[0] * 0.5);
    pts = [sub(pts[0], d), [pts[0][0] + d[0], pts[0][1] + d[1], pts[0][2] + d[2]]];
    radii = [radii[0], radii[0]];
  }
  const N = pts.length;
  const pos = new Float32Array((N * segs + 2) * 3);
  const idx = [];
  let prevT = null;
  for (let i = 0; i < N; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(N - 1, i + 1)];
    let T = norm(sub(b, a)) || prevT || anyPerp(n);
    prevT = T;
    // u: normal del plano proyectada ⟂ T (estable: el trazo yace en el plano)
    let u = norm(sub(n, scale(T, dot(n, T)))) || anyPerp(T);
    const v = cross(T, u);
    const r = radii[i];
    for (let k = 0; k < segs; k++) {
      const th = (k / segs) * Math.PI * 2, c = Math.cos(th) * r, s = Math.sin(th) * r;
      const o = (i * segs + k) * 3;
      pos[o] = pts[i][0] + u[0] * c + v[0] * s;
      pos[o + 1] = pts[i][1] + u[1] * c + v[1] * s;
      pos[o + 2] = pts[i][2] + u[2] * c + v[2] * s;
    }
  }
  for (let i = 0; i < N - 1; i++) {
    for (let k = 0; k < segs; k++) {
      const a = i * segs + k, b = i * segs + ((k + 1) % segs), c = a + segs, d = b + segs;
      idx.push(a, c, b, b, c, d);
    }
  }
  const c0 = N * segs, c1 = c0 + 1;
  pos.set(pts[0], c0 * 3);
  pos.set(pts[N - 1], c1 * 3);
  for (let k = 0; k < segs; k++) {
    const k1 = (k + 1) % segs;
    idx.push(c0, k1, k);
    idx.push(c1, (N - 1) * segs + k, (N - 1) * segs + k1);
  }
  return { positions: pos, indices: new Uint32Array(idx) };
}

/** Interpolación exponencial de entrada (estabilizador). alpha∈(0,1]: 1 = sin suavizado. */
export function smooth(prev, raw, alpha) {
  if (!prev) return raw.slice();
  return [prev[0] + (raw[0] - prev[0]) * alpha, prev[1] + (raw[1] - prev[1]) * alpha, prev[2] + (raw[2] - prev[2]) * alpha];
}

export const dist = (a, b) => len(sub(a, b));

/** Línea recta a→b muestreada cada `step` (≥2 puntos). pre: step > 0. */
export function lineBetween(a, b, step) {
  if (!(step > 0)) throw new Error('lineBetween: step debe ser > 0');
  const n = Math.max(2, Math.min(512, Math.ceil(dist(a, b) / step) + 1));
  const out = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]);
  }
  return out;
}

/** Pila do/undo. cmd = {do(), undo()}. */
export class CommandStack {
  constructor(limit = 500) { this.u = []; this.r = []; this.limit = limit; }
  run(cmd) { cmd.do(); this.u.push(cmd); if (this.u.length > this.limit) this.u.shift(); this.r.length = 0; }
  undo() { const c = this.u.pop(); if (!c) return false; c.undo(); this.r.push(c); return true; }
  redo() { const c = this.r.pop(); if (!c) return false; c.do(); this.u.push(c); return true; }
  get canUndo() { return this.u.length > 0; }
  get canRedo() { return this.r.length > 0; }
  clear() { this.u.length = 0; this.r.length = 0; }
}

// ---- Serialización ----
export const FORMAT = 'trazo3d';
export const VERSION = 1;
const isNum = (x) => typeof x === 'number' && Number.isFinite(x);
const KINDS = new Set(['pen', 'glow']);

/** Stroke: {id, kind, color:'#rrggbb', n:[3], pts:[[3]...], r:[...]} → JSON compacto. */
export function serialize(strokes) {
  const q = (x) => Math.round(x * 1e4) / 1e4;
  return JSON.stringify({
    format: FORMAT, version: VERSION,
    strokes: strokes.map((s) => ({ id: s.id, kind: s.kind, color: s.color, n: s.n.map(q), p: s.pts.flat().map(q), r: s.r.map(q) })),
  });
}

/** Entrada hostil: valida cada trazo; descarta inválidos y los cuenta. Formato ajeno → error. */
export function deserialize(text) {
  const d = JSON.parse(text);
  if (!d || d.format !== FORMAT) throw new Error('Archivo no es de Trazo 3D');
  if (!isNum(d.version) || d.version > VERSION) throw new Error(`Versión no soportada: ${d.version}`);
  const strokes = []; let dropped = 0;
  for (const s of Array.isArray(d.strokes) ? d.strokes : []) {
    const ok = s && typeof s.id === 'string' && KINDS.has(s.kind) && /^#[0-9a-f]{6}$/i.test(s.color)
      && Array.isArray(s.n) && s.n.length === 3 && s.n.every(isNum)
      && Array.isArray(s.p) && Array.isArray(s.r) && s.r.length >= 1 && s.p.length === s.r.length * 3
      && s.p.every(isNum) && s.r.every((x) => isNum(x) && x > 0);
    const n = ok && norm(s.n);
    if (!n) { dropped++; continue; }
    const pts = [];
    for (let i = 0; i < s.p.length; i += 3) pts.push([s.p[i], s.p[i + 1], s.p[i + 2]]);
    strokes.push({ id: s.id, kind: s.kind, color: s.color, n, pts, r: s.r.slice() });
  }
  return { strokes, dropped };
}
