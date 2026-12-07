import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  buildTube, smooth, dist, taper, planeBasis, rectPoints, ellipsePoints, transformStroke, mirrorStroke, nearest2D,
  CommandStack, serialize, deserialize, defaultLayer, FILL_KINDS, dot,
} from './core.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));

// ---------- Iconos ----------
const ICONS = {
  select: 'M5 3l14 8-6 2-2 6z', pen: 'M4 20l4-1 11-11-3-3L5 16z M14 7l3 3', ink: 'M12 3c3 4 5 7 5 10a5 5 0 0 1-10 0c0-3 2-6 5-10z',
  marker: 'M9 3h6v12H9z M9 15l1 6h4l1-6', glow: 'M12 8a4 4 0 1 0 0 8a4 4 0 0 0 0-8z M12 2v3 M12 19v3 M2 12h3 M19 12h3 M5 5l2 2 M17 17l2 2 M19 5l-2 2 M7 17l-2 2',
  shape: 'M3 4h9v9H3z M16.5 17.5m-4.5 0a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0-9 0', fill: 'M4 4h16v16H4z M4 12l8-8 M4 20L20 4 M12 20l8-8',
  erase: 'M16 3l5 5-11 11H5l-2-2z M9 21h12 M10 9l5 5', anchor: 'M12 6v15 M5 13a7 7 0 0 0 14 0 M9 9h6 M12 3a1.5 1.5 0 1 0 0 3a1.5 1.5 0 0 0 0-3z',
  sym: 'M12 2v20 M9 6L3 18h6z M15 6l6 12h-6z', undo: 'M9 14L4 9l5-5 M4 9h11a5 5 0 0 1 0 10h-3', redo: 'M15 14l5-5-5-5 M20 9H9a5 5 0 0 0 0 10h3',
  layers: 'M12 3l9 5-9 5-9-5z M3 13l9 5 9-5', menu: 'M4 6h16 M4 12h16 M4 18h16', plane: 'M3 17l6-11h12l-6 11z M9 14h6',
  move: 'M12 3v18 M3 12h18 M9 6l3-3 3 3 M9 18l3 3 3-3 M6 9l-3 3 3 3 M18 9l3 3-3 3', rotate: 'M20 12a8 8 0 1 1-3-6.3 M20 4v5h-5',
  scale: 'M4 14h6v6H4z M13 4h7v7 M20 4l-9 9', dup: 'M8 8h12v12H8z M4 16V4h12', trash: 'M4 7h16 M9 7V4h6v3 M6 7l1 13h10l1-13',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z M12 9a3 3 0 1 0 0 6a3 3 0 0 0 0-6z', lock: 'M6 11h12v10H6z M8 11V7a4 4 0 0 1 8 0v4',
  cube: 'M12 3l8 4.5v9L12 21l-8-4.5v-9z M12 12l8-4.5 M12 12v9 M12 12L4 7.5', vfront: 'M5 5h14v14H5z', vside: 'M8 4l8 3v14l-8-3z',
  vtop: 'M3 9l9-5 9 5-9 5z', ortho: 'M4 4h16v16H4z M4 12h16 M12 4v16', x: 'M6 6l12 12 M18 6L6 18', plus: 'M12 5v14 M5 12h14',
  line: 'M4 20L20 4', rect: 'M4 6h16v12H4z', ellipse: 'M3 12a9 6 0 1 0 18 0a9 6 0 1 0-18 0', edit: 'M4 20l4-1 11-11-3-3L5 16z',
};
const icon = (k) => `<svg viewBox="0 0 24 24"><path d="${ICONS[k]}"/></svg>`;
$$('[data-icon]').forEach((el) => el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon)));

// ---------- Escena ----------
const stage = $('#stage');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
stage.appendChild(renderer.domElement);
const canvas = renderer.domElement;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000000);

const persp = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.05, 500);
persp.position.set(4, 2.5, 7);
const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, -500, 1000);
let camera = persp;

const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 1.5, 0);
controls.mouseButtons = { LEFT: null, MIDDLE: THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.ROTATE };
controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
controls.update();

const composer = new EffectComposer(renderer);
const renderPass = new RenderPass(scene, camera);
composer.addPass(renderPass);
composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.75, 0.35, 1.0));
composer.addPass(new OutputPass());

const floorGrid = new THREE.GridHelper(60, 60, 0x1e1e26, 0x141419);
scene.add(floorGrid);
const workGrid = new THREE.GridHelper(12, 48, 0x6a6a80, 0x22222b);
Object.assign(workGrid.material, { transparent: true, opacity: 0.55, depthWrite: false });
scene.add(workGrid);
const symLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: 0x4da3ff }));
symLine.visible = false;
scene.add(symLine);

const strokeRoot = new THREE.Group();
scene.add(strokeRoot);

const ring = (color) => {
  const m = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 24), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, depthTest: false }));
  m.visible = false; m.renderOrder = 10; scene.add(m); return m;
};
const hoverDot = ring(0xffb347);
const snapDot = ring(0x4da3ff);

const pivot = new THREE.Object3D();
scene.add(pivot);
const tc = new TransformControls(camera, canvas);
tc.setSize(1.25);
const tcHelper = tc.getHelper();
scene.add(tcHelper);

// ---------- Estado ----------
const DRAW_TOOLS = new Set(['pen', 'ink', 'marker', 'glow', 'shape', 'fill']);
const state = {
  tool: 'pen', shape: 'line', shapeFill: false, fillGlow: true, sym: false, snapGrid: false, snapPts: true,
  bloom: true, fingerDraw: false, ortho: false, penSeen: false,
  size: { pen: 3, ink: 4, marker: 6, glow: 14, shape: 3 },
  color: { pen: '#ffffff', ink: '#ffffff', marker: '#ffffff', glow: '#ffb347', shape: '#ffffff', fill: '#ffb347' },
  plane: { key: 'front', yaw: 0, tilt: 0, pivot: new THREE.Vector3(), viewQ: new THREE.Quaternion() },
  activeLayer: 'l1',
};
let layers = [defaultLayer()];
const layerGroups = new Map();
const strokes = new Map(); // id → {data, mesh}
const selected = new Set();
const stack = new CommandStack();
let live = null, erasing = null, marquee = null, rec = null;
const frame = { u: new THREE.Vector3(1, 0, 0), v: new THREE.Vector3(0, 1, 0), n: new THREE.Vector3(0, 0, 1), q: new THREE.Quaternion() };
const workPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);

