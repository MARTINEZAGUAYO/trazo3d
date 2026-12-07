import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildTube, smooth, dist, lineBetween, CommandStack, serialize, deserialize } from './core.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const stage = $('#stage');
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));

// ---------- Escena ----------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
stage.appendChild(renderer.domElement);
const canvas = renderer.domElement;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000000);
const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.05, 500);
camera.position.set(4, 2.5, 7);

const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 1.5, 0);
controls.mouseButtons = { LEFT: null, MIDDLE: THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.ROTATE };
controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
controls.update();

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.75, 0.35, 1.0);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

const floorGrid = new THREE.GridHelper(60, 60, 0x1e1e26, 0x141419);
scene.add(floorGrid);
const workGrid = new THREE.GridHelper(20, 40, 0x6a6a80, 0x2c2c38);
workGrid.material.transparent = true;
workGrid.material.opacity = 0.55;
workGrid.material.depthWrite = false;
scene.add(workGrid);

const strokeGroup = new THREE.Group();
scene.add(strokeGroup);

const hoverDot = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 24), new THREE.MeshBasicMaterial({ color: 0xffb347, side: THREE.DoubleSide, depthTest: false }));
hoverDot.visible = false;
hoverDot.renderOrder = 10;
scene.add(hoverDot);

// ---------- Estado ----------
const state = {
  tool: 'pen', straight: false, bloom: true, fingerDraw: false, penSeen: false,
  size: { pen: 3, glow: 14 }, color: { pen: '#ffffff', glow: '#ffb347' },
  plane: 'front', depth: 0,
};
const PLANES = { front: [0, 0, 1], side: [1, 0, 0], floor: [0, 1, 0] };
const workPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
const strokes = new Map(); // id → {data, mesh}
const stack = new CommandStack();

// ---------- Render bajo demanda ----------
let needsRender = true;
const requestRender = () => { needsRender = true; };
controls.addEventListener('change', () => { placeGrid(); saveViewSoon(); requestRender(); });
function draw() { state.bloom ? composer.render() : renderer.render(scene, camera); }
renderer.setAnimationLoop(() => {
  if (live && live.dirty) refreshLive();
  if (!needsRender) return;
  needsRender = false;
  draw();
});
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
  requestRender();
});

// ---------- Plano de trabajo ----------
const Y = new THREE.Vector3(0, 1, 0);
function setPlane(key, depth = state.depth) {
  state.plane = key;
  state.depth = depth;
  workPlane.normal.set(...PLANES[key]);
  workPlane.constant = -depth; // n·p = depth
  workGrid.quaternion.setFromUnitVectors(Y, workPlane.normal);
  $$('#planes button').forEach((b) => b.classList.toggle('on', b.dataset.plane === key));
  const sl = $('#depth');
  if (depth < +sl.min) sl.min = Math.floor(depth);
  if (depth > +sl.max) sl.max = Math.ceil(depth);
  sl.value = depth;
  $('#depthOut').value = depth.toFixed(2);
  placeGrid();
  requestRender();
}
function placeGrid() {
  const n = workPlane.normal, t = controls.target;
  const p = t.clone().addScaledVector(n, state.depth - n.dot(t));
  const snap = (x) => Math.round(x * 2) / 2;
  p.set(snap(p.x), snap(p.y), snap(p.z)).addScaledVector(n, state.depth - n.dot(p));
  workGrid.position.copy(p);
}

// ---------- Trazos ----------
const matCache = new Map();
function material(kind, color) {
  const key = kind + color;
  if (!matCache.has(key)) {
    const c = new THREE.Color(color);
    if (kind === 'glow') c.multiplyScalar(2.6); // >1 → solo las luces superan el umbral del bloom
    matCache.set(key, new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }));
  }
  return matCache.get(key);
}
function geometry(d) {
  const { positions, indices } = buildTube(d.pts, d.r, d.n, d.kind === 'glow' ? 8 : 6);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  g.setIndex(new THREE.BufferAttribute(indices, 1));
  g.computeBoundingSphere();
  return g;
}
function addStroke(d) {
  const mesh = new THREE.Mesh(geometry(d), material(d.kind, d.color));
  mesh.userData.id = d.id;
  strokeGroup.add(mesh);
  strokes.set(d.id, { data: d, mesh });
}
function removeStroke(id) {
  const s = strokes.get(id);
  if (!s) return;
  strokeGroup.remove(s.mesh);
  s.mesh.geometry.dispose();
  strokes.delete(id);
}

