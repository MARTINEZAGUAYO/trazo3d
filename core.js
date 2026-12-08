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
 * post: {positions: Float32Array(3*V), indices: Uint32Array}; puntas semiesféricas en ambos extremos.
 */
export function buildTube(pts, radii, n, segs = 6) {
  if (pts.length === 0 || pts.length !== radii.length) throw new Error('buildTube: entrada inválida');
  if (pts.length === 1) { // punto aislado → segmento mínimo
    const d = scale(anyPerp(n) || [1, 0, 0], radii[0] * 0.5);
    pts = [sub(pts[0], d), add(pts[0], d)];
    radii = [radii[0], radii[0]];
  }
  const N = pts.length;
  const pos = new Float32Array(((N + 4) * segs + 2) * 3); // + 2 anillos de tapa por extremo + 2 puntas
  const frames = [];
  const idx = [];
  let prevT = null, prevU = null;
  for (let i = 0; i < N; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(N - 1, i + 1)];
    const T = norm(sub(b, a)) || prevT || anyPerp(n);
    prevT = T;
    // Marco de rotación mínima: transporta u del punto anterior (sin giros bruscos en curvas 3D)
    const proj = (w) => (w ? norm(sub(w, scale(T, dot(w, T)))) : null);
    const u = proj(prevU) || proj(n) || anyPerp(T);
    prevU = u;
    const v = cross(T, u);
    frames.push({ T, u, v });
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
  // Puntas redondas: CAP anillos sobre una semiesfera + vértice polar en cada extremo
  const CAP = 2;
  const ring = (base, c, u, v, r) => {
    for (let k = 0; k < segs; k++) {
      const th = (k / segs) * Math.PI * 2, o = (base + k) * 3;
      for (let j = 0; j < 3; j++) pos[o + j] = c[j] + u[j] * Math.cos(th) * r + v[j] * Math.sin(th) * r;
    }
  };
  const bridge = (a0, b0, flip) => {
    for (let k = 0; k < segs; k++) {
      const a = a0 + k, b = a0 + ((k + 1) % segs), c = b0 + k, d = b0 + ((k + 1) % segs);
      if (flip) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
    }
  };
  const tip0 = (N + 2 * CAP) * segs;
  for (const [end, sign, capBase, tip] of [[0, -1, N * segs, tip0], [N - 1, 1, (N + CAP) * segs, tip0 + 1]]) {
    const r = radii[end], T = frames[end].T, u = frames[end].u, v = frames[end].v;
    let prev = end * segs;
    for (let j = 1; j <= CAP; j++) {
      const phi = (j / (CAP + 1)) * (Math.PI / 2);
      const base = capBase + (j - 1) * segs;
      ring(base, add(pts[end], scale(T, sign * r * Math.sin(phi))), u, v, r * Math.cos(phi));
      bridge(prev, base, sign < 0);
      prev = base;
    }
    pos.set(add(pts[end], scale(T, sign * r)), tip * 3);
    for (let k = 0; k < segs; k++) {
      const a = prev + k, b = prev + ((k + 1) % segs);
      if (sign < 0) idx.push(tip, a, b); else idx.push(tip, b, a);
    }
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
  return { ...d, id, n, pts: d.pts.map(tp), r: d.r.map((r) => r * k), ...(d.rn ? { rn: d.rn * k } : {}) };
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

// ---- Trazado asistido (2D, en pantalla) ----
/** Remuestreo uniforme por longitud de arco. pts: vectores de igual dimensión; n >= 2. */
export function resample(pts, n) {
  if (pts.length === 0 || n < 2) throw new Error('resample: entrada inválida');
  const D = pts[0].length;
  const d = (a, b) => Math.hypot(...a.map((x, k) => x - b[k]));
  const acc = [0];
  for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + d(pts[i - 1], pts[i]));
  const total = acc.at(-1);
  if (total < EPS) return Array.from({ length: n }, () => pts[0].slice());
  const out = [];
  let j = 0;
  for (let k = 0; k < n; k++) {
    const t = (k / (n - 1)) * total;
    while (j < pts.length - 2 && acc[j + 1] < t) j++;
    const seg = acc[j + 1] - acc[j], f = seg > EPS ? (t - acc[j]) / seg : 0;
    out.push(Array.from({ length: D }, (_, c) => pts[j][c] + (pts[j + 1][c] - pts[j][c]) * f));
  }
  return out;
}
/** Suavizado de Chaikin conservando extremos. */
export function chaikin(pts, iters = 2) {
  let p = pts;
  for (let it = 0; it < iters && p.length > 2; it++) {
    const q = [p[0]];
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[i], b = p[i + 1];
      q.push(a.map((x, k) => 0.75 * x + 0.25 * b[k]), a.map((x, k) => 0.25 * x + 0.75 * b[k]));
    }
    q.push(p.at(-1));
    p = q;
  }
  return p;
}
/** Reconoce el gesto en pantalla: línea, círculo o curva. pts: [[x,y]...] en px. */
export function recognize(pts) {
  if (pts.length < 2) return { type: 'curve' };
  const a = pts[0], b = pts.at(-1);
  let L = 0;
  for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  const chord = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (L < 8) return { type: 'curve' };
  if (chord > 0.6 * L) {
    let dev = 0;
    for (const p of pts) dev = Math.max(dev, Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / chord);
    if (dev <= Math.max(2.5, 0.025 * chord)) return { type: 'line', a, b };
  }
  if (chord < 0.2 * L && pts.length >= 8) {
    const c = [0, 0];
    for (const p of pts) { c[0] += p[0] / pts.length; c[1] += p[1] / pts.length; }
    const rs = pts.map((p) => Math.hypot(p[0] - c[0], p[1] - c[1]));
    const r = rs.reduce((s, x) => s + x, 0) / rs.length;
    const sd = Math.sqrt(rs.reduce((s, x) => s + (x - r) ** 2, 0) / rs.length);
    if (r > 4 && sd / r < 0.08 && L > 0.8 * 2 * Math.PI * r) return { type: 'circle', c, r };
  }
  return { type: 'curve' };
}
export const circle2D = (c, r, n = 48) => Array.from({ length: n + 1 }, (_, i) => [c[0] + Math.cos((i / n) * 2 * Math.PI) * r, c[1] + Math.sin((i / n) * 2 * Math.PI) * r]);