// ---------- Render bajo demanda ----------
let needsRender = true;
const requestRender = () => { needsRender = true; };
let snapCache = null;
controls.addEventListener('change', () => { snapCache = null; placeGrid(); saveViewSoon(); requestRender(); });
tc.addEventListener('change', requestRender);
function draw() { state.bloom ? composer.render() : renderer.render(scene, camera); }
renderer.setAnimationLoop((t) => {
  if (rec) stepRecording(t);
  if (live && live.dirty) refreshLive();
  if (!needsRender) return;
  needsRender = false;
  draw();
});
function fitOrtho(h) {
  const a = innerWidth / innerHeight;
  Object.assign(ortho, { top: h, bottom: -h, left: -h * a, right: h * a });
  ortho.updateProjectionMatrix();
}
addEventListener('resize', () => {
  persp.aspect = innerWidth / innerHeight;
  persp.updateProjectionMatrix();
  fitOrtho(ortho.top);
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
  requestRender();
});

// ---------- Cámara perspectiva / ortográfica ----------
const halfFov = () => Math.tan(THREE.MathUtils.degToRad(persp.fov / 2));
function setOrtho(on) {
  if (on === state.ortho) return;
  const t = controls.target;
  if (on) {
    fitOrtho(persp.position.distanceTo(t) * halfFov());
    ortho.zoom = 1;
    ortho.position.copy(persp.position);
    ortho.quaternion.copy(persp.quaternion);
    ortho.updateProjectionMatrix();
    camera = ortho;
  } else {
    const dir = ortho.position.clone().sub(t).normalize();
    persp.position.copy(t).addScaledVector(dir, ortho.top / ortho.zoom / halfFov());
    camera = persp;
  }
  state.ortho = on;
  controls.object = renderPass.camera = tc.camera = camera;
  controls.update();
  $('#ortho').classList.toggle('on', on);
  snapCache = null;
  saveViewSoon();
  requestRender();
}
const worldPerPixel = (p) => (state.ortho
  ? (ortho.top - ortho.bottom) / ortho.zoom / canvas.clientHeight
  : (2 * camera.position.distanceTo(p) * halfFov()) / canvas.clientHeight);

// ---------- Plano de trabajo ----------
const BASES = { front: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], side: [[0, 0, -1], [0, 1, 0], [1, 0, 0]], floor: [[1, 0, 0], [0, 0, -1], [0, 1, 0]] };
const AX = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) };
const GRID_Q = new THREE.Quaternion().setFromAxisAngle(AX.x, Math.PI / 2); // GridHelper: XZ → plano UV
const STEP = 0.25; // celda de la rejilla
function updatePlane() {
  const P = state.plane;
  const base = P.key === 'view' ? P.viewQ.clone()
    : new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(...BASES[P.key].map((a) => new THREE.Vector3(...a))));
  const yawQ = new THREE.Quaternion().setFromAxisAngle(AX.y, THREE.MathUtils.degToRad(P.yaw));
  const tiltQ = new THREE.Quaternion().setFromAxisAngle(AX.x, THREE.MathUtils.degToRad(-P.tilt));
  frame.q.copy(yawQ).multiply(base).multiply(tiltQ);
  frame.u.copy(AX.x).applyQuaternion(frame.q);
  frame.v.copy(AX.y).applyQuaternion(frame.q);
  frame.n.copy(AX.z).applyQuaternion(frame.q);
  workPlane.setFromNormalAndCoplanarPoint(frame.n, P.pivot);
  workGrid.quaternion.copy(frame.q).multiply(GRID_Q);
  const depth = frame.n.dot(P.pivot);
  const sl = $('#depth');
  if (depth < +sl.min) sl.min = Math.floor(depth);
  if (depth > +sl.max) sl.max = Math.ceil(depth);
  sl.value = depth;
  $('#depthOut').value = depth.toFixed(2);
  $('#yaw').value = P.yaw; $('#yawOut').value = `${P.yaw}°`;
  $('#tilt').value = P.tilt; $('#tiltOut').value = `${P.tilt}°`;
  $$('#planes [data-plane]').forEach((b) => b.classList.toggle('on', b.dataset.plane === P.key));
  const a = P.pivot.clone().addScaledVector(frame.v, -20), b = P.pivot.clone().addScaledVector(frame.v, 20);
  symLine.geometry.setFromPoints([a, b]);
  symLine.visible = state.sym && workGrid.visible;
  placeGrid();
  saveViewSoon();
  requestRender();
}
function inPlane(p) { // coordenadas (du, dv) relativas al pivote
  const rel = p.clone().sub(state.plane.pivot);
  return [rel.dot(frame.u), rel.dot(frame.v)];
}
function fromPlane(du, dv) { return state.plane.pivot.clone().addScaledVector(frame.u, du).addScaledVector(frame.v, dv); }
function placeGrid() {
  const t = controls.target.clone();
  const p = t.addScaledVector(frame.n, -workPlane.distanceToPoint(t));
  const [du, dv] = inPlane(p);
  workGrid.position.copy(fromPlane(Math.round(du / STEP) * STEP, Math.round(dv / STEP) * STEP));
}
const snapToGrid = (p) => { const [du, dv] = inPlane(p); return fromPlane(Math.round(du / STEP) * STEP, Math.round(dv / STEP) * STEP); };

