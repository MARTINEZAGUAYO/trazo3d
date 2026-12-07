import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildTube, lineBetween, CommandStack, serialize, deserialize, smooth } from './core.js';

const Z = [0, 0, 1];

test('buildTube: tamaños y índices en rango', () => {
  const pts = [[0, 0, 0], [1, 0, 0], [2, 1, 0]];
  const { positions, indices } = buildTube(pts, [0.1, 0.2, 0.1], Z, 6);
  const V = positions.length / 3;
  assert.equal(V, 3 * 6 + 2);
  assert.equal(indices.length, (2 * 6 * 6) + 6 * 6);
  assert.ok(indices.every((i) => i < V));
  assert.ok(positions.every(Number.isFinite));
});

test('buildTube: anillos a distancia = radio', () => {
  const { positions } = buildTube([[0, 0, 0], [1, 0, 0]], [0.5, 0.5], Z, 8);
  for (let k = 0; k < 8; k++) {
    const d = Math.hypot(positions[k * 3 + 1], positions[k * 3 + 2]);
    assert.ok(Math.abs(d - 0.5) <= 1e-6);
  }
});

test('buildTube: un punto y puntos duplicados no producen NaN', () => {
  assert.ok(buildTube([[1, 1, 1]], [0.1], Z).positions.every(Number.isFinite));
  assert.ok(buildTube([[0, 0, 0], [0, 0, 0], [1, 0, 0]], [0.1, 0.1, 0.1], Z).positions.every(Number.isFinite));
});

test('buildTube: entrada vacía o desalineada falla', () => {
  assert.throws(() => buildTube([], [], Z));
  assert.throws(() => buildTube([[0, 0, 0]], [], Z));
});

test('lineBetween: extremos exactos y ≥2 puntos', () => {
  const l = lineBetween([0, 0, 0], [1, 0, 0], 0.3);
  assert.deepEqual(l[0], [0, 0, 0]);
  assert.deepEqual(l.at(-1), [1, 0, 0]);
  assert.equal(lineBetween([0, 0, 0], [0, 0, 0], 1).length, 2);
  assert.throws(() => lineBetween([0, 0, 0], [1, 0, 0], 0));
});

test('smooth: alpha=1 identidad, primer punto copia', () => {
  assert.deepEqual(smooth(null, [1, 2, 3], 0.5), [1, 2, 3]);
  assert.deepEqual(smooth([0, 0, 0], [2, 2, 2], 1), [2, 2, 2]);
});

test('CommandStack: undo/redo reversible y redo se limpia', () => {
  const st = new CommandStack(); let v = 0;
  const inc = () => ({ do: () => v++, undo: () => v-- });
  st.run(inc()); st.run(inc());
  assert.equal(v, 2);
  st.undo(); assert.equal(v, 1);
  st.redo(); assert.equal(v, 2);
  st.undo(); st.run(inc());
  assert.equal(st.canRedo, false);
  assert.equal(st.undo() && st.undo() && st.undo(), false);
  assert.equal(v, 0);
});

test('serialize/deserialize: ida y vuelta + descarte de inválidos', () => {
  const s = { id: 'a', kind: 'pen', color: '#ffffff', n: [0, 0, 1], pts: [[0, 0, 0], [1, 2, 3]], r: [0.1, 0.2] };
  const { strokes, dropped } = deserialize(serialize([s]));
  assert.equal(dropped, 0);
  assert.deepEqual(strokes[0].pts, s.pts);
  const bad = JSON.stringify({ format: 'trazo3d', version: 1, strokes: [{ id: 'b', kind: 'pen', color: '#fff', n: [0, 0, 1], p: [0, 0], r: [1] }, null] });
  assert.equal(deserialize(bad).dropped, 2);
  assert.throws(() => deserialize('{"format":"otro"}'));
  assert.throws(() => deserialize(JSON.stringify({ format: 'trazo3d', version: 99 })));
});