/**
 * Subdivide triángulos 2D (1→4 por nivel, punto medio compartido → sin grietas) hasta arista ≤ maxEdge
 * o hasta que otro nivel supere maxTris. pre: idx.length % 3 === 0. post: {pts, idx} con pts originales al inicio.
 */
export function refineTris(pts, idx, maxEdge, maxTris) {
  let P = pts.map((p) => p.slice()), I = idx.slice();
  const longest = () => { let m = 0; for (let i = 0; i < I.length; i += 3) for (let k = 0; k < 3; k++) { const a = P[I[i + k]], b = P[I[i + (k + 1) % 3]]; m = Math.max(m, Math.hypot(a[0] - b[0], a[1] - b[1])); } return m; };
  while (I.length && longest() > maxEdge && (I.length / 3) * 4 <= maxTris) {
    const mid = new Map(), out = [];
    const m = (a, b) => {
      const key = a < b ? `${a},${b}` : `${b},${a}`;
      if (!mid.has(key)) { mid.set(key, P.length); P.push([(P[a][0] + P[b][0]) / 2, (P[a][1] + P[b][1]) / 2]); }
      return mid.get(key);
    };
    for (let i = 0; i < I.length; i += 3) {
      const [a, b, c] = [I[i], I[i + 1], I[i + 2]], ab = m(a, b), bc = m(b, c), ca = m(c, a);
      out.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
    }
    I = out;
  }
  return { pts: P, idx: I };
}

// ---- Borrado parcial y espejos ----
/** Parte un trazo quitando los puntos marcados. Devuelve piezas (≥2 puntos) con ids de newId(). */
export function splitStroke(d, remove, newId) {
  const out = [];
  let cur = null;
  for (let i = 0; i <= d.pts.length; i++) {
    if (i < d.pts.length && !remove[i]) {
      if (!cur) cur = { pts: [], r: [] };
      cur.pts.push(d.pts[i]); cur.r.push(d.r[i]);
    } else if (cur) {
      if (cur.pts.length >= 2) out.push({ ...d, id: newId(), pts: cur.pts, r: cur.r });
      cur = null;
    }
  }
  return out;
}
/** Copias para todos los subconjuntos no vacíos de planos espejo {n, c}. */
export function mirrorAll(d, planes, newId) {
  const out = [];
  for (let mask = 1; mask < 1 << planes.length; mask++) {
    let m = d;
    planes.forEach((p, k) => { if (mask & (1 << k)) m = mirrorStroke(m, p.n, p.c, m.id); });
    out.push({ ...m, id: newId() });
  }
  return out;
}