// Comandos (toda mutación del documento pasa por aquí)
function run(cmd) { stack.run(cmd); changed(); }
const addCmd = (d) => ({ do: () => addStroke(d), undo: () => removeStroke(d.id) });
const removeCmd = (d) => ({ do: () => removeStroke(d.id), undo: () => addStroke(d) });
const replaceCmd = (before, after) => ({
  do: () => { before.forEach((d) => removeStroke(d.id)); after.forEach(addStroke); },
  undo: () => { after.forEach((d) => removeStroke(d.id)); before.forEach(addStroke); },
});
function changed() {
  $('#undo').disabled = !stack.canUndo;
  $('#redo').disabled = !stack.canRedo;
  saveDocSoon();
  requestRender();
}
const undo = () => { if (stack.undo()) changed(); };
const redo = () => { if (stack.redo()) changed(); };
const allData = () => [...strokes.values()].map((s) => s.data);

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
  if (Math.abs(ray.direction.dot(workPlane.normal)) < 0.08) { // plano casi de canto
    if (performance.now() - edgeWarned > 2500) { edgeWarned = performance.now(); toast('El plano está de canto: gira la vista o cambia de plano'); }
    return null;
  }
  const p = new THREE.Vector3();
  return ray.intersectPlane(workPlane, p) ? p : null;
}
function pickStroke(e) {
  const hit = castFrom(e).intersectObjects(strokeGroup.children, false)[0];
  return hit ? { id: hit.object.userData.id, point: hit.point } : null;
}
const worldPerPixel = (p) => (2 * camera.position.distanceTo(p) * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) / canvas.clientHeight;
const pressureOf = (e) => (e.pointerType === 'pen' ? 0.15 + 0.85 * Math.pow(Math.max(e.pressure, 0.05), 0.8) : 0.6);

function wantsDraw(e) {
  if (e.pointerType === 'pen') { state.penSeen = true; return true; }
  if (e.pointerType === 'mouse') return e.button === 0;
  return state.fingerDraw;
}

let live = null; // trazo en curso
let erasing = null;

// Captura en el contenedor: lo que dibuja nunca llega a OrbitControls (que escucha en el canvas).
stage.addEventListener('pointerdown', (e) => {
  $('#menu').hidden = true;
  if ((live || erasing) && e.pointerType === 'touch') { e.stopPropagation(); return; } // palma
  if (!wantsDraw(e)) return;
  e.stopPropagation();
  e.preventDefault();
  try { stage.setPointerCapture(e.pointerId); } catch { /* puntero ya liberado */ }
  hoverDot.visible = false;
  if (state.tool === 'erase') { erasing = e.pointerId; eraseAt(e); return; }
  if (state.tool === 'anchor') { anchorAt(e); return; }
  const p = planePoint(e);
  if (!p) return;
  const wpp = worldPerPixel(p);
  const kind = state.tool;
  const r0 = (state.size[kind] / 2) * wpp * pressureOf(e);
  live = {
    pointerId: e.pointerId, step: wpp * 1.5, last: [p.x, p.y, p.z], start: [p.x, p.y, p.z], end: [p.x, p.y, p.z], r0,
    data: { id: uid(), kind, color: state.color[kind], n: workPlane.normal.toArray(), pts: [[p.x, p.y, p.z]], r: [r0] },
    mesh: null, dirty: true,
  };
}, { capture: true });