// ---------- Capas y trazos ----------
const layerById = (id) => layers.find((l) => l.id === id);
const editable = (id) => { const l = layerById(id); return !!l && l.visible && !l.locked; };
function groupFor(id) {
  if (!layerGroups.has(id)) { const g = new THREE.Group(); layerGroups.set(id, g); strokeRoot.add(g); }
  const g = layerGroups.get(id);
  g.visible = layerById(id)?.visible !== false;
  return g;
}
const matCache = new Map();
const selMat = new THREE.MeshBasicMaterial({ color: 0x4da3ff, side: THREE.DoubleSide });
function material(kind, color) {
  const key = kind + color;
  if (!matCache.has(key)) {
    const c = new THREE.Color(color);
    const glow = kind === 'glow' || kind === 'fillglow';
    if (glow) c.multiplyScalar(2.6); // >1 → solo las luces superan el umbral del bloom
    const m = new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide });
    if (kind === 'fill') Object.assign(m, { transparent: true, opacity: 0.85, depthWrite: false });
    matCache.set(key, m);
  }
  return matCache.get(key);
}
/** Triangulación de un relleno en su plano. Devuelve índices o null si es degenerado. */
function fillIndices(d) {
  const { u, v } = planeBasis(d.n);
  const pts = dist(d.pts[0], d.pts.at(-1)) < 1e-9 ? d.pts.slice(0, -1) : d.pts;
  if (pts.length < 3) return null;
  const faces = THREE.ShapeUtils.triangulateShape(pts.map((p) => new THREE.Vector2(dot(p, u), dot(p, v))), []);
  return faces.length ? { pts, idx: faces.flat() } : null;
}
function geometry(d) {
  const g = new THREE.BufferGeometry();
  if (FILL_KINDS.has(d.kind)) {
    const f = fillIndices(d) || { pts: d.pts, idx: [] };
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(f.pts.flat()), 3));
    g.setIndex(f.idx);
  } else {
    const { positions, indices } = buildTube(d.pts, d.r, d.n, d.kind === 'glow' ? 8 : 6);
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    g.setIndex(new THREE.BufferAttribute(indices, 1));
  }
  g.computeBoundingSphere();
  return g;
}
function addStroke(d) {
  if (!layerById(d.layer)) d = { ...d, layer: layers[0].id };
  const mesh = new THREE.Mesh(geometry(d), material(d.kind, d.color));
  mesh.userData.id = d.id;
  groupFor(d.layer).add(mesh);
  strokes.set(d.id, { data: d, mesh });
}
function removeStroke(id) {
  const s = strokes.get(id);
  if (!s) return;
  s.mesh.parent.remove(s.mesh);
  s.mesh.geometry.dispose();
  strokes.delete(id);
}

// ---------- Comandos (toda mutación del documento pasa por aquí) ----------
function run(cmd) { stack.run(cmd); changed(); }
const addMany = (list) => ({ do: () => list.forEach(addStroke), undo: () => list.forEach((d) => removeStroke(d.id)) });
const removeMany = (list) => ({ do: () => list.forEach((d) => removeStroke(d.id)), undo: () => list.forEach(addStroke) });
const replaceCmd = (before, after) => ({
  do: () => { before.forEach((d) => removeStroke(d.id)); after.forEach(addStroke); },
  undo: () => { after.forEach((d) => removeStroke(d.id)); before.forEach(addStroke); },
});
const addLayerCmd = (l, index) => ({
  do: () => { layers.splice(index, 0, l); groupFor(l.id); state.activeLayer = l.id; },
  undo: () => { layers = layers.filter((x) => x !== l); strokeRoot.remove(layerGroups.get(l.id)); layerGroups.delete(l.id); fixActive(); },
});
const deleteLayerCmd = (l) => {
  const index = layers.indexOf(l);
  const list = allData().filter((d) => d.layer === l.id);
  return {
    do: () => { list.forEach((d) => removeStroke(d.id)); layers = layers.filter((x) => x !== l); strokeRoot.remove(layerGroups.get(l.id)); layerGroups.delete(l.id); fixActive(); },
    undo: () => { layers.splice(index, 0, l); groupFor(l.id); list.forEach(addStroke); },
  };
};
const renameCmd = (l, before, after) => ({ do: () => { l.name = after; }, undo: () => { l.name = before; } });
function fixActive() { if (!layerById(state.activeLayer)) state.activeLayer = layers.at(-1).id; }

function changed() {
  $('#undo').disabled = !stack.canUndo;
  $('#redo').disabled = !stack.canRedo;
  snapCache = null;
  refreshSelection();
  renderLayers();
  saveDocSoon();
  requestRender();
}
const undo = () => { if (stack.undo()) changed(); };
const redo = () => { if (stack.redo()) changed(); };
const allData = () => [...strokes.values()].map((s) => s.data);
const selData = () => [...selected].map((id) => strokes.get(id).data);

