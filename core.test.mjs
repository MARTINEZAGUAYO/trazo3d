import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTube, CommandStack, serialize, deserialize, smooth, taper, planeBasis, rectPoints, ellipsePoints,
  transformStroke, mirrorStroke, nearest2D, dot, cross, dist,
} from './core.js';

const Z = [0, 0, 1];
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;
const nearV = (a, b, e = 1e-6) => a.every((x, i) => near(x, b[i], e));
const L = [{ id: 'l1', name: 'Capa 1', visible: true, locked: false }];

test('buildTube: tamaños y índices en rango', () => {
  const { positions, indices } = buildTube([[0, 0, 0], [1, 0, 0], [2, 1, 0]], [0.1, 0.2, 0.1], Z, 6);
  const V = positions.length / 3;
  assert.equal(V, (3 + 4) * 6 + 2); // 3 anillos + 2 anillos de tapa por extremo + 2 puntas
  assert.equal(indices.length, 2 * 6 * 6 + 2 * (2 * 6 * 6 + 6 * 3));
  assert.ok(indices.every((i) => i < V));
  assert.ok(positions.every(Number.isFinite));
});

test('buildTube: anillos a distancia = radio', () => {
  const { positions } = buildTube([[0, 0, 0], [1, 0, 0]], [0.5, 0.5], Z, 8);
  for (let k = 0; k < 8; k++) assert.ok(near(Math.hypot(positions[k * 3 + 1], positions[k * 3 + 2]), 0.5));
});

test('buildTube: un punto / duplicados sin NaN; vacío falla', () => {
  assert.ok(buildTube([[1, 1, 1]], [0.1], Z).positions.every(Number.isFinite));
  assert.ok(buildTube([[0, 0, 0], [0, 0, 0], [1, 0, 0]], [0.1, 0.1, 0.1], Z).positions.every(Number.isFinite));
  assert.throws(() => buildTube([], [], Z));
  assert.throws(() => buildTube([[0, 0, 0]], [], Z));
});

test('smooth y taper', () => {
  assert.deepEqual(smooth(null, [1, 2, 3], 0.5), [1, 2, 3]);
  assert.deepEqual(smooth([0, 0, 0], [2, 2, 2], 1), [2, 2, 2]);
  const t = taper([1, 1, 1, 1, 1, 1, 1, 1, 1], 0.25);
  assert.ok(t[0] < 0.2 && t.at(-1) < 0.2 && near(t[4], 1));
  assert.ok(t.every((r) => r > 0));
  assert.deepEqual(taper([1, 2]), [1, 2]);
});

test('planeBasis: ortonormal y u×v = n en los 3 planos y uno oblicuo', () => {
  for (const n of [[0, 0, 1], [1, 0, 0], [0, 1, 0], [0.6, 0, 0.8]]) {
    const { u, v } = planeBasis(n);
    assert.ok(near(dot(u, n), 0) && near(dot(v, n), 0) && near(dot(u, v), 0));
    assert.ok(nearV(cross(u, v), n));
  }
});

test('rectPoints/ellipsePoints: cerrados y coplanares', () => {
  const r = rectPoints([0, 0, 2], [3, 1, 2], Z);
  assert.equal(r.length, 5);
  assert.deepEqual(r[0], r[4]);
  assert.ok(r.every((p) => near(p[2], 2)));
  assert.ok(nearV(r[2], [3, 1, 2]));
  const e = ellipsePoints([0, 0, 0], [2, 2, 0], Z, 16);
  assert.equal(e.length, 17);
  assert.ok(nearV(e[0], e[16]));
  assert.ok(e.every((p) => near(dist(p, [1, 1, 0]), 1)));
});

test('transformStroke: traslación, rotación y escala', () => {
  const s = { id: 'a', kind: 'pen', color: '#ffffff', layer: 'l1', n: [0, 0, 1], pts: [[1, 0, 0]], r: [0.1] };
  const T = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 5, 0, 0, 1];
  assert.deepEqual(transformStroke(s, T).pts, [[6, 0, 0]]);
  const Rx = [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1]; // 90° en X: z → -y
  assert.ok(nearV(transformStroke(s, Rx).n, [0, -1, 0]));
  const S2 = [2, 0, 0, 0, 0, 2, 0, 0, 0, 0, 2, 0, 0, 0, 0, 1];
  const t = transformStroke(s, S2, 'b');
  assert.equal(t.id, 'b');
  assert.ok(near(t.r[0], 0.2));
  assert.equal(s.pts[0][0], 1); // original intacto
  assert.throws(() => transformStroke(s, new Array(16).fill(0)));
  const Sx = [3, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; // no uniforme: normal ⟂ al plano se conserva
  assert.ok(nearV(transformStroke({ ...s, n: [1, 1, 0].map((x) => x / Math.SQRT2) }, Sx).n.map(Math.abs), [1 / Math.hypot(1, 3), 3 / Math.hypot(1, 3), 0]));
});

