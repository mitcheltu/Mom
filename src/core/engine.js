// Renderer, active view, frame loop, pointer input and raycasting helpers.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { updateTweens } from './tween.js';

export const canvas = document.getElementById('gl');
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const view = {
  scene: new THREE.Scene(),
  camera: new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 500),
};

const composer = new EffectComposer(renderer);
const renderPass = new RenderPass(view.scene, view.camera);
const bloomPass = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.8, 0.6, 0.8);
composer.addPass(renderPass);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());
let useBloom = false;

export function setView(scene, camera, { bloom = 0, bloomThreshold = 0.8 } = {}) {
  view.scene = scene;
  view.camera = camera;
  renderPass.scene = scene;
  renderPass.camera = camera;
  useBloom = bloom > 0;
  bloomPass.strength = bloom;
  bloomPass.threshold = bloomThreshold;
  resize();
}
export const getView = () => view;

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h);
  composer.setSize(w, h);
  const cam = view.camera;
  if (cam.isPerspectiveCamera) {
    cam.aspect = w / h;
    // On screens narrower than the scene needs (cam.userData.minAspect), widen the vertical FOV
    // so the same horizontal slice of the scene stays visible — phones in portrait included.
    const base = cam.userData.baseFov ?? (cam.userData.baseFov = cam.fov);
    const need = cam.userData.minAspect ?? 1.5;
    if (cam.aspect < need) {
      const halfH = Math.tan((base * Math.PI) / 360) * need; // horizontal half-extent at `need`
      cam.fov = Math.min(105, (Math.atan(halfH / cam.aspect) * 360) / Math.PI);
    } else cam.fov = base;
    cam.updateProjectionMatrix();
  }
}
addEventListener('resize', resize);
// phones fire resize late after rotating; re-check once things settle
addEventListener('orientationchange', () => setTimeout(resize, 250));
export const isNarrow = () => innerWidth / innerHeight < 1.1;
export const isSmall = () => Math.min(innerWidth, innerHeight) < 520;

// ---------- frame loop ----------
const frameFns = new Set();
export function onFrame(fn) {
  frameFns.add(fn);
  return () => frameFns.delete(fn);
}
export const time = { t: 0, dt: 0 };
const clock = new THREE.Clock();
function tick(dt) {
  time.dt = dt;
  time.t += dt;
  updateTweens(dt);
  for (const fn of [...frameFns]) {
    try {
      fn(dt, time.t);
    } catch (e) {
      console.error(e);
    }
  }
  if (useBloom) composer.render(dt);
  else renderer.render(view.scene, view.camera);
}
renderer.setAnimationLoop(() => tick(Math.min(clock.getDelta(), 0.05)));
// dev-only: lets automated tests advance frames when the browser throttles rendering
if (import.meta.env.DEV) window.__tick = tick;
if (import.meta.env.DEV) queueMicrotask(() => (window.__eng = { toScreen, hitTarget, pointer }));

// ---------- pointer ----------
export const pointer = {
  x: innerWidth / 2,
  y: innerHeight / 2,
  ndc: new THREE.Vector2(),
  down: false,
  lastActive: performance.now(),
};
const listeners = { down: new Set(), move: new Set(), up: new Set() };
export function onPointer(type, fn) {
  listeners[type].add(fn);
  return () => listeners[type].delete(fn);
}
function upd(e) {
  pointer.x = e.clientX;
  pointer.y = e.clientY;
  pointer.ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
}
function emit(type, e) {
  for (const fn of [...listeners[type]]) {
    try {
      fn(pointer, e);
    } catch (err) {
      console.error(err);
    }
  }
}
canvas.addEventListener('pointerdown', (e) => {
  upd(e);
  pointer.down = true;
  pointer.lastActive = performance.now();
  try {
    canvas.setPointerCapture(e.pointerId);
  } catch {}
  emit('down', e);
});
canvas.addEventListener('pointermove', (e) => {
  upd(e);
  if (pointer.down) pointer.lastActive = performance.now();
  emit('move', e);
});
const up = (e) => {
  upd(e);
  if (!pointer.down) return;
  pointer.down = false;
  pointer.lastActive = performance.now();
  emit('up', e);
};
canvas.addEventListener('pointerup', up);
canvas.addEventListener('pointercancel', up);
window.addEventListener('pointerdown', () => (pointer.lastActive = performance.now()), true);
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

// ---------- raycasting ----------
const raycaster = new THREE.Raycaster();
function isVisible(o) {
  while (o) {
    if (!o.visible) return false;
    o = o.parent;
  }
  return true;
}
export function raycast(objects, ndc = pointer.ndc) {
  raycaster.setFromCamera(ndc, view.camera);
  const list = Array.isArray(objects) ? objects : [objects];
  const hits = raycaster.intersectObjects(list.filter(Boolean), true);
  return hits.find((h) => isVisible(h.object) && !h.object.userData.noPick) || null;
}
/** Which of `objects` (top-level) is under the pointer? */
export function hitTarget(objects, ndc) {
  const h = raycast(objects, ndc);
  if (!h) return null;
  let o = h.object;
  while (o && !objects.includes(o)) o = o.parent;
  return o ? { target: o, hit: h } : null;
}
/** Walk up from a hit object to find userData[key]. */
export function findTag(o, key) {
  while (o) {
    if (o.userData[key] !== undefined) return o.userData[key];
    o = o.parent;
  }
  return undefined;
}
export function rayPlane(plane, ndc = pointer.ndc) {
  raycaster.setFromCamera(ndc, view.camera);
  const v = new THREE.Vector3();
  return raycaster.ray.intersectPlane(plane, v) ? v : null;
}
const _v = new THREE.Vector3();
/** Screen position (px) of an Object3D, Vector3 or {x,y} screen point. */
export function toScreen(at, offsetY = 0) {
  if (at && at.isObject3D) at.getWorldPosition(_v);
  else if (at && at.isVector3) _v.copy(at);
  else if (at && typeof at.x === 'number' && at.z === undefined) return { x: at.x, y: at.y, behind: false };
  else _v.set(0, 0, 0);
  _v.y += offsetY;
  _v.project(view.camera);
  return { x: ((_v.x + 1) / 2) * innerWidth, y: ((1 - _v.y) / 2) * innerHeight, behind: _v.z > 1 };
}

/** Collects cleanup functions for a stage. */
export class Scope {
  constructor() {
    this.fns = [];
  }
  add(fn) {
    this.fns.push(fn);
    return fn;
  }
  frame(fn) {
    return this.add(onFrame(fn));
  }
  dispose() {
    while (this.fns.length) {
      try {
        this.fns.pop()();
      } catch (e) {
        console.error(e);
      }
    }
  }
}

export function disposeScene(scene) {
  scene.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material && o.material.userData?.unique) o.material.dispose();
    if (o.material?.map && o.material.userData?.unique) o.material.map.dispose();
  });
}
