import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  buildTube, dist, taper, planeBasis, rectPoints, ellipsePoints, transformStroke, mirrorAll, radialCopies, rotationAbout, nearest2D,
  resample, chaikin, recognize, circle2D, splitStroke, rulingPatch, sweepPatch, lathePatch, startEdge, primitivePatches, transformPatches, patchMesh,
  CommandStack, serialize, deserialize, defaultLayer, FILL_KINDS, IDENTITY, dot, refineTris, hsvToHex, hexToHsv, sanitizePresets, BRUSHES, strokeStyle, MATS, NO_PATTERN, PATTERNS, GLOW_KINDS, fitSun, pickAutoPlane, viewCubeFace, SHADE_PATTERNS, SHADE_MATERIALS,
} from './core.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

// ---------- Iconos ----------
const ICONS = {
  select: 'M5 3l14 8-6 2-2 6z', pen: 'M4 20l4-1 11-11-3-3L5 16z M14 7l3 3', ink: 'M12 3c3 4 5 7 5 10a5 5 0 0 1-10 0c0-3 2-6 5-10z',
  marker: 'M9 3h6v12H9z M9 15l1 6h4l1-6', glow: 'M12 8a4 4 0 1 0 0 8a4 4 0 0 0 0-8z M12 2v3 M12 19v3 M2 12h3 M19 12h3 M5 5l2 2 M17 17l2 2 M19 5l-2 2 M7 17l-2 2',
  shape: 'M3 4h9v9H3z M16.5 17.5m-4.5 0a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0-9 0', fill: 'M4 4h16v16H4z M4 12l8-8 M4 20L20 4 M12 20l8-8',
  erase: 'M16 3l5 5-11 11H5l-2-2z M9 21h12 M10 9l5 5', anchor: 'M12 6v15 M5 13a7 7 0 0 0 14 0 M9 9h6 M12 3a1.5 1.5 0 1 0 0 3a1.5 1.5 0 0 0 0-3z',
  guide: 'M3 18c4-9 14-9 18 0 M3 18l3-12 M21 18l-3-12 M6 6c3-2 9-2 12 0 M12 4v12', ruler: 'M3 17L17 3l4 4L7 21z M7 13l2 2 M10 10l2 2 M13 7l2 2',
  sym: 'M12 2v20 M9 6L3 18h6z M15 6l6 12h-6z', undo: 'M9 14L4 9l5-5 M4 9h11a5 5 0 0 1 0 10h-3', redo: 'M15 14l5-5-5-5 M20 9H9a5 5 0 0 0 0 10h3',
  layers: 'M12 3l9 5-9 5-9-5z M3 13l9 5 9-5', menu: 'M4 6h16 M4 12h16 M4 18h16', plane: 'M3 17l6-11h12l-6 11z M9 14h6',
  move: 'M12 3v18 M3 12h18 M9 6l3-3 3 3 M9 18l3 3 3-3 M6 9l-3 3 3 3 M18 9l3 3-3 3', rotate: 'M20 12a8 8 0 1 1-3-6.3 M20 4v5h-5',
  scale: 'M4 14h6v6H4z M13 4h7v7 M20 4l-9 9', dup: 'M8 8h12v12H8z M4 16V4h12', trash: 'M4 7h16 M9 7V4h6v3 M6 7l1 13h10l1-13',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z M12 9a3 3 0 1 0 0 6a3 3 0 0 0 0-6z', lock: 'M6 11h12v10H6z M8 11V7a4 4 0 0 1 8 0v4',
  cube: 'M12 3l8 4.5v9L12 21l-8-4.5v-9z M12 12l8-4.5 M12 12v9 M12 12L4 7.5', vfront: 'M5 5h14v14H5z', vside: 'M8 4l8 3v14l-8-3z',
  vtop: 'M3 9l9-5 9 5-9 5z', ortho: 'M4 4h16v16H4z M4 12h16 M12 4v16', x: 'M6 6l12 12 M18 6L6 18', plus: 'M12 5v14 M5 12h14',
  line: 'M4 20L20 4', rect: 'M4 6h16v12H4z', ellipse: 'M3 12a9 6 0 1 0 18 0a9 6 0 1 0-18 0', edit: 'M4 20l4-1 11-11-3-3L5 16z',
  magnet: 'M6 3v8a6 6 0 0 0 12 0V3 M6 7h4 M14 7h4', drop: 'M14 4l6 6-2 2-6-6z M12 8l-8 8v4h4l8-8',
  pressure: 'M3 18c3 0 4-2 6-6s3-6 5-6 3 3 4 6 2 6 3 6 M3 21h18', inject: 'M18 3l3 3 M16 5l3 3 M17.5 6.5l-9 9 M7 13l4 4 M8.5 15.5L4 20',
  presets: 'M5 4h14v16l-7-4-7 4z',
  oil: 'M4 20c3 0 5-1 5-4l9-9-3-3-9 9c-3 0-2 4-2 7z M14 4l6 6', water: 'M12 3c3 4 5 7 5 10a5 5 0 0 1-10 0c0-3 2-6 5-10z M9.5 14a2.5 2.5 0 0 0 2.5 2.5',
  bulb: 'M9 18h6 M10 21h4 M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z',
  full: 'M4 9V4h5 M20 9V4h-5 M4 15v5h5 M20 15v5h-5', palette: 'M12 3a9 9 0 1 0 0 18c1.5 0 2-1 1.5-2s0-2 1.5-2H18a3 3 0 0 0 3-3c0-6-4-11-9-11z M7.5 11.5h.01 M10 7.5h.01 M15 7.5h.01',
};
const icon = (k) => `<svg viewBox="0 0 24 24"><path d="${ICONS[k]}"/></svg>`;
$$('[data-icon]').forEach((el) => el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon)));

// ---------- Escena ----------
const stage = $('#stage');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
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
floorGrid.material.vertexColors = false;
scene.add(floorGrid);
const workGrid = new THREE.GridHelper(12, 48, 0x6a6a80, 0x22222b);
Object.assign(workGrid.material, { transparent: true, opacity: 0.55, depthWrite: false, vertexColors: false });
scene.add(workGrid);
// Hoja de dibujo visible: relleno tenue, borde, línea donde toca el suelo y asa para moverla
const SHEET = 12;
const sheet = new THREE.Group();
const sheetFill = new THREE.Mesh(new THREE.PlaneGeometry(SHEET, SHEET), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.06, side: THREE.DoubleSide, depthWrite: false }));
const sheetEdge = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => new THREE.Vector3((x * SHEET) / 2, (y * SHEET) / 2, 0))),
  new THREE.LineBasicMaterial({ transparent: true, opacity: 0.75 }));
sheet.add(sheetFill, sheetEdge);
scene.add(sheet);
const groundLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ transparent: true, opacity: 0.9 }));
scene.add(groundLine);
const handleMat = new THREE.MeshBasicMaterial({ depthTest: false, transparent: true });
const planeHandle = new THREE.Group();
{
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.6, 10), handleMat);
  shaft.rotation.x = Math.PI / 2;
  const tipA = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.45, 14), handleMat);
  tipA.rotation.x = Math.PI / 2; tipA.position.z = 0.95;
  const tipB = tipA.clone(); tipB.rotation.x = -Math.PI / 2; tipB.position.z = -0.95;
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), handleMat);
  planeHandle.add(shaft, tipA, tipB, knob);
  planeHandle.traverse((o) => { o.renderOrder = 12; });
}
scene.add(planeHandle);
// Asa de giro: flecha circular en el plano de la hoja (↔ gira, ↕ inclina; tocar = quitar giro)
const rotHandle = new THREE.Group();
{
  const arc = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.07, 8, 40, Math.PI * 1.5), handleMat);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.45, 14), handleMat);
  tip.position.set(0, -0.75, 0); tip.rotation.z = Math.PI / 2;
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), handleMat);
  rotHandle.add(arc, tip, knob);
  rotHandle.traverse((o) => { o.renderOrder = 12; });
}
scene.add(rotHandle);

// Planos espejo (X rojo, Y verde, Z azul), por el origen
const MIRROR_AXES = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
const mirrorVis = {};
for (const [k, color] of [['x', 0xff5050], ['y', 0x50ff78], ['z', 0x50a0ff]]) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.06, side: THREE.DoubleSide, depthWrite: false }));
  m.lookAt(...MIRROR_AXES[k]);
  m.visible = false;
  scene.add(m);
  mirrorVis[k] = m;
}
// Mandala: eje (línea) y radios de los sectores
const radialVis = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xff8a3d, transparent: true, opacity: 0.55, depthWrite: false }));
radialVis.visible = false;
scene.add(radialVis);

// Luces: solo afectan al material «sombreado»
const hemi = new THREE.HemisphereLight(0xffffff, 0x8a8a96, 1.6);
scene.add(hemi);
// Bombilla de lámpara: luz puntual con sombras (los calados proyectan su dibujo) + esfera que brilla (bloom)
const LAMP_TEMPS = { warm: 0xffb066, neutral: 0xffe2c0, cold: 0xdce8ff };
const bulbLight = new THREE.PointLight(0xffb066, 0, 0, 2);
bulbLight.castShadow = true;
bulbLight.shadow.mapSize.set(1024, 1024);
bulbLight.shadow.bias = -0.002;
const bulbMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial());
const bulb = new THREE.Group();
bulb.add(bulbLight, bulbMesh);
bulb.visible = false;
scene.add(bulb);
const nightFloor = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshLambertMaterial({ color: 0x8a8a92 }));
nightFloor.rotation.x = -Math.PI / 2;
nightFloor.position.y = -0.002;
nightFloor.receiveShadow = true;
nightFloor.visible = false;
scene.add(nightFloor);
const sun = new THREE.DirectionalLight(0xffffff, 1.8);
sun.position.set(3, 6, 4);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
scene.add(sun, sun.target);
// Suelo que solo muestra sombras (y = 0)
const shadowFloor = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.ShadowMaterial({ opacity: 0.22, depthWrite: false }));
shadowFloor.rotation.x = -Math.PI / 2;
shadowFloor.receiveShadow = true;
shadowFloor.renderOrder = -1;
scene.add(shadowFloor);
/** Sombras como en Feather: solo los trazos «sombreados» proyectan y reciben. El sol encuadra lo dibujado. */
let shadowDirty = true;
function fitShadows() {
  shadowDirty = false;
  const box = new THREE.Box3();
  for (const { data, mesh } of strokes.values()) if (data.mt === 'shaded' && mesh.visible) box.expandByObject(mesh);
  const f = box.isEmpty() ? fitSun([-1, 0, -1], [1, 1, 1], state.sun.az, state.sun.el) : fitSun(box.min.toArray(), box.max.toArray(), state.sun.az, state.sun.el);
  sun.position.fromArray(f.pos);
  sun.target.position.fromArray(f.target);
  sun.target.updateMatrixWorld();
  const c = sun.shadow.camera;
  Object.assign(c, { left: -f.half, right: f.half, top: f.half, bottom: -f.half, near: f.near, far: f.far });
  c.updateProjectionMatrix();
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = f.half * 0.004;
  renderer.shadowMap.enabled = state.shadows || state.lamp.on;
  sun.castShadow = state.shadows;
  shadowFloor.visible = state.shadows && !(state.lamp.on && state.lamp.night);
}

const strokeRoot = new THREE.Group();
scene.add(strokeRoot);
const guideRoot = new THREE.Group();
scene.add(guideRoot);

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
const DRAW_TOOLS = new Set(['pen', 'ink', 'marker', 'oil', 'water', 'glow', 'shape', 'fill']);
const state = {
  tool: 'pen', shape: 'line', shapeFill: false, snapGrid: false, snapPts: true,
  bloom: true, fingerDraw: false, ortho: false, assist: false, eraseMode: 'partial', selMode: 'add', tcSnap: false,
  guideMode: 'draw', segs: 12, activeGuide: 'plane', stab: 0.4, eyedrop: false, inject: false, brush: 'pen', pressure: true, light: true,
  mirror: { on: false, x: true, y: false, z: false, n: 1, rax: 'y', c: [0, 0, 0] },
  size: { pen: 3, ink: 4, marker: 6, oil: 12, water: 14, glow: 14, shape: 3, erase: 14 },
  color: { pen: '#1d1d1f', ink: '#1d1d1f', marker: '#1d1d1f', oil: '#c0392b', water: '#3d7fd9', glow: '#ffb347', shape: '#1d1d1f', fill: '#ffb347' },
  opacity: { pen: 1, ink: 1, marker: 1, oil: 1, water: 0.8, glow: 1, shape: 1, fill: 1 },
  mat: { pen: 'flat', ink: 'flat', marker: 'flat', oil: 'flat', water: 'flat', glow: 'glow', shape: 'flat', fill: 'flat' },
  pat: { pen: { ...NO_PATTERN }, ink: { ...NO_PATTERN }, marker: { ...NO_PATTERN }, oil: { ...NO_PATTERN }, water: { ...NO_PATTERN }, glow: { ...NO_PATTERN }, shape: { ...NO_PATTERN }, fill: { ...NO_PATTERN } },
  plane: { key: 'front', yaw: 0, tilt: 0, pivot: new THREE.Vector3(), viewQ: new THREE.Quaternion(), auto: true },
  activeLayer: 'l1',
  shadows: true, sun: { az: 35, el: 55 },
  lamp: { on: false, pos: null, r: 1, dy: 0, k: 1, temp: 'warm', night: true },
};
let layers = [defaultLayer()];
let guides = [];
const layerGroups = new Map();
const guideObjs = new Map(); // id → {holder, mesh, lines, edge}
const strokes = new Map(); // id → {data, mesh}
const selected = new Set();
const stack = new CommandStack();
let live = null, erasing = null, selGesture = null, rec = null, tween = null;
const frame = { u: new THREE.Vector3(1, 0, 0), v: new THREE.Vector3(0, 1, 0), n: new THREE.Vector3(0, 0, 1), q: new THREE.Quaternion() };
const workPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);

// ---------- Tema claro / oscuro ----------
const THEMES = {
  light: { bg: 0xf3f3f1, floor: 0xdcdcd8, work: 0xa8acb8, ink: '#1d1d1f', meta: '#f3f3f1' },
  dark: { bg: 0x000000, floor: 0x1a1a22, work: 0x55556a, ink: '#ffffff', meta: '#000000' },
};
function applyTheme(light) {
  const T = THEMES[light ? 'light' : 'dark'], other = THEMES[light ? 'dark' : 'light'];
  state.light = light;
  document.body.classList.toggle('light', light);
  $('#dark').checked = !light;
  document.querySelector('meta[name=theme-color]').content = T.meta;
  scene.background.setHex(T.bg);
  for (const m of matCache.values()) if (m.userData.cutout) m.color.copy(scene.background);
  floorGrid.material.color.setHex(T.floor); tintPlane();
  floorGrid.material.needsUpdate = workGrid.material.needsUpdate = true;
  for (const k in state.color) if (state.color[k] === other.ink) state.color[k] = T.ink; // tinta por defecto visible sobre el fondo
  updateSwatch();
  syncLamp();
  requestRender();
}