test('mirrorStroke: refleja puntos y normal; doble espejo = identidad', () => {
  const s = { id: 'a', kind: 'pen', color: '#ffffff', layer: 'l1', n: [1, 0, 0], pts: [[3, 1, 0]], r: [0.1] };
  const m = mirrorStroke(s, [1, 0, 0], 1, 'b');
  assert.ok(nearV(m.pts[0], [-1, 1, 0]));
  assert.ok(nearV(m.n, [-1, 0, 0]));
  assert.ok(nearV(mirrorStroke(m, [1, 0, 0], 1, 'c').pts[0], [3, 1, 0]));
});

test('nearest2D: dentro y fuera del radio', () => {
  const c = [{ x: 0, y: 0, p: 'a' }, { x: 10, y: 0, p: 'b' }];
  assert.equal(nearest2D(c, 8, 0, 5), 'b');
  assert.equal(nearest2D(c, 50, 50, 5), null);
  assert.equal(nearest2D([], 0, 0, 5), null);
});

test('CommandStack: undo/redo reversible y redo se limpia', () => {
  const st = new CommandStack(); let v = 0;
  const inc = () => ({ do: () => v++, undo: () => v-- });
  st.run(inc()); st.run(inc());
  st.undo(); assert.equal(v, 1);
  st.redo(); assert.equal(v, 2);
  st.undo(); st.run(inc());
  assert.equal(st.canRedo, false);
  assert.equal(st.undo() && st.undo() && st.undo(), false);
  assert.equal(v, 0);
});

test('serialize/deserialize v2: ida y vuelta con relleno y capas', () => {
  const a = { id: 'a', kind: 'pen', color: '#ffffff', layer: 'l1', n: [0, 0, 1], pts: [[0, 0, 0], [1, 2, 3]], r: [0.1, 0.2] };
  const f = { id: 'f', kind: 'fill', color: '#ffb347', layer: 'l1', n: [0, 0, 1], pts: [[0, 0, 0], [1, 0, 0], [0, 1, 0]], r: [] };
  const out = deserialize(serialize([a, f], L));
  assert.equal(out.dropped, 0);
  assert.equal(out.strokes.length, 2);
  assert.deepEqual(out.layers, L);
  assert.deepEqual(out.strokes[1].pts, f.pts);
});

test('deserialize: descarta inválidos, reasigna capa, migra v1', () => {
  const bad = JSON.stringify({ format: 'trazo3d', version: 2, layers: L, strokes: [
    { id: 'b', kind: 'pen', color: '#fff', n: [0, 0, 1], p: [0, 0], r: [1] },
    { id: 'c', kind: 'fill', color: '#ffffff', n: [0, 0, 1], p: [0, 0, 0, 1, 0, 0], r: [] },
    null,
    { id: 'd', kind: 'pen', color: '#ffffff', layer: 'zz', n: [0, 0, 1], p: [0, 0, 0], r: [1] },
  ] });
  const r = deserialize(bad);
  assert.equal(r.dropped, 3);
  assert.equal(r.reassigned, 1);
  assert.equal(r.strokes[0].layer, 'l1');
  const v1 = deserialize(JSON.stringify({ format: 'trazo3d', version: 1, strokes: [{ id: 'x', kind: 'glow', color: '#ffb347', n: [0, 0, 2], p: [0, 0, 0], r: [1] }] }));
  assert.equal(v1.layers.length, 1);
  assert.equal(v1.strokes[0].layer, v1.layers[0].id);
  assert.ok(nearV(v1.strokes[0].n, [0, 0, 1]));
  assert.throws(() => deserialize('{"format":"otro"}'));
  assert.throws(() => deserialize(JSON.stringify({ format: 'trazo3d', version: 99 })));
});

// ---- v3 ----
import { resample, chaikin, recognize, circle2D, splitStroke, mirrorAll, rulingPatch, sweepPatch, startEdge, primitivePatches, transformPatches, patchMesh, patchPoint } from './core.js';