// ---------- Selección y transformación ----------
let tcStart = null;
tc.addEventListener('dragging-changed', (e) => { controls.enabled = !e.value; });
tc.addEventListener('mouseDown', () => { pivot.updateMatrix(); tcStart = pivot.matrix.clone(); });
const tcDelta = () => { pivot.updateMatrix(); return pivot.matrix.clone().multiply(tcStart.clone().invert()); };
tc.addEventListener('objectChange', () => {
  if (!tcStart) return;
  const m = tcDelta();
  for (const id of selected) {
    const mesh = strokes.get(id).mesh;
    mesh.matrixAutoUpdate = false;
    mesh.matrix.copy(m);
    mesh.matrixWorldNeedsUpdate = true;
  }
  requestRender();
});
tc.addEventListener('mouseUp', () => {
  if (!tcStart) return;
  const m = tcDelta();
  tcStart = null;
  if (m.equals(new THREE.Matrix4())) return;
  try {
    const before = selData();
    run(replaceCmd(before, before.map((d) => transformStroke(d, m.elements))));
  } catch (err) { toast('Transformación no válida: ' + err.message); refreshSelection(); }
});
function refreshSelection() {
  for (const id of [...selected]) if (!strokes.has(id) || !editable(strokes.get(id).data.layer)) selected.delete(id);
  for (const { data, mesh } of strokes.values()) {
    mesh.material = selected.has(data.id) ? selMat : material(data.kind, data.color);
    mesh.matrixAutoUpdate = true;
    mesh.matrix.identity();
    mesh.updateMatrix();
  }
  if (selected.size && state.tool === 'select') {
    const box = new THREE.Box3();
    for (const d of selData()) for (const p of d.pts) box.expandByPoint(new THREE.Vector3(...p));
    box.getCenter(pivot.position);
    pivot.rotation.set(0, 0, 0);
    pivot.scale.set(1, 1, 1);
    tc.attach(pivot);
    $('#selCount').textContent = `${selected.size} sel.`;
  } else tc.detach();
  $('#selBar').hidden = !selected.size || state.tool !== 'select';
  requestRender();
}
function setTcMode(mode) {
  tc.setMode(mode);
  $$('#selBar [data-mode]').forEach((b) => b.classList.toggle('on', b.dataset.mode === mode));
}
const translation = (v) => new THREE.Matrix4().makeTranslation(v.x, v.y, v.z).elements;
function selectOnly(list) { selected.clear(); list.forEach((d) => selected.add(d.id)); refreshSelection(); }
$$('#selBar [data-mode]').forEach((b) => (b.onclick = () => setTcMode(b.dataset.mode)));
$('#selDup').onclick = () => {
  const m = translation(frame.u.clone().multiplyScalar(0.5));
  const copies = selData().map((d) => transformStroke(d, m, uid()));
  run(addMany(copies));
  selectOnly(copies);
};
$('#selMirror').onclick = () => {
  const u = frame.u.toArray();
  let maxU = -Infinity;
  for (const d of selData()) for (const p of d.pts) maxU = Math.max(maxU, dot(p, u));
  const copies = selData().map((d) => mirrorStroke(d, u, maxU, uid()));
  run(addMany(copies));
  selectOnly(copies);
};
$('#selLayer').onclick = () => {
  const before = selData().filter((d) => d.layer !== state.activeLayer);
  if (!before.length) { toast('Ya están en la capa activa'); return; }
  run(replaceCmd(before, before.map((d) => ({ ...d, layer: state.activeLayer }))));
  toast(`${before.length} trazos → ${layerById(state.activeLayer).name}`);
};
$('#selDel').onclick = () => { const list = selData(); selected.clear(); run(removeMany(list)); };
$('#selNone').onclick = () => { selected.clear(); refreshSelection(); };

// ---------- Entrada ----------
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
function castFrom(e) {
  const r = canvas.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  return raycaster;
}
let edgeWarned = 0;
function planePoint(e) {
  const ray = castFrom(e).ray;
  if (Math.abs(ray.direction.dot(frame.n)) < 0.08) { // plano casi de canto
    if (performance.now() - edgeWarned > 2500) { edgeWarned = performance.now(); toast('El plano está de canto: gira la vista o cambia de plano'); }
    return null;
  }
  const p = new THREE.Vector3();
  return ray.intersectPlane(workPlane, p) ? p : null;
}
function pickStroke(e, onlyEditable) {
  const objs = [];
  for (const { data, mesh } of strokes.values()) if (onlyEditable ? editable(data.layer) : layerById(data.layer)?.visible) objs.push(mesh);
  const hit = castFrom(e).intersectObjects(objs, false)[0];
  return hit ? { id: hit.object.userData.id, point: hit.point } : null;
}
function toScreen(p, out, r) {
  out.set(p[0], p[1], p[2]).project(camera);
  return { x: r.left + ((out.x + 1) / 2) * r.width, y: r.top + ((1 - out.y) / 2) * r.height, behind: out.z > 1 };
}
function snapCands() { // extremos de trazos (y todos los vértices de formas) en pantalla; caché por cámara/documento
  if (snapCache) return snapCache;
  const out = [], tmp = new THREE.Vector3(), r = canvas.getBoundingClientRect();
  for (const { data } of strokes.values()) {
    if (!layerById(data.layer)?.visible) continue;
    const pts = data.pts.length <= 64 ? data.pts : [data.pts[0], data.pts.at(-1)];
    for (const p of pts) { const s = toScreen(p, tmp, r); if (!s.behind) out.push({ x: s.x, y: s.y, p }); }
  }
  return (snapCache = out);
}
/** Punto para formas: imán a trazos → imán a rejilla → plano. Devuelve {p, snapped}. */
function shapePoint(e) {
  if (state.snapPts) {
    const hit = nearest2D(snapCands(), e.clientX, e.clientY, 18);
    if (hit) return { p: new THREE.Vector3(...hit), snapped: true };
  }
  const p = planePoint(e);
  if (!p) return null;
  return { p: state.snapGrid ? snapToGrid(p) : p, snapped: false };
}
const PRESSURE = {
  pen: (p) => 0.15 + 0.85 * Math.pow(p, 0.8), glow: (p) => 0.15 + 0.85 * Math.pow(p, 0.8),
  ink: (p) => 0.05 + 0.95 * Math.pow(p, 1.5), marker: () => 1, shape: () => 1, fill: () => 0.4,
};
const pressureOf = (e, tool) => (e.pointerType === 'pen' ? PRESSURE[tool](Math.max(e.pressure, 0.05)) : (tool === 'marker' || tool === 'shape' ? 1 : 0.6));
const sizeOf = (tool) => state.size[tool] ?? 2;
function wantsInput(e) {
  if (e.pointerType === 'pen') { state.penSeen = true; return true; }
  if (e.pointerType === 'mouse') return e.button === 0;
  return state.fingerDraw;
}
function strokeKind(tool) {
  if (tool === 'glow') return 'glow';
  if (tool === 'fill' || (tool === 'shape' && state.shapeFill && state.shape !== 'line')) return state.fillGlow ? 'fillglow' : 'fill';
  return 'pen';
}
const colorKey = () => (state.tool === 'shape' && state.shapeFill && state.shape !== 'line' ? 'fill' : state.tool in state.color ? state.tool : null);