/** Matriz 4×4 (column-major) de giro `ang` alrededor del eje {c, a}. pre: a unitario. */
export function rotationAbout(a, c, ang) {
  if (Math.abs(Math.hypot(...a) - 1) > 1e-9) throw new Error('rotationAbout: eje no unitario');
  const [x, y, z] = a, co = Math.cos(ang), si = Math.sin(ang), t = 1 - co;
  const R = [t * x * x + co, t * x * y + si * z, t * x * z - si * y, t * x * y - si * z, t * y * y + co, t * y * z + si * x, t * x * z + si * y, t * y * z - si * x, t * z * z + co];
  const m = [R[0], R[1], R[2], 0, R[3], R[4], R[5], 0, R[6], R[7], R[8], 0, 0, 0, 0, 1];
  for (let k = 0; k < 3; k++) m[12 + k] = c[k] - (R[k] * c[0] + R[3 + k] * c[1] + R[6 + k] * c[2]);
  return m;
}
/** Simetría radial (mandala): n-1 copias giradas 2πk/n alrededor del eje {c, a}. */
export function radialCopies(d, a, c, n, newId) {
  const out = [];
  for (let k = 1; k < Math.round(n); k++) out.push(transformStroke(d, rotationAbout(a, c, (2 * Math.PI * k) / Math.round(n)), newId()));
  return out;
}

// ---- Guías 3D: parches en rejilla {rows, cols, pos:[x,y,z,...]} (fila i, columna j → índice i*cols+j) ----
const P = (patch, i, j) => { const o = (i * patch.cols + j) * 3; return [patch.pos[o], patch.pos[o + 1], patch.pos[o + 2]]; };
export const patchPoint = P;
function makePatch(rows, cols, f) {
  const pos = [];
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) pos.push(...f(i, j));
  return { rows, cols, pos };
}
/** Superficie reglada: fila i une A[i] con B[i] en `cols` pasos. */
export function rulingPatch(A, B, cols = 9) {
  if (A.length !== B.length || A.length < 2 || cols < 2) throw new Error('rulingPatch: entrada inválida');
  return makePatch(A.length, cols, (i, j) => { const t = j / (cols - 1); return A[i].map((x, k) => x + (B[i][k] - x) * t); });
}
/** Barrido: el perfil (columna 0 de cada fila = borde inicial) se traslada a lo largo de path. */
export function sweepPatch(profile, path) {
  if (profile.length < 2 || path.length < 2) throw new Error('sweepPatch: entrada inválida');
  return makePatch(path.length, profile.length, (i, j) => add(profile[j], sub(path[i], path[0])));
}
/**
 * Torno: gira el perfil alrededor del eje {c, a} (a unitario). Fila i = punto i del perfil, columna j = ángulo 2πj/segs;
 * la última columna repite la primera (costura cerrada). La columna 0 es el perfil (si es coplanar con el eje).
 */