test('buildTube: hélice 3D sin NaN y radio constante', () => {
  const pts = Array.from({ length: 40 }, (_, i) => [Math.cos(i / 4), Math.sin(i / 4), i * 0.05]);
  const { positions } = buildTube(pts, pts.map(() => 0.1), [0, 0, 1], 6);
  assert.ok(positions.every(Number.isFinite));
  for (let i = 0; i < 40; i++) for (let k = 0; k < 6; k++) {
    const o = (i * 6 + k) * 3;
    assert.ok(near(Math.hypot(positions[o] - pts[i][0], positions[o + 1] - pts[i][1], positions[o + 2] - pts[i][2]), 0.1, 1e-5));
  }
});

test('resample: n puntos equiespaciados, extremos exactos; degenerado', () => {
  const r = resample([[0, 0], [10, 0], [10, 10]], 5);
  assert.equal(r.length, 5);
  assert.deepEqual(r[0], [0, 0]);
  assert.ok(nearV(r[4], [10, 10]));
  assert.ok(nearV(r[2], [10, 0]));
  assert.equal(resample([[1, 1, 1], [1, 1, 1]], 3).length, 3);
  assert.throws(() => resample([], 3));
});

test('chaikin conserva extremos', () => {
  const c = chaikin([[0, 0], [5, 5], [10, 0]], 2);
  assert.deepEqual(c[0], [0, 0]);
  assert.deepEqual(c.at(-1), [10, 0]);
  assert.ok(c.length > 3);
});

test('recognize: línea, círculo y curva', () => {
  const line = Array.from({ length: 20 }, (_, i) => [i * 10, i % 2]);
  assert.equal(recognize(line).type, 'line');
  const circ = circle2D([100, 100], 50, 40).map(([x, y], i) => [x + (i % 3) - 1, y]);
  const rc = recognize(circ);
  assert.equal(rc.type, 'circle');
  assert.ok(near(rc.r, 50, 3));
  const arc = Array.from({ length: 20 }, (_, i) => [i * 10, (i - 10) ** 2]);
  assert.equal(recognize(arc).type, 'curve');
  assert.equal(recognize([[0, 0]]).type, 'curve');
});

test('splitStroke: parte en piezas ≥2 puntos', () => {
  let k = 0;
  const d = { id: 'a', kind: 'pen', pts: [[0], [1], [2], [3], [4], [5], [6]].map(([x]) => [x, 0, 0]), r: [1, 1, 1, 1, 1, 1, 1] };
  const out = splitStroke(d, [0, 0, 0, 1, 0, 1, 0].map(Boolean), () => 'n' + k++);
  assert.equal(out.length, 1);
  assert.equal(out[0].pts.length, 3);
  assert.equal(splitStroke(d, new Array(7).fill(true), () => 'x').length, 0);
  assert.equal(splitStroke(d, new Array(7).fill(false), () => 'x')[0].pts.length, 7);
});

test('mirrorAll: 2 ejes → 3 copias distintas', () => {
  const d = { id: 'a', kind: 'pen', n: [0, 0, 1], pts: [[1, 2, 3]], r: [1] };
  let k = 0;
  const out = mirrorAll(d, [{ n: [1, 0, 0], c: 0 }, { n: [0, 1, 0], c: 0 }], () => 'm' + k++);
  assert.equal(out.length, 3);
  assert.deepEqual(out.map((o) => o.pts[0]), [[-1, 2, 3], [1, -2, 3], [-1, -2, 3]]);
  assert.equal(new Set(out.map((o) => o.id)).size, 3);
});

test('rulingPatch / sweepPatch / startEdge', () => {
  const p = rulingPatch([[0, 0, 0], [1, 0, 0]], [[0, 0, 2], [1, 0, 2]], 3);
  assert.deepEqual([p.rows, p.cols], [2, 3]);
  assert.ok(nearV(patchPoint(p, 1, 1), [1, 0, 1]));
  assert.deepEqual(startEdge(p), [[0, 0, 0], [0, 0, 1], [0, 0, 2]]);
  const s = sweepPatch(startEdge(p), [[5, 5, 5], [5, 6, 5], [5, 7, 5]]);
  assert.deepEqual([s.rows, s.cols], [3, 3]);
  assert.ok(nearV(patchPoint(s, 2, 2), [0, 2, 2]));
  assert.throws(() => rulingPatch([[0, 0, 0]], [[1, 1, 1]]));
});