// Captura en el contenedor: lo que dibuja nunca llega a OrbitControls/TransformControls (escuchan en el canvas).
stage.addEventListener('pointerdown', (e) => {
  closePanels();
  if ((live || erasing) && e.pointerType === 'touch') { e.stopPropagation(); return; } // palma
  if (!wantsInput(e) || state.tool === 'select') return; // selección: se gestiona en burbuja, tras el gizmo
  e.stopPropagation();
  e.preventDefault();
  try { stage.setPointerCapture(e.pointerId); } catch { /* puntero ya liberado */ }
  hoverDot.visible = false;
  if (state.tool === 'erase') { erasing = e.pointerId; eraseAt(e); return; }
  if (state.tool === 'anchor') { anchorAt(e); return; }
  if (!editable(state.activeLayer)) { toast('La capa activa está oculta o bloqueada'); return; }
  const tool = state.tool;
  const sp = tool === 'shape' ? shapePoint(e) : null;
  const p = tool === 'shape' ? sp?.p : planePoint(e);
  if (!p) return;
  const wpp = worldPerPixel(p);
  const r0 = (sizeOf(tool) / 2) * wpp * pressureOf(e, tool);
  const a = p.toArray();
  live = {
    pointerId: e.pointerId, tool, step: wpp * 1.5, last: a, start: a, end: a, r0, dirty: true, mesh: null,
    data: { id: uid(), kind: tool === 'glow' ? 'glow' : 'pen', color: state.color[colorKey()], layer: state.activeLayer, n: frame.n.toArray(), pts: [a], r: [r0] },
  };
  showSnap(sp);
}, { capture: true });

stage.addEventListener('pointerdown', (e) => { // selección por toque o recuadro
  if (state.tool !== 'select' || !wantsInput(e) || tc.dragging) return;
  marquee = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY };
});
stage.addEventListener('pointermove', (e) => {
  if (marquee && marquee.id === e.pointerId) { updateMarquee(e); return; }
  if (erasing === e.pointerId) { eraseAt(e); return; }
  if (live && e.pointerId === live.pointerId) {
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
    for (const ev of evs.length ? evs : [e]) extend(ev);
    return;
  }
  if (e.pointerType !== 'touch' && !e.buttons && DRAW_TOOLS.has(state.tool)) hover(e);
});
const finish = (e, cancel) => {
  if (marquee && marquee.id === e.pointerId) { endMarquee(e, cancel); return; }
  if (erasing === e.pointerId) erasing = null;
  if (!live || e.pointerId !== live.pointerId) return;
  const l = live;
  live = null;
  showSnap(null);
  if (l.mesh) { l.mesh.parent.remove(l.mesh); l.mesh.geometry.dispose(); }
  if (!cancel) commitLive(l);
  requestRender();
};
stage.addEventListener('pointerup', (e) => finish(e, false));
stage.addEventListener('pointercancel', (e) => finish(e, true));
stage.addEventListener('pointerleave', () => { if (hoverDot.visible) { hoverDot.visible = false; requestRender(); } });

function shapePts(tool, a, b, n) {
  if (state.shape === 'rect') return rectPoints(a, b, n);
  if (state.shape === 'ellipse') return ellipsePoints(a, b, n);
  return [a, b];
}
function extend(e) {
  const d = live.data;
  if (live.tool === 'shape') {
    const sp = shapePoint(e);
    if (!sp) return;
    showSnap(sp);
    live.end = sp.p.toArray();
    d.pts = shapePts(live.tool, live.start, live.end, d.n);
    d.r = d.pts.map(() => live.r0);
    live.dirty = true;
    return;
  }
  const p = planePoint(e);
  if (!p) return;
  live.end = p.toArray();
  live.last = smooth(live.last, live.end, 0.45);
  if (dist(live.last, d.pts.at(-1)) < live.step) return;
  d.pts.push(live.last);
  d.r.push((sizeOf(live.tool) / 2) * worldPerPixel(p) * pressureOf(e, live.tool));
  live.dirty = true;
}
function commitLive(l) {
  const d = l.data;
  if (l.tool !== 'shape' && dist(l.end, d.pts.at(-1)) > 1e-6) { d.pts.push(l.end); d.r.push(d.r.at(-1)); }
  if (l.tool === 'shape' && dist(l.start, l.end) < l.step) return; // toque sin arrastre
  d.kind = strokeKind(l.tool);
  if (FILL_KINDS.has(d.kind)) {
    d.r = [];
    if (dist(d.pts[0], d.pts.at(-1)) < 1e-9) d.pts = d.pts.slice(0, -1);
    if (!fillIndices(d)) { toast('Relleno demasiado pequeño o inválido'); return; }
  } else if (l.tool === 'ink') d.r = taper(d.r);
  const list = [d];
  if (state.sym) list.push(mirrorStroke(d, frame.u.toArray(), frame.u.dot(state.plane.pivot), uid()));
  run(addMany(list));
}
function refreshLive() {
  live.dirty = false;
  const g = geometry(live.data);
  if (live.mesh) { live.mesh.geometry.dispose(); live.mesh.geometry = g; }
  else { live.mesh = new THREE.Mesh(g, material(live.data.kind, live.data.color)); strokeRoot.add(live.mesh); }
  requestRender();
}
function eraseAt(e) {
  const hit = pickStroke(e, true);
  if (hit) run(removeMany([strokes.get(hit.id).data]));
}
function anchorAt(e) {
  const hit = pickStroke(e, false);
  if (!hit) { toast('Toca un trazo para anclar el plano'); return; }
  state.plane.pivot.copy(hit.point);
  updatePlane();
  toast('Plano anclado al trazo');
}
function orientDot(dot, p, px) {
  dot.position.copy(p);
  dot.quaternion.copy(camera.quaternion);
  dot.scale.setScalar(px * worldPerPixel(p));
}
function hover(e) {
  const sp = state.tool === 'shape' ? shapePoint(e) : null;
  const p = sp ? sp.p : planePoint(e);
  showSnap(sp);
  hoverDot.visible = !!p && !sp?.snapped;
  if (p) orientDot(hoverDot, p, Math.max(sizeOf(state.tool) / 2, 3));
  requestRender();
}
function showSnap(sp) {
  snapDot.visible = !!sp?.snapped;
  if (sp?.snapped) orientDot(snapDot, sp.p, 9);
  requestRender();
}