// ---------- Render bajo demanda ----------
let needsRender = true;
const requestRender = () => { needsRender = true; };
let snapCache = null;
controls.addEventListener('change', () => { snapCache = null; autoPlane(); placeGrid(); updateCube(); saveViewSoon(); requestRender(); });
tc.addEventListener('change', requestRender);
function draw() { state.bloom ? composer.render() : renderer.render(scene, camera); }
renderer.setAnimationLoop((t) => {
  if (rec) stepRecording(t);
  if (tween) stepTween(t);
  if (live && live.dirty) refreshLive();
  if (!needsRender) return;
  needsRender = false;
  if (shadowDirty) fitShadows();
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

// ---------- Cámara ----------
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
/** Mitad de la altura visible en el punto de mira. */
const halfHeight = () => (state.ortho ? ortho.top / ortho.zoom : camera.position.distanceTo(controls.target) * halfFov());
const worldPerPixel = (p) => (state.ortho
  ? (ortho.top - ortho.bottom) / ortho.zoom / canvas.clientHeight
  : (2 * camera.position.distanceTo(p) * halfFov()) / canvas.clientHeight);
function setFov(fov) { // zoom de dolly: conserva el encuadre en el punto de mira
  const h = halfHeight();
  persp.fov = clamp(fov, 12, 100);
  persp.updateProjectionMatrix();
  const dir = persp.position.clone().sub(controls.target).normalize();
  persp.position.copy(controls.target).addScaledVector(dir, h / halfFov());
  controls.update();
}
function stepTween(t) {
  if (tween.t0 === null) tween.t0 = t;
  const k = Math.min(1, (t - tween.t0) / 250), e = k * (2 - k);
  controls.target.lerpVectors(tween.from, tween.to, e);
  controls.update();
  if (k >= 1) tween = null;
}

// ---------- Plano de trabajo ----------
const BASES = { front: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], side: [[0, 0, -1], [0, 1, 0], [1, 0, 0]], floor: [[1, 0, 0], [0, 0, -1], [0, 1, 0]] };
const AX = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) };
const GRID_Q = new THREE.Quaternion().setFromAxisAngle(AX.x, Math.PI / 2);
const STEP = 0.25;
const PLANE_COL = { front: 0x3d8bff, side: 0xff5a5a, floor: 0x2fb36b, view: 0x9b6bff };
const PLANE_NAME = { front: 'Frente', side: 'Lado', floor: 'Suelo', view: 'Vista' };
const planeColor = () => (state.plane.yaw || state.plane.tilt ? PLANE_COL.view : PLANE_COL[state.plane.key]);
function tintPlane() {
  const c = planeColor();
  for (const m of [workGrid.material, sheetFill.material, sheetEdge.material, groundLine.material, handleMat]) m.color.setHex(c);
  const chip = $('#planeChip');
  if (chip) {
    const P = state.plane;
    chip.querySelector('.dot').style.background = '#' + c.toString(16).padStart(6, '0');
    chip.querySelector('.txt').textContent = state.activeGuide === 'plane'
      ? `Hoja: ${PLANE_NAME[P.yaw || P.tilt ? 'view' : P.key]}${P.auto ? ' · auto' : ''} · prof. ${frame.n.dot(P.pivot).toFixed(2)}`
      : `Guía: ${guideById(state.activeGuide)?.name || ''}`;
  }
}
/** Plano automático: al girar la vista se usa la hoja que más mira hacia ti (con histéresis). */
function autoPlane() {
  const P = state.plane;
  if (!P.auto || state.activeGuide !== 'plane' || live) return;
  const cur = P.yaw || P.tilt || P.key === 'view' ? null : P.key;
  const k = pickAutoPlane(camera.position.clone().sub(controls.target).toArray(), cur);
  if (k !== cur) { Object.assign(P, { key: k, yaw: 0, tilt: 0 }); updatePlane(); }
}
function setAutoPlane(on) {
  state.plane.auto = on;
  if (on) { usePlane(); autoPlane(); }
  updatePlane();
  toast(on ? 'Hoja automática: cambia sola al girar la vista' : 'Hoja fija');
}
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
  $$('#planes [data-plane]').forEach((b) => b.classList.toggle('on', b.dataset.plane === 'auto' ? P.auto : state.activeGuide === 'plane' && !P.auto && b.dataset.plane === P.key));
  sheet.quaternion.copy(frame.q);
  tintPlane();
  placeGrid();
  updateHelpers();
  saveViewSoon();
}
let planeDrag = null;
function screenOf(p) {
  const r = canvas.getBoundingClientRect(), v = p.clone().project(camera);
  return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height };
}
stage.addEventListener('pointerdown', (e) => {
  if (!planeHandle.visible || state.activeGuide !== 'plane' || live) return;
  camera.updateMatrixWorld();
  const s = screenOf(planeHandle.position);
  if (Math.hypot(e.clientX - s.x, e.clientY - s.y) > 34) return;
  e.stopImmediatePropagation(); e.preventDefault();
  planeDrag = { id: e.pointerId, x: e.clientX, y: e.clientY, p0: planeHandle.position.clone(), depth0: frame.n.dot(state.plane.pivot) };
  try { stage.setPointerCapture(e.pointerId); } catch { /* sin captura */ }
}, { capture: true });
stage.addEventListener('pointermove', (e) => {
  if (!planeDrag || e.pointerId !== planeDrag.id) return;
  e.stopImmediatePropagation();
  const a = screenOf(planeDrag.p0), b = screenOf(planeDrag.p0.clone().add(frame.n));
  const sx = b.x - a.x, sy = b.y - a.y, L2 = sx * sx + sy * sy, dx = e.clientX - planeDrag.x, dy = e.clientY - planeDrag.y;
  let dd;
  if (L2 > 25 * 25) dd = (dx * sx + dy * sy) / L2; // la flecha se ve de lado: seguirla
  else { // la hoja te mira de frente: arriba = más lejos
    const away = planeDrag.p0.clone().sub(camera.position).normalize();
    dd = -dy * worldPerPixel(planeDrag.p0) * Math.sign(frame.n.dot(away) || 1) * 2;
  }
  const depth = Math.round((planeDrag.depth0 + dd) / 0.05) * 0.05;
  state.plane.pivot.addScaledVector(frame.n, depth - frame.n.dot(state.plane.pivot));
  updatePlane();
}, { capture: true });
const endPlaneDrag = (e) => { if (planeDrag && e.pointerId === planeDrag.id) { e.stopImmediatePropagation(); planeDrag = null; toast(`Profundidad ${frame.n.dot(state.plane.pivot).toFixed(2)}`); } };
stage.addEventListener('pointerup', endPlaneDrag, { capture: true });
let rotDrag = null;
const wrap180 = (a) => ((((a + 180) % 360) + 360) % 360) - 180;
stage.addEventListener('pointerdown', (e) => {
  if (!rotHandle.visible || state.activeGuide !== 'plane' || live) return;
  camera.updateMatrixWorld();
  const s = screenOf(rotHandle.position);
  if (Math.hypot(e.clientX - s.x, e.clientY - s.y) > 34) return;
  e.stopImmediatePropagation(); e.preventDefault();
  rotDrag = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw0: state.plane.yaw, tilt0: state.plane.tilt, axis: null };
  try { stage.setPointerCapture(e.pointerId); } catch { /* sin captura */ }
}, { capture: true });
stage.addEventListener('pointermove', (e) => {
  if (!rotDrag || e.pointerId !== rotDrag.id) return;
  e.stopImmediatePropagation();
  const dx = e.clientX - rotDrag.x, dy = e.clientY - rotDrag.y;
  if (!rotDrag.axis) { if (Math.hypot(dx, dy) < 8) return; rotDrag.axis = Math.abs(dx) >= Math.abs(dy) ? 'yaw' : 'tilt'; }
  const P = state.plane;
  if (rotDrag.axis === 'yaw') P.yaw = wrap180(Math.round((rotDrag.yaw0 + dx * 0.5) / 5) * 5);
  else P.tilt = clamp(Math.round((rotDrag.tilt0 - dy * 0.5) / 5) * 5, -90, 90);
  P.auto = false;
  updatePlane();
  toast(`Giro ${P.yaw}° · Inclinación ${P.tilt}°`);
}, { capture: true });
const endRotDrag = (e) => {
  if (!rotDrag || e.pointerId !== rotDrag.id) return;
  e.stopImmediatePropagation();
  if (!rotDrag.axis && e.type === 'pointerup') { Object.assign(state.plane, { yaw: 0, tilt: 0 }); updatePlane(); toast('Giro quitado'); }
  rotDrag = null;
};
stage.addEventListener('pointerup', endRotDrag, { capture: true });
stage.addEventListener('pointercancel', endRotDrag, { capture: true });
stage.addEventListener('pointercancel', endPlaneDrag, { capture: true });
function inPlane(p) {
  const rel = p.clone().sub(state.plane.pivot);
  return [rel.dot(frame.u), rel.dot(frame.v)];
}
function fromPlane(du, dv) { return state.plane.pivot.clone().addScaledVector(frame.u, du).addScaledVector(frame.v, dv); }
function placeGrid() {
  const t = controls.target.clone();
  const p = t.addScaledVector(frame.n, -workPlane.distanceToPoint(t));
  const [du, dv] = inPlane(p);
  workGrid.position.copy(fromPlane(Math.round(du / STEP) * STEP, Math.round(dv / STEP) * STEP));
  sheet.position.copy(workGrid.position);
  // línea de contacto con el suelo (y = 0) dentro de la hoja
  const c = sheet.position, h = SHEET / 2, pts = [];
  for (const [a, b, swap] of [[frame.u, frame.v, false], [frame.v, frame.u, true]]) {
    if (Math.abs(b.y) < 1e-3) continue;
    for (const s of [-h, h]) { const t = (-c.y - a.y * s) / b.y; if (Math.abs(t) <= h + 1e-6) pts.push(c.clone().addScaledVector(swap ? frame.v : frame.u, s).addScaledVector(swap ? frame.u : frame.v, t)); }
  }
  groundLine.visible = pts.length >= 2 && Math.abs(frame.n.y) < 0.99 && workGrid.visible;
  if (groundLine.visible) { groundLine.geometry.setFromPoints(pts.slice(0, 2)); groundLine.geometry.computeBoundingSphere(); }
  // asa: abajo a la izquierda del centro, tamaño constante en pantalla
  const wpp0 = worldPerPixel(c);
  planeHandle.position.copy(c).addScaledVector(frame.u, -150 * wpp0).addScaledVector(frame.v, -110 * wpp0);
  planeHandle.quaternion.copy(frame.q);
  planeHandle.scale.setScalar(26 * worldPerPixel(planeHandle.position));
  rotHandle.position.copy(c).addScaledVector(frame.u, 150 * wpp0).addScaledVector(frame.v, -110 * wpp0);
  rotHandle.quaternion.copy(frame.q);
  rotHandle.scale.setScalar(26 * worldPerPixel(rotHandle.position));
}
const snapToGrid = (p) => { const [du, dv] = inPlane(p); return fromPlane(Math.round(du / STEP) * STEP, Math.round(dv / STEP) * STEP); };
function usePlane(key) {
  state.activeGuide = 'plane';
  if (key) state.plane.key = key;
  updatePlane();
  renderGuides();
  updateGizmo();
}
/** Visibilidad de ayudas según rejilla, guía activa y espejo. */
function updateHelpers() {
  const show = $('#grid').checked;
  floorGrid.visible = show && !(state.lamp.on && state.lamp.pos && state.lamp.night);
  workGrid.visible = sheet.visible = planeHandle.visible = rotHandle.visible = show && state.activeGuide === 'plane';
  groundLine.visible = groundLine.visible && workGrid.visible;
  tintPlane();
  for (const k of 'xyz') { mirrorVis[k].visible = show && state.mirror.on && state.mirror[k]; mirrorVis[k].position.fromArray(state.mirror.c); }
  radialVis.visible = show && radialN() > 1;
  for (const g of guides) styleGuide(g);
  requestRender();
}