test('primitivas: dentro de [-1,1], mallas válidas; desconocida falla', () => {
  for (const t of ['cube', 'sphere', 'tube', 'pyramid']) {
    const ps = primitivePatches(t, 12);
    assert.ok(ps.every((p) => p.pos.every((x) => Math.abs(x) <= 1 + 1e-9)), t);
    const m = patchMesh(ps);
    const V = m.positions.length / 3;
    assert.ok(m.indices.length > 0 && m.indices.every((i) => i < V), t);
    assert.ok(m.lines.every((i) => i < V), t);
  }
  assert.throws(() => primitivePatches('donut', 8));
  const sph = primitivePatches('sphere', 16)[0];
  for (let o = 0; o < sph.pos.length; o += 3) assert.ok(near(Math.hypot(sph.pos[o], sph.pos[o + 1], sph.pos[o + 2]), 1));
});

test('transformPatches traslada sin mutar', () => {
  const ps = primitivePatches('tube', 8);
  const t = transformPatches(ps, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 10, 0, 1]);
  assert.ok(near(t[0].pos[1], ps[0].pos[1] + 10));
});

test('serialize/deserialize v3: guías, opacidad; guía inválida descartada', () => {
  const g = { id: 'g1', name: 'Guía', m: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], opacity: 0.3, visible: true, prim: 'tube', segs: 8, patches: primitivePatches('tube', 8) };
  const s = { id: 'a', kind: 'pen', color: '#ffffff', o: 0.5, layer: 'l1', n: [0, 0, 1], pts: [[0, 0, 0], [1, 0, 0]], r: [0.1, 0.1] };
  const out = deserialize(serialize([s], L, [g]));
  assert.equal(out.guides.length, 1);
  assert.equal(out.guides[0].prim, 'tube');
  assert.equal(out.strokes[0].o, 0.5);
  const bad = JSON.parse(serialize([], L, [g]));
  bad.guides.push({ id: 'g2', name: 'x', m: [1], patches: [] }, { ...bad.guides[0] });
  const r = deserialize(JSON.stringify(bad));
  assert.equal(r.guides.length, 1);
  assert.equal(r.dropped, 2);
  assert.equal(deserialize(JSON.stringify({ format: 'trazo3d', version: 2, strokes: [] })).guides.length, 0);
});

import { refineTris } from './core.js';
test('buildTube: puntas redondas a distancia = radio del extremo', () => {
  const { positions } = buildTube([[0, 0, 0], [1, 0, 0]], [0.5, 0.5], Z, 8);
  const V = positions.length / 3;
  const tipA = [positions[(V - 2) * 3], positions[(V - 2) * 3 + 1], positions[(V - 2) * 3 + 2]];
  const tipB = [positions[(V - 1) * 3], positions[(V - 1) * 3 + 1], positions[(V - 1) * 3 + 2]];
  assert.ok(nearV(tipA, [-0.5, 0, 0]) && nearV(tipB, [1.5, 0, 0]));
  for (let i = 2 * 8; i < V - 2; i++) { // anillos de tapa sobre la semiesfera
    const p = [positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]];
    assert.ok(near(dist(p, p[0] < 0.5 ? [0, 0, 0] : [1, 0, 0]), 0.5, 1e-6));
  }
});
test('recognize: arco suave no se endereza; círculo irregular no es círculo', () => {
  const arc = Array.from({ length: 41 }, (_, i) => [i * 7.5, 10 * Math.sin((i / 40) * Math.PI)]); // flecha 10 px en 300 px
  assert.equal(recognize(arc).type, 'curve');
  const wob = Array.from({ length: 65 }, (_, i) => { const t = (i / 64) * 2 * Math.PI; const r = 50 * (1 + 0.15 * Math.sin(3 * t)); return [Math.cos(t) * r, Math.sin(t) * r]; });
  assert.equal(recognize(wob).type, 'curve');
});
test('refineTris: aristas ≤ máx, vértices compartidos (sin grietas), presupuesto', () => {
  const pts = [[0, 0], [100, 0], [0, 100]];
  const r = refineTris(pts, [0, 1, 2], 36, 10000);
  assert.equal(r.idx.length / 3, 16); // 2 niveles: 4^2
  assert.equal(r.pts.length, 15); // vértices de una malla triangular de orden 4: (4+1)(4+2)/2
  for (let i = 0; i < r.idx.length; i += 3) for (let k = 0; k < 3; k++) {
    const a = r.pts[r.idx[i + k]], b = r.pts[r.idx[i + (k + 1) % 3]];
    assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) <= 100 * Math.SQRT2 / 4 + 1e-9);
  }
  assert.ok(refineTris(pts, [0, 1, 2], 1, 100).idx.length / 3 <= 100);
  assert.deepEqual(refineTris([], [], 10, 100), { pts: [], idx: [] });
});
test('serialize/deserialize: relleno curvo con triángulos t; t inválido descarta', () => {
  const f = { id: 'f', kind: 'fill', color: '#ff0000', o: 1, layer: 'l1', n: Z, pts: [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0.2]], r: [], t: [0, 1, 2, 1, 3, 2] };
  const back = deserialize(serialize([f], L));
  assert.deepEqual(back.strokes[0].t, f.t);
  const bad = JSON.parse(serialize([f], L)); bad.strokes[0].t = [0, 1, 9];
  assert.equal(deserialize(JSON.stringify(bad)).dropped, 1);
});

