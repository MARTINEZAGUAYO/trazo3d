// Núcleo puro (sin DOM ni three): geometría de trazos, comandos, serialización.
// Vectores como [x,y,z]. Unidades de escena arbitrarias (~metros).

export const EPS = 1e-9;

export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const scale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
export const norm = (a) => { const l = len(a); return l > EPS ? scale(a, 1 / l) : null; };
export const dist = (a, b) => len(sub(a, b));

/** Vector unitario perpendicular a v (v unitario). */
function anyPerp(v) {
  const t = Math.abs(v[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
  return norm(cross(v, t));
}

/** Base ortonormal del plano: u horizontal si es posible, v = n×u. pre: n unitario. */
export function planeBasis(n) {
  const u = Math.abs(n[1]) < 0.9 ? norm(cross([0, 1, 0], n)) : norm(cross(n, [0, 0, 1]));
  return { u, v: cross(n, u) };
}

/**
 * Tubo de radio variable a lo largo de pts.
 * pre: pts.length === radii.length >= 1, radii > 0, n unitario (normal del plano de dibujo).
 * post: {positions: Float32Array(3*V), indices: Uint32Array}; tapas en ambos extremos.
 */
export function buildTube(pts, radii, n, segs = 6) {
  if (pts.length === 0 || pts.length !== radii.length) throw new Error('buildTube: entrada inválida');
  if (pts.length === 1) { // punto aislado → segmento mínimo
    const d = scale(anyPerp(n) || [1, 0, 0], radii[0] * 0.5);
    pts = [sub(pts[0], d), add(pts[0], d)];
    radii = [radii[0], radii[0]];
  }
  const N = pts.length;
  const pos = new Float32Array((N * segs + 2) * 3);
  const idx = [];
  let prevT = null;
  for (let i = 0; i < N; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(N - 1, i + 1)];
    const T = norm(sub(b, a)) || prevT || anyPerp(n);
    prevT = T;
    const u = norm(sub(n, scale(T, dot(n, T)))) || anyPerp(T); // normal del plano ⟂ T: marco estable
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

/** Afinado de extremos (tinta). frac∈(0,0.5]: fracción del trazo que se afina en cada punta. */
export function taper(radii, frac = 0.25) {
  const N = radii.length;
  if (N < 3) return radii.slice();
  const k = Math.max(1, N * frac);
  return radii.map((r, i) => {
    const t = Math.min(1, Math.min(i, N - 1 - i) / k);
    return r * (0.1 + 0.9 * t * t * (3 - 2 * t));
  });
}

// ---- Formas en el plano (a, b: esquinas opuestas; n: normal unitaria) ----
function planeDelta(a, b, n) {
  const { u, v } = planeBasis(n);
  const d = sub(b, a);
  return { u, v, du: dot(d, u), dv: dot(d, v) };
}
/** Rectángulo cerrado (5 puntos, último = primero), proyectado al plano que pasa por a. */
export function rectPoints(a, b, n) {
  const { u, v, du, dv } = planeDelta(a, b, n);
  const c1 = add(a, scale(u, du)), c3 = add(a, scale(v, dv)), c2 = add(c1, scale(v, dv));
  return [a.slice(), c1, c2, c3, a.slice()];
}
/** Elipse inscrita en el rectángulo a-b, cerrada (segs+1 puntos). */
export function ellipsePoints(a, b, n, segs = 48) {
  const { u, v, du, dv } = planeDelta(a, b, n);
  const c = add(a, add(scale(u, du / 2), scale(v, dv / 2)));
  const out = [];
  for (let i = 0; i <= segs; i++) {
    const t = ((i % segs) / segs) * Math.PI * 2;
    out.push(add(c, add(scale(u, Math.cos(t) * du / 2), scale(v, Math.sin(t) * dv / 2))));
  }
  return out;
}

// ---- Transformaciones de trazos (devuelven copia; ids según parámetro) ----
/** Matriz afín 4x4 columna-mayor (como three.js Matrix4.elements). Normal vía cofactor (inversa-transpuesta). */
export function transformStroke(d, m, id = d.id) {
  const tp = (p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
  const a = [m[0], m[1], m[2]], b = [m[4], m[5], m[6]], c = [m[8], m[9], m[10]];
  const bc = cross(b, c), ca = cross(c, a), ab = cross(a, b);
  const det = dot(a, bc);
  if (Math.abs(det) < 1e-12) throw new Error('transformStroke: matriz degenerada');
  const n = norm(add(add(scale(bc, d.n[0]), scale(ca, d.n[1])), scale(ab, d.n[2])));
  const k = Math.cbrt(Math.abs(det));
  return { ...d, id, n, pts: d.pts.map(tp), r: d.r.map((r) => r * k) };
}
/** Refleja respecto al plano {p: n·p = c}. pre: n unitario. */
export function mirrorStroke(d, n, c, id) {
  const ref = (p) => sub(p, scale(n, 2 * (dot(n, p) - c)));
  const nn = sub(d.n, scale(n, 2 * dot(n, d.n)));
  return { ...d, id, n: nn, pts: d.pts.map(ref), r: d.r.slice() };
}

/** Candidato más cercano en pantalla. cands: [{x,y,p}]. Devuelve p o null. */
export function nearest2D(cands, x, y, maxPx) {
  let best = null, bd = maxPx * maxPx;
  for (const c of cands) {
    const d = (c.x - x) ** 2 + (c.y - y) ** 2;
    if (d <= bd) { bd = d; best = c.p; }
  }
  return best;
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
export const VERSION = 2;
export const TUBE_KINDS = new Set(['pen', 'glow']);
export const FILL_KINDS = new Set(['fill', 'fillglow']);
const isNum = (x) => typeof x === 'number' && Number.isFinite(x);
export const defaultLayer = () => ({ id: 'l1', name: 'Capa 1', visible: true, locked: false });

/** Stroke: {id, kind, color:'#rrggbb', layer, n:[3], pts:[[3]...], r:[...] (vacío en rellenos)}. */
export function serialize(strokes, layers) {
  const q = (x) => Math.round(x * 1e4) / 1e4;
  return JSON.stringify({
    format: FORMAT, version: VERSION,
    layers: layers.map(({ id, name, visible, locked }) => ({ id, name, visible, locked })),
    strokes: strokes.map((s) => ({ id: s.id, kind: s.kind, color: s.color, layer: s.layer, n: s.n.map(q), p: s.pts.flat().map(q), r: s.r.map(q) })),
  });
}

function validStroke(s) {
  if (!s || typeof s.id !== 'string' || !/^#[0-9a-f]{6}$/i.test(s.color)) return false;
  if (!Array.isArray(s.n) || s.n.length !== 3 || !s.n.every(isNum)) return false;
  if (!Array.isArray(s.p) || !Array.isArray(s.r) || s.p.length % 3 || !s.p.every(isNum)) return false;
  if (TUBE_KINDS.has(s.kind)) return s.r.length >= 1 && s.p.length === s.r.length * 3 && s.r.every((x) => isNum(x) && x > 0);
  if (FILL_KINDS.has(s.kind)) return s.p.length >= 9 && s.r.length === 0;
  return false;
}

/** Entrada hostil: valida cada trazo; descarta inválidos y los cuenta. Migra v1→v2. */
export function deserialize(text) {
  const d = JSON.parse(text);
  if (!d || d.format !== FORMAT) throw new Error('Archivo no es de Trazo 3D');
  if (!isNum(d.version) || d.version < 1 || d.version > VERSION) throw new Error(`Versión no soportada: ${d.version}`);
  const layers = [];
  for (const l of d.version >= 2 && Array.isArray(d.layers) ? d.layers : []) {
    if (l && typeof l.id === 'string' && typeof l.name === 'string' && !layers.some((x) => x.id === l.id)) {
      layers.push({ id: l.id, name: l.name.slice(0, 60), visible: l.visible !== false, locked: l.locked === true });
    }
  }
  if (!layers.length) layers.push(defaultLayer());
  const strokes = []; let dropped = 0, reassigned = 0;
  for (const s of Array.isArray(d.strokes) ? d.strokes : []) {
    const n = validStroke(s) && norm(s.n);
    if (!n) { dropped++; continue; }
    let layer = s.layer;
    if (!layers.some((l) => l.id === layer)) { if (d.version >= 2) reassigned++; layer = layers[0].id; }
    const pts = [];
    for (let i = 0; i < s.p.length; i += 3) pts.push([s.p[i], s.p[i + 1], s.p[i + 2]]);
    strokes.push({ id: s.id, kind: s.kind, color: s.color, layer, n, pts, r: s.r.slice() });
  }
  return { strokes, layers, dropped, reassigned };
}