// Recuadro de selección
function updateMarquee(e) {
  Object.assign(marquee, { x: e.clientX, y: e.clientY });
  const el = $('#marquee');
  const w = Math.abs(marquee.x - marquee.x0), h = Math.abs(marquee.y - marquee.y0);
  el.hidden = w < 6 && h < 6;
  Object.assign(el.style, { left: `${Math.min(marquee.x, marquee.x0)}px`, top: `${Math.min(marquee.y, marquee.y0)}px`, width: `${w}px`, height: `${h}px` });
}
function endMarquee(e, cancel) {
  const m = marquee;
  marquee = null;
  $('#marquee').hidden = true;
  if (cancel) return;
  const x0 = Math.min(m.x, m.x0), x1 = Math.max(m.x, m.x0), y0 = Math.min(m.y, m.y0), y1 = Math.max(m.y, m.y0);
  if (x1 - x0 < 6 && y1 - y0 < 6) { // toque: alterna el trazo; en vacío, deselecciona
    const hit = pickStroke(e, true);
    if (!hit) selected.clear();
    else if (selected.has(hit.id)) selected.delete(hit.id);
    else selected.add(hit.id);
  } else {
    const tmp = new THREE.Vector3(), r = canvas.getBoundingClientRect();
    for (const { data } of strokes.values()) {
      if (!editable(data.layer)) continue;
      const step = Math.max(1, Math.floor(data.pts.length / 32));
      for (let i = 0; i < data.pts.length; i += step) {
        const s = toScreen(data.pts[i], tmp, r);
        if (!s.behind && s.x >= x0 && s.x <= x1 && s.y >= y0 && s.y <= y1) { selected.add(data.id); break; }
      }
    }
  }
  refreshSelection();
}

// Toque con 2 dedos = deshacer, 3 dedos = rehacer
const taps = new Map();
let tapT0 = 0, tapMax = 0, tapMoved = false;
stage.addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'touch') return;
  if (!taps.size) { tapT0 = performance.now(); tapMax = 0; tapMoved = false; }
  taps.set(e.pointerId, [e.clientX, e.clientY]);
  tapMax = Math.max(tapMax, taps.size);
});
stage.addEventListener('pointermove', (e) => {
  const t = taps.get(e.pointerId);
  if (t && Math.hypot(e.clientX - t[0], e.clientY - t[1]) > 12) tapMoved = true;
});
stage.addEventListener('pointerup', (e) => {
  if (!taps.delete(e.pointerId) || taps.size) return;
  if (tapMoved || performance.now() - tapT0 > 300) return;
  if (tapMax === 2) undo(); else if (tapMax === 3) redo();
});
stage.addEventListener('pointercancel', (e) => { taps.delete(e.pointerId); tapMoved = true; });

addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  if (e.key === 'Escape') { selected.clear(); refreshSelection(); return; }
  if ((e.key === 'Delete' || e.key === 'Backspace') && selected.size) { $('#selDel').click(); return; }
  if (!(e.ctrlKey || e.metaKey)) return;
  const k = e.key.toLowerCase();
  if (k === 'z' && !e.shiftKey) { e.preventDefault(); undo(); }
  else if (k === 'y' || (k === 'z' && e.shiftKey)) { e.preventDefault(); redo(); }
});

// ---------- Vistas ----------
function view(dir, key) {
  const t = controls.target;
  const d = state.ortho ? 20 : camera.position.distanceTo(t);
  camera.position.copy(t).addScaledVector(new THREE.Vector3(...dir).normalize(), d);
  controls.update();
  if (key) Object.assign(state.plane, { key, yaw: 0, tilt: 0 }), updatePlane();
}
$('#viewFront').onclick = () => view([0, 0, 1], 'front');
$('#viewSide').onclick = () => view([1, 0, 0], 'side');
$('#viewTop').onclick = () => view([0, 1, 0.0001], 'floor');
$('#view3d').onclick = () => view([1, 0.6, 1.4]);
$('#ortho').onclick = () => setOrtho(!state.ortho);

// ---------- UI ----------
const PANELS = ['planePanel', 'colorPanel', 'layersPanel', 'menu'];
function closePanels(except) { PANELS.forEach((id) => { if (id !== except) $('#' + id).hidden = true; }); }
$$('[data-panel]').forEach((b) => (b.onclick = () => { const p = $('#' + b.dataset.panel); closePanels(b.dataset.panel); p.hidden = !p.hidden; }));

function selectTool(t) {
  state.tool = t;
  $$('#tools [data-tool]').forEach((b) => b.classList.toggle('on', b.dataset.tool === t));
  $('#size').disabled = !(t in state.size);
  if (t in state.size) $('#size').value = state.size[t];
  updateSwatch();
  $('#subbar').hidden = !(t === 'shape' || t === 'fill');
  $('.shapeOnly').hidden = t !== 'shape';
  $('#fillGlow').hidden = !(t === 'fill' || (t === 'shape' && state.shapeFill));
  if (t !== 'select') marquee = null;
  hoverDot.visible = snapDot.visible = false;
  refreshSelection();
}
function updateSwatch() {
  const k = colorKey();
  const c = k ? state.color[k] : (selected.size ? '#4da3ff' : '#555560');
  $('#swatch').style.background = c;
  $('#color').value = k ? state.color[k] : '#ffffff';
  $$('#swatches button').forEach((b) => b.classList.toggle('on', !!k && b.dataset.c === state.color[k]));
}
function pickColor(c) {
  const k = colorKey();
  if (k) state.color[k] = c;
  else if (state.tool === 'select' && selected.size) { // recolorear selección
    const before = selData();
    run(replaceCmd(before, before.map((d) => ({ ...d, color: c }))));
  }
  updateSwatch();
}
const PALETTE = ['#ffffff', '#cfcfd6', '#8d8d99', '#ffb347', '#ffd98a', '#ff6b4a', '#ff9ec7', '#4da3ff', '#7be0a0', '#c58cff'];
$('#swatches').innerHTML = PALETTE.map((c) => `<button data-c="${c}" style="background:${c}" title="${c}"></button>`).join('');
$('#swatches').onclick = (e) => { const c = e.target.dataset.c; if (c) pickColor(c); };
$('#color').oninput = (e) => pickColor(e.target.value);