import { hsvToHex, hexToHsv, sanitizePresets } from './core.js';
test('hsvToHex/hexToHsv: ida y vuelta; entrada inválida → null', () => {
  assert.equal(hsvToHex(0, 1, 1), '#ff0000');
  assert.equal(hsvToHex(120, 1, 1), '#00ff00');
  assert.equal(hsvToHex(240, 1, 0.5), '#000080');
  assert.equal(hsvToHex(0, 0, 1), '#ffffff');
  assert.equal(hsvToHex(360, 1, 1), '#ff0000');
  for (const c of ['#1d1d1f', '#ffb347', '#4da3ff', '#000000', '#ffffff']) { const { h, s, v } = hexToHsv(c); assert.equal(hsvToHex(h, s, v), c); }
  assert.equal(hexToHsv('ffb347').v, 1);
  assert.equal(hexToHsv('#ggg000'), null);
  assert.equal(hexToHsv('#fff'), null);
  assert.equal(hexToHsv(null), null);
});
test('sanitizePresets: conserva válidos, descarta inválidos, recorta', () => {
  const ok = { name: 'A', brush: 'pen', size: 3, color: '#112233', o: 0.5, pressure: true };
  const out = sanitizePresets([ok, { ...ok, brush: 'x' }, { ...ok, size: -1 }, { ...ok, color: 'red' }, { ...ok, o: 2 }, null, 'x']);
  assert.deepEqual(out, [{ ...ok, mat: 'flat', pat: { t: 'none', k: 0.6, a: 45, c: 0.5 } }]);
  assert.deepEqual(sanitizePresets([{ ...ok, mat: 'shaded', pat: { t: 'line', k: 1, a: 10, c: 0.2 } }])[0].pat, { t: 'line', k: 1, a: 10, c: 0.2 });
  assert.equal(sanitizePresets([{ ...ok, mat: 'oro', pat: { t: 'zz' } }])[0].pat.t, 'none');
  assert.equal(sanitizePresets(Array.from({ length: 40 }, () => ok)).length, 24);
  assert.deepEqual(sanitizePresets('nope'), []);
  assert.equal(sanitizePresets([{ ...ok, name: 'x'.repeat(80) }])[0].name.length, 30);
});