stage.addEventListener('pointermove', (e) => {
  if (erasing === e.pointerId) { eraseAt(e); return; }
  if (live && e.pointerId === live.pointerId) {
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    for (const ev of evs.length ? evs : [e]) extend(ev);
    return;
  }
  if (e.pointerType !== 'touch' && !e.buttons && (state.tool === 'pen' || state.tool === 'glow')) hover(e);
});
const finish = (e, cancel) => {
  if (erasing === e.pointerId) erasing = null;
  if (!live || e.pointerId !== live.pointerId) return;
  const l = live;
  live = null;
  if (l.mesh) { strokeGroup.remove(l.mesh); l.mesh.geometry.dispose(); }
  if (!cancel) {
    if (!state.straight && dist(l.end, l.data.pts.at(-1)) > 1e-6) { l.data.pts.push(l.end); l.data.r.push(l.data.r.at(-1)); }
    run(addCmd(l.data));
  }
  requestRender();
};
stage.addEventListener('pointerup', (e) => finish(e, false));
stage.addEventListener('pointercancel', (e) => finish(e, true));
stage.addEventListener('pointerleave', () => { if (hoverDot.visible) { hoverDot.visible = false; requestRender(); } });

function extend(e) {
  const p = planePoint(e);
  if (!p) return;
  const raw = [p.x, p.y, p.z];
  const d = live.data;
  live.end = raw;
  if (state.straight) {
    d.pts = lineBetween(live.start, raw, live.step * 4);
    d.r = d.pts.map(() => live.r0);
  } else {
    live.last = smooth(live.last, raw, 0.45);
    if (dist(live.last, d.pts.at(-1)) < live.step) return;
    d.pts.push(live.last);
    d.r.push((state.size[d.kind] / 2) * worldPerPixel(p) * pressureOf(e));
  }
  live.dirty = true;
}
function refreshLive() {
  live.dirty = false;
  const g = geometry(live.data);
  if (live.mesh) { live.mesh.geometry.dispose(); live.mesh.geometry = g; }
  else { live.mesh = new THREE.Mesh(g, material(live.data.kind, live.data.color)); strokeGroup.add(live.mesh); }
  requestRender();
}
function eraseAt(e) {
  const hit = pickStroke(e);
  if (hit && strokes.has(hit.id)) run(removeCmd(strokes.get(hit.id).data));
}
function anchorAt(e) {
  const hit = pickStroke(e);
  if (!hit) { toast('Toca un trazo para anclar el plano'); return; }
  setPlane(state.plane, Math.round(workPlane.normal.dot(hit.point) * 100) / 100);
  toast('Plano anclado');
}
function hover(e) {
  const p = planePoint(e);
  if (!p) { hoverDot.visible = false; requestRender(); return; }
  hoverDot.visible = true;
  hoverDot.position.copy(p);
  hoverDot.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), workPlane.normal);
  hoverDot.scale.setScalar(Math.max((state.size[state.tool] / 2) * worldPerPixel(p), worldPerPixel(p) * 3));
  requestRender();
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
const tapEnd = (e) => {
  if (!taps.delete(e.pointerId) || taps.size) return;
  if (tapMoved || performance.now() - tapT0 > 300) return;
  if (tapMax === 2) undo(); else if (tapMax === 3) redo();
};
stage.addEventListener('pointerup', tapEnd);
stage.addEventListener('pointercancel', (e) => { taps.delete(e.pointerId); tapMoved = true; });

addEventListener('keydown', (e) => {
  if (!(e.ctrlKey || e.metaKey)) return;
  const k = e.key.toLowerCase();
  if (k === 'z' && !e.shiftKey) { e.preventDefault(); undo(); }
  else if (k === 'y' || (k === 'z' && e.shiftKey)) { e.preventDefault(); redo(); }
});

// ---------- Vistas ----------
function view(dir, plane) {
  const d = camera.position.distanceTo(controls.target);
  camera.position.copy(controls.target).addScaledVector(new THREE.Vector3(...dir).normalize(), d);
  controls.update();
  if (plane) setPlane(plane);
}
$('#viewFront').onclick = () => view([0, 0, 1], 'front');
$('#viewSide').onclick = () => view([1, 0, 0], 'side');
$('#viewTop').onclick = () => view([0, 1, 0.0001], 'floor');
$('#view3d').onclick = () => view([1, 0.6, 1.4]);