// ---------- Guías 3D ----------
const guideById = (id) => guides.find((g) => g.id === id);
const activeGuideObj = () => (state.activeGuide === 'plane' ? null : guideObjs.get(state.activeGuide));
function buildGuideObj(g) {
  const { positions, indices, lines } = patchMesh(g.patches);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.computeBoundingSphere();
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x7f95ff, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
  const lgeo = new THREE.BufferGeometry();
  lgeo.setAttribute('position', geo.getAttribute('position'));
  lgeo.setIndex(new THREE.BufferAttribute(lines, 1));
  const lineObj = new THREE.LineSegments(lgeo, new THREE.LineBasicMaterial({ color: 0x9fb4ff, transparent: true, depthWrite: false }));
  const holder = new THREE.Group();
  holder.add(mesh, lineObj);
  let shade = null;
  if (g.sh) {
    const sg = geo.clone();
    sg.setAttribute('uv', new THREE.BufferAttribute(patchMesh(g.patches).uvs, 2));
    sg.computeVertexNormals();
    let tex = shadeTexture(g.sh.p);
    if (tex) { tex = tex.clone(); tex.needsUpdate = true; tex.repeat.set(...shadeRepeat(g.patches[0], g.sh.d)); }
    let map = g.sh.m && shadeMap(g.sh.m);
    if (map) { map = map.clone(); map.needsUpdate = true; map.repeat.set(...shadeRepeat(g.patches[0], 6)); }
    const mat = new THREE.MeshLambertMaterial({ color: g.sh.c, side: THREE.DoubleSide, map, alphaMap: tex, alphaTest: tex ? 0.5 : 0, transparent: g.sh.o < 1, opacity: g.sh.o, depthWrite: g.sh.o >= 1 });
    shade = new THREE.Mesh(sg, mat);
    shade.userData.gid = g.id;
    shade.castShadow = shade.receiveShadow = true;
    holder.add(shade);
  }
  let edge = null;
  if (g.patches.length === 1) {
    edge = new THREE.Line(new THREE.BufferGeometry().setFromPoints(startEdge(g.patches[0]).map((p) => new THREE.Vector3(...p))), new THREE.LineBasicMaterial({ color: 0xff9a2e }));
    holder.add(edge);
  }
  new THREE.Matrix4().fromArray(g.m).decompose(holder.position, holder.quaternion, holder.scale);
  holder.updateMatrixWorld(true);
  return { holder, mesh, lines: lineObj, edge, shade };
}
function styleGuide(g) {
  const o = guideObjs.get(g.id);
  if (!o) return;
  const active = state.activeGuide === g.id;
  const show = $('#grid').checked;
  o.holder.visible = g.visible;
  o.mesh.material.opacity = g.sh || !show ? 0 : g.opacity * (active ? 1 : 0.35); // invisible pero se puede dibujar encima
  o.lines.visible = show;
  o.lines.material.opacity = Math.min(1, (g.opacity * 1.6 + 0.12) * (active ? 1 : 0.3)) * (g.sh ? 0.5 : 1);
  if (o.edge) o.edge.visible = show && active;
}
function addGuideObj(g) {
  const o = buildGuideObj(g);
  guideObjs.set(g.id, o);
  guideRoot.add(o.holder);
  styleGuide(g);
}
function removeGuideObj(id) {
  const o = guideObjs.get(id);
  if (!o) return;
  if (tc.object === o.holder) tc.detach();
  guideRoot.remove(o.holder);
  o.mesh.geometry.dispose();
  o.lines.geometry.dispose();
  o.edge?.geometry.dispose();
  if (o.shade) { o.shade.geometry.dispose(); o.shade.material.alphaMap?.dispose(); o.shade.material.map?.dispose(); o.shade.material.dispose(); }
  guideObjs.delete(id);
}
const guidePatchesWorld = (g) => transformPatches(g.patches, g.m);
// Comandos de guía (la guía activa sigue al documento)
const addGuideCmd = (g) => {
  let prevActive;
  return {
    do: () => { guides.push(g); addGuideObj(g); prevActive = state.activeGuide; state.activeGuide = g.id; },
    undo: () => { guides = guides.filter((x) => x !== g); removeGuideObj(g.id); state.activeGuide = guideById(prevActive) ? prevActive : 'plane'; },
  };
};
const removeGuideCmd = (g) => {
  const i = guides.indexOf(g);
  return {
    do: () => { guides = guides.filter((x) => x !== g); removeGuideObj(g.id); if (state.activeGuide === g.id) state.activeGuide = 'plane'; },
    undo: () => { guides.splice(i, 0, g); addGuideObj(g); state.activeGuide = g.id; },
  };
};
const updateGuideCmd = (g, before, after) => ({ // before/after: {patches, m, prim, segs}
  do: () => { Object.assign(g, after); removeGuideObj(g.id); addGuideObj(g); },
  undo: () => { Object.assign(g, before); removeGuideObj(g.id); addGuideObj(g); },
});
const guideShape = (g) => ({ patches: g.patches, m: g.m, prim: g.prim, segs: g.segs });
function nextGuideName(base) { let k = 1; while (guides.some((g) => g.name === `${base} ${k}`)) k++; return `${base} ${k}`; }
function createPrimitive(prim) {
  const s = halfHeight() * 0.3;
  const m = new THREE.Matrix4().compose(controls.target.clone(), new THREE.Quaternion(), new THREE.Vector3(s, s, s)).elements.slice();
  const g = { id: uid(), name: nextGuideName({ cube: 'Cubo', pyramid: 'Pirámide', sphere: 'Esfera', tube: 'Tubo' }[prim]), prim, segs: state.segs,
    patches: primitivePatches(prim, state.segs), m, opacity: 0.14, visible: true };
  run(addGuideCmd(g));
  toast(`${g.name}: dibuja sobre ella o usa Mover para ajustarla`);
}
/** Plano perpendicular a la vista que pasa por p. */
const viewPlaneThrough = (p) => new THREE.Plane().setFromNormalAndCoplanarPoint(camera.getWorldDirection(new THREE.Vector3()).negate(), p);
function finishGuideDraw(l) {
  const scr = smoothScreen(l.scr, 12, 8, 64);
  if (!scr) return;
  const plane = viewPlaneThrough(controls.target), L = halfHeight();
  const A = [], B = [];
  for (const [x, y] of scr) {
    const ray = castXY(x, y).ray;
    const p = ray.intersectPlane(plane, new THREE.Vector3());
    if (!p) continue;
    A.push(p.clone().addScaledVector(ray.direction, -L).toArray());
    B.push(p.clone().addScaledVector(ray.direction, L).toArray());
  }
  if (A.length < 2) return;
  run(addGuideCmd({ id: uid(), name: nextGuideName('Guía'), patches: [rulingPatch(A, B, 9)], m: IDENTITY.slice(), opacity: 0.14, visible: true }));
  toast('Guía creada: gira la vista y dibuja sobre ella');
}
/** Torno: eje vertical (Y) por el centro de la vista; el perfil se dibuja en el plano vertical que mira a la cámara. */
function lathePlane() {
  const d = camera.getWorldDirection(new THREE.Vector3());
  if (Math.abs(d.y) > 0.95) return null;
  d.y = 0;
  return new THREE.Plane().setFromNormalAndCoplanarPoint(d.normalize().negate(), controls.target);
}
function finishGuideLathe(l) {
  const scr = smoothScreen(l.scr, 10, 8, 64);
  if (!scr) return;
  const plane = lathePlane();
  if (!plane) return;
  const prof = [];
  for (const [x, y] of scr) { const p = castXY(x, y).ray.intersectPlane(plane, new THREE.Vector3()); if (p) prof.push(p.toArray()); }
  let patch;
  try { patch = lathePatch(prof, controls.target.toArray(), [0, 1, 0], 32); } catch { toast('Dibuja el perfil a un lado del eje'); return; }
  run(addGuideCmd({ id: uid(), name: nextGuideName('Torno'), patches: [patch], m: IDENTITY.slice(), opacity: 0.14, visible: true }));
  toast('Torno creado: dibuja sobre la pieza');
}
function finishGuideBend(l) {
  const g = guideById(state.activeGuide);
  const scr = smoothScreen(l.scr, 12, 6, 48);
  if (!g || !scr) return;
  const edge = startEdge(guidePatchesWorld(g)[0]);
  const plane = viewPlaneThrough(new THREE.Vector3(...edge[Math.floor(edge.length / 2)]));
  const path = [];
  for (const [x, y] of scr) { const p = castXY(x, y).ray.intersectPlane(plane, new THREE.Vector3()); if (p) path.push(p.toArray()); }
  if (path.length < 2) return;
  run(updateGuideCmd(g, guideShape(g), { patches: [sweepPatch(edge, path)], m: IDENTITY.slice(), prim: undefined, segs: undefined }));
}
/** Remuestrea y suaviza un trazo en pantalla; null si es demasiado corto. */
function smoothScreen(scr, spacing, nMin, nMax) {
  let L = 0;
  for (let i = 1; i < scr.length; i++) L += Math.hypot(scr[i][0] - scr[i - 1][0], scr[i][1] - scr[i - 1][1]);
  if (L < 12) return null;
  return resample(chaikin(resample(scr, clamp(Math.round(L / 6), 4, 300)), 2), clamp(Math.round(L / spacing), nMin, nMax));
}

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
/** Material por trazo: sin sombra (básico), sombreado (Lambert), luz (HDR → bloom), recorte (color del fondo). */
function material(d) {
  const { kind, color, mt, pt, gr, pb } = d, o = d.o ?? 1;
  const key = [kind, color, o, mt || '', pt ? `${pt.t},${pt.k},${pt.a},${pt.c}` : '', gr ? 'gr' : '', pb || ''].join('|');
  if (!matCache.has(key)) {
    const c = new THREE.Color(color);
    if (GLOW_KINDS.has(kind)) c.multiplyScalar(2.6); // >1 → solo las luces superan el umbral del bloom
    let m;
    if (mt === 'cutout') { m = new THREE.MeshBasicMaterial({ color: scene.background.clone(), side: THREE.DoubleSide }); m.userData.cutout = true; }
    else if (mt === 'shaded') m = new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide });
    else m = new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide });
    const op = kind === 'fill' && !mt ? o * 0.85 : o;
    if (op < 1) Object.assign(m, { transparent: true, opacity: op, depthWrite: false });
    if (gr) m.transparent = true; // el grano deja ver el papel en los bordes de cada poro
    if (pb === 'water') Object.assign(m, { transparent: true, depthWrite: false }); // veladuras: las capas se suman
    if (pt || gr || pb) addPattern(m, pt, !!gr, pb);
    matCache.set(key, m);
  }
  return matCache.get(key);
}
const matFor = (d) => material(d);
// Patrones procedurales (trama en pantalla, como un tramado de cómic): punto, línea, cruz, terrazo, punteado
const PAT_ID = { dot: 1, line: 2, cross: 3, terrazzo: 4, stipple: 5 };
const PAT_GLSL = `
uniform float patK, patA, patC, patCell;
float patH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec2 patH2(vec2 p) { return vec2(patH(p), patH(p + 17.3)); }
float patMask(vec2 frag) {
  float cs = cos(patA), sn = sin(patA);
  vec2 q = mat2(cs, -sn, sn, cs) * frag / patCell;
#if PAT == 1
  return 1.0 - smoothstep(0.24, 0.3, length(fract(q) - 0.5));
#elif PAT == 2
  return 1.0 - smoothstep(0.15, 0.22, abs(fract(q.y) - 0.5));
#elif PAT == 3
  return 1.0 - smoothstep(0.09, 0.15, min(abs(fract(q.y) - 0.5), abs(fract(q.x) - 0.5)));
#else
  float sc = PAT == 4 ? 0.45 : 0.8, m = 0.0;
  vec2 g = q * sc, i = floor(g);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 o = vec2(x, y), r = patH2(i + o), d = o + r - fract(g);
  #if PAT == 4
    float rad = 0.12 + 0.24 * patH(i + o + 3.1);
    d *= vec2(1.0 + 0.9 * r.x, 1.0 + 0.9 * r.y);
  #else
    float rad = 0.05 + 0.12 * patH(i + o + 7.7);
  #endif
    m = max(m, 1.0 - smoothstep(rad - 0.03, rad, length(d)));
  }
  return m;
#endif
}
// Grano de grafito: diente del papel (ruido de valor ~2 px) + ruido fino por píxel
float grH(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float grain(vec2 f) {
  vec2 c = f / patCell * 2.6, i = floor(c), u = fract(c);
  u = u * u * (3.0 - 2.0 * u);
  float v = mix(mix(grH(i), grH(i + vec2(1, 0)), u.x), mix(grH(i + vec2(0, 1)), grH(i + vec2(1, 1)), u.x), u.y);
  return 0.65 * v + 0.35 * grH(floor(f));
}
vec3 applyPattern(vec3 col, vec2 frag) {
  float lum = dot(col, vec3(0.299, 0.587, 0.114));
  vec3 ink = lum < 0.35 ? mix(col, vec3(1.0), patC) : col * (1.0 - patC);
  return mix(col, ink, patMask(frag) * patK);
}
`;
/** Patrón (opcional) y grano de lápiz (opcional) en el fragment shader. */
// Pinceles pintados: óleo (cerdas a lo largo del trazo, con aUv = [longitud, vuelta]) y acuarela (manchas y granulado en pantalla)
const PB_GLSL = `
float pbH(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float pbN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(pbH(i), pbH(i + vec2(1, 0)), f.x), mix(pbH(i + vec2(0, 1)), pbH(i + vec2(1, 1)), f.x), f.y); }
`;
const PB_CODE = {
  oil: `
\tfloat br = pbN(vec2(vPbUv.x * 0.5, vPbUv.y * 14.0)) * 0.6 + pbN(vec2(vPbUv.x * 1.5, vPbUv.y * 32.0)) * 0.4;
\tif (br < 0.2 + 0.15 * pbN(vec2(vPbUv.x * 0.25, 3.0))) discard; // pincel seco: huecos entre cerdas
\tgl_FragColor.rgb *= 0.55 + 0.75 * br;`,
  water: `
\tfloat wm = pbN(gl_FragCoord.xy / (22.0 * patCell / 7.0)) * 0.6 + pbN(gl_FragCoord.xy / (6.0 * patCell / 7.0)) * 0.4;
\tfloat gn = pbH(floor(gl_FragCoord.xy / 2.0)); // granulado del pigmento
\tgl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * 0.55, smoothstep(0.4, 0.95, wm) * 0.8 + 0.12 * gn);
\tgl_FragColor.a *= 0.3 + 0.55 * wm;`,
};
function addPattern(m, pt, gr = false, pb = null) {
  const id = pt ? PAT_ID[pt.t] : 0;
  m.defines = { ...(m.defines || {}), PAT: id, ...(gr ? { GRAIN: 1 } : {}) };
  const u = { patK: { value: pt?.k ?? 0 }, patA: { value: ((pt?.a ?? 0) * Math.PI) / 180 }, patC: { value: pt?.c ?? 0 }, patCell: { value: 7 * renderer.getPixelRatio() } };
  const code = (pt ? '\n\tgl_FragColor.rgb = applyPattern(gl_FragColor.rgb, gl_FragCoord.xy);' : '')
    // presión suave → más poros y más claro; fuerte → grafito denso
    + (gr ? '\n\tfloat gk = grain(gl_FragCoord.xy), gth = mix(0.62, 0.22, vDark);\n\tif (gk < gth) discard;\n\tgl_FragColor.a *= smoothstep(gth, gth + 0.4, gk) * mix(0.4, 1.0, vDark);' : '')
    + (pb ? PB_CODE[pb] : '');
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.fragmentShader = PAT_GLSL + PB_GLSL + (gr ? 'varying float vDark;\n' : '') + (pb === 'oil' ? 'varying vec2 vPbUv;\n' : '') + sh.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>' + code);
    if (gr) sh.vertexShader = 'attribute float aDark;\nvarying float vDark;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvDark = aDark;');
    if (pb === 'oil') sh.vertexShader = 'attribute vec2 aPbUv;\nvarying vec2 vPbUv;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvPbUv = aPbUv;');
  };
  m.customProgramCacheKey = () => `pat${id}${gr ? 'g' : ''}${pb || ''}${m.type}`;
}
function fillIndices(d) {
  if (d.t) return { pts: d.pts, idx: d.t };
  const { u, v } = planeBasis(d.n);
  const pts = dist(d.pts[0], d.pts.at(-1)) < 1e-9 ? d.pts.slice(0, -1) : d.pts;
  if (pts.length < 3) return null;
  const faces = THREE.ShapeUtils.triangulateShape(pts.map((p) => new THREE.Vector2(dot(p, u), dot(p, v))), []);
  return faces.length ? { pts, idx: faces.flat() } : null;
}
/** Relleno sobre guía curva: triangula el contorno en pantalla, subdivide y proyecta cada vértice a la superficie. */
function curvedFill(scr, wpp) {
  if (!scr || scr.length < 3) return null;
  let poly = resample(scr, clamp(Math.round(scr.length), 8, 160));
  if (Math.hypot(poly[0][0] - poly.at(-1)[0], poly[0][1] - poly.at(-1)[1]) < 1) poly = poly.slice(0, -1);
  const tris = THREE.ShapeUtils.triangulateShape(poly.map(([x, y]) => new THREE.Vector2(x, y)), []);
  if (!tris.length) return null;
  const ref = refineTris(poly, tris.flat(), 14, 6000);
  const map = new Map(), pts = [], t = [];
  ref.pts.forEach(([x, y], i) => { const h = surfaceXY(x, y, false); if (h) { map.set(i, pts.length); pts.push(lifted(h, wpp * 0.6).toArray()); } });
  for (let i = 0; i < ref.idx.length; i += 3) {
    const a = map.get(ref.idx[i]), b = map.get(ref.idx[i + 1]), c = map.get(ref.idx[i + 2]);
    if (a !== undefined && b !== undefined && c !== undefined) t.push(a, b, c);
  }
  return t.length ? { pts, t } : null;
}
/** Lápiz: oscuridad por vértice desde la presión (r/rn). Sin rn (trazos antiguos) → 1. Orden de vértices de buildTube. */
const PEN_W0 = 0.45; // grosor mínimo relativo del lápiz: la presión sobre todo oscurece
function pencilDark(d, nv) {
  const segs = 6, CAP = 2, N = Math.max(2, d.r.length);
  const r = d.r.length === 1 ? [d.r[0], d.r[0]] : d.r;
  const dk = r.map((x) => (d.rn ? clamp((x / d.rn - PEN_W0) / (1 - PEN_W0), 0, 1) : 1));
  const out = new Float32Array(nv), tip0 = (N + 2 * CAP) * segs;
  for (let v = 0; v < nv; v++) {
    out[v] = v < N * segs ? dk[Math.floor(v / segs)] : v === tip0 ? dk[0] : v === tip0 + 1 ? dk[N - 1] : v < (N + CAP) * segs ? dk[0] : dk[N - 1];
  }
  return out;
}
/** Óleo: [longitud recorrida / grosor, fracción de vuelta] por vértice (orden de buildTube, 6 lados, 2 anillos de tapa). */
function oilUv(d, nv) {
  const segs = 6, CAP = 2, pts = d.pts.length === 1 ? [d.pts[0], d.pts[0]] : d.pts, N = pts.length;
  const rAvg = d.r.reduce((a, x) => a + x, 0) / d.r.length || 1, L = [0];
  for (let i = 1; i < N; i++) L.push(L[i - 1] + dist(pts[i], pts[i - 1]) / (rAvg * 4));
  const out = new Float32Array(nv * 2), tip0 = (N + 2 * CAP) * segs;
  for (let v = 0; v < nv; v++) {
    const i = v < N * segs ? Math.floor(v / segs) : v === tip0 ? 0 : v === tip0 + 1 ? N - 1 : v < (N + CAP) * segs ? 0 : N - 1;
    out[v * 2] = L[i]; out[v * 2 + 1] = v >= tip0 ? 0 : (v % segs) / segs;
  }
  return out;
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
    if (d.gr) g.setAttribute('aDark', new THREE.BufferAttribute(pencilDark(d, positions.length / 3), 1));
    if (d.pb === 'oil') g.setAttribute('aPbUv', new THREE.BufferAttribute(oilUv(d, positions.length / 3), 2));
  }
  if (d.mt === 'shaded') g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}