import { PATTERNS, validStyle } from './core.js';
test('materiales y patrones: ida y vuelta; inválidos descartados', () => {
  const base = { id: 'a', kind: 'pen', color: '#112233', o: 1, layer: 'l1', n: Z, pts: [[0, 0, 0], [1, 0, 0]], r: [0.1, 0.1] };
  const s1 = { ...base, mt: 'shaded', pt: { t: 'dot', k: 0.6, a: 45, c: 0.5 } };
  const s2 = { ...base, id: 'b', mt: 'cutout' };
  const back = deserialize(serialize([s1, s2, base], L)).strokes;
  assert.deepEqual(back[0].mt, 'shaded'); assert.deepEqual(back[0].pt, s1.pt);
  assert.equal(back[1].mt, 'cutout'); assert.equal(back[1].pt, undefined);
  assert.equal(back[2].mt, undefined); assert.equal(back[2].pt, undefined);
  for (const bad of [{ mt: 'metal' }, { pt: { t: 'zebra', k: 1, a: 0, c: 1 } }, { pt: { t: 'dot', k: 2, a: 0, c: 1 } }, { pt: { t: 'dot', k: 1, a: 0 } },
    { mt: 'cutout', pt: { t: 'dot', k: 1, a: 0, c: 1 } }, { kind: 'glow', pt: { t: 'line', k: 1, a: 0, c: 1 } }]) {
    const j = JSON.parse(serialize([base], L)); Object.assign(j.strokes[0], bad);
    assert.equal(deserialize(JSON.stringify(j)).dropped, 1, JSON.stringify(bad));
  }
  assert.deepEqual(PATTERNS, ['dot', 'line', 'cross', 'terrazzo', 'stipple']);
  assert.ok(validStyle('pen', 'shaded', { t: 'cross', k: 0, a: -180, c: 1 }));
  assert.ok(!validStyle('fillglow', undefined, { t: 'cross', k: 0.5, a: 0, c: 1 }));
});
import { strokeStyle } from './core.js';
test('strokeStyle: material → tipo y campos; patrón solo donde aplica', () => {
  const P = { t: 'dot', k: 0.5, a: 30, c: 0.4 }, N = { t: 'none', k: 0.5, a: 0, c: 0.5 };
  assert.deepEqual(strokeStyle('pen', 'glow', P), { kind: 'glow', mt: undefined, pt: undefined });
  assert.deepEqual(strokeStyle('fill', 'glow', P), { kind: 'fillglow', mt: undefined, pt: undefined });
  assert.deepEqual(strokeStyle('glow', 'shaded', P), { kind: 'pen', mt: 'shaded', pt: P });
  assert.deepEqual(strokeStyle('fillglow', 'flat', N), { kind: 'fill', mt: undefined, pt: undefined });
  assert.deepEqual(strokeStyle('pen', 'cutout', P), { kind: 'pen', mt: 'cutout', pt: undefined });
  for (const m of ['flat', 'shaded', 'glow', 'cutout']) for (const k of ['pen', 'fill']) { const s = strokeStyle(k, m, P); assert.ok(validStyle(s.kind, s.mt, s.pt)); }
});
import { fitSun } from './core.js';
test('fitSun: el volumen de sombra cubre la caja y el suelo; dirección por azimut/elevación', () => {
  const f = fitSun([-1, 0, -1], [1, 2, 1], 0, 90); // sol cenital
  assert.ok(nearV(f.target, [0, 1, 0]));
  assert.ok(nearV(f.dir, [0, 1, 0], 1e-9));
  assert.ok(f.pos[1] > 2 && f.half >= Math.hypot(1, 1, 1) && f.far > f.near && f.near > 0);
  const g = fitSun([0, 0, 0], [0, 0, 0], 90, 0); // caja vacía/degenerada → radio mínimo
  assert.ok(g.half >= 1 && nearV(g.dir, [1, 0, 0], 1e-9));
  assert.throws(() => fitSun([0, 0, 0], [1, 1, 1], 0, 91));
});
import { pickAutoPlane, viewCubeFace } from './core.js';
test('pickAutoPlane: eje dominante de la vista, con histéresis', () => {
  assert.equal(pickAutoPlane([0, 0, 5], null), 'front');
  assert.equal(pickAutoPlane([3, 0, 0.5], 'front'), 'side');
  assert.equal(pickAutoPlane([0.2, 4, 0.3], 'front'), 'floor');
  assert.equal(pickAutoPlane([1, 0, 1.05], 'side'), 'side'); // casi empate: se queda
  assert.equal(pickAutoPlane([1, 0, 1.6], 'side'), 'front');
  assert.equal(pickAutoPlane([0, 0, 0], 'floor'), 'floor'); // degenerado
  assert.equal(pickAutoPlane([-2, 0.1, 0.1], 'view'), 'side');
});
test('viewCubeFace: cara → dirección de cámara y plano', () => {
  assert.deepEqual(viewCubeFace('front'), { dir: [0, 0, 1], key: 'front' });
  assert.deepEqual(viewCubeFace('back'), { dir: [0, 0, -1], key: 'front' });
  assert.deepEqual(viewCubeFace('top').key, 'floor');
  assert.ok(viewCubeFace('top').dir[1] === 1 && viewCubeFace('top').dir[2] > 0);
  assert.equal(viewCubeFace('nope'), null);
});
test('grafito (lápiz): gr=1 ida y vuelta; inválido en relleno, luz, recorte u otro valor', () => {
  const base = { id: 'a', kind: 'pen', color: '#112233', o: 1, layer: 'l1', n: Z, pts: [[0, 0, 0], [1, 0, 0]], r: [0.1, 0.1] };
  const back = deserialize(serialize([{ ...base, gr: 1 }, { ...base, id: 'b', mt: 'shaded', gr: 1 }, { ...base, id: 'c' }], L)).strokes;
  assert.equal(back[0].gr, 1); assert.equal(back[1].gr, 1); assert.equal(back[2].gr, undefined);
  for (const bad of [{ gr: 2 }, { gr: true }, { kind: 'glow', gr: 1 }, { mt: 'cutout', gr: 1 }]) {
    const j = JSON.parse(serialize([base], L)); Object.assign(j.strokes[0], bad);
    assert.equal(deserialize(JSON.stringify(j)).dropped, 1, JSON.stringify(bad));
  }
  const f = JSON.parse(serialize([{ id: 'f', kind: 'fill', color: '#112233', o: 1, layer: 'l1', n: Z, pts: [[0, 0, 0], [1, 0, 0], [0, 1, 0]], r: [] }], L));
  f.strokes[0].gr = 1;
  assert.equal(deserialize(JSON.stringify(f)).dropped, 1);
});
test('lápiz: rn (radio nominal → oscuridad por presión) ida y vuelta, escala con la transformación, inválidos descartados', () => {
  const base = { id: 'a', kind: 'pen', color: '#112233', o: 1, layer: 'l1', n: Z, pts: [[0, 0, 0], [1, 0, 0]], r: [0.05, 0.1], gr: 1, rn: 0.1 };
  assert.equal(deserialize(serialize([base], L)).strokes[0].rn, 0.1);
  assert.ok(Math.abs(transformStroke(base, [2, 0, 0, 0, 0, 2, 0, 0, 0, 0, 2, 0, 0, 0, 0, 1]).rn - 0.2) < 1e-12);
  assert.equal(transformStroke({ ...base, rn: undefined }, [2, 0, 0, 0, 0, 2, 0, 0, 0, 0, 2, 0, 0, 0, 0, 1]).rn, undefined);
  for (const bad of [{ rn: 0 }, { rn: -1 }, { rn: 'x' }, { gr: undefined, rn: 0.1 }]) {
    const j = JSON.parse(serialize([base], L)); Object.assign(j.strokes[0], bad);
    assert.equal(deserialize(JSON.stringify(j)).dropped, 1, JSON.stringify(bad));
  }
});
import { lathePatch } from './core.js';
test('lathePatch: radios y alturas conservados, costura cerrada, columna 0 = perfil; degenerados fallan', () => {
  const c = [1, 2, 3], a = [0, 1, 0];
  const prof = [[1.5, 2, 3], [2, 3, 3], [1.2, 4, 3]];
  const p = lathePatch(prof, c, a, 16);
  assert.equal(p.rows, 3); assert.equal(p.cols, 17);
  for (let i = 0; i < 3; i++) {
    const rho = Math.abs(prof[i][0] - c[0]);
    for (let j = 0; j < 17; j++) {
      const q = patchPoint(p, i, j);
      assert.ok(near(Math.hypot(q[0] - c[0], q[2] - c[2]), rho) && near(q[1], prof[i][1]), `${i},${j}`);
    }
    assert.deepEqual(patchPoint(p, i, 16).map((x) => Math.round(x * 1e9)), patchPoint(p, i, 0).map((x) => Math.round(x * 1e9)));
    assert.ok(patchPoint(p, i, 0).every((x, k) => near(x, prof[i][k])));
  }
  assert.throws(() => lathePatch([[1.5, 2, 3]], c, a, 16));
  assert.throws(() => lathePatch([[1, 2, 3], [1, 5, 3]], c, a, 16)); // todo sobre el eje
  assert.throws(() => lathePatch(prof, c, [0, 2, 0], 16)); // eje no unitario
});
import { SHADE_PATTERNS, validShade } from './core.js';
test('pantalla de guía: sh ida y vuelta; inválida descarta la guía; patchMesh da UV en [0,1]', () => {
  const g = { id: 'g1', name: 'Torno 1', m: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], opacity: 0.14, visible: true,
    patches: [lathePatch([[1, 0, 0], [1.5, 1, 0], [0.8, 2, 0]], [0, 0, 0], [0, 1, 0], 8)] };
  const sh = { p: 'holes', d: 12, c: '#f0e6d2', o: 0.9 };
  const back = deserialize(serialize([], L, [{ ...g, sh }, { ...g, id: 'g2' }])).guides;
  assert.deepEqual(back[0].sh, sh); assert.equal(back[1].sh, undefined);
  for (const bad of [{ p: 'stars', d: 12, c: '#ffffff', o: 1 }, { p: 'holes', d: 0, c: '#ffffff', o: 1 }, { p: 'holes', d: 12, c: 'red', o: 1 }, { p: 'holes', d: 12, c: '#ffffff', o: 0 }]) {
    assert.ok(!validShade(bad), JSON.stringify(bad));
    const j = JSON.parse(serialize([], L, [g])); j.guides[0].sh = bad;
    assert.equal(deserialize(JSON.stringify(j)).dropped, 1);
  }
  assert.ok(SHADE_PATTERNS.includes('plain') && SHADE_PATTERNS.includes('voronoi'));
  const m = patchMesh(g.patches);
  assert.equal(m.uvs.length, (m.positions.length / 3) * 2);
  assert.ok(m.uvs.every((x) => x >= 0 && x <= 1));
  assert.deepEqual([m.uvs[0], m.uvs[1]], [0, 0]);
  assert.deepEqual([...m.uvs.slice(-2)], [1, 1]);
});
import { radialCopies } from './core.js';
test('radialCopies: n-1 copias giradas alrededor del eje por el centro; radios y alturas iguales; n=1 → []', () => {
  const d = { id: 'a', kind: 'pen', color: '#112233', o: 1, layer: 'l1', n: [0, 0, 1], pts: [[3, 1, 2], [4, 2, 2]], r: [0.1, 0.2] };
  let k = 0;
  const cs = radialCopies(d, [0, 1, 0], [1, 0, 2], 5, () => `c${k++}`);
  assert.equal(cs.length, 4);
  assert.deepEqual(cs.map((c) => c.id), ['c0', 'c1', 'c2', 'c3']);
  const ang = [];
  for (const c of cs) {
    c.pts.forEach((p, i) => {
      assert.ok(near(Math.hypot(p[0] - 1, p[2] - 2), Math.hypot(d.pts[i][0] - 1, d.pts[i][2] - 2)));
      assert.ok(near(p[1], d.pts[i][1]));
    });
    assert.deepEqual(c.r, d.r);
    ang.push(Math.atan2(c.pts[0][2] - 2, c.pts[0][0] - 1));
  }
  for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) assert.ok(Math.abs(Math.cos(ang[i] - ang[j]) - 1) > 1e-3);
  assert.deepEqual(radialCopies(d, [0, 1, 0], [0, 0, 0], 1, () => 'x'), []);
  assert.throws(() => radialCopies(d, [0, 2, 0], [0, 0, 0], 4, () => 'x'));
});
import { BRUSHES, SHADE_MATERIALS } from './core.js';
test('pinceles pintados: pb oil/water ida y vuelta; inválido con gr, en relleno, luz o recorte', () => {
  assert.deepEqual(BRUSHES, ['pen', 'ink', 'marker', 'oil', 'water', 'glow']);
  const base = { id: 'a', kind: 'pen', color: '#112233', o: 1, layer: 'l1', n: Z, pts: [[0, 0, 0], [1, 0, 0]], r: [0.1, 0.1] };
  const back = deserialize(serialize([{ ...base, pb: 'oil' }, { ...base, id: 'b', pb: 'water', mt: 'shaded' }], L)).strokes;
  assert.equal(back[0].pb, 'oil'); assert.equal(back[1].pb, 'water');
  for (const bad of [{ pb: 'chalk' }, { pb: 'oil', gr: 1 }, { pb: 'oil', mt: 'cutout' }, { kind: 'glow', pb: 'water' }]) {
    const j = JSON.parse(serialize([base], L)); Object.assign(j.strokes[0], bad);
    assert.equal(deserialize(JSON.stringify(j)).dropped, 1, JSON.stringify(bad));
  }
  const f = JSON.parse(serialize([{ id: 'f', kind: 'fill', color: '#112233', o: 1, layer: 'l1', n: Z, pts: [[0, 0, 0], [1, 0, 0], [0, 1, 0]], r: [] }], L));
  f.strokes[0].pb = 'oil';
  assert.equal(deserialize(JSON.stringify(f)).dropped, 1);
});
test('material de pantalla: m opcional ida y vuelta; desconocido descarta', () => {
  assert.deepEqual(SHADE_MATERIALS, ['paper', 'fabric', 'glass', 'resin', 'wood']);
  const g = { id: 'g1', name: 'T', m: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], opacity: 0.14, visible: true,
    patches: [lathePatch([[1, 0, 0], [1, 1, 0]], [0, 0, 0], [0, 1, 0], 8)], sh: { p: 'plain', d: 12, c: '#ffffff', o: 1, m: 'glass' } };
  assert.equal(deserialize(serialize([], L, [g])).guides[0].sh.m, 'glass');
  assert.ok(validShade({ p: 'plain', d: 12, c: '#ffffff', o: 1 }));
  assert.ok(!validShade({ p: 'plain', d: 12, c: '#ffffff', o: 1, m: 'steel' }));
});