// ---------- UI ----------
function selectTool(t) {
  state.tool = t;
  $$('#tools [data-tool]').forEach((b) => b.classList.toggle('on', b.dataset.tool === t));
  if (state.size[t] !== undefined) { $('#size').value = state.size[t]; $('#color').value = state.color[t]; }
  hoverDot.visible = false;
  requestRender();
}
$$('#tools [data-tool]').forEach((b) => (b.onclick = () => selectTool(b.dataset.tool)));
$$('#planes button').forEach((b) => (b.onclick = () => setPlane(b.dataset.plane)));
$('#depth').oninput = (e) => setPlane(state.plane, +e.target.value);
$('#straight').onclick = (e) => { state.straight = !state.straight; e.currentTarget.classList.toggle('on', state.straight); };
$('#size').oninput = (e) => { if (state.size[state.tool] !== undefined) state.size[state.tool] = +e.target.value; };
$('#color').oninput = (e) => { if (state.color[state.tool] !== undefined) state.color[state.tool] = e.target.value; };
$('#undo').onclick = undo;
$('#redo').onclick = redo;
$('#menuBtn').onclick = () => { $('#menu').hidden = !$('#menu').hidden; };
$('#bloom').onchange = (e) => { state.bloom = e.target.checked; requestRender(); };
$('#grid').onchange = (e) => { workGrid.visible = floorGrid.visible = e.target.checked; requestRender(); };
$('#fingerDraw').onchange = (e) => { state.fingerDraw = e.target.checked; };
$('#clearAll').onclick = () => {
  const all = allData();
  if (all.length && confirm(`¿Borrar ${all.length} trazos? (se puede deshacer)`)) run(replaceCmd(all, []));
  $('#menu').hidden = true;
};

let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}

// ---------- Exportar / archivos ----------
function download(href, name) {
  const a = document.createElement('a');
  a.href = href; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
}
const stamp = () => new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
$('#exportPng').onclick = () => {
  const vis = [workGrid.visible, floorGrid.visible, hoverDot.visible];
  workGrid.visible = floorGrid.visible = hoverDot.visible = false;
  draw();
  const url = canvas.toDataURL('image/png'); // mismo tick que el render: el búfer sigue válido
  [workGrid.visible, floorGrid.visible, hoverDot.visible] = vis;
  requestRender();
  download(url, `trazo3d-${stamp()}.png`);
  $('#menu').hidden = true;
};
$('#saveFile').onclick = () => {
  const url = URL.createObjectURL(new Blob([serialize(allData())], { type: 'application/json' }));
  download(url, `trazo3d-${stamp()}.json`);
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  $('#menu').hidden = true;
};
$('#openFile').onclick = () => $('#fileIn').click();
$('#fileIn').onchange = async (e) => {
  const f = e.target.files[0];
  e.target.value = '';
  $('#menu').hidden = true;
  if (!f) return;
  try {
    const { strokes: loaded, dropped } = deserialize(await f.text());
    run(replaceCmd(allData(), loaded));
    toast(`${loaded.length} trazos cargados` + (dropped ? ` · ${dropped} inválidos descartados` : ''));
  } catch (err) { toast('No se pudo abrir: ' + err.message); }
};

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
const saveDocSoon = debounce(() => kv('readwrite', 'doc', serialize(allData())).catch((e) => toast('Error al guardar: ' + e.message)), 600);
const saveViewSoon = debounce(() => kv('readwrite', 'view', {
  cam: camera.position.toArray(), target: controls.target.toArray(), plane: state.plane, depth: state.depth,
}).catch(() => {}), 800);

async function restore() {
  try {
    const v = await kv('readonly', 'view');
    if (v) { camera.position.fromArray(v.cam); controls.target.fromArray(v.target); controls.update(); setPlane(v.plane in PLANES ? v.plane : 'front', +v.depth || 0); }
    const text = await kv('readonly', 'doc');
    if (text) {
      const { strokes: loaded, dropped } = deserialize(text);
      loaded.forEach(addStroke);
      if (dropped) toast(`${dropped} trazos dañados descartados`);
    }
  } catch (e) { toast('No se pudo cargar el dibujo guardado: ' + e.message); }
  requestRender();
}

setPlane('front', 0);
selectTool('pen');
restore();

if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