function addStroke(d) {
  if (!layerById(d.layer)) d = { ...d, layer: layers[0].id };
  const mesh = new THREE.Mesh(geometry(d), matFor(d));
  mesh.castShadow = mesh.receiveShadow = d.mt === 'shaded';
  if (d.mt === 'shaded') shadowDirty = true;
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
  if (s.data.mt === 'shaded') shadowDirty = true;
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
const renameCmd = (o, before, after) => ({ do: () => { o.name = after; }, undo: () => { o.name = before; } });
function fixActive() { if (!layerById(state.activeLayer)) state.activeLayer = layers.at(-1).id; }

function changed() {
  $('#undo').disabled = !stack.canUndo;
  $('#redo').disabled = !stack.canRedo;
  snapCache = null;
  updatePlane();
  refreshSelection();
  renderLayers();
  renderGuides();
  saveDocSoon();
  requestRender();
}
const undo = () => { if (stack.undo()) changed(); };
const redo = () => { if (stack.redo()) changed(); };
const allData = () => [...strokes.values()].map((s) => s.data);
const selData = () => [...selected].map((id) => strokes.get(id).data);

// ---------- Gizmo: selección o guía ----------
let tcStart = null;
tc.addEventListener('dragging-changed', (e) => { controls.enabled = !e.value; });
tc.addEventListener('mouseDown', () => { tc.object.updateMatrix(); tcStart = tc.object.matrix.clone(); });
tc.addEventListener('objectChange', () => {
  if (!tcStart) return;
  tc.object.updateMatrix();
  if (tc.object !== pivot) { tc.object.updateMatrixWorld(true); return; }
  const m = pivot.matrix.clone().multiply(tcStart.clone().invert());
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
  const obj = tc.object;
  obj.updateMatrix();
  const start = tcStart;
  tcStart = null;
  if (obj !== pivot) { // guía
    const g = guideById(state.activeGuide);
    if (g && !obj.matrix.equals(start)) run(updateGuideCmd(g, guideShape(g), { ...guideShape(g), m: obj.matrix.elements.slice() }));
    return;
  }
  const m = obj.matrix.clone().multiply(start.clone().invert());
  if (m.equals(new THREE.Matrix4())) return;
  try {
    const before = selData();
    run(replaceCmd(before, before.map((d) => transformStroke(d, m.elements))));
  } catch (err) { toast('Transformación no válida: ' + err.message); refreshSelection(); }
});
function updateGizmo() {
  const go = activeGuideObj();
  if (state.tool === 'select' && selected.size) {
    if (tc.object !== pivot) tc.attach(pivot);
  } else if (state.tool === 'guide' && state.guideMode === 'move' && go && guideById(state.activeGuide).visible) {
    if (tc.object !== go.holder) tc.attach(go.holder);
  } else tc.detach();
  requestRender();
}
function refreshSelection() {
  for (const id of [...selected]) if (!strokes.has(id) || !editable(strokes.get(id).data.layer)) selected.delete(id);
  for (const { data, mesh } of strokes.values()) {
    mesh.material = selected.has(data.id) ? selMat : matFor(data);
    mesh.matrixAutoUpdate = true;
    mesh.matrix.identity();
    mesh.updateMatrix();
  }
  if (selected.size) {
    const box = new THREE.Box3();
    for (const d of selData()) for (const p of d.pts) box.expandByPoint(new THREE.Vector3(...p));
    box.getCenter(pivot.position);
    pivot.rotation.set(0, 0, 0);
    pivot.scale.set(1, 1, 1);
  }
  $('#selCount').textContent = `${selected.size}`;
  $$('#selBar button:not([data-selmode])').forEach((b) => { b.disabled = !selected.size; });
  $('#selBar').hidden = state.tool !== 'select';
  updateGizmo();
  updateSwatch();
}
function setTcMode(mode) {
  tc.setMode(mode);
  $$('#selBar [data-mode], #subbar [data-gmode]').forEach((b) => { if (b.dataset.mode) b.classList.toggle('on', b.dataset.mode === mode); });
}
const translation = (v) => new THREE.Matrix4().makeTranslation(v.x, v.y, v.z).elements;
function selectOnly(list) { selected.clear(); list.forEach((d) => selected.add(d.id)); refreshSelection(); }
const mirrorPlanes = () => (state.mirror.on ? 'xyz'.split('').filter((k) => state.mirror[k]).map((k) => ({ n: MIRROR_AXES[k], c: dot(MIRROR_AXES[k], state.mirror.c) })) : []);
const radialN = () => (state.mirror.n > 1 ? state.mirror.n : 1);
/** Todas las copias simétricas de un trazo: espejos (por el centro) y luego giros del mandala. */
function symmetryCopies(d) {
  const base = [d, ...mirrorAll(d, mirrorPlanes(), uid)];
  const rot = radialN() > 1 ? base.flatMap((b) => radialCopies(b, MIRROR_AXES[state.mirror.rax], state.mirror.c, radialN(), uid)) : [];
  return [...base.slice(1), ...rot];
}
/** Matrices de las copias (para la vista previa en vivo), sin la identidad. */
function symmetryMatrices() {
  const planes = mirrorPlanes(), refl = [new THREE.Matrix4()];
  for (let mask = 1; mask < 1 << planes.length; mask++) {
    const m = new THREE.Matrix4();
    planes.forEach((p, k) => {
      if (!(mask & (1 << k))) return;
      const [x, y, z] = p.n, c2 = 2 * p.c;
      m.premultiply(new THREE.Matrix4().set(1 - 2 * x * x, -2 * x * y, -2 * x * z, c2 * x, -2 * x * y, 1 - 2 * y * y, -2 * y * z, c2 * y, -2 * x * z, -2 * y * z, 1 - 2 * z * z, c2 * z, 0, 0, 0, 1));
    });
    refl.push(m);
  }
  const out = [], n = radialN();
  for (let k = 0; k < n; k++) {
    const R = new THREE.Matrix4().fromArray(rotationAbout(MIRROR_AXES[state.mirror.rax], state.mirror.c, (2 * Math.PI * k) / n));
    refl.forEach((M, i) => { if (k || i) out.push(R.clone().multiply(M)); });
  }
  return out;
}
$$('#selBar [data-mode]').forEach((b) => (b.onclick = () => setTcMode(b.dataset.mode)));
$$('#selBar [data-selmode]').forEach((b) => (b.onclick = () => setSelMode(b.dataset.selmode)));
function setSelMode(m) { state.selMode = m; $$('#selBar [data-selmode]').forEach((b) => b.classList.toggle('on', b.dataset.selmode === m)); }
$('#tcSnap').onclick = (e) => {
  state.tcSnap = !state.tcSnap;
  e.currentTarget.classList.toggle('on', state.tcSnap);
  tc.setRotationSnap(state.tcSnap ? THREE.MathUtils.degToRad(15) : null);
  tc.setTranslationSnap(state.tcSnap ? STEP : null);
  tc.setScaleSnap(state.tcSnap ? 0.25 : null);
};
$('#selDup').onclick = () => {
  const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
  const m = translation(right.multiplyScalar(halfHeight() * 0.15));
  const copies = selData().map((d) => transformStroke(d, m, uid()));
  run(addMany(copies));
  selectOnly(copies);
  toast(`${copies.length} trazos duplicados`);
};
$('#selMirror').onclick = () => {
  let planes = mirrorPlanes();
  if (!planes.length) { // según la vista: espejo por el centro de la vista, eje horizontal de pantalla
    const n = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion).normalize();
    planes = [{ n: n.toArray(), c: n.dot(controls.target) }];
  }
  const copies = selData().flatMap((d) => mirrorAll(d, planes, uid));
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

// ---------- Proyección a la superficie activa ----------
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
function castXY(x, y) {
  const r = canvas.getBoundingClientRect();
  ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
  camera.updateMatrixWorld(); // la cámara puede haberse movido sin render intermedio
  raycaster.setFromCamera(ndc, camera);
  return raycaster;
}
let edgeWarned = 0;
/** Punto de la guía activa (plano o superficie) bajo (x,y): {p, n} o null. */
function surfaceXY(x, y, warn = true) {
  const ray = castXY(x, y).ray;
  const go = activeGuideObj();
  if (!go) {
    if (Math.abs(ray.direction.dot(frame.n)) < 0.08) {
      if (warn && performance.now() - edgeWarned > 2500) { edgeWarned = performance.now(); toast('El plano está de canto: gira la vista o cambia de plano'); }
      return null;
    }
    const p = ray.intersectPlane(workPlane, new THREE.Vector3());
    return p ? { p, n: frame.n.clone() } : null;
  }
  if (!guideById(state.activeGuide).visible) return null;
  go.holder.updateMatrixWorld(true);
  const hit = raycaster.intersectObject(go.mesh, false)[0];
  if (!hit) return null;
  const n = hit.face.normal.clone().transformDirection(go.mesh.matrixWorld);
  if (n.dot(ray.direction) > 0) n.negate(); // cara visible: hacia la cámara
  return { p: hit.point, n };
}
const surface = (e, warn) => surfaceXY(e.clientX, e.clientY, warn);
/** Proyecta muestras de pantalla a la superficie (descarta las que no caen). */
const projectScreen = (scr, r = 0) => scr.map(([x, y]) => surfaceXY(x, y, false)).filter(Boolean).map((h) => ({ p: lifted(h, r), n: h.n }));
/** En una guía, separa el punto de la superficie r (radio del trazo) hacia la cámara: el tubo no queda medio enterrado. */
const lifted = (s, r) => (activeGuideObj() ? s.p.clone().addScaledVector(s.n, r * 1.05) : s.p);

function pickStroke(e, onlyEditable) {
  const objs = [];
  for (const { data, mesh } of strokes.values()) if (onlyEditable ? editable(data.layer) : layerById(data.layer)?.visible) objs.push(mesh);
  const hit = castXY(e.clientX, e.clientY).intersectObjects(objs, false)[0];
  return hit ? { id: hit.object.userData.id, point: hit.point } : null;
}
function toScreen(p, out, r) {
  out.set(p[0], p[1], p[2]).project(camera);
  return { x: r.left + ((out.x + 1) / 2) * r.width, y: r.top + ((1 - out.y) / 2) * r.height, behind: out.z > 1 };
}
/** Trazos editables con algún punto a ≤ rad px de (x,y): [{data, mask}]. */
function strokesNear(x, y, rad) {
  const out = [], tmp = new THREE.Vector3(), r = canvas.getBoundingClientRect();
  camera.updateMatrixWorld();
  for (const { data, mesh } of strokes.values()) {
    if (!editable(data.layer)) continue;
    const bs = mesh.geometry.boundingSphere;
    const c = toScreen(bs.center.toArray(), tmp, r);
    if (!c.behind && Math.hypot(c.x - x, c.y - y) > rad + bs.radius / worldPerPixel(bs.center) + 2) continue;
    let any = false;
    const mask = data.pts.map((p) => {
      const s = toScreen(p, tmp, r);
      const hit = !s.behind && Math.hypot(s.x - x, s.y - y) <= rad;
      any ||= hit;
      return hit;
    });
    if (any) out.push({ data, mask });
  }
  return out;
}
function snapCands() {
  if (snapCache) return snapCache;
  const out = [], tmp = new THREE.Vector3(), r = canvas.getBoundingClientRect();
  camera.updateMatrixWorld();
  for (const { data } of strokes.values()) {
    if (!layerById(data.layer)?.visible) continue;
    const pts = data.pts.length <= 64 ? data.pts : [data.pts[0], data.pts.at(-1)];
    for (const p of pts) { const s = toScreen(p, tmp, r); if (!s.behind) out.push({ x: s.x, y: s.y, p }); }
  }
  return (snapCache = out);
}
/** Punto para formas en el plano: imán a trazos → imán a rejilla → plano. */
function shapePoint(e) {
  if (state.snapPts) {
    const hit = nearest2D(snapCands(), e.clientX, e.clientY, 18);
    if (hit) return { p: new THREE.Vector3(...hit), n: frame.n.clone(), snapped: true };
  }
  const s = surface(e);
  if (!s) return null;
  return { ...s, p: state.snapGrid ? snapToGrid(s.p) : s.p, snapped: false };
}
const PRESSURE = {
  pen: (p) => PEN_W0 + (1 - PEN_W0) * Math.pow(p, 0.8), glow: (p) => 0.15 + 0.85 * Math.pow(p, 0.8),
  ink: (p) => 0.05 + 0.95 * Math.pow(p, 1.5), marker: () => 1, oil: (p) => 0.35 + 0.65 * p, water: (p) => 0.4 + 0.6 * p, shape: () => 1, fill: () => 0.4,
};
const pressureOf = (e, tool) => (e.pointerType === 'pen' && state.pressure ? PRESSURE[tool](Math.max(e.pressure, 0.05)) : (tool === 'marker' || tool === 'shape' ? 1 : tool === 'fill' ? 0.4 : tool === 'pen' ? 0.8 : 0.6));
const sizeOf = (tool) => state.size[tool] ?? 2;
function wantsInput(e) {
  if (e.pointerType === 'pen') return true;
  if (e.pointerType === 'mouse') return e.button === 0;
  return state.fingerDraw;
}
/** Tipo y estilo del trazo según la herramienta y el material/patrón de su color activo. */
function strokeKind(tool) {
  const fill = tool === 'fill' || (tool === 'shape' && state.shapeFill && state.shape !== 'line');
  const k = colorKey() || 'pen';
  return strokeStyle(fill ? 'fill' : 'pen', state.mat[k], state.pat[k]);
}
const colorKey = () => (state.tool === 'shape' && state.shapeFill && state.shape !== 'line' ? 'fill' : state.tool in state.color ? state.tool : null);
const passThrough = () => state.tool === 'select' || (state.tool === 'guide' && state.guideMode === 'move');

// ---------- Entrada de lápiz ----------
stage.addEventListener('pointerdown', (e) => {
  closePanels();
  if ((live || erasing) && e.pointerType === 'touch') { e.stopPropagation(); return; } // palma
  if (!wantsInput(e) || (passThrough() && !picking())) return; // selección/gizmo: en burbuja
  e.stopPropagation();
  e.preventDefault();
  try { stage.setPointerCapture(e.pointerId); } catch { /* puntero ya liberado */ }
  hoverDot.visible = false;
  if (picking()) { eyedropAt(e); return; }
  const tool = state.tool;
  if (tool === 'erase') { erasing = { id: e.pointerId, before: new Map(), created: new Set() }; eraseAt(e); return; }
  if (tool === 'anchor') { anchorAt(e); return; }
  if (tool === 'guide') { startGuideGesture(e); return; }
  if (!editable(state.activeLayer)) { toast('La capa activa está oculta o bloqueada'); return; }
  const sp = tool === 'shape' && !activeGuideObj() ? shapePoint(e) : null;
  const s = sp || surface(e);
  if (!s) { if (activeGuideObj()) toast('Dibuja sobre la guía activa'); return; }
  const wpp = worldPerPixel(s.p);
  const r0 = (sizeOf(tool) / 2) * wpp * pressureOf(e, tool);
  const a = lifted(s, r0).toArray(), ck = colorKey();
  live = {
    pointerId: e.pointerId, tool, wpp, step: wpp * 1.5, last: a, start: a, end: a, r0, rsum: r0, dirty: true, mesh: null,
    scr: [[e.clientX, e.clientY]], scr0: [e.clientX, e.clientY], mode: null, holdAt: [e.clientX, e.clientY],
    data: { id: uid(), ...strokeStyle('pen', tool === 'fill' ? 'flat' : state.mat[ck], state.pat[ck]), color: state.color[ck], o: state.opacity[ck], layer: state.activeLayer, n: s.n.toArray(), pts: [a], r: [r0] },
  };
  if (tool === 'pen' && live.data.kind === 'pen' && live.data.mt !== 'cutout') Object.assign(live.data, { gr: 1, rn: (sizeOf(tool) / 2) * wpp });
  if ((tool === 'oil' || tool === 'water') && live.data.kind === 'pen' && live.data.mt !== 'cutout') live.data.pb = tool;
  armHold();
  showSnap(sp);
}, { capture: true });
function startGuideGesture(e) {
  const bend = state.guideMode === 'bend', lathe = state.guideMode === 'lathe';
  if (lathe && !lathePlane()) { toast('Gira la vista: el torno se dibuja de lado, no desde arriba'); return; }
  const g = guideById(state.activeGuide);
  if (bend && !g) { toast('Activa una guía dibujada para doblarla'); return; }
  if (bend && g.patches.length > 1) { toast('Las primitivas de varias caras no se doblan'); return; }
  const anchor = bend ? new THREE.Vector3(...startEdge(guidePatchesWorld(g)[0])[0]) : controls.target.clone();
  const plane = lathe ? lathePlane() : viewPlaneThrough(anchor);
  const p = castXY(e.clientX, e.clientY).ray.intersectPlane(plane, new THREE.Vector3());
  if (!p) return;
  const wpp = worldPerPixel(p);
  live = { pointerId: e.pointerId, tool: 'guide', guide: true, plane, scr: [[e.clientX, e.clientY]], dirty: true, mesh: null, step: wpp * 2,
    data: { id: 'live', kind: 'pen', color: '#9fb4ff', layer: state.activeLayer, n: plane.normal.toArray(), pts: [p.toArray()], r: [2.5 * wpp] } };
}

stage.addEventListener('pointerdown', (e) => { // selección con lápiz (tras el gizmo)
  if (state.tool !== 'select' || !wantsInput(e) || tc.dragging || picking()) return;
  selGesture = { id: e.pointerId, x0: e.clientX, y0: e.clientY, moved: false };
});
stage.addEventListener('pointermove', (e) => {
  if (selGesture && selGesture.id === e.pointerId) { paintSelect(e); return; }
  if (erasing && erasing.id === e.pointerId) { eraseAt(e); return; }
  if (live && e.pointerId === live.pointerId) {
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
    for (const ev of evs.length ? evs : [e]) extend(ev);
    return;
  }
  if (e.pointerType !== 'touch' && !e.buttons && DRAW_TOOLS.has(state.tool)) hover(e);
});
const finish = (e, cancel) => {
  if (selGesture && selGesture.id === e.pointerId) { endSelect(e, cancel); return; }
  if (erasing && erasing.id === e.pointerId) { endErase(cancel); return; }
  if (!live || e.pointerId !== live.pointerId) return;
  const l = live;
  live = null;
  clearTimeout(holdTimer);
  showSnap(null);
  if (l.mesh) { l.mesh.parent.remove(l.mesh); l.mesh.geometry.dispose(); }
  if (l.ghosts) l.ghosts.parent.remove(l.ghosts);
  if (!cancel) {
    if (l.guide) ({ bend: finishGuideBend, lathe: finishGuideLathe }[state.guideMode] || finishGuideDraw)(l);
    else commitLive(l);
  }
  requestRender();
};
stage.addEventListener('pointerup', (e) => finish(e, false));
stage.addEventListener('pointercancel', (e) => finish(e, true));
stage.addEventListener('pointerleave', () => { if (hoverDot.visible) { hoverDot.visible = false; requestRender(); } });

// Mantener quieto (asistente): endereza la línea o, al empezar, crea un círculo
let holdTimer = 0;
function armHold() {
  clearTimeout(holdTimer);
  if (!state.assist || !live || live.guide || live.tool === 'shape' || live.tool === 'fill' || live.mode) return;
  holdTimer = setTimeout(() => {
    if (!live || live.mode) return;
    const [x, y] = live.scr.at(-1);
    live.mode = Math.hypot(x - live.scr0[0], y - live.scr0[1]) < 10 ? 'circle' : 'line';
    toast(live.mode === 'circle' ? 'Círculo: arrastra para el radio' : 'Recta: mueve el extremo');
    assistUpdate(x, y);
  }, 450);
}
function assistUpdate(x, y) {
  const l = live, [x0, y0] = l.scr0;
  const scr = l.mode === 'circle' ? circle2D([x0, y0], Math.max(4, Math.hypot(x - x0, y - y0)), 64) : resample([[x0, y0], [x, y]], 24);
  const hits = projectScreen(scr, l.r0);
  if (hits.length < 2) return;
  l.data.pts = hits.map((h) => h.p.toArray());
  l.data.r = l.data.pts.map(() => l.r0);
  l.dirty = true;
}
function extend(e) {
  const d = live.data;
  live.scr.push([e.clientX, e.clientY]);
  if (live.guide) {
    const p = castXY(e.clientX, e.clientY).ray.intersectPlane(live.plane, new THREE.Vector3());
    if (p && dist(p.toArray(), d.pts.at(-1)) >= live.step) { d.pts.push(p.toArray()); d.r.push(d.r[0]); live.dirty = true; }
    return;
  }
  if (Math.hypot(e.clientX - live.holdAt[0], e.clientY - live.holdAt[1]) > 6) { live.holdAt = [e.clientX, e.clientY]; armHold(); }
  if (live.mode) { assistUpdate(e.clientX, e.clientY); return; }
  if (live.tool === 'shape') { extendShape(e); return; }
  const s = surface(e);
  if (!s) return;
  const r = (sizeOf(live.tool) / 2) * live.wpp * pressureOf(e, live.tool); // escala fija al empezar: grosor uniforme en profundidad
  live.end = lifted(s, r).toArray();
  const alpha = 1 - 0.92 * state.stab;
  live.last = live.last.map((x, k) => x + (live.end[k] - x) * alpha);
  if (dist(live.last, d.pts.at(-1)) < live.step) return;
  d.pts.push(live.last);
  d.r.push(r);
  live.rsum += r;
  live.dirty = true;
}
function extendShape(e) {
  const d = live.data;
  if (!activeGuideObj()) {
    const sp = shapePoint(e);
    if (!sp) return;
    showSnap(sp);
    live.end = sp.p.toArray();
    d.pts = state.shape === 'rect' ? rectPoints(live.start, live.end, d.n) : state.shape === 'ellipse' ? ellipsePoints(live.start, live.end, d.n) : [live.start, live.end];
  } else { // sobre superficie curva: forma en pantalla proyectada
    const [x0, y0] = live.scr0, x1 = e.clientX, y1 = e.clientY;
    const scr = state.shape === 'rect' ? resample([[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]], 64)
      : state.shape === 'ellipse' ? circle2D([0, 0], 1, 64).map(([cx, cy]) => [(x0 + x1) / 2 + (cx * (x1 - x0)) / 2, (y0 + y1) / 2 + (cy * (y1 - y0)) / 2])
        : resample([[x0, y0], [x1, y1]], 32);
    const hits = projectScreen(scr, live.r0);
    if (hits.length < 2) return;
    live.shapeScr = scr;
    d.pts = hits.map((h) => h.p.toArray());
    live.end = d.pts[state.shape === 'line' ? d.pts.length - 1 : d.pts.length >> 1]; // rect/elipse cierran en el inicio: usar el punto opuesto
  }
  d.r = d.pts.map(() => live.r0);
  live.dirty = true;
}
function commitLive(l) {
  const d = l.data;
  if (l.tool !== 'shape' && !l.mode && dist(l.end, d.pts.at(-1)) > 1e-6) { d.pts.push(l.end); d.r.push(d.r.at(-1)); }
  if (l.tool === 'shape' && dist(l.start, l.end) < l.step) return;
  if (state.assist && !l.mode && l.tool !== 'shape' && l.tool !== 'fill') { // corrección automática al soltar
    const rcg = recognize(l.scr);
    const rAvg = l.rsum / d.r.length;
    const scr = rcg.type === 'line' ? resample([rcg.a, rcg.b], 24) : rcg.type === 'circle' ? circle2D(rcg.c, rcg.r, 64) : smoothScreen(l.scr, 6, 8, 300);
    const hits = scr ? projectScreen(scr, rAvg) : [];
    if (hits.length >= 2) { d.pts = hits.map((h) => h.p.toArray()); d.r = d.pts.map(() => rAvg); }
  }
  const st = strokeKind(l.tool);
  d.kind = st.kind;
  if (st.mt) d.mt = st.mt;
  if (st.pt) d.pt = st.pt;
  if (d.kind !== 'pen' || d.mt === 'cutout') { delete d.gr; delete d.rn; delete d.pb; }
  if (FILL_KINDS.has(d.kind)) {
    d.r = [];
    const curved = activeGuideObj() && curvedFill(l.tool === 'shape' ? l.shapeScr : l.scr, l.wpp);
    if (curved) Object.assign(d, curved);
    else {
      if (dist(d.pts[0], d.pts.at(-1)) < 1e-9) d.pts = d.pts.slice(0, -1);
      if (!fillIndices(d)) { toast('Relleno demasiado pequeño o inválido'); return; }
    }
  } else if (l.tool === 'ink') d.r = taper(d.r);
  run(addMany([d, ...symmetryCopies(d)]));
}
function refreshLive() {
  live.dirty = false;
  const g = geometry(live.data);
  if (live.mesh) { live.mesh.geometry.dispose(); live.mesh.geometry = g; }
  else { live.mesh = new THREE.Mesh(g, matFor(live.data)); live.mesh.castShadow = live.mesh.receiveShadow = live.data.mt === 'shaded'; strokeRoot.add(live.mesh); }
  if (!live.guide) { // copias simétricas en vivo (comparten geometría)
    if (!live.ghosts) {
      live.ghosts = new THREE.Group();
      for (const M of symmetryMatrices()) { const gm = new THREE.Mesh(g, live.mesh.material); gm.matrixAutoUpdate = false; gm.matrix.copy(M); live.ghosts.add(gm); }
      strokeRoot.add(live.ghosts);
    }
    for (const gm of live.ghosts.children) gm.geometry = g;
  }
  requestRender();
}

// Borrador: parcial (quita puntos y parte el trazo) o aspirar (trazo entero). Un comando por gesto.
function eraseAt(e) {
  const E = erasing, whole = state.eraseMode === 'whole';
  const hits = strokesNear(e.clientX, e.clientY, state.size.erase);
  const rayHit = pickStroke(e, true);
  if (rayHit && !hits.some((h) => h.data.id === rayHit.id)) hits.push({ data: strokes.get(rayHit.id).data, mask: null });
  for (const { data, mask } of hits) {
    if (!E.created.has(data.id)) E.before.set(data.id, data);
    E.created.delete(data.id);
    removeStroke(data.id);
    if (whole || FILL_KINDS.has(data.kind) || !mask) continue;
    for (const piece of splitStroke(data, mask, uid)) { addStroke(piece); E.created.add(piece.id); }
  }
  if (hits.length) requestRender();
}
function endErase(cancel) {
  const E = erasing;
  erasing = null;
  const after = [...E.created].map((id) => strokes.get(id).data);
  const before = [...E.before.values()];
  after.forEach((d) => removeStroke(d.id)); // revierte y lo aplica como un solo comando
  before.forEach(addStroke);
  if (!cancel && before.length) run(replaceCmd(before, after));
  else requestRender();
}

// Selección pintando con el lápiz
function paintSelect(e) {
  const g = selGesture;
  if (!g.moved && Math.hypot(e.clientX - g.x0, e.clientY - g.y0) < 6) return;
  g.moved = true;
  let n = 0;
  for (const { data } of strokesNear(e.clientX, e.clientY, 12)) {
    if (state.selMode === 'add' && !selected.has(data.id)) { selected.add(data.id); n++; }
    if (state.selMode === 'remove' && selected.has(data.id)) { selected.delete(data.id); n++; }
  }
  if (n) refreshSelection();
}
function endSelect(e, cancel) {
  const g = selGesture;
  selGesture = null;
  if (cancel || g.moved) return;
  const id = pickStroke(e, true)?.id || strokesNear(e.clientX, e.clientY, 10)[0]?.data.id;
  if (!id) { if (state.selMode === 'add') selected.clear(); }
  else if (state.selMode === 'remove' || selected.has(id)) selected.delete(id);
  else selected.add(id);
  refreshSelection();
}
const picking = () => state.eyedrop || state.inject;
/** Cuentagotas: toma color y opacidad. Inyector: además tipo de pincel y tamaño. */
function eyedropAt(e) {
  const inject = state.inject;
  setPick(null);
  const hit = pickStroke(e, false);
  if (!hit) { toast('No hay trazo ahí'); return; }
  const d = strokes.get(hit.id).data;
  if (inject && !FILL_KINDS.has(d.kind)) {
    const brush = d.kind === 'glow' ? 'glow' : d.pb || (d.gr ? 'pen' : state.brush === 'glow' ? 'pen' : state.brush);
    const rAvg = d.r.reduce((a, x) => a + x, 0) / d.r.length;
    state.size[brush] = clamp(Math.round(((2 * rAvg) / worldPerPixel(hit.point)) * 2) / 2, 1, 60);
    state.color[brush] = d.color; state.opacity[brush] = d.o ?? 1;
    state.mat[brush] = GLOW_KINDS.has(d.kind) ? 'glow' : d.mt || 'flat';
    state.pat[brush] = d.pt ? { ...d.pt } : { ...NO_PATTERN, ...state.pat[brush], t: 'none' };
    setBrush(brush);
    toast('Pincel copiado del trazo');
    return;
  }
  const k = colorKey();
  if (k) { state.color[k] = d.color; state.opacity[k] = d.o ?? 1; }
  updateSwatch();
  toast(`Color ${d.color} tomado`);
}
function setPick(mode) { // 'eyedrop' | 'inject' | null
  state.eyedrop = mode === 'eyedrop'; state.inject = mode === 'inject';
  $('#eyedrop').classList.toggle('on', state.eyedrop); $('#injector').classList.toggle('on', state.inject);
  if (mode) { closePanels(); toast(mode === 'inject' ? 'Inyector: toca un trazo' : 'Cuentagotas: toca un trazo'); }
}
/** Pone la hoja en el punto de un trazo bajo (x,y). true si había trazo. */
function anchorAtXY(x, y) {
  const hit = pickStroke({ clientX: x, clientY: y }, false);
  if (!hit) return false;
  state.plane.pivot.copy(hit.point);
  usePlane();
  toast('Hoja puesta en el trazo: dibuja encima');
  return true;
}
function anchorAt(e) {
  const hit = pickStroke(e, false);
  if (!hit) { toast('Toca un trazo para anclar el plano'); return; }
  state.plane.pivot.copy(hit.point);
  usePlane();
  toast('Plano anclado al trazo');
}
function orientDot(dotObj, p, px) {
  dotObj.position.copy(p);
  dotObj.quaternion.copy(camera.quaternion);
  dotObj.scale.setScalar(px * worldPerPixel(p));
}
function hover(e) {
  const sp = state.tool === 'shape' && !activeGuideObj() ? shapePoint(e) : null;
  const s = sp || surface(e, false);
  showSnap(sp);
  hoverDot.visible = !!s && !sp?.snapped;
  if (s) orientDot(hoverDot, s.p, Math.max(sizeOf(state.tool) / 2, 3));
  requestRender();
}
function showSnap(sp) {
  snapDot.visible = !!sp?.snapped;
  if (sp?.snapped) orientDot(snapDot, sp.p, 9);
  requestRender();
}

// ---------- Gestos táctiles ----------
// 2 dedos toque = deshacer · 3 dedos toque = rehacer · 3 dedos doble toque = ortográfica · 3 dedos vertical = FOV
// 1 dedo doble toque = vista exacta más cercana · 1 dedo mantener = fijar centro de giro
const taps = new Map();
let tapT0 = 0, tapMax = 0, tapMoved = false, last1 = { t: 0, x: 0, y: 0 }, pending3 = 0, last3 = 0, fovY = null, holdOrbit = 0;
const avgY = () => [...taps.values()].reduce((s, p) => s + p[3], 0) / taps.size;
stage.addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'touch') return;
  if (!taps.size) { tapT0 = performance.now(); tapMax = 0; tapMoved = false; }
  taps.set(e.pointerId, [e.clientX, e.clientY, e.clientX, e.clientY]); // inicio x,y · actual x,y
  tapMax = Math.max(tapMax, taps.size);
  clearTimeout(holdOrbit);
  if (taps.size === 1) holdOrbit = setTimeout(() => { if (!tapMoved && taps.size === 1) orbitAt(e.clientX, e.clientY); }, 550);
  fovY = taps.size === 3 ? avgY() : null;
});
stage.addEventListener('pointermove', (e) => {
  const t = taps.get(e.pointerId);
  if (!t) return;
  t[2] = e.clientX; t[3] = e.clientY;
  if (Math.hypot(e.clientX - t[0], e.clientY - t[1]) > 10) { tapMoved = true; clearTimeout(holdOrbit); }
  if (taps.size === 3 && fovY !== null && !state.ortho) {
    const y = avgY();
    setFov(persp.fov * Math.exp((y - fovY) * 0.004));
    fovY = y;
  }
});
stage.addEventListener('pointerup', (e) => {
  if (!taps.delete(e.pointerId)) return;
  clearTimeout(holdOrbit);
  if (taps.size) { fovY = null; return; }
  const now = performance.now();
  if (tapMoved || now - tapT0 > 300) return;
  if (tapMax === 1) {
    if (now - last1.t < 330 && Math.hypot(e.clientX - last1.x, e.clientY - last1.y) < 40) { last1.t = 0; if (!anchorAtXY(e.clientX, e.clientY)) snapNearestView(); }
    else last1 = { t: now, x: e.clientX, y: e.clientY };
  } else if (tapMax === 2) undo();
  else if (tapMax === 3) {
    if (now - last3 < 350) { clearTimeout(pending3); last3 = 0; setOrtho(!state.ortho); toast(state.ortho ? 'Ortográfica' : 'Perspectiva'); }
    else { last3 = now; pending3 = setTimeout(redo, 350); }
  }
});
stage.addEventListener('pointercancel', (e) => { taps.delete(e.pointerId); tapMoved = true; clearTimeout(holdOrbit); });
function snapNearestView() {
  const d = camera.position.clone().sub(controls.target);
  const ax = ['x', 'y', 'z'].reduce((a, b) => (Math.abs(d[b]) > Math.abs(d[a]) ? b : a));
  const dir = [0, 0, 0];
  dir[{ x: 0, y: 1, z: 2 }[ax]] = Math.sign(d[ax]) || 1;
  if (ax === 'y') dir[2] = 0.0001;
  view(dir, { x: 'side', y: 'floor', z: 'front' }[ax]);
}
function orbitAt(x, y) {
  const objs = [...strokes.values()].filter((s) => layerById(s.data.layer)?.visible).map((s) => s.mesh);
  if ($('#grid').checked) for (const g of guides) if (g.visible) objs.push(guideObjs.get(g.id).mesh);
  const hit = castXY(x, y).intersectObjects(objs, false)[0];
  if (!hit) { toast('Mantén el dedo sobre un trazo o guía para fijar el centro de giro'); return; }
  tween = { from: controls.target.clone(), to: hit.point.clone(), t0: null };
  toast('Centro de giro fijado');
}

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
  if (key && state.activeGuide === 'plane') { Object.assign(state.plane, { key, yaw: 0, tilt: 0 }); updatePlane(); }
}
$('#viewFront').onclick = () => view([0, 0, 1], 'front');
$('#viewSide').onclick = () => view([1, 0, 0], 'side');
$('#viewTop').onclick = () => view([0, 1, 0.0001], 'floor');
$('#view3d').onclick = () => view([1, 0.6, 1.4]);
$('#ortho').onclick = () => setOrtho(!state.ortho);

