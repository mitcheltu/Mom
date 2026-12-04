// Stage 6 (final): a polaroid wall with fairy lights. Click a photo to bring it close.
import * as THREE from 'three';
import { setView, Scope, onPointer, hitTarget, pointer } from '../core/engine.js';
import { makeWorld } from '../core/world.js';
import { box, ball, mesh, mat, at, grp, proxy } from '../core/models.js';
import { el, fadeIn, celebrate, instruction } from '../core/ui.js';
import { tween, ease } from '../core/tween.js';
import { sfx } from '../core/sfx.js';
import { resetProgress } from '../core/save.js';
import { config } from '../config.js';

// Each polaroid takes the shape of its photo, so nothing is ever cropped.
const PPU = 440; // canvas pixels per world unit
const MAX_W = 1.05, MAX_H = 1.1; // largest photo area (world units)
const SIDE = 0.06, BOTTOM = 0.17;

function loadImage(src) {
  return new Promise((res) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = () => res(null);
    img.src = src;
  });
}

function polaroid(img, caption, i) {
  const aspect = img ? img.width / img.height : 1;
  const k = Math.min(MAX_W / aspect, MAX_H);
  const pw = aspect * k, ph = k; // photo size in world units
  const w = pw + SIDE * 2, h = ph + SIDE + BOTTOM;
  const c = document.createElement('canvas');
  c.width = Math.round(w * PPU);
  c.height = Math.round(h * PPU);
  const x = c.getContext('2d');
  x.fillStyle = '#fffdf8';
  x.fillRect(0, 0, c.width, c.height);
  const ox = SIDE * PPU, oy = SIDE * PPU, sw = pw * PPU, sh = ph * PPU;
  if (img) {
    x.drawImage(img, ox, oy, sw, sh); // whole photo, no crop
  } else {
    x.fillStyle = ['#ff8fa3', '#ffd166', '#8fd6b4', '#7ab8ff', '#c39bff'][i % 5];
    x.fillRect(ox, oy, sw, sh);
    x.font = '160px serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText('💕', c.width / 2, oy + sh / 2);
  }
  if (caption) {
    x.fillStyle = '#3b3350';
    x.font = '700 52px Caveat';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText(caption, c.width / 2, oy + sh + (BOTTOM * PPU) / 2 + 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return { texture: t, w, h };
}

export async function wall() {
  const scope = new Scope();
  const w = makeWorld(scope, {
    ground: null, decor: false, clouds: false, fog: false, sky: '#24161f',
    camPos: [0, 2.6, 7.4], look: [0, 2.5, 0], hemi: 0.9, sun: 0.9, sunPos: [0, 6, 8],
  });
  const S = w.scene;
  at(box(20, 10, 0.2, '#3a2532'), 0, 3, -0.4, S);
  at(box(20, 0.2, 8, '#2a1b24'), 0, -0.1, 2, S);
  const lamp = new THREE.PointLight('#ffcf8a', 5, 14, 1.4);
  lamp.position.set(0, 4.5, 3);
  S.add(lamp);

  await document.fonts.load('700 52px Caveat').catch(() => {});
  const photos = config.photos;
  const images = await Promise.all(photos.map((p) => loadImage(p.src)));

  // strings
  // Fewer photos per string on narrow screens (phones get a tall wall that fits portrait)
  const aspect0 = innerWidth / innerHeight;
  const perRowMax = aspect0 < 0.75 ? 3 : aspect0 < 1.2 ? 4 : 6;
  const rows = Math.ceil(photos.length / perRowMax);
  const perRow = Math.ceil(photos.length / rows);
  const ROW_GAP = 1.8;
  const ROPE_W = perRow * 1.75;
  const topY = 1.5 + (rows - 1) * ROW_GAP;
  const bottomY = 1.5 - 1.45;
  const midY = (topY + bottomY) / 2;
  // fit the whole wall by camera distance (both axes), leaving room for the title and hint
  const fitW = ROPE_W / 2 + 0.35, fitH = ((topY - bottomY) / 2 + 0.25) / 0.7;
  const T = Math.tan((22.5 * Math.PI) / 180);
  w.camera.userData.minAspect = 0.01;
  const fitDist = () => Math.max(fitH / T, fitW / (T * w.camera.aspect));
  // aim a touch low so the wall sits between the title and the hint at the bottom
  const camY = midY - 0.35;
  w.camera.position.set(0, camY, fitDist());
  w.look.set(0, camY, 0);
  const ropeMat = mat('#d8c3a5');
  const cards = [];
  const lights = [];
  for (let r = 0; r < rows; r++) {
    const y0 = topY - r * ROW_GAP;
    const pts = [];
    for (let i = 0; i <= 30; i++) {
      const t = i / 30;
      pts.push(new THREE.Vector3(-ROPE_W / 2 + t * ROPE_W, y0 - Math.sin(t * Math.PI) * 0.3, 0));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const rope = new THREE.Mesh(new THREE.TubeGeometry(curve, 60, 0.012, 4), ropeMat);
    S.add(rope);
    // fairy lights along the rope
    for (let i = 0; i < 22; i++) {
      const p = curve.getPoint(i / 21);
      const col = ['#ffd27a', '#ffb3c4', '#fff1c2'][i % 3];
      const b = ball(0.045, new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 2.5 }), 0);
      b.material.userData.unique = true;
      at(b, p.x, p.y - 0.05, p.z + 0.02, S);
      b.userData.phase = Math.random() * 6;
      lights.push(b);
    }
    const count = Math.min(perRow, photos.length - r * perRow);
    for (let k = 0; k < count; k++) {
      const idx = r * perRow + k;
      const t = 0.5 + (k - (count - 1) / 2) / perRow; // centre short rows
      const p = curve.getPoint(t);
      const pivot = grp(S, p.x, p.y, 0.03);
      const pol = polaroid(images[idx], photos[idx].caption, idx);
      const card = grp(pivot, 0, -(pol.h / 2 + 0.04), 0);
      const front = mesh(new THREE.PlaneGeometry(pol.w, pol.h), new THREE.MeshStandardMaterial({ map: pol.texture, roughness: 0.8 }));
      front.material.userData.unique = true;
      front.position.z = 0.012;
      card.add(front);
      at(box(pol.w, pol.h, 0.02, '#f2ede4'), 0, 0, 0, card);
      at(box(0.07, 0.22, 0.06, '#c98f5a'), 0, pol.h / 2 - 0.01, 0.04, card); // clothespin
      card.add(at(proxy(Math.max(pol.w, pol.h) * 0.6), 0, 0, 0.1));
      card.userData.halfH = pol.h / 2 + 0.04;
      card.userData.size = [pol.w, pol.h];
      pivot.rotation.z = (Math.random() - 0.5) * 0.2;
      pivot.userData = { phase: Math.random() * 6, baseRot: pivot.rotation.z, home: pivot.position.clone() };
      card.userData.pivot = pivot;
      cards.push(card);
    }
  }

  let focused = null;
  scope.frame((dt, t) => {
    lights.forEach((b) => (b.material.emissiveIntensity = 1.2 + Math.max(0, Math.sin(t * 2.5 + b.userData.phase)) * 2.5));
    cards.forEach((c) => {
      const pv = c.userData.pivot;
      if (c !== focused && !c.userData.moving) pv.rotation.z = pv.userData.baseRot + Math.sin(t * 1.2 + pv.userData.phase) * 0.05;
    });
    // gentle parallax
    if (!focused && !cards.some((c) => c.userData.moving)) {
      w.camera.position.x += ((pointer.ndc.x || 0) * 0.6 - w.camera.position.x) * 0.03;
      w.camera.position.z += (fitDist() - w.camera.position.z) * 0.1; // re-fit if the phone rotates
      w.look.x = w.camera.position.x * 0.5;
    }
  });

  setView(S, w.camera, { bloom: 0.7, bloomThreshold: 0.96 });
  const ui = el('div', 'stage-ui');
  el('div', 'wall-title', `Happy Birthday, ${config.momName} ❤️`, ui);
  const replay = el('button', 'mute-btn', '↺', ui);
  replay.style.left = '16px';
  replay.style.right = 'auto';
  replay.addEventListener('click', () => {
    resetProgress();
    location.href = location.pathname;
  });
  const say = instruction(ui, 'bottom');
  await fadeIn(1);
  say.set('Tap a photo to see it up close 📸');
  celebrate(['💕', '📸', '✨']);

  const focusCard = async (c) => {
    const pv = c.userData.pivot;
    focused = c;
    c.userData.moving = true;
    sfx.whoosh();
    // close enough to fill the screen, never so close the photo is cut off
    const [cw, ch] = c.userData.size;
    const d = Math.max(2.0, (cw * 0.575 + 0.12) / (T * w.camera.aspect), (ch * 0.575 + 0.35) / T);
    const target = w.camera.position.clone().add(new THREE.Vector3(0, c.userData.halfH * 1.15, -d));
    await Promise.all([
      tween(pv.position, { x: target.x, y: target.y, z: target.z }, 0.6, ease.outBack),
      tween(pv.rotation, { z: 0 }, 0.6),
      tween(pv.scale, { x: 1.15, y: 1.15, z: 1.15 }, 0.6),
    ]);
    c.userData.moving = false;
  };
  const unfocus = async (c) => {
    const pv = c.userData.pivot;
    c.userData.moving = true;
    focused = null;
    const h = pv.userData.home;
    await Promise.all([
      tween(pv.position, { x: h.x, y: h.y, z: h.z }, 0.5, ease.inOutCubic),
      tween(pv.scale, { x: 1, y: 1, z: 1 }, 0.5),
    ]);
    c.userData.moving = false;
  };
  scope.add(onPointer('move', () => {
    document.getElementById('gl').style.cursor = focused || hitTarget(cards) ? 'pointer' : '';
  }));
  scope.add(onPointer('down', () => {
    if (cards.some((c) => c.userData.moving)) return;
    if (focused) return unfocus(focused);
    const h = hitTarget(cards);
    if (h) focusCard(h.target);
  }));
  // final stage: stays here forever
  await new Promise(() => {});
}