export function lathePatch(profile, c, a, segs = 24) {
  if (profile.length < 2 || Math.abs(Math.hypot(...a) - 1) > 1e-9 || !(segs >= 3)) throw new Error('lathePatch: entrada inválida');
  const H = profile.map((p) => dot(sub(p, c), a));
  const W = profile.map((p, i) => sub(sub(p, c), scale(a, H[i])));
  const R = W.map((w) => Math.hypot(...w));
  const rmax = Math.max(...R);
  if (!(rmax > 1e-9)) throw new Error('lathePatch: el perfil está sobre el eje');
  const e1 = norm(W[R.indexOf(rmax)]), e2 = cross(a, e1);
  const n = Math.round(segs);
  return makePatch(profile.length, n + 1, (i, j) => {
    if (j === n) j = 0;
    // ángulo propio del punto respecto a e1 (perfil no coplanar se respeta en la columna 0)
    const t0 = R[i] > 1e-12 ? Math.atan2(dot(W[i], e2), dot(W[i], e1)) : 0, t = t0 + (2 * Math.PI * j) / n;
    return add(add(c, scale(a, H[i])), add(scale(e1, R[i] * Math.cos(t)), scale(e2, R[i] * Math.sin(t))));
  });
}
/** Borde inicial (fila 0) del primer parche: la "línea naranja". */
export const startEdge = (patch) => Array.from({ length: patch.cols }, (_, j) => P(patch, 0, j));
/** Primitivas unitarias (caben en [-1,1]³). */
export function primitivePatches(type, segs) {
  const s = Math.max(3, Math.min(64, Math.round(segs)));
  const ring = (rows, f) => makePatch(rows, s + 1, (i, j) => f(i / (rows - 1), ((j % s) / s) * Math.PI * 2));
  if (type === 'sphere') {
    const lat = Math.max(2, Math.round(s / 2));
    return [ring(lat + 1, (t, a) => { const th = t * Math.PI; return [Math.cos(a) * Math.sin(th), Math.cos(th), Math.sin(a) * Math.sin(th)]; })];
  }
  if (type === 'tube') return [ring(5, (t, a) => [Math.cos(a), -1 + 2 * t, Math.sin(a)])];
  if (type === 'pyramid') {
    return [ring(5, (t, a) => [Math.cos(a) * (1 - t), -1 + 2 * t, Math.sin(a) * (1 - t)]), ring(2, (t, a) => [Math.cos(a) * t, -1, Math.sin(a) * t])];
  }
  if (type === 'cube') {
    const n = Math.max(1, Math.min(8, Math.round(segs / 4))) + 1;
    const face = (o, u, v) => makePatch(n, n, (i, j) => add(o, add(scale(u, (2 * i) / (n - 1)), scale(v, (2 * j) / (n - 1)))));
    return [
      face([-1, -1, 1], [1, 0, 0], [0, 1, 0]), face([1, -1, -1], [-1, 0, 0], [0, 1, 0]),
      face([1, -1, 1], [0, 0, -1], [0, 1, 0]), face([-1, -1, -1], [0, 0, 1], [0, 1, 0]),
      face([-1, 1, 1], [1, 0, 0], [0, 0, -1]), face([-1, -1, -1], [1, 0, 0], [0, 0, 1]),
    ];
  }
  throw new Error(`Primitiva desconocida: ${type}`);
}
export function transformPatches(patches, m) {
  return patches.map((p) => {
    const pos = new Array(p.pos.length);
    for (let o = 0; o < p.pos.length; o += 3) {
      const x = p.pos[o], y = p.pos[o + 1], z = p.pos[o + 2];
      pos[o] = m[0] * x + m[4] * y + m[8] * z + m[12];
      pos[o + 1] = m[1] * x + m[5] * y + m[9] * z + m[13];
      pos[o + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
    }
    return { rows: p.rows, cols: p.cols, pos };
  });
}
/** Malla de triángulos + segmentos de sección (líneas de la rejilla). */
export function patchMesh(patches) {
  let V = 0;
  for (const p of patches) V += p.rows * p.cols;
  const positions = new Float32Array(V * 3), uvs = new Float32Array(V * 2), idx = [], lines = [];
  let base = 0;
  for (const p of patches) {
    positions.set(p.pos, base * 3);
    const at = (i, j) => base + i * p.cols + j;
    for (let i = 0; i < p.rows; i++) for (let j = 0; j < p.cols; j++) {
      uvs[at(i, j) * 2] = j / (p.cols - 1); uvs[at(i, j) * 2 + 1] = i / (p.rows - 1); // u = columnas (vuelta del torno), v = filas (perfil)
      if (i < p.rows - 1 && j < p.cols - 1) idx.push(at(i, j), at(i + 1, j), at(i, j + 1), at(i, j + 1), at(i + 1, j), at(i + 1, j + 1));
      if (j < p.cols - 1) lines.push(at(i, j), at(i, j + 1));
      if (i < p.rows - 1) lines.push(at(i, j), at(i + 1, j));
    }
    base += p.rows * p.cols;
  }
  return { positions, uvs, indices: new Uint32Array(idx), lines: new Uint32Array(lines) };
}

// ---- Serialización ----
export const FORMAT = 'trazo3d';
export const VERSION = 3;
export const TUBE_KINDS = new Set(['pen', 'glow']);
export const FILL_KINDS = new Set(['fill', 'fillglow']);
export const GLOW_KINDS = new Set(['glow', 'fillglow']);
export const MATERIALS = ['shaded', 'cutout']; // ausente = sin sombra; luz = tipo glow/fillglow
export const PATTERNS = ['dot', 'line', 'cross', 'terrazzo', 'stipple'];
/** Material/patrón opcionales de un trazo. Patrón solo en sin sombra o sombreado (no en luz ni recorte). */
export function validStyle(kind, mt, pt) {
  if (mt !== undefined && !MATERIALS.includes(mt)) return false;
  if (mt !== undefined && GLOW_KINDS.has(kind)) return false;
  if (pt === undefined) return true;
  if (GLOW_KINDS.has(kind) || mt === 'cutout') return false;
  return !!pt && PATTERNS.includes(pt.t) && isNum(pt.k) && pt.k >= 0 && pt.k <= 1 && isNum(pt.a) && pt.a >= -180 && pt.a <= 180 && isNum(pt.c) && pt.c >= 0 && pt.c <= 1;
}
const isNum = (x) => typeof x === 'number' && Number.isFinite(x);
export const defaultLayer = () => ({ id: 'l1', name: 'Capa 1', visible: true, locked: false });
const IDENTITY = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

/**
 * Stroke: {id, kind, color:'#rrggbb', o (opacidad 0..1), layer, n:[3], pts:[[3]...], r:[...] (vacío en rellenos), t?:[i...] (triángulos de relleno curvo),
 *   gr?: 1 (grano de lápiz, solo 'pen' no recorte), rn?: radio nominal del lápiz (r/rn = presión → oscuridad), mt?: 'shaded'|'cutout', pt?: {t: patrón, k: intensidad 0..1, a: ángulo °, c: contraste 0..1}}.
 * Guide: {id, name, patches, m:[16], opacity, visible, prim?, segs?}.
 */
export function serialize(strokes, layers, guides = []) {
  const q = (x) => Math.round(x * 1e4) / 1e4;
  return JSON.stringify({
    format: FORMAT, version: VERSION,
    layers: layers.map(({ id, name, visible, locked }) => ({ id, name, visible, locked })),
    guides: guides.map((g) => ({ id: g.id, name: g.name, opacity: g.opacity, visible: g.visible, prim: g.prim, segs: g.segs, ...(g.sh ? { sh: { ...g.sh } } : {}), m: g.m.map((x) => Math.round(x * 1e6) / 1e6),
      patches: g.patches.map((p) => ({ rows: p.rows, cols: p.cols, pos: p.pos.map(q) })) })),
    strokes: strokes.map((s) => ({ id: s.id, kind: s.kind, color: s.color, o: s.o ?? 1, layer: s.layer, n: s.n.map(q), p: s.pts.flat().map(q), r: s.r.map(q), ...(s.t ? { t: s.t } : {}), ...(s.mt ? { mt: s.mt } : {}), ...(s.pt ? { pt: { t: s.pt.t, k: s.pt.k, a: s.pt.a, c: s.pt.c } } : {}), ...(s.gr ? { gr: 1 } : {}), ...(s.rn ? { rn: q(s.rn) } : {}), ...(s.pb ? { pb: s.pb } : {}) })),
  });
}

function validStroke(s) {
  if (!s || typeof s.id !== 'string' || !/^#[0-9a-f]{6}$/i.test(s.color)) return false;
  if (s.o !== undefined && !(isNum(s.o) && s.o > 0 && s.o <= 1)) return false;
  if (!Array.isArray(s.n) || s.n.length !== 3 || !s.n.every(isNum)) return false;
  if (!Array.isArray(s.p) || !Array.isArray(s.r) || s.p.length % 3 || !s.p.every(isNum)) return false;
  if (!validStyle(s.kind, s.mt, s.pt)) return false;
  if (s.gr !== undefined && !(s.gr === 1 && s.kind === 'pen' && s.mt !== 'cutout')) return false; // grano de grafito (lápiz)
  if (s.rn !== undefined && !(s.gr === 1 && isNum(s.rn) && s.rn > 0)) return false; // radio nominal del lápiz
  if (s.pb !== undefined && !(PAINT_BRUSHES.includes(s.pb) && s.kind === 'pen' && s.mt !== 'cutout' && s.gr === undefined)) return false; // pincel pintado
  if (TUBE_KINDS.has(s.kind)) return s.r.length >= 1 && s.p.length === s.r.length * 3 && s.r.every((x) => isNum(x) && x > 0);
  if (FILL_KINDS.has(s.kind)) {
    if (s.t !== undefined && !(Array.isArray(s.t) && s.t.length >= 3 && s.t.length % 3 === 0 && s.t.every((i) => Number.isInteger(i) && i >= 0 && i < s.p.length / 3))) return false;
    return s.p.length >= 9 && s.r.length === 0;
  }
  return false;
}
/** Pantalla: la guía se ve como pieza sólida calada. p: patrón, d: repeticiones por vuelta, c: color, o: opacidad. */
export const SHADE_PATTERNS = ['plain', 'holes', 'slots', 'diamond', 'voronoi', 'waves'];
export const SHADE_MATERIALS = ['paper', 'fabric', 'glass', 'resin', 'wood'];
export const PAINT_BRUSHES = ['oil', 'water'];
export const validShade = (sh) => !!sh && SHADE_PATTERNS.includes(sh.p) && isNum(sh.d) && sh.d >= 1 && sh.d <= 64
  && typeof sh.c === 'string' && /^#[0-9a-f]{6}$/i.test(sh.c) && isNum(sh.o) && sh.o > 0 && sh.o <= 1
  && (sh.m === undefined || SHADE_MATERIALS.includes(sh.m));
function validGuide(g) {
  if (g && g.sh !== undefined && !validShade(g.sh)) return false;
  if (!g || typeof g.id !== 'string' || typeof g.name !== 'string' || !Array.isArray(g.m) || g.m.length !== 16 || !g.m.every(isNum)) return false;
  if (!Array.isArray(g.patches) || !g.patches.length) return false;
  return g.patches.every((p) => p && Number.isInteger(p.rows) && Number.isInteger(p.cols) && p.rows >= 2 && p.cols >= 2
    && Array.isArray(p.pos) && p.pos.length === p.rows * p.cols * 3 && p.pos.every(isNum));
}

/** Entrada hostil: valida cada elemento; descarta inválidos y los cuenta. Migra v1→v3. */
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
    strokes.push({ id: s.id, kind: s.kind, color: s.color, o: s.o ?? 1, layer, n, pts, r: s.r.slice(), ...(s.t ? { t: s.t.slice() } : {}), ...(s.mt ? { mt: s.mt } : {}), ...(s.pt ? { pt: { t: s.pt.t, k: s.pt.k, a: s.pt.a, c: s.pt.c } } : {}), ...(s.gr ? { gr: 1 } : {}), ...(s.rn ? { rn: s.rn } : {}), ...(s.pb ? { pb: s.pb } : {}) });
  }
  const guides = [];
  for (const g of d.version >= 3 && Array.isArray(d.guides) ? d.guides : []) {
    if (!validGuide(g) || guides.some((x) => x.id === g.id)) { dropped++; continue; }
    guides.push({
      id: g.id, name: g.name.slice(0, 60), m: g.m.slice(), visible: g.visible !== false,
      opacity: isNum(g.opacity) ? Math.min(1, Math.max(0, g.opacity)) : 0.25,
      prim: typeof g.prim === 'string' ? g.prim : undefined, segs: isNum(g.segs) ? g.segs : undefined,
      ...(g.sh ? { sh: { p: g.sh.p, d: g.sh.d, c: g.sh.c, o: g.sh.o, ...(g.sh.m ? { m: g.sh.m } : {}) } } : {}),
      patches: g.patches.map((p) => ({ rows: p.rows, cols: p.cols, pos: p.pos.slice() })),
    });
  }
  return { strokes, layers, guides, dropped, reassigned };
}
export { IDENTITY };