// ---------- UI ----------
const PANELS = ['planePanel', 'brushList', 'colorPanel', 'presetPanel', 'layersPanel', 'menu', 'mirrorPanel', 'lampPanel'];
function closePanels(except) { PANELS.forEach((id) => { if (id !== except) $('#' + id).hidden = true; }); }
$$('[data-panel]').forEach((b) => (b.onclick = () => togglePanel(b.dataset.panel)));

function selectTool(t) {
  if (t === 'draw') t = state.brush;
  if (BRUSHES.includes(t)) state.brush = t;
  state.tool = t;
  syncLatheAxis();
  $$('#tools [data-tool]').forEach((b) => b.classList.toggle('on', b.dataset.tool === (BRUSHES.includes(t) ? 'draw' : t)));
  syncSize();
  const tags = new Set([t]);
  if (t === 'shape' && state.shapeFill) tags.add('shapefill');
  $$('#subbar .sub').forEach((el) => { el.hidden = !el.dataset.for.split(' ').some((x) => tags.has(x)); });
  $('#subbar').hidden = !['shape', 'erase', 'guide'].includes(t);
  hoverDot.visible = snapDot.visible = false;
  refreshSelection();
}
const BRUSH_INFO = { pen: ['pen', 'Lápiz'], ink: ['ink', 'Tinta'], marker: ['marker', 'Rotulador'], oil: ['oil', 'Óleo'], water: ['water', 'Acuarela'], glow: ['glow', 'Luz'] };
function syncSize() {
  const t = state.tool, on = t in state.size;
  syncPuck();
  $('#size').disabled = $('#sizeNum').disabled = !on;
  if (on) { $('#size').value = state.size[t]; $('#sizeNum').value = state.size[t]; } else $('#sizeNum').value = '';
}
function setBrush(b) {
  state.brush = b;
  $('#brushType').innerHTML = icon(BRUSH_INFO[b][0]);
  $('#brushType').title = `Pincel: ${BRUSH_INFO[b][1]} (toca o arrastra arriba/abajo)`;
  $$('#brushes [data-brush]').forEach((x) => x.classList.toggle('on', x.dataset.brush === b));
  selectTool(b);
  saveViewSoon();
}
let wheelHsv = { h: 0, s: 0, v: 0 };
function currentColor() {
  const k = colorKey();
  const first = selected.size ? selData()[0] : null;
  return { c: k ? state.color[k] : first ? first.color : '#8d8d99', o: k ? state.opacity[k] : first ? first.o ?? 1 : 1 };
}
function updateSwatch() {
  const { c, o } = currentColor();
  syncPuck();
  $('#swatch').style.background = c;
  $('#swatch').style.opacity = 0.3 + 0.7 * o;
  $('#opacity').value = Math.round(o * 100);
  $('#opacityNum').value = Math.round(o * 100);
  if (document.activeElement !== $('#hex')) $('#hex').value = c;
  $$('#swatches button').forEach((b) => b.classList.toggle('on', b.dataset.c === c));
  const hsv = hexToHsv(c);
  if (hsv && hsvToHex(wheelHsv.h, wheelHsv.s, wheelHsv.v) !== c) wheelHsv = { ...hsv, h: hsv.s > 0 ? hsv.h : wheelHsv.h };
  if (!$('#colorPanel').hidden) drawWheel();
  syncStyleUI();
  saveViewSoon();
}
/** Material y patrón actuales: del color activo de la herramienta o del primer trazo seleccionado. */
function currentStyle() {
  const k = colorKey();
  if (k) return { mat: state.mat[k], pat: state.pat[k] };
  const d = selected.size ? selData()[0] : null;
  return d ? { mat: GLOW_KINDS.has(d.kind) ? 'glow' : d.mt || 'flat', pat: d.pt || { ...NO_PATTERN } } : { mat: 'flat', pat: { ...NO_PATTERN } };
}
function syncStyleUI() {
  const { mat, pat } = currentStyle();
  $$('#mats [data-mat]').forEach((b) => b.classList.toggle('on', b.dataset.mat === mat));
  $$('#pats [data-pat]').forEach((b) => b.classList.toggle('on', b.dataset.pat === pat.t));
  $('#patBox').classList.toggle('off', mat === 'glow' || mat === 'cutout');
  for (const [id, v, f] of [['patK', pat.k, (x) => `${Math.round(x * 100)}%`], ['patA', pat.a, (x) => `${x}°`], ['patC', pat.c, (x) => `${Math.round(x * 100)}%`]]) {
    $('#' + id).value = v; $('#' + id + 'Out').value = f(v);
  }
}
/** Estilo nuevo de un trazo existente (sin campos vacíos). */
function restyle(d, patch) {
  const cur = { mat: GLOW_KINDS.has(d.kind) ? 'glow' : d.mt || 'flat', pat: d.pt || { ...NO_PATTERN, t: 'none' } };
  const st = strokeStyle(d.kind, patch.mat || cur.mat, { ...cur.pat, ...patch.pat });
  const { mt: _m, pt: _p, gr, rn, pb, ...rest } = d;
  const keep = st.kind === 'pen' && st.mt !== 'cutout';
  return { ...rest, kind: st.kind, ...(st.mt ? { mt: st.mt } : {}), ...(st.pt ? { pt: st.pt } : {}), ...(keep && gr ? { gr: 1, ...(rn ? { rn } : {}) } : {}), ...(keep && pb ? { pb } : {}) };
}
/** Cambia material/patrón de la herramienta, o de la selección (un comando). */
function applyStyle(patch) {
  const k = colorKey();
  if (k) {
    if (patch.mat) state.mat[k] = patch.mat;
    if (patch.pat) state.pat[k] = { ...state.pat[k], ...patch.pat };
  } else if (state.tool === 'select' && selected.size) {
    const before = selData();
    run(replaceCmd(before, before.map((d) => restyle(d, patch))));
  }
  syncStyleUI();
  saveViewSoon();
}
function applyBrush(patch) { // color/opacidad a la herramienta actual, o a la selección
  const k = colorKey();
  if (k) {
    if (patch.color) state.color[k] = patch.color;
    if (patch.o) state.opacity[k] = patch.o;
  } else if (state.tool === 'select' && selected.size) {
    const before = selData();
    run(replaceCmd(before, before.map((d) => ({ ...d, ...patch }))));
  }
  updateSwatch();
}
const PALETTE = ['#1d1d1f', '#5b5b66', '#a3a3ad', '#ffffff', '#ffb347', '#ff6b4a', '#e8384f', '#ff9ec7', '#c58cff', '#4da3ff', '#2bb5a0', '#7be0a0'];
$('#swatches').innerHTML = PALETTE.map((c) => `<button data-c="${c}" style="background:${c}" title="${c}"></button>`).join('');
$('#swatches').onclick = (e) => { const c = e.target.dataset.c; if (c) applyBrush({ color: c }); };
$('#opacity').onchange = (e) => applyBrush({ o: +e.target.value / 100 });
$('#opacity').oninput = (e) => { $('#opacityNum').value = e.target.value; };
$('#opacityNum').onchange = (e) => { const v = clamp(Math.round(+e.target.value || 100), 5, 100); applyBrush({ o: v / 100 }); };
$('#stab').oninput = (e) => { state.stab = +e.target.value; $('#stabOut').value = `${Math.round(state.stab * 100)}%`; saveViewSoon(); };
$('#eyedrop').onclick = () => setPick(state.eyedrop ? null : 'eyedrop');
$('#injector').onclick = () => setPick(state.inject ? null : 'inject');
$('#pressure').onclick = () => { state.pressure = !state.pressure; syncPressure(); toast(state.pressure ? 'Presión activada' : 'Presión desactivada'); saveViewSoon(); };
const syncPressure = () => $('#pressure').classList.toggle('on', state.pressure);
$('#hex').onchange = (e) => { const h = hexToHsv(e.target.value); if (!h) { toast('Código hex inválido (#rrggbb)'); updateSwatch(); return; } applyBrush({ color: hsvToHex(h.h, h.s, h.v) }); };