$$('#tools [data-tool]').forEach((b) => (b.onclick = () => selectTool(b.dataset.tool)));
$$('#planes [data-plane]').forEach((b) => (b.onclick = () => { state.plane.key = b.dataset.plane; updatePlane(); }));
$('#depth').oninput = (e) => { state.plane.pivot.addScaledVector(frame.n, +e.target.value - frame.n.dot(state.plane.pivot)); updatePlane(); };
$('#yaw').oninput = (e) => { state.plane.yaw = +e.target.value; updatePlane(); };
$('#tilt').oninput = (e) => { state.plane.tilt = +e.target.value; updatePlane(); };
$('#alignView').onclick = () => {
  Object.assign(state.plane, { key: 'view', yaw: 0, tilt: 0 });
  state.plane.viewQ.copy(camera.quaternion);
  state.plane.pivot.copy(controls.target);
  updatePlane();
};
$('#resetRot').onclick = () => { Object.assign(state.plane, { yaw: 0, tilt: 0 }); updatePlane(); };
$('#snapPts').onchange = (e) => { state.snapPts = e.target.checked; };
$('#snapGrid').onchange = (e) => { state.snapGrid = e.target.checked; };
$('#sym').onclick = (e) => { state.sym = !state.sym; e.currentTarget.classList.toggle('on', state.sym); updatePlane(); };
$('#size').oninput = (e) => { if (state.tool in state.size) state.size[state.tool] = +e.target.value; };
$$('#subbar [data-shape]').forEach((b) => (b.onclick = () => setShape(b.dataset.shape)));
function setShape(s) { state.shape = s; $$('#subbar [data-shape]').forEach((b) => b.classList.toggle('on', b.dataset.shape === s)); updateSwatch(); }
$('#shapeFill').onclick = (e) => { state.shapeFill = !state.shapeFill; e.currentTarget.classList.toggle('on', state.shapeFill); selectTool(state.tool); };
$('#fillGlow').onclick = (e) => { state.fillGlow = !state.fillGlow; e.currentTarget.classList.toggle('on', state.fillGlow); };
$('#undo').onclick = undo;
$('#redo').onclick = redo;
$('#bloom').onchange = (e) => { state.bloom = e.target.checked; requestRender(); };
$('#grid').onchange = (e) => { workGrid.visible = floorGrid.visible = e.target.checked; updatePlane(); };
$('#fingerDraw').onchange = (e) => { state.fingerDraw = e.target.checked; };
$('#clearAll').onclick = () => {
  const all = allData();
  closePanels();
  if (all.length && confirm(`¿Borrar ${all.length} trazos? (se puede deshacer)`)) run(removeMany(all));
};

// Capas
function renderLayers() {
  $('#layerList').innerHTML = [...layers].reverse().map((l) => {
    const n = allData().filter((d) => d.layer === l.id).length;
    return `<div class="layer${l.id === state.activeLayer ? ' active' : ''}" data-id="${l.id}">
      <button data-act="vis" title="Mostrar/ocultar" class="${l.visible ? '' : 'off'}">${icon('eye')}</button>
      <button data-act="lock" title="Bloquear" class="${l.locked ? 'on' : 'off'}">${icon('lock')}</button>
      <button data-act="use" class="name"></button><span class="count">${n}</span>
      <button data-act="ren" title="Renombrar">${icon('edit')}</button>
      <button data-act="del" title="Eliminar capa">${icon('trash')}</button></div>`;
  }).join('');
  $$('#layerList .layer').forEach((row) => { row.querySelector('.name').textContent = layerById(row.dataset.id).name; });
}
$('#layerList').onclick = (e) => {
  const b = e.target.closest('button[data-act]');
  if (!b) return;
  const l = layerById(b.closest('.layer').dataset.id);
  const act = b.dataset.act;
  if (act === 'use') state.activeLayer = l.id;
  else if (act === 'vis') { l.visible = !l.visible; groupFor(l.id); snapCache = null; refreshSelection(); }
  else if (act === 'lock') { l.locked = !l.locked; refreshSelection(); }
  else if (act === 'ren') {
    const name = prompt('Nombre de la capa', l.name);
    if (name && name.trim() && name !== l.name) { run(renameCmd(l, l.name, name.trim().slice(0, 60))); return; }
  } else if (act === 'del') {
    if (layers.length === 1) { toast('Debe quedar al menos una capa'); return; }
    const n = allData().filter((d) => d.layer === l.id).length;
    if (n && !confirm(`¿Eliminar "${l.name}" con ${n} trazos? (se puede deshacer)`)) return;
    run(deleteLayerCmd(l));
    return;
  }
  renderLayers();
  saveDocSoon();
  saveViewSoon();
  requestRender();
};
$('#addLayer').onclick = () => {
  const i = layers.findIndex((l) => l.id === state.activeLayer) + 1;
  let k = layers.length + 1;
  while (layers.some((l) => l.name === `Capa ${k}`)) k++;
  run(addLayerCmd({ id: uid(), name: `Capa ${k}`, visible: true, locked: false }, i));
};

let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2400);
}