// ---------- Color y pinceles guardados ----------
/** h ∈ [0,360], s,v ∈ [0,1] → '#rrggbb'. */
export function hsvToHex(h, s, v) {
  const f = (n) => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
  return '#' + [f(5), f(3), f(1)].map((x) => Math.round(Math.min(1, Math.max(0, x)) * 255).toString(16).padStart(2, '0')).join('');
}
/** '#rrggbb' (con o sin #) → {h,s,v}; inválido → null. */
export function hexToHsv(hex) {
  const m = typeof hex === 'string' && /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16) / 255);
  const v = Math.max(r, g, b), d = v - Math.min(r, g, b);
  const h = d === 0 ? 0 : v === r ? 60 * (((g - b) / d + 6) % 6) : v === g ? 60 * ((b - r) / d + 2) : 60 * ((r - g) / d + 4);
  return { h, s: v === 0 ? 0 : d / v, v };
}
export const BRUSHES = ['pen', 'ink', 'marker', 'oil', 'water', 'glow'];
/** Pinceles guardados (entrada hostil de localStorage): valida y recorta a 24. */
export function sanitizePresets(list) {
  if (!Array.isArray(list)) return [];
  return list.filter((p) => p && typeof p === 'object' && typeof p.name === 'string' && BRUSHES.includes(p.brush)
    && isNum(p.size) && p.size >= 1 && p.size <= 60 && /^#[0-9a-f]{6}$/i.test(p.color) && isNum(p.o) && p.o > 0 && p.o <= 1)
    .slice(0, 24).map((p) => ({ name: p.name.slice(0, 30), brush: p.brush, size: p.size, color: p.color.toLowerCase(), o: p.o, pressure: p.pressure !== false,
      mat: MATS.includes(p.mat) ? p.mat : p.brush === 'glow' ? 'glow' : 'flat',
      pat: p.pat && (p.pat.t === 'none' || validStyle('pen', undefined, p.pat)) ? { t: p.pat.t, k: +p.pat.k || 0, a: +p.pat.a || 0, c: +p.pat.c || 0 } : { ...NO_PATTERN } }));
}
export const MATS = ['flat', 'shaded', 'glow', 'cutout'];
export const NO_PATTERN = { t: 'none', k: 0.6, a: 45, c: 0.5 };
/** Aplica material ('flat'|'shaded'|'glow'|'cutout') y patrón ({t:'none'|…}) a un tipo de trazo → {kind, mt, pt}. */
export function strokeStyle(kind, mat, pat) {
  const fill = FILL_KINDS.has(kind);
  return {
    kind: mat === 'glow' ? (fill ? 'fillglow' : 'glow') : fill ? 'fill' : 'pen',
    mt: mat === 'shaded' || mat === 'cutout' ? mat : undefined,
    pt: (mat === 'flat' || mat === 'shaded') && pat && PATTERNS.includes(pat.t) ? { t: pat.t, k: pat.k, a: pat.a, c: pat.c } : undefined,
  };
}
/**
 * Sol direccional que encuadra la caja [min,max] (incluye suelo y=0). az: azimut ° (0 = +z, 90 = +x), el: elevación ° ∈ [0,90].
 * post: {dir (unitario hacia el sol), target, pos, half (semilado de la cámara ortográfica de sombras), near, far}.
 */
export function fitSun(min, max, az, el) {
  if (!(el >= 0 && el <= 90) || !isNum(az)) throw new Error('fitSun: ángulos inválidos');
  const lo = [min[0], Math.min(min[1], 0), min[2]], hi = [max[0], Math.max(max[1], 0), max[2]];
  const target = lo.map((x, i) => (x + hi[i]) / 2);
  const R = Math.max(1, 0.5 * Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]));
  const a = (az * Math.PI) / 180, e = (el * Math.PI) / 180;
  const dir = [Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a)];
  return { dir, target, pos: target.map((x, i) => x + dir[i] * R * 2), half: R * 1.05, near: R * 0.5, far: R * 3.5 };
}
/** Plano automático: el eje más alineado con la vista (d = cámara − objetivo). Cambia solo si supera al actual en hyst. */
export function pickAutoPlane(d, cur, hyst = 0.12) {
  const L = Math.hypot(d[0], d[1], d[2]);
  if (!(L > 0)) return cur;
  const a = { side: Math.abs(d[0]) / L, floor: Math.abs(d[1]) / L, front: Math.abs(d[2]) / L };
  const best = Object.keys(a).reduce((x, y) => (a[y] > a[x] ? y : x));
  if (!(cur in a)) return best;
  return a[best] > a[cur] + hyst ? best : cur;
}
const CUBE = { front: [[0, 0, 1], 'front'], back: [[0, 0, -1], 'front'], right: [[1, 0, 0], 'side'], left: [[-1, 0, 0], 'side'], top: [[0, 1, 1e-4], 'floor'], bottom: [[0, -1, 1e-4], 'floor'] };
/** Cara del cubo de vista → {dir de la cámara, plano}. */
export function viewCubeFace(f) { return CUBE[f] ? { dir: CUBE[f][0].slice(), key: CUBE[f][1] } : null; }