$('#mats').onclick = (e) => { const b = e.target.closest('[data-mat]'); if (b) applyStyle({ mat: b.dataset.mat }); };
$('#pats').onclick = (e) => { const b = e.target.closest('[data-pat]'); if (!b) return; const { mat } = currentStyle(); applyStyle({ pat: { t: b.dataset.pat }, ...(mat === 'glow' || mat === 'cutout' ? { mat: 'flat' } : {}) }); };
for (const [id, key] of [['patK', 'k'], ['patA', 'a'], ['patC', 'c']]) {
  $('#' + id).oninput = (e) => { if (colorKey()) applyStyle({ pat: { [key]: +e.target.value } }); else syncStyleUI(); };
  $('#' + id).onchange = (e) => { if (!colorKey()) applyStyle({ pat: { [key]: +e.target.value } }); };
}

// Lista de pinceles
$('#brushes').innerHTML = BRUSHES.map((b) => `<button data-brush="${b}"><canvas width="240" height="96"></canvas>${BRUSH_INFO[b][1]}</button>`).join('');
/** Vista previa de cada pincel: una curva en S con su color, tamaño y carácter. */
function drawBrushPreviews() {
  const dark = !state.light;
  for (const b of BRUSHES) {
    const cv = $(`#brushes [data-brush="${b}"] canvas`), g = cv.getContext('2d');
    g.clearRect(0, 0, cv.width, cv.height);
    const col = state.color[b] === '#ffffff' && !dark ? '#1d1d1f' : state.color[b];
    const w = clamp(state.size[b], 2, 26) * 1.6, N = 60;
    const P = (t) => [20 + t * 200, 48 + Math.sin(t * Math.PI * 2) * 22];
    g.lineCap = 'round'; g.strokeStyle = col; g.fillStyle = col;
    if (b === 'glow') { g.shadowColor = col; g.shadowBlur = 14; }
    g.globalAlpha = b === 'marker' ? 0.55 : state.opacity[b];
    if (b === 'oil' || b === 'water') {
      let seed = b === 'oil' ? 3 : 5;
      const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      g.lineWidth = w; g.globalAlpha = b === 'water' ? 0.35 : 1;
      const pass = (off, lw) => { g.lineWidth = lw; g.beginPath(); for (let i = 0; i <= N; i++) { const [x, y] = P(i / N); g.lineTo(x, y + off); } g.stroke(); };
      if (b === 'water') { for (let k = 0; k < 3; k++) pass((rnd() - 0.5) * 6, w * (0.7 + 0.5 * rnd())); }
      else {
        pass(0, w);
        for (let k = 0; k < 14; k++) { // cerdas claras y oscuras
          g.strokeStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.25)';
          pass((rnd() - 0.5) * w * 0.9, 1 + rnd() * 1.5);
        }
      }
    } else if (b === 'ink') { // trazo con presión: fino-grueso-fino
      for (let i = 0; i < N; i++) {
        const t = i / N, [x0, y0] = P(t), [x1, y1] = P((i + 1) / N);
        g.lineWidth = Math.max(1, w * Math.sin(Math.PI * (t + 0.5 / N)));
        g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
      }
    } else {
      g.lineWidth = b === 'pen' ? Math.max(2, w * 0.6) : w;
      if (b === 'marker') g.lineCap = 'butt';
      g.beginPath();
      for (let i = 0; i <= N; i++) g.lineTo(...P(i / N));
      g.stroke();
      if (b === 'pen') { // grano de papel
        g.globalCompositeOperation = 'destination-out';
        let seed = 7;
        const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
        for (let i = 0; i < 1400; i++) { g.globalAlpha = 0.4 + 0.6 * rnd(); g.fillRect(rnd() * cv.width, rnd() * cv.height, 1.5, 1.5); }
        g.globalCompositeOperation = 'source-over';
      }
    }
    g.shadowBlur = 0; g.globalAlpha = 1;
  }
}
$('#brushes').onclick = (e) => { const b = e.target.closest('[data-brush]'); if (b) { setBrush(b.dataset.brush); closePanels(); } };
// Arrastrar el icono del pincel arriba/abajo cambia de pincel; un toque abre la lista
dragGesture($('#brushType'), (dx, dy, st) => {
  const step = Math.trunc(-dy / 28);
  if (step !== st.applied) { const i = BRUSHES.indexOf(st.start); setBrush(BRUSHES[(((i + step) % BRUSHES.length) + BRUSHES.length) % BRUSHES.length]); st.applied = step; }
}, (st) => { st.start = state.brush; st.applied = 0; });
// Color activo: toque → rueda; arrastrar ↔ saturación, ↕ brillo
dragGesture($('#activeColor'), (dx, dy, st) => {
  const s = clamp(st.hsv.s + dx / 160, 0, 1), v = clamp(st.hsv.v - dy / 160, 0, 1);
  liveColor(hsvToHex(st.hsv.h, s, v));
}, (st) => { st.hsv = hexToHsv(currentColor().c) || { h: 0, s: 0, v: 0 }; }, () => commitLiveColor(), () => togglePanel('colorPanel'));
/** Arrastre con umbral sobre un botón; sin arrastre = toque normal (onTap o su data-panel). */
function dragGesture(el, onMove, onStart, onEnd, onTap) {
  let st = null;
  el.addEventListener('pointerdown', (e) => { st = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: false }; onStart?.(st); try { el.setPointerCapture(e.pointerId); } catch { /* sin captura */ } });
  el.addEventListener('pointermove', (e) => {
    if (!st || e.pointerId !== st.id) return;
    const dx = e.clientX - st.x, dy = e.clientY - st.y;
    if (!st.moved && Math.hypot(dx, dy) < 8) return;
    st.moved = true; onMove(dx, dy, st);
  });
  const end = (e) => { if (!st || e.pointerId !== st.id) return; const moved = st.moved; st = null; if (moved) { onEnd?.(); el.dataset.dragged = '1'; setTimeout(() => delete el.dataset.dragged, 0); } };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  el.addEventListener('click', (e) => { if (el.dataset.dragged) { e.stopImmediatePropagation(); e.preventDefault(); return; } if (onTap) onTap(); }, true);
}
function togglePanel(id) { const p = $('#' + id); closePanels(id); p.hidden = !p.hidden; if (id === 'colorPanel' && !p.hidden) drawWheel(); if (id === 'presetPanel' && !p.hidden) renderPresets(); if (id === 'brushList' && !p.hidden) drawBrushPreviews(); if (id === 'lampPanel' && !p.hidden) { syncShadeUI(); syncLampUI(); } }