// ---------- Exportar / archivos ----------
function download(href, name) {
  const a = document.createElement('a');
  a.href = href; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
}
const stamp = () => new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
const HELPERS = [workGrid, floorGrid, hoverDot, snapDot, symLine, tcHelper];
function cleanView(on) { // oculta ayudas y resalte de selección para exportar
  if (on) { cleanView.saved = HELPERS.map((o) => o.visible); HELPERS.forEach((o) => (o.visible = false)); for (const s of strokes.values()) s.mesh.material = material(s.data.kind, s.data.color); }
  else { HELPERS.forEach((o, i) => (o.visible = cleanView.saved[i])); refreshSelection(); }
}
$('#exportPng').onclick = () => {
  closePanels();
  cleanView(true);
  draw();
  const url = canvas.toDataURL('image/png'); // mismo tick que el render: el búfer sigue válido
  cleanView(false);
  download(url, `trazo3d-${stamp()}.png`);
};
$('#exportVideo').onclick = () => {
  closePanels();
  const mime = ['video/mp4;codecs=avc1', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']
    .find((m) => window.MediaRecorder && MediaRecorder.isTypeSupported(m));
  if (!mime || !canvas.captureStream) { toast('Este navegador no puede grabar vídeo'); return; }
  const recorder = new MediaRecorder(canvas.captureStream(30), { mimeType: mime, videoBitsPerSecond: 8e6 });
  const chunks = [];
  recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  recorder.onstop = () => {
    const url = URL.createObjectURL(new Blob(chunks, { type: mime }));
    download(url, `trazo3d-${stamp()}.${mime.startsWith('video/mp4') ? 'mp4' : 'webm'}`);
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  };
  cleanView(true);
  rec = { recorder, t0: null, from: camera.position.clone().sub(controls.target), dur: 6000 };
  $('#recOverlay').hidden = false;
  recorder.start();
};
function stepRecording(t) {
  if (rec.t0 === null) rec.t0 = t;
  const k = Math.min(1, (t - rec.t0) / rec.dur);
  camera.position.copy(controls.target).add(rec.from.clone().applyAxisAngle(AX.y, k * Math.PI * 2));
  camera.lookAt(controls.target);
  needsRender = true;
  if (k < 1) return;
  const r = rec;
  rec = null;
  setTimeout(() => { // deja salir el último fotograma antes de cerrar
    r.recorder.stop();
    camera.position.copy(controls.target).add(r.from);
    controls.update();
    cleanView(false);
    $('#recOverlay').hidden = true;
  }, 150);
}
$('#saveFile').onclick = () => {
  closePanels();
  const url = URL.createObjectURL(new Blob([serialize(allData(), layers)], { type: 'application/json' }));
  download(url, `trazo3d-${stamp()}.json`);
  setTimeout(() => URL.revokeObjectURL(url), 5000);
};
$('#openFile').onclick = () => $('#fileIn').click();
$('#fileIn').onchange = async (e) => {
  const f = e.target.files[0];
  e.target.value = '';
  closePanels();
  if (!f) return;
  try {
    const doc = deserialize(await f.text());
    loadDoc(doc);
    toast(`${doc.strokes.length} trazos cargados` + (doc.dropped ? ` · ${doc.dropped} inválidos descartados` : '') + (doc.reassigned ? ` · ${doc.reassigned} sin capa reasignados` : ''));
  } catch (err) { toast('No se pudo abrir: ' + err.message); }
};
function loadDoc(doc) { // abrir documento: reemplaza todo y reinicia el historial
  for (const id of [...strokes.keys()]) removeStroke(id);
  for (const g of layerGroups.values()) strokeRoot.remove(g);
  layerGroups.clear();
  selected.clear();
  layers = doc.layers;
  layers.forEach((l) => groupFor(l.id));
  fixActive();
  doc.strokes.forEach(addStroke);
  stack.clear();
  changed();
}

// ---------- Persistencia (IndexedDB) ----------
function db() {
  return new Promise((res, rej) => {
    const r = indexedDB.open('trazo3d', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function kv(mode, key, value) {
  const d = await db();
  return new Promise((res, rej) => {
    const tx = d.transaction('kv', mode);
    const req = mode === 'readonly' ? tx.objectStore('kv').get(key) : tx.objectStore('kv').put(value, key);
    tx.oncomplete = () => res(req.result);
    tx.onerror = () => rej(tx.error);
  });
}
const debounce = (fn, ms) => { let t; return () => { clearTimeout(t); t = setTimeout(fn, ms); }; };
let restored = false;
const saveDocSoon = debounce(() => { if (restored) kv('readwrite', 'doc', serialize(allData(), layers)).catch((e) => toast('Error al guardar: ' + e.message)); }, 600);
const saveViewSoon = debounce(() => {
  if (!restored) return;
  const P = state.plane;
  kv('readwrite', 'view', {
    cam: persp.position.toArray(), target: controls.target.toArray(), ortho: state.ortho, orthoCam: ortho.position.toArray(), orthoH: ortho.top, orthoZoom: ortho.zoom,
    plane: { key: P.key, yaw: P.yaw, tilt: P.tilt, pivot: P.pivot.toArray(), viewQ: P.viewQ.toArray() }, activeLayer: state.activeLayer,
  }).catch(() => {});
}, 800);

async function restore() {
  try {
    const text = await kv('readonly', 'doc');
    if (text) {
      const doc = deserialize(text);
      loadDoc(doc);
      if (doc.dropped) toast(`${doc.dropped} trazos dañados descartados`);
    }
    const v = await kv('readonly', 'view');
    if (v) {
      persp.position.fromArray(v.cam);
      controls.target.fromArray(v.target);
      controls.update();
      if (v.ortho) { setOrtho(true); ortho.position.fromArray(v.orthoCam); fitOrtho(v.orthoH); ortho.zoom = v.orthoZoom; ortho.updateProjectionMatrix(); controls.update(); }
      const P = v.plane;
      if (P && (P.key in BASES || P.key === 'view')) {
        Object.assign(state.plane, { key: P.key, yaw: +P.yaw || 0, tilt: +P.tilt || 0 });
        state.plane.pivot.fromArray(P.pivot);
        state.plane.viewQ.fromArray(P.viewQ);
      }
      if (layerById(v.activeLayer)) state.activeLayer = v.activeLayer;
    }
  } catch (e) { toast('No se pudo cargar el dibujo guardado: ' + e.message); }
  restored = true;
  updatePlane();
  renderLayers();
  requestRender();
}

layers.forEach((l) => groupFor(l.id));
setShape('line');
setTcMode('translate');
$('#fillGlow').classList.toggle('on', state.fillGlow);
updatePlane();
selectTool('pen');
restore();

if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