// ---------- Pantallas caladas (guía vista como pieza) y luz de lámpara ----------
const shadeTexCache = new Map();
/** Tesela del calado (blanco = material, negro = hueco), repetible. */
function shadeTexture(p) {
  if (p === 'plain') return null;
  if (shadeTexCache.has(p)) return shadeTexCache.get(p);
  const N = 256, cv = document.createElement('canvas');
  cv.width = cv.height = N;
  const g = cv.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, N, N); g.fillStyle = '#000';
  if (p === 'holes') { g.beginPath(); g.arc(N / 2, N / 2, N * 0.28, 0, Math.PI * 2); g.fill(); }
  else if (p === 'slots') { g.beginPath(); g.roundRect(N * 0.36, N * 0.08, N * 0.28, N * 0.84, N * 0.14); g.fill(); }
  else if (p === 'diamond') { g.beginPath(); g.moveTo(N / 2, N * 0.1); g.lineTo(N * 0.9, N / 2); g.lineTo(N / 2, N * 0.9); g.lineTo(N * 0.1, N / 2); g.fill(); }
  else {
    const img = g.getImageData(0, 0, N, N), d = img.data;
    let seed = 11;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const S = Array.from({ length: 7 }, () => [rnd(), rnd()]), seeds = [];
    for (const [x, y] of S) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) seeds.push([x + a, y + b]);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = x / N, v = y / N;
      let hole;
      if (p === 'waves') hole = Math.abs(((v + 0.12 * Math.sin(2 * Math.PI * u)) % 1 + 1) % 1 - 0.5) < 0.17;
      else {
        let f1 = 9, f2 = 9;
        for (const [sx, sy] of seeds) { const q = Math.hypot(u - sx, v - sy); if (q < f1) { f2 = f1; f1 = q; } else if (q < f2) f2 = q; }
        hole = f2 - f1 > 0.07;
      }
      if (hole) { const o = (y * N + x) * 4; d[o] = d[o + 1] = d[o + 2] = 0; }
    }
    g.putImageData(img, 0, 0);
  }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  shadeTexCache.set(p, t);
  return t;
}
/** Repeticiones: d por vuelta; a lo largo del perfil, las que mantienen la tesela ~cuadrada. */
function shadeRepeat(p, d) {
  const P = (i, j) => { const o = (i * p.cols + j) * 3; return p.pos.slice(o, o + 3); };
  let Lu = 0, Lv = 0;
  for (let i = 0; i < p.rows; i++) for (let j = 1; j < p.cols; j++) Lu += dist(P(i, j), P(i, j - 1));
  for (let j = 0; j < p.cols; j++) for (let i = 1; i < p.rows; i++) Lv += dist(P(i, j), P(i - 1, j));
  Lu /= p.rows; Lv /= p.cols;
  return [d, Math.max(1, Math.round((d * Lv) / Math.max(Lu, 1e-9)))];
}
const DEF_SHADE = { p: 'holes', d: 12, c: '#f3ead8', o: 1 };
/** Materiales de pantalla: color base, opacidad y cuánta luz dejan pasar (glow). */
const SHADE_MAT = {
  paper: { c: '#f5efe2', o: 1, glow: 0.4 }, fabric: { c: '#e6d9c3', o: 1, glow: 0.3 }, glass: { c: '#d6ecf5', o: 0.35, glow: 0.12 },
  resin: { c: '#f0b465', o: 0.75, glow: 0.5 }, wood: { c: '#9a6a3f', o: 1, glow: 0 },
};
const shadeMapCache = new Map();
/** Textura de color casi blanca (multiplica al color): fibras de papel, trama de tela, veta de madera. */
function shadeMap(m) {
  if (!['paper', 'fabric', 'wood'].includes(m)) return null;
  if (shadeMapCache.has(m)) return shadeMapCache.get(m);
  const N = 256, cv = document.createElement('canvas');
  cv.width = cv.height = N;
  const g = cv.getContext('2d'), img = g.createImageData(N, N), d = img.data;
  let seed = 17;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const ph = Array.from({ length: 6 }, () => rnd() * 6.283);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N;
    let k;
    if (m === 'wood') { const w = v * 9 + 0.35 * Math.sin(2 * Math.PI * u * 2 + ph[0]) + 0.15 * Math.sin(2 * Math.PI * u * 5 + ph[1]); k = 0.72 + 0.28 * Math.pow(0.5 + 0.5 * Math.sin(w * 6.283), 3) + (rnd() - 0.5) * 0.05; }
    else if (m === 'fabric') { const tx = Math.sin(2 * Math.PI * u * 48), ty = Math.sin(2 * Math.PI * v * 48); k = 0.84 + 0.08 * (((Math.floor(u * 48) + Math.floor(v * 48)) % 2 ? tx : ty)) + (rnd() - 0.5) * 0.06; }
    else k = 0.9 + (rnd() - 0.5) * 0.1;
    const o = (y * N + x) * 4;
    d[o] = d[o + 1] = d[o + 2] = Math.max(0, Math.min(255, k * 255)); d[o + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  if (m === 'paper') { // fibras
    g.strokeStyle = 'rgba(0,0,0,0.06)';
    for (let i = 0; i < 260; i++) { const x = rnd() * N, y = rnd() * N, a = rnd() * 6.283, l = 4 + rnd() * 14; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  shadeMapCache.set(m, t);
  return t;
}
// Pincel de material: tras elegir uno, tocar otras pantallas las «pinta»
let matPaint = null;
function shadeMaterialPatch(m) { return m ? { m, c: SHADE_MAT[m].c, o: SHADE_MAT[m].o } : { m: undefined }; }
window.addEventListener('pointerdown', (e) => { // en window: antes que el dibujo (captura en #stage)
  if (!matPaint || !stage.contains(e.target)) return;
  const shades = [...guideObjs.values()].map((o) => o.shade).filter((s) => s && s.visible !== false);
  const hit = castXY(e.clientX, e.clientY).intersectObjects(shades, false)[0];
  if (!hit) { matPaint = null; toast('Pincel de material desactivado'); return; }
  e.stopImmediatePropagation(); e.preventDefault();
  const g = guideById(hit.object.userData.gid);
  if (!g) return;
  run(shadeCmd(g, { ...g.sh }, { ...g.sh, ...shadeMaterialPatch(matPaint) }));
  toast(`Pintado de ${SHADE_MAT_NAME[matPaint]}`);
}, { capture: true });
const SHADE_MAT_NAME = { paper: 'papel', fabric: 'tela', glass: 'vidrio', resin: 'resina', wood: 'madera' };
const activeGuideData = () => (state.activeGuide === 'plane' ? null : guideById(state.activeGuide));
function setSh(g, sh) {
  if (sh) g.sh = { ...sh }; else delete g.sh;
  removeGuideObj(g.id); addGuideObj(g); updateGizmo(); syncLamp(); requestRender();
}
const shadeCmd = (g, before, after) => ({ do: () => setSh(g, after), undo: () => setSh(g, before) });
let shadeEdit = null;
/** Cambia la pantalla de la guía activa: en vivo (commit=false) o como un comando con deshacer. */
function editShade(patch, commit) {
  const g = activeGuideData();
  if (!g) { toast('Activa primero una guía (por ejemplo un torno)'); syncShadeUI(); return; }
  if (!shadeEdit || shadeEdit.g !== g) shadeEdit = { g, before: g.sh ? { ...g.sh } : null };
  const after = patch === null ? null : { ...(g.sh || DEF_SHADE), ...patch };
  if (commit) { run(shadeCmd(g, shadeEdit.before, after)); shadeEdit = null; } else setSh(g, after);
  syncShadeUI();
}
function syncShadeUI() {
  const g = activeGuideData(), sh = g?.sh, v = sh || DEF_SHADE;
  $('#shadeBox').classList.toggle('off', !g);
  $('#shadeHint').textContent = g ? `Guía: ${g.name}` : 'Activa una guía (por ejemplo un torno) para verla como pantalla';
  $('#shadeOn').checked = !!sh;
  $$('#shadePats [data-sp]').forEach((b) => b.classList.toggle('on', !!sh && b.dataset.sp === sh.p));
  $$('#shadeMats [data-sm]').forEach((b) => b.classList.toggle('on', !!sh && b.dataset.sm === (sh.m || 'none')));
  $('#shadeD').value = v.d; $('#shadeDOut').value = v.d;
  $('#shadeO').value = v.o; $('#shadeOOut').value = `${Math.round(v.o * 100)}%`;
  $('#shadeC').value = v.c;
}
$('#shadeOn').onchange = (e) => editShade(e.target.checked ? {} : null, true);
$('#shadePats').onclick = (e) => { const b = e.target.closest('[data-sp]'); if (b) editShade({ p: b.dataset.sp }, true); };
$('#shadeMats').onclick = (e) => {
  const b = e.target.closest('[data-sm]');
  if (!b) return;
  const m = b.dataset.sm === 'none' ? null : b.dataset.sm;
  if (activeGuideData()) editShade(shadeMaterialPatch(m), true);
  matPaint = m;
  if (m) toast(`Pincel de ${SHADE_MAT_NAME[m]}: toca otras pantallas para pintarlas`);
};
for (const [id, key] of [['shadeD', 'd'], ['shadeO', 'o'], ['shadeC', 'c']]) {
  $('#' + id).oninput = (e) => editShade({ [key]: key === 'c' ? e.target.value : +e.target.value }, false);
  $('#' + id).onchange = (e) => editShade({ [key]: key === 'c' ? e.target.value : +e.target.value }, true);
}
/** Lámpara: posición, color, intensidad y ambiente de noche. Las pantallas brillan un poco (luz que las atraviesa). */
function syncLamp() {
  const L = state.lamp, on = L.on && !!L.pos, night = on && L.night;
  bulb.visible = on;
  if (on) bulb.position.fromArray(L.pos).y += L.dy * L.r;
  const col = new THREE.Color(LAMP_TEMPS[L.temp]);
  bulbLight.color.copy(col);
  bulbLight.intensity = on ? L.k * 5 * L.r * L.r : 0;
  bulbLight.shadow.camera.near = L.r * 0.02;
  bulbLight.shadow.camera.far = L.r * 80;
  bulbLight.shadow.camera.updateProjectionMatrix();
  bulbMesh.scale.setScalar(L.r * 0.1);
  bulbMesh.material.color.copy(col).multiplyScalar(2);
  scene.background.setHex(night ? 0x0b0b0e : THEMES[state.light ? 'light' : 'dark'].bg);
  for (const m of matCache.values()) if (m.userData.cutout) m.color.copy(scene.background);
  hemi.intensity = night ? 0.12 : 1.6;
  sun.intensity = night ? 0 : 1.8;
  nightFloor.visible = night;
  floorGrid.visible = $('#grid').checked && !night;
  for (const o of guideObjs.values()) if (o.shade) {
    const gl = SHADE_MAT[guideById(o.shade.userData.gid)?.sh?.m]?.glow ?? 0.22; // cuánta luz deja pasar el material
    o.shade.material.emissive.copy(o.shade.material.color).multiply(col).multiplyScalar(on ? gl * L.k : 0);
  }
  shadowDirty = true;
  requestRender();
}
function placeLamp() {
  const g = activeGuideData(), o = g && guideObjs.get(g.id);
  const box = o ? new THREE.Box3().setFromObject(o.mesh) : new THREE.Box3();
  if (!box.isEmpty()) {
    const s = box.getSize(new THREE.Vector3());
    state.lamp.pos = box.getCenter(new THREE.Vector3()).toArray();
    state.lamp.r = Math.max(0.02, Math.max(s.x, s.y, s.z) / 2);
  } else { state.lamp.pos = controls.target.toArray(); state.lamp.r = halfHeight() * 0.3; }
  state.lamp.dy = 0;
}
function syncLampUI() {
  const L = state.lamp;
  $('#lampOn').checked = L.on; $('#lampNight').checked = L.night;
  $('#lampK').value = L.k; $('#lampKOut').value = `${Math.round(L.k * 100)}%`;
  $('#lampY').value = L.dy; $('#lampYOut').value = L.dy.toFixed(2);
  $$('#lampTemps [data-temp]').forEach((b) => b.classList.toggle('on', b.dataset.temp === L.temp));
  $('#lampBtn').classList.toggle('on', L.on);
}
const lampChanged = () => { syncLamp(); syncLampUI(); saveViewSoon(); };
$('#lampOn').onchange = (e) => {
  state.lamp.on = e.target.checked;
  if (state.lamp.on && (!state.lamp.pos || activeGuideData())) placeLamp();
  if (state.lamp.on) toast(state.lamp.night ? 'Bombilla encendida: dibuja con material Sombreado para ver la luz' : 'Bombilla encendida');
  lampChanged();
};
$('#lampPlace').onclick = () => { placeLamp(); state.lamp.on = true; lampChanged(); };
$('#lampNight').onchange = (e) => { state.lamp.night = e.target.checked; lampChanged(); };
$('#lampK').oninput = (e) => { state.lamp.k = +e.target.value; lampChanged(); };
$('#lampY').oninput = (e) => { state.lamp.dy = +e.target.value; lampChanged(); };
$('#lampTemps').onclick = (e) => { const b = e.target.closest('[data-temp]'); if (b) { state.lamp.temp = b.dataset.temp; lampChanged(); } };

// ---------- Interfaz estilo SketchBook: menú rápido radial, puck, herramientas 3D, pantalla limpia ----------
const RING_R = 126;
$$('#ring [data-lg]').forEach((b, i, all) => { // semicírculo sobre el botón
  const a = Math.PI * (1 - i / (all.length - 1));
  b.style.left = `${Math.cos(a) * RING_R}px`; b.style.top = `${-30 - Math.sin(a) * RING_R}px`;
});
function setLagoon(open) { $('#ring').hidden = !open; $('#lagoon').classList.toggle('open', open); }
$('#lagoonBtn').onclick = () => setLagoon($('#ring').hidden);
function setClean(on) { document.body.classList.toggle('clean', on); if (on) closePanels(); toast(on ? 'Pantalla limpia: el menú rápido la devuelve' : 'Interfaz visible'); }
$('#ring').onclick = (e) => {
  const k = e.target.closest('[data-lg]')?.dataset.lg;
  if (!k) return;
  const keep = k === 'undo' || k === 'redo';
  if (!keep) setLagoon(false);
  if (k === 'undo') undo(); else if (k === 'redo') redo();
  else if (k === 'brush') { selectTool('draw'); togglePanel('brushList'); }
  else if (k === 'color') togglePanel('colorPanel');
  else if (k === 'erase') selectTool('erase');
  else if (k === 'select') selectTool('select');
  else if (k === 'layers') togglePanel('layersPanel');
  else if (k === 'clean') setClean(!document.body.classList.contains('clean'));
  else if (k === 'clear') clearAll();
};
function syncTools3d() {
  const open = !$('#tools3d').hidden;
  $('#more3d').classList.toggle('on', open);
}
$('#more3d').onclick = () => { $('#tools3d').hidden = !$('#tools3d').hidden; syncTools3d(); };
/** Puck: arrastre horizontal = tamaño, vertical = opacidad (eje dominante); toque = color. */
function syncPuck() {
  const t = state.tool, k = colorKey();
  const size = t in state.size ? state.size[t] : 6, { c, o } = currentColor();
  const d = clamp(6 + size * 0.75, 6, 50), dot = $('#puck .pdot');
  Object.assign(dot.style, { width: `${d}px`, height: `${d}px`, background: c, opacity: 0.25 + 0.75 * o, outline: k || selected.size ? '' : '1px dashed var(--dim)' });
}
let puck0 = null;
dragGesture($('#puck'), (dx, dy, st) => {
  if (!puck0) return;
  if (!st.axis) st.axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
  if (st.axis === 'x' && puck0.sizeKey) {
    state.size[puck0.sizeKey] = clamp(Math.round((puck0.size + dx / 6) * 2) / 2, 1, 60);
    syncSize(); toast(`Tamaño ${state.size[puck0.sizeKey]}`);
  } else if (st.axis === 'y' && puck0.colorKey) {
    state.opacity[puck0.colorKey] = clamp(Math.round((puck0.o - dy / 250) * 100) / 100, 0.05, 1);
    updateSwatch(); toast(`Opacidad ${Math.round(state.opacity[puck0.colorKey] * 100)}%`);
  }
  syncPuck();
}, () => {
  const sk = state.tool in state.size ? state.tool : null, ck = colorKey();
  puck0 = sk || ck ? { sizeKey: sk, size: sk ? state.size[sk] : 0, colorKey: ck, o: ck ? state.opacity[ck] : 1 } : null;
  if (!puck0) toast('Elige un pincel para usar el puck');
}, () => { puck0 = null; saveViewSoon(); }, () => togglePanel('colorPanel'));
// Cambios de color en vivo: a la herramienta al momento; a la selección, un solo comando al soltar
let liveColorVal = null;
function liveColor(c) {
  liveColorVal = c;
  const k = colorKey();
  if (k) { state.color[k] = c; updateSwatch(); }
  else { $('#swatch').style.background = c; $('#hex').value = c; }
}
function commitLiveColor() { if (liveColorVal) { const c = liveColorVal; liveColorVal = null; applyBrush({ color: c }); } }

// Rueda de color: anillo de tono + cuadrado saturación/brillo
const wheel = $('#wheel'), wctx = wheel.getContext('2d');
const W2 = wheel.width / 2, RO = W2 - 4, RI = RO - 34, SQ = RI * Math.SQRT2 - 16;
let ringImg = null;
function drawWheel() {
  if (!ringImg) {
    ringImg = wctx.createImageData(wheel.width, wheel.height);
    for (let y = 0; y < wheel.height; y++) for (let x = 0; x < wheel.width; x++) {
      const dx = x - W2, dy = y - W2, r = Math.hypot(dx, dy);
      if (r > RO || r < RI) continue;
      const hex = hsvToHex(((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360, 1, 1), o = (y * wheel.width + x) * 4;
      ringImg.data.set([parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16), 255 * clamp(Math.min(RO - r, r - RI), 0, 1)], o);
    }
  }
  wctx.clearRect(0, 0, wheel.width, wheel.height);
  wctx.putImageData(ringImg, 0, 0);
  const x0 = W2 - SQ / 2, y0 = W2 - SQ / 2;
  const gs = wctx.createLinearGradient(x0, 0, x0 + SQ, 0);
  gs.addColorStop(0, '#fff'); gs.addColorStop(1, hsvToHex(wheelHsv.h, 1, 1));
  wctx.fillStyle = gs; wctx.fillRect(x0, y0, SQ, SQ);
  const gv = wctx.createLinearGradient(0, y0, 0, y0 + SQ);
  gv.addColorStop(0, 'rgba(0,0,0,0)'); gv.addColorStop(1, '#000');
  wctx.fillStyle = gv; wctx.fillRect(x0, y0, SQ, SQ);
  const mark = (x, y) => { wctx.lineWidth = 4; wctx.strokeStyle = '#fff'; wctx.beginPath(); wctx.arc(x, y, 10, 0, 7); wctx.stroke(); wctx.lineWidth = 1.5; wctx.strokeStyle = '#000'; wctx.stroke(); };
  const a = (wheelHsv.h * Math.PI) / 180, rm = (RO + RI) / 2;
  mark(W2 + Math.cos(a) * rm, W2 + Math.sin(a) * rm);
  mark(x0 + wheelHsv.s * SQ, y0 + (1 - wheelHsv.v) * SQ);
}
let wheelDrag = null;
function wheelAt(e) {
  const r = wheel.getBoundingClientRect(), k = wheel.width / r.width;
  const x = (e.clientX - r.left) * k, y = (e.clientY - r.top) * k, dx = x - W2, dy = y - W2;
  if (!wheelDrag) wheelDrag = Math.hypot(dx, dy) >= RI - 2 ? 'hue' : 'sv';
  if (wheelDrag === 'hue') wheelHsv.h = ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360;
  else { wheelHsv.s = clamp((x - (W2 - SQ / 2)) / SQ, 0, 1); wheelHsv.v = clamp(1 - (y - (W2 - SQ / 2)) / SQ, 0, 1); }
  liveColor(hsvToHex(wheelHsv.h, wheelHsv.s, wheelHsv.v));
  drawWheel();
}
wheel.addEventListener('pointerdown', (e) => { wheelDrag = null; try { wheel.setPointerCapture(e.pointerId); } catch { /* sin captura */ } wheelAt(e); });
wheel.addEventListener('pointermove', (e) => { if (wheelDrag) wheelAt(e); });
const wheelEnd = () => { if (wheelDrag) { wheelDrag = null; commitLiveColor(); } };
wheel.addEventListener('pointerup', wheelEnd); wheel.addEventListener('pointercancel', wheelEnd);

// Pinceles guardados (localStorage, validados al leer)
const PRESET_KEY = 'trazo3d-presets';
const DEFAULT_PRESETS = [
  { name: 'Boceto fino', brush: 'pen', size: 2, color: '#1d1d1f', o: 0.85, pressure: true },
  { name: 'Tinta', brush: 'ink', size: 4, color: '#1d1d1f', o: 1, pressure: true },
  { name: 'Rotulador gris', brush: 'marker', size: 8, color: '#a3a3ad', o: 0.6, pressure: false },
  { name: 'Luz naranja', brush: 'glow', size: 14, color: '#ffb347', o: 1, pressure: true },
];
function loadPresets() { try { const raw = localStorage.getItem(PRESET_KEY); return raw === null ? DEFAULT_PRESETS.slice() : sanitizePresets(JSON.parse(raw)); } catch { return DEFAULT_PRESETS.slice(); } }
function storePresets(list) { try { localStorage.setItem(PRESET_KEY, JSON.stringify(list)); } catch { toast('No se pudieron guardar los pinceles'); } }
function renderPresets() {
  const list = loadPresets();
  $('#presetList').innerHTML = list.length ? list.map((p, i) => `<div class="preset"><button class="use" data-i="${i}">${icon(BRUSH_INFO[p.brush][0])}<span class="dot" style="background:${p.color};opacity:${0.3 + 0.7 * p.o}"></span>${p.name.replace(/[<>&"]/g, '')} <small>${p.size}px</small></button><button data-del="${i}" title="Borrar">${icon('x')}</button></div>`).join('') : '<div class="help">Sin pinceles guardados</div>';
}
$('#presetList').onclick = (e) => {
  const use = e.target.closest('[data-i]'), del = e.target.closest('[data-del]');
  const list = loadPresets();
  if (del) { list.splice(+del.dataset.del, 1); storePresets(list); renderPresets(); return; }
  if (!use) return;
  const p = list[+use.dataset.i];
  Object.assign(state, { pressure: p.pressure });
  state.size[p.brush] = p.size; state.color[p.brush] = p.color; state.opacity[p.brush] = p.o; state.mat[p.brush] = p.mat; state.pat[p.brush] = { ...p.pat };
  syncPressure(); setBrush(p.brush); closePanels(); toast(`Pincel: ${p.name}`);
};
$('#savePreset').onclick = () => {
  const b = state.brush, list = loadPresets();
  const name = `${BRUSH_INFO[b][1]} ${state.size[b]}px`;
  list.unshift({ name, brush: b, size: state.size[b], color: state.color[b], o: state.opacity[b], pressure: state.pressure, mat: state.mat[b], pat: { ...state.pat[b] } });
  storePresets(sanitizePresets(list)); renderPresets(); toast('Pincel guardado');
};

$$('#tools [data-tool]').forEach((b) => (b.onclick = () => selectTool(b.dataset.tool)));
$$('#planes [data-plane]').forEach((b) => (b.onclick = () => { if (b.dataset.plane === 'auto') setAutoPlane(!state.plane.auto); else { state.plane.auto = false; usePlane(b.dataset.plane); } }));
$('#planeChip').onclick = () => togglePanel('planePanel');

// Cubo de vista: gira con la cámara; tocar una cara lleva a esa vista
function updateCube() {
  camera.updateMatrixWorld();
  const m = new THREE.Matrix4().extractRotation(camera.matrixWorldInverse).elements.slice();
  for (const i of [1, 4, 6, 9, 13, 7]) m[i] = -m[i]; // S·R·S con S = diag(1,-1,1): CSS tiene y hacia abajo
  $('#viewCube .cube').style.transform = `translateZ(-32px) matrix3d(${m.map((x) => x.toFixed(5)).join(',')})`;
}
$('#viewCube').onclick = (e) => { const f = viewCubeFace(e.target.closest('[data-face]')?.dataset.face); if (f) view(f.dir, f.key); };

// Mini tutorial (primera vez; también desde el menú)
const TUT = [
  ['Dibujas sobre una hoja', 'La hoja de color es donde cae tu trazo. Azul = frente, rojo = lado, verde = suelo. En modo Auto cambia sola al girar la vista.'],
  ['Gira y mueve la hoja', 'Gira con 1 dedo y haz zoom con 2. Arrastra la flecha recta para acercar o alejar la hoja; la flecha circular la gira (↔) o inclina (↕), y tocarla la endereza.'],
  ['Dibuja encima de lo hecho', 'Toca dos veces un trazo con el dedo: la hoja se coloca ahí. El cubo de la esquina te lleva a cada vista.'],
];
let tutStep = 0;
function showTutorial(i) {
  tutStep = i;
  $('#tutorial').hidden = i >= TUT.length;
  if (i >= TUT.length) { try { localStorage.setItem('trazo3d-tut', '1'); } catch { /* sin almacenamiento */ } return; }
  $('#tutorial .tstep').textContent = `${i + 1}/${TUT.length} · ${TUT[i][0]}`;
  $('#tutorial .ttext').textContent = TUT[i][1];
  $('#tNext').textContent = i === TUT.length - 1 ? 'Empezar' : 'Siguiente';
}
$('#tNext').onclick = () => showTutorial(tutStep + 1);
$('#tSkip').onclick = () => showTutorial(TUT.length);
$('#showTut').onclick = () => { closePanels(); showTutorial(0); };
$('#depth').oninput = (e) => { state.plane.pivot.addScaledVector(frame.n, +e.target.value - frame.n.dot(state.plane.pivot)); usePlane(); };
$('#yaw').oninput = (e) => { state.plane.yaw = +e.target.value; state.plane.auto = false; usePlane(); };
$('#tilt').oninput = (e) => { state.plane.tilt = +e.target.value; state.plane.auto = false; usePlane(); };
$('#alignView').onclick = () => {
  Object.assign(state.plane, { key: 'view', yaw: 0, tilt: 0, auto: false });
  state.plane.viewQ.copy(camera.quaternion);
  state.plane.pivot.copy(controls.target);
  usePlane();
};
$('#resetRot').onclick = () => { Object.assign(state.plane, { yaw: 0, tilt: 0 }); usePlane(); };
$('#snapPts').onchange = (e) => { state.snapPts = e.target.checked; };
$('#snapGrid').onchange = (e) => { state.snapGrid = e.target.checked; };
$('#assist').onclick = (e) => { state.assist = !state.assist; e.currentTarget.classList.toggle('on', state.assist); toast(state.assist ? 'Asistente de formas activado' : 'Asistente desactivado'); };
$('#mirrorOn').onchange = (e) => { state.mirror.on = e.target.checked; syncMirror(); };
$$('#mirrorPanel [data-axis]').forEach((b) => (b.onclick = () => { state.mirror[b.dataset.axis] = !state.mirror[b.dataset.axis]; state.mirror.on = true; syncMirror(); }));
$('#radialN').oninput = (e) => { state.mirror.n = +e.target.value; syncMirror(); };
$('#radialAxis').onclick = (e) => { const b = e.target.closest('[data-rax]'); if (b) { state.mirror.rax = b.dataset.rax; syncMirror(); } };
$('#symCenter').onclick = () => { state.mirror.c = controls.target.toArray().map((x) => Math.round(x / STEP) * STEP); syncMirror(); toast('Centro de simetría en el centro de la vista'); };
$('#symOrigin').onclick = () => { state.mirror.c = [0, 0, 0]; syncMirror(); };
function buildRadialVis() {
  const a = new THREE.Vector3(...MIRROR_AXES[state.mirror.rax]), c = new THREE.Vector3(...state.mirror.c), n = radialN(), L = 5;
  const u = new THREE.Vector3(...(state.mirror.rax === 'y' ? [1, 0, 0] : [0, 1, 0])), pts = [c.clone().addScaledVector(a, -L * 1.4), c.clone().addScaledVector(a, L * 1.4)];
  for (let k = 0; k < n; k++) pts.push(c.clone(), c.clone().addScaledVector(u.clone().applyAxisAngle(a, (2 * Math.PI * k) / n), L));
  radialVis.geometry.dispose(); // setFromPoints reutiliza el buffer: con otro número de puntos fallaría
  radialVis.geometry = new THREE.BufferGeometry().setFromPoints(pts);
}
function syncMirror() {
  const M = state.mirror;
  M.n = Number.isInteger(M.n) ? clamp(M.n, 1, 24) : 1;
  if (!(M.rax in MIRROR_AXES)) M.rax = 'y';
  if (!(Array.isArray(M.c) && M.c.length === 3 && M.c.every(Number.isFinite))) M.c = [0, 0, 0];
  $('#radialN').value = M.n; $('#radialNOut').value = M.n > 1 ? M.n : 'No';
  $$('#radialAxis [data-rax]').forEach((b) => b.classList.toggle('on', b.dataset.rax === M.rax));
  buildRadialVis();
  $('#mirrorOn').checked = state.mirror.on;
  $$('#mirrorPanel [data-axis]').forEach((b) => b.classList.toggle('on', state.mirror[b.dataset.axis]));
  $('#mirrorBtn').classList.toggle('on', (state.mirror.on && 'xyz'.split('').some((k) => state.mirror[k])) || radialN() > 1);
  updateHelpers();
  saveViewSoon();
}
$('#size').oninput = (e) => { if (state.tool in state.size) { state.size[state.tool] = +e.target.value; $('#sizeNum').value = e.target.value; saveViewSoon(); } };
$('#sizeNum').onchange = (e) => { if (state.tool in state.size) { state.size[state.tool] = clamp(Math.round((+e.target.value || 1) * 2) / 2, 1, 60); syncSize(); saveViewSoon(); } };
$$('#subbar [data-shape]').forEach((b) => (b.onclick = () => setShape(b.dataset.shape)));
function setShape(s) { state.shape = s; $$('#subbar [data-shape]').forEach((b) => b.classList.toggle('on', b.dataset.shape === s)); updateSwatch(); }
$('#shapeFill').onclick = (e) => { state.shapeFill = !state.shapeFill; e.currentTarget.classList.toggle('on', state.shapeFill); selectTool(state.tool); };
$$('#subbar [data-erase]').forEach((b) => (b.onclick = () => setEraseMode(b.dataset.erase)));
function setEraseMode(m) { state.eraseMode = m; $$('#subbar [data-erase]').forEach((b) => b.classList.toggle('on', b.dataset.erase === m)); }
$$('#subbar [data-gmode]').forEach((b) => (b.onclick = () => setGuideMode(b.dataset.gmode, true)));
function syncLatheAxis() { $('#latheAxis').hidden = !(state.tool === 'guide' && state.guideMode === 'lathe'); }
function setGuideMode(m, hint) {
  state.guideMode = m;
  $$('#subbar [data-gmode]').forEach((b) => b.classList.toggle('on', b.dataset.gmode === m));
  if (m === 'move') tc.setMode('translate');
  if (hint) {
    if (m === 'move' && !activeGuideObj()) toast('Primero crea o activa una guía');
    else if (m === 'draw') toast('Dibuja una curva: la guía sale perpendicular a la vista');
    else if (m === 'bend') toast('Dibuja el recorrido: la guía se dobla desde su borde naranja');
    else if (m === 'lathe') toast('Torno: dibuja medio perfil a un lado de la línea del eje');
  }
  syncLatheAxis();
  updateGizmo();
}
$$('#subbar [data-prim]').forEach((b) => (b.onclick = () => createPrimitive(b.dataset.prim)));
$('#segs').oninput = (e) => { $('#segsOut').value = e.target.value; };
$('#segs').onchange = (e) => {
  state.segs = +e.target.value;
  const g = guideById(state.activeGuide);
  if (g?.prim) run(updateGuideCmd(g, guideShape(g), { ...guideShape(g), segs: state.segs, patches: primitivePatches(g.prim, state.segs) }));
};
$('#gOpacity').oninput = (e) => {
  const g = guideById(state.activeGuide);
  if (!g) return;
  g.opacity = +e.target.value;
  styleGuide(g);
  requestRender();
  saveDocSoon();
};
$('#usePlane').onclick = () => { usePlane(); toast('Dibujando en el plano'); };
$('#delGuide').onclick = () => { const g = guideById(state.activeGuide); if (g) run(removeGuideCmd(g)); else toast('No hay guía activa'); };
$('#undo').onclick = undo;
$('#redo').onclick = redo;
$('#bloom').onchange = (e) => { state.bloom = e.target.checked; requestRender(); };
$('#dark').onchange = (e) => applyTheme(!e.target.checked);
$('#shadows').onchange = (e) => { state.shadows = e.target.checked; shadowDirty = true; requestRender(); saveViewSoon(); };
for (const k of ['az', 'el']) $('#sun' + k).oninput = (e) => { state.sun[k] = +e.target.value; syncSun(); shadowDirty = true; requestRender(); saveViewSoon(); };
function syncSun() {
  $('#shadows').checked = state.shadows;
  $('#sunaz').value = state.sun.az; $('#sunazOut').value = `${state.sun.az}°`;
  $('#sunel').value = state.sun.el; $('#sunelOut').value = `${state.sun.el}°`;
}
$('#grid').onchange = () => updateHelpers();
$('#fingerDraw').onchange = (e) => { state.fingerDraw = e.target.checked; };
/** Limpiar todo: trazos y guías en un solo paso (se puede deshacer); apaga bombilla, espejo y mandala. */
function clearAll() {
  const all = allData();
  closePanels(); setLagoon(false);
  if (!all.length && !guides.length) { toast('Ya está todo limpio'); return; }
  if (!confirm(`¿Limpiar todo? Se borran ${all.length} trazos y ${guides.length} guías (se puede deshacer).`)) return;
  const cmds = [...(all.length ? [removeMany(all)] : []), ...[...guides].reverse().map((g) => removeGuideCmd(g))];
  run({ do: () => cmds.forEach((c) => c.do()), undo: () => [...cmds].reverse().forEach((c) => c.undo()) });
  Object.assign(state.lamp, { on: false });
  Object.assign(state.mirror, { on: false, n: 1 });
  syncLamp(); syncLampUI(); syncMirror(); usePlane();
  toast('Todo limpio · Deshacer lo recupera');
}
$('#clearAll').onclick = clearAll;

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
// Guías
function renderGuides() {
  const row = (id, extra) => `<div class="layer guide-row${state.activeGuide === id ? ' active' : ''}" data-id="${id}">${extra}<button data-act="use" class="name"></button>${id === 'plane' ? '' : `<button data-act="ren" title="Renombrar">${icon('edit')}</button><button data-act="del" title="Eliminar guía">${icon('trash')}</button>`}</div>`;
  $('#guideList').innerHTML = row('plane', `<button disabled>${icon('plane')}</button>`)
    + guides.map((g) => row(g.id, `<button data-act="vis" class="${g.visible ? '' : 'off'}" title="Mostrar/ocultar">${icon('eye')}</button>`)).join('');
  $$('#guideList .layer').forEach((r) => { r.querySelector('.name').textContent = r.dataset.id === 'plane' ? 'Plano de trabajo' : guideById(r.dataset.id).name; });
  const g = guideById(state.activeGuide);
  $('#gOpacity').value = g ? g.opacity : 0.25;
  $('#gOpacity').disabled = !g;
  $('#delGuide').disabled = !g;
  if (g?.segs) { $('#segs').value = g.segs; $('#segsOut').value = g.segs; }
}
$('#guideList').onclick = (e) => {
  const b = e.target.closest('button[data-act]');
  if (!b) return;
  const id = b.closest('.layer').dataset.id;
  const g = guideById(id);
  const act = b.dataset.act;
  if (act === 'use') { state.activeGuide = id; if (g) g.visible = true; }
  else if (act === 'vis') { g.visible = !g.visible; }
  else if (act === 'ren') { const name = prompt('Nombre de la guía', g.name); if (name && name.trim()) run(renameCmd(g, g.name, name.trim().slice(0, 60))); return; }
  else if (act === 'del') { run(removeGuideCmd(g)); return; }
  updatePlane();
  renderGuides();
  updateGizmo();
  saveDocSoon();
  saveViewSoon();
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
const HELPERS0 = [workGrid, floorGrid, hoverDot, snapDot, tcHelper, sheet, groundLine, planeHandle, rotHandle, ...Object.values(mirrorVis)];
let HELPERS = HELPERS0;
function cleanView(on) {
  if (on) HELPERS = [...HELPERS0, ...[...guideObjs.values()].flatMap((o) => [o.mesh, o.lines, ...(o.edge ? [o.edge] : [])])]; // ayudas de guía, no sus pantallas
  if (on) { cleanView.saved = HELPERS.map((o) => o.visible); HELPERS.forEach((o) => (o.visible = false)); for (const s of strokes.values()) s.mesh.material = matFor(s.data); }
  else { HELPERS.forEach((o, i) => (o.visible = cleanView.saved[i])); refreshSelection(); }
}
$('#exportPng').onclick = () => {
  closePanels();
  cleanView(true);
  draw();
  const url = canvas.toDataURL('image/png');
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
  setTimeout(() => {
    r.recorder.stop();
    camera.position.copy(controls.target).add(r.from);
    controls.update();
    cleanView(false);
    $('#recOverlay').hidden = true;
  }, 150);
}
$('#saveFile').onclick = () => {
  closePanels();
  const url = URL.createObjectURL(new Blob([serialize(allData(), layers, guides)], { type: 'application/json' }));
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
    toast(`${doc.strokes.length} trazos, ${doc.guides.length} guías` + (doc.dropped ? ` · ${doc.dropped} inválidos descartados` : '') + (doc.reassigned ? ` · ${doc.reassigned} sin capa reasignados` : ''));
  } catch (err) { toast('No se pudo abrir: ' + err.message); }
};
function loadDoc(doc) {
  for (const id of [...strokes.keys()]) removeStroke(id);
  for (const g of layerGroups.values()) strokeRoot.remove(g);
  layerGroups.clear();
  for (const id of [...guideObjs.keys()]) removeGuideObj(id);
  selected.clear();
  layers = doc.layers;
  layers.forEach((l) => groupFor(l.id));
  fixActive();
  guides = doc.guides;
  guides.forEach(addGuideObj);
  if (!guideById(state.activeGuide)) state.activeGuide = 'plane';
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
const saveDocSoon = debounce(() => { if (restored) kv('readwrite', 'doc', serialize(allData(), layers, guides)).catch((e) => toast('Error al guardar: ' + e.message)); }, 600);
const saveViewSoon = debounce(() => {
  if (!restored) return;
  const P = state.plane;
  kv('readwrite', 'view', {
    cam: persp.position.toArray(), target: controls.target.toArray(), fov: persp.fov, ortho: state.ortho, orthoCam: ortho.position.toArray(), orthoH: ortho.top, orthoZoom: ortho.zoom,
    plane: { key: P.key, yaw: P.yaw, tilt: P.tilt, pivot: P.pivot.toArray(), viewQ: P.viewQ.toArray(), auto: P.auto }, activeLayer: state.activeLayer, activeGuide: state.activeGuide,
    mirror: { ...state.mirror }, shadows: state.shadows, sun: { ...state.sun }, lamp: { ...state.lamp },
    brush: { brush: state.brush, size: { ...state.size }, color: { ...state.color }, opacity: { ...state.opacity }, mat: { ...state.mat }, pat: JSON.parse(JSON.stringify(state.pat)), pressure: state.pressure, stab: state.stab, light: state.light },
  }).catch(() => {});
}, 800);

/** Ajustes de pincel guardados (validados campo a campo; lo inválido se ignora). */
function restoreBrush(b) {
  if (!b || typeof b !== 'object') return;
  for (const k in state.size) if (Number.isFinite(b.size?.[k])) state.size[k] = clamp(b.size[k], 1, 60);
  for (const k in state.color) if (/^#[0-9a-f]{6}$/i.test(b.color?.[k])) state.color[k] = b.color[k];
  for (const k in state.opacity) if (Number.isFinite(b.opacity?.[k])) state.opacity[k] = clamp(b.opacity[k], 0.05, 1);
  for (const k in state.mat) if (MATS.includes(b.mat?.[k])) state.mat[k] = b.mat[k];
  for (const k in state.pat) { const q = sanitizePresets([{ name: '', brush: 'pen', size: 1, color: '#000000', o: 1, pat: b.pat?.[k] }])[0].pat; if (b.pat?.[k]) state.pat[k] = q; }
  if (typeof b.pressure === 'boolean') state.pressure = b.pressure;
  if (Number.isFinite(b.stab)) { state.stab = clamp(b.stab, 0, 0.95); $('#stab').value = state.stab; $('#stabOut').value = `${Math.round(state.stab * 100)}%`; }
  if (BRUSHES.includes(b.brush)) state.brush = b.brush;
  if (typeof b.light === 'boolean') state.light = b.light;
}
async function restore() {
  try {
    const text = await kv('readonly', 'doc');
    if (text) {
      const doc = deserialize(text);
      loadDoc(doc);
      if (doc.dropped) toast(`${doc.dropped} elementos dañados descartados`);
    }
    const v = await kv('readonly', 'view');
    if (v) {
      persp.position.fromArray(v.cam);
      if (v.fov) { persp.fov = clamp(+v.fov, 12, 100); persp.updateProjectionMatrix(); }
      controls.target.fromArray(v.target);
      controls.update();
      if (v.ortho) { setOrtho(true); ortho.position.fromArray(v.orthoCam); fitOrtho(v.orthoH); ortho.zoom = v.orthoZoom; ortho.updateProjectionMatrix(); controls.update(); }
      const P = v.plane;
      if (P && (P.key in BASES || P.key === 'view')) {
        Object.assign(state.plane, { key: P.key, yaw: +P.yaw || 0, tilt: +P.tilt || 0, auto: P.auto !== false });
        state.plane.pivot.fromArray(P.pivot);
        state.plane.viewQ.fromArray(P.viewQ);
      }
      if (layerById(v.activeLayer)) state.activeLayer = v.activeLayer;
      if (guideById(v.activeGuide)) state.activeGuide = v.activeGuide;
      if (v.mirror) Object.assign(state.mirror, v.mirror);
      restoreBrush(v.brush);
      if (typeof v.shadows === 'boolean') state.shadows = v.shadows;
      if (Number.isFinite(v.sun?.az)) state.sun.az = clamp(v.sun.az, -180, 180);
      if (Number.isFinite(v.sun?.el)) state.sun.el = clamp(v.sun.el, 5, 90);
      const L = v.lamp;
      if (L && typeof L === 'object') Object.assign(state.lamp, {
        on: L.on === true, night: L.night !== false, temp: L.temp in LAMP_TEMPS ? L.temp : 'warm',
        k: Number.isFinite(L.k) ? clamp(L.k, 0.1, 3) : 1, r: Number.isFinite(L.r) && L.r > 0 ? L.r : 1, dy: Number.isFinite(L.dy) ? clamp(L.dy, -1, 1) : 0,
        pos: Array.isArray(L.pos) && L.pos.length === 3 && L.pos.every(Number.isFinite) ? L.pos : null,
      });
    }
  } catch (e) { toast('No se pudo cargar el dibujo guardado: ' + e.message); }
  restored = true;
  applyTheme(state.light);
  syncSun();
  syncLamp(); syncLampUI();
  updateCube();
  let seen = false; try { seen = !!localStorage.getItem('trazo3d-tut'); } catch { /* sin almacenamiento */ }
  if (!seen) showTutorial(0);
  shadowDirty = true;
  syncPressure();
  setBrush(state.brush);
  syncMirror();
  updatePlane();
  renderLayers();
  renderGuides();
  updateGizmo();
}

layers.forEach((l) => groupFor(l.id));
setShape('line');
setTcMode('translate');
setSelMode('add');
setEraseMode('partial');
setGuideMode('draw', false);
updatePlane();
applyTheme(true);
setBrush('pen');
restore();

if ('serviceWorker' in navigator && isSecureContext) {
  // Versión nueva publicada → el service worker nuevo toma el control → recargar una vez para usarla (el dibujo ya está guardado)
  const hadController = !!navigator.serviceWorker.controller;
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController && !reloading) { reloading = true; location.reload(); } });
  navigator.serviceWorker.register('sw.js').then((r) => r.update()).catch(() => {});
}
