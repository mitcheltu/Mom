// Stage 3: bake Mom's chestnut cake in the kitchen.
import * as THREE from 'three';
import { Scope, setView, disposeScene, onPointer, rayPlane, pointer } from '../core/engine.js';
import { makeWorld } from '../core/world.js';
import {
  box, ball, cyl, cone, mesh, mat, umat, at, grp, proxy, makeBowl, setBowlFill, makeSack, puff, burst,
} from '../core/models.js';
import { makeJar, makeBottle } from './props.js';
import { makeChestnutCake } from './cake.js';
import { tapTimes, stir, swipe, collect, clickOn, dragTo } from '../core/interact.js';
import {
  el, pop, fadeIn, fadeOut, setHint, clearHint, progressRing, banner, celebrate, instruction, targetTag, nameTag,
} from '../core/ui.js';
import { tween, ease, wait, animate, hop } from '../core/tween.js';
import { sfx } from '../core/sfx.js';
import { config } from '../config.js';

const K = config.tuning.kitchen;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const wpos = (o) => o.getWorldPosition(new THREE.Vector3());
const rnd = (a, b) => a + Math.random() * (b - a);
const TOP = 1.0; // counter top height
const BACK = -0.75; // back row of ingredients
const FRONT = 0.15; // work row

const STEPS = [
  'Preheat the oven',
  'Cream butter + chestnut purée',
  'Separate eggs, add sugar + rum',
  'Add flour, salt + baking soda',
  'Whip egg whites to stiff peaks',
  'Fold in the whites',
  'Pour into 2 pans',
  'Bake 35 minutes',
  'Trim + slice into 4 layers',
  'Stack the layers',
  'Frost with mascarpone cream',
  'Pipe the chestnut topping',
];

function squash(obj, amt = 0.25, dur = 0.25) {
  const sy = obj.scale.y, sx = obj.scale.x, sz = obj.scale.z;
  return animate(dur, (e, r) => {
    const k = Math.sin(r * Math.PI) * amt;
    obj.scale.set(sx * (1 + k * 0.6), sy * (1 - k), sz * (1 + k * 0.6));
  });
}
function popIn(obj, s = 1, dur = 0.5) {
  obj.scale.setScalar(0.01);
  return tween(obj.scale, { x: s, y: s, z: s }, dur, ease.outBack);
}
/** Shrink something away once it's been used, so the counter never gets crowded. */
async function poofAway(scene, obj) {
  const s = obj.scale.x;
  puff(scene, wpos(obj).add(V(0, 0.2, 0)), { n: 4, size: 0.12, color: '#ffffff' });
  await tween(obj.scale, { x: s * 0.01, y: s * 0.01, z: s * 0.01 }, 0.35, ease.inCubic);
  obj.visible = false;
}

function buildKitchen(S) {
  at(box(18, 0.2, 12, '#e8d2b4'), 0, -0.1, 0, S).castShadow = false;
  at(box(18, 8, 0.2, '#fff6ea'), 0, 4, -1.6, S);
  for (let x = -8; x <= 8; x += 0.6) for (let y = 1.1; y < 2.9; y += 0.6) {
    at(box(0.56, 0.56, 0.04, (Math.round(x / 0.6) + Math.round(y / 0.6)) % 2 ? '#d8f0ea' : '#ffffff'), x, y, -1.48, S).castShadow = false;
  }
  for (let i = 0; i < 4; i++) {
    at(box(1.7, 1.4, 0.8, '#f6c9a8'), -4 + i * 1.85, 4.2, -1.1, S);
    at(ball(0.06, '#b07a4a', 0), -4 + i * 1.85 + 0.6, 3.7, -0.68, S);
  }
  // counter: x -4.6..3.0, z -1.6..0.8
  at(box(7.6, TOP - 0.1, 2.3, '#f6c9a8'), -0.8, (TOP - 0.1) / 2, -0.45, S);
  at(box(7.8, 0.1, 2.5, '#f4efe8'), -0.8, TOP - 0.05, -0.45, S);
}

function makeOven() {
  const g = new THREE.Group();
  at(box(1.9, 2.0, 1.8, '#e9eef2'), 0, 1.0, 0, g);
  at(box(1.9, 0.35, 0.05, '#c9d2db'), 0, 1.82, 0.91, g);
  const winMat = umat('#2a2a30', { emissive: '#000000' });
  const door = grp(g, 0, 0.2, 0.92);
  at(box(1.6, 1.3, 0.06, '#dfe6ec'), 0, 0.65, 0, door);
  at(mesh(new THREE.BoxGeometry(1.1, 0.7, 0.07), winMat), 0, 0.7, 0.01, door);
  at(box(1.1, 0.08, 0.1, '#9aa7b5'), 0, 1.2, 0.07, door);
  const dial = grp(g, -0.5, 1.82, 0.95);
  const d = cyl(0.13, 0.13, 0.08, '#4a4f58', 10);
  d.rotation.x = Math.PI / 2;
  dial.add(d);
  at(box(0.03, 0.12, 0.03, '#ff6f8e'), 0, 0.06, 0.05, dial);
  dial.add(proxy(0.28));
  for (const x of [0, 0.4]) {
    const k = cyl(0.1, 0.1, 0.06, '#9aa7b5', 8);
    k.rotation.x = Math.PI / 2;
    at(k, x, 1.82, 0.95, g);
  }
  const light = new THREE.PointLight('#ff8a3c', 0, 3);
  light.position.set(0, 0.9, 1.3);
  g.add(light);
  g.add(at(proxy(1.2), 0, 1, 0.4));
  return { group: g, door, dial, winMat, light };
}

function makePan() {
  const g = new THREE.Group();
  const side = mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.22, 20, 1, true), umat('#b9c2cc', { side: THREE.DoubleSide, metalness: 0.5, roughness: 0.4 }));
  side.position.y = 0.11;
  g.add(side);
  at(cyl(0.45, 0.45, 0.02, '#a9b2bc', 20), 0, 0.01, 0, g);
  const batter = cyl(0.43, 0.43, 0.1, '#e2b57a', 20);
  batter.position.y = 0.06;
  batter.visible = false;
  g.add(batter);
  const cake = grp(g, 0, 0, 0);
  at(cyl(0.44, 0.44, 0.22, '#d9a86a', 20), 0, 0.11, 0, cake);
  const dome = mesh(new THREE.SphereGeometry(0.44, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat('#c98f4f'));
  dome.scale.y = 0.35;
  at(dome, 0, 0.22, 0, cake);
  cake.visible = false;
  g.userData = { side: g.children[0], base: g.children[1], batter, cake, dome };
  return g;
}

/** Runs the whole kitchen sequence. Returns when the cake is finished. */
export async function kitchen() {
  const scope = new Scope();
  const w = makeWorld(scope, {
    ground: null, decor: false, clouds: false, fog: false, sky: '#fff1e4',
    camPos: [0.4, 3.4, 6.1], look: [0.4, 1.2, -0.15], minAspect: 0.8, sunPos: [2, 9, 6], hemi: 1.7, sun: 1.8,
  });
  const S = w.scene;
  buildKitchen(S);
  const oven = makeOven();
  at(oven.group, 4.0, 0, -0.5, S);

  // ---------- ingredients (back row) ----------
  const puree = makeBowl(0.32, '#ffd6e0');
  at(puree, -3.3, TOP, BACK, S);
  setBowlFill(puree, 0.7, '#a8703f');
  const butter = box(0.45, 0.28, 0.3, '#ffe28a');
  at(butter, -2.55, TOP + 0.14, BACK, S);
  const carton = box(0.95, 0.12, 0.5, '#d9c7a8');
  at(carton, -1.75, TOP + 0.06, BACK, S);
  const eggs = [];
  for (let i = 0; i < 4; i++) {
    const e = ball(0.11, '#fff6e6', 1);
    e.scale.set(0.85, 1.1, 0.85);
    const eg = grp(S, -2.08 + i * 0.22, TOP + 0.2, BACK);
    eg.add(e);
    eg.add(proxy(0.16));
    eggs.push(eg);
  }
  const sugar = makeJar('#fffaf0', '#8fd6b4');
  at(sugar, -0.95, TOP, BACK, S);
  const rum = makeBottle();
  rum.scale.setScalar(0.8);
  at(rum, -0.4, TOP, BACK, S);
  const flour = makeSack();
  flour.scale.setScalar(0.55);
  at(flour, 0.2, TOP, BACK, S);
  const salt = makeJar('#ffffff', '#7ab8ff');
  salt.scale.setScalar(0.6);
  at(salt, 0.8, TOP, BACK, S);
  const soda = makeJar('#ffffff', '#ff9e6b');
  soda.scale.setScalar(0.6);
  at(soda, 1.3, TOP, BACK, S);
  const masc = makeBowl(0.26, '#ffffff');
  at(masc, 1.9, TOP, BACK, S);
  setBowlFill(masc, 0.7, '#fff6dc');
  const choc = grp(S, 2.55, TOP, BACK);
  at(box(0.5, 0.08, 0.3, '#fff3dc'), 0, 0.04, 0, choc);
  for (let i = 0; i < 3; i++) at(box(0.14, 0.04, 0.24, '#fffaf0'), -0.16 + i * 0.16, 0.09, 0, choc);
  [puree, flour, sugar, rum, salt, soda, masc].forEach((o) => o.add(at(proxy(0.36), 0, 0.3, 0)));
  butter.add(proxy(0.32));
  choc.add(proxy(0.32));

  // ---------- work row ----------
  const big = makeBowl(0.6, '#9ed8e6');
  at(big, -0.15, TOP, FRONT, S);
  big.add(at(proxy(0.7), 0, 0.3, 0));
  const small = makeBowl(0.4, '#ffd6e0');
  at(small, -1.75, TOP, FRONT + 0.1, S);
  small.add(at(proxy(0.5), 0, 0.2, 0));
  const pans = [makePan(), makePan()];
  at(pans[0], 1.3, TOP, FRONT + 0.1, S);
  at(pans[1], 2.35, TOP, FRONT + 0.1, S);

  // ---------- UI ----------
  const ui = el('div', 'stage-ui');
  const labels = [];
  const label = (o, text, y = 0.6) => labels.push(nameTag(o, text, { offsetY: y, parent: ui }));
  label(puree, 'Chestnut purée', 0.75);
  label(butter, 'Butter', 0.45);
  label(carton, 'Eggs', 0.55);
  label(sugar, 'Sugar', 0.85);
  label(rum, 'Rum', 0.95);
  label(flour, 'Flour', 1.0);
  label(salt, 'Salt', 0.6);
  label(soda, 'Baking soda', 0.85);
  label(masc, 'Mascarpone', 0.6);
  label(choc, 'White chocolate', 0.4);
  label(big, 'Mixing bowl', -0.25);
  label(small, 'Egg whites', -0.25);
  label(pans[0], 'Cake pan', -0.2);
  label(pans[1], 'Cake pan', -0.2);
  label(oven.group, 'Oven', 2.3);

  const card = el('div', 'recipe-card', '<h3>🌰 Chestnut Cake</h3>', ui);
  const items = STEPS.map((s) => el('div', 'rc-step', s, card));
  const step = (i, text) => {
    items.forEach((it, j) => (it.className = 'rc-step' + (j < i ? ' done' : j === i ? ' now' : '')));
    say.set(`<small>Step ${i + 1} of ${STEPS.length}</small>${text}`);
  };
  const say = instruction(ui, 'top');

  // Narrow screens (phones) can't show the whole counter at a useful size, so the camera
  // glides to whatever she needs to touch next (the midpoint, for drags).
  let follow = true;
  const _a = new THREE.Vector3(), _b = new THREE.Vector3();
  scope.frame(() => {
    if (!follow) return;
    let tx = 0.4;
    const act = window.__act;
    if (w.camera.aspect < 1.3 && act?.at?.isObject3D) {
      act.at.getWorldPosition(_a);
      if (act.to?.isObject3D) _a.lerp(act.to.getWorldPosition(_b), 0.5);
      tx = Math.max(-2.6, Math.min(3.4, _a.x));
    }
    w.camera.position.x += (tx - w.camera.position.x) * 0.06;
    w.look.x += (tx - w.look.x) * 0.06;
  });

  setView(S, w.camera);
  await fadeIn();
  const intro = el('div', 'case-card cake-intro', `<div class="icons">🌰🎂</div><h2>Let’s bake Mom’s<br>Chestnut Cake!</h2>`, ui);
  sfx.pop();
  await wait(2.4);
  intro.classList.add('out');
  setTimeout(() => intro.remove(), 400);

  const bigP = () => wpos(big);
  // Hold the item above the bowl, tip its opening TOWARD the bowl centre, and pour a stream in.
  const pourInto = async (obj, target, tilt = 1.6, color = '#ffffff') => {
    const tp = wpos(target);
    const over = tp.clone().add(V(0.5, 1.15, 0));
    await hop(obj, over, 0.5, 0.45);
    await tween(obj.rotation, { z: Math.abs(tilt) }, 0.3);
    sfx.splash();
    const mouth = over.clone().add(V(-0.35, 0.05, 0));
    const into = tp.clone().add(V(0, 0.32, 0));
    for (let i = 0; i < 8; i++) {
      const d = ball(0.05, color, 0);
      d.position.copy(mouth);
      d.userData.noPick = true;
      S.add(d);
      wait(i * 0.04).then(() => hop(d, into.clone().add(V(rnd(-0.08, 0.08), 0, rnd(-0.08, 0.08))), 0.05, 0.3).then(() => S.remove(d)));
    }
    await wait(0.55);
    await tween(obj.rotation, { z: 0 }, 0.25);
  };
  const intoBowl = (obj, opts = {}) => dragTo(obj, big, { targetOffsetY: 0.3, label: 'Drag me', dropLabel: 'Into the bowl', ...opts });

  // 1 — preheat the oven
  step(0, 'Preheat the oven to 350°F — tap the dial');
  await tapTimes(oven.dial, K.dialTaps, (c, n) => {
    sfx.tick();
    tween(oven.dial.rotation, { z: -(c / n) * Math.PI * 1.2 }, 0.25, ease.outBack);
    oven.winMat.emissive.set('#ff7a2a');
    oven.winMat.emissiveIntensity = (c / n) * 0.9;
    oven.light.intensity = (c / n) * 3;
  }, { label: `Tap the dial ×${K.dialTaps}`, labelY: 0.55 });
  pop('350°F 🔥', oven.dial, { cls: 'chip', offsetY: 0.3, dur: 1.8 });
  sfx.ding();
  await wait(0.5);

  // 2 — butter + chestnut purée
  step(1, 'Drag the butter and chestnut purée into the mixing bowl');
  await intoBowl(butter);
  sfx.plop();
  await hop(butter, bigP().add(V(0, 0.25, 0)), 0.4, 0.3);
  butter.visible = false;
  setBowlFill(big, 0.25, '#ffe28a');
  await intoBowl(puree);
  await pourInto(puree, big, 1.6, '#a8703f');
  setBowlFill(big, 0.4, '#a8703f');
  setBowlFill(puree, 0);
  poofAway(S, puree);
  say.set('<small>Step 2 of 12</small>Stir in circles to cream them together');
  await stir(big, K.creamTurns, (p) => setBowlFill(big, 0.4, new THREE.Color('#a8703f').lerp(new THREE.Color('#c99a68'), p).getStyle()), { offsetY: 0.3, label: 'Stir in circles' });

  // 3 — separate eggs, sugar + rum
  step(2, 'Crack the eggs — yolks go in the big bowl, whites in the small bowl');
  let whites = 0;
  const yolks = [];
  const drip = (from, to) => {
    const d = ball(0.08, '#f4f1e6', 0);
    d.position.copy(from);
    S.add(d);
    hop(d, to, 0.5, 0.45).then(() => S.remove(d));
  };
  await collect(eggs, (eg) => {
    sfx.crack();
    const above = bigP().add(V(rnd(-0.2, 0.2), 0.8, 0));
    hop(eg, above, 0.5, 0.35).then(() => {
      burst(S, above, { color: '#fff6e6', n: 6, size: 0.05 });
      eg.visible = false;
      const yolk = ball(0.08, '#ffc21a', 1);
      yolks.push(yolk);
      at(yolk, above.x, above.y, above.z, S);
      hop(yolk, bigP().add(V(rnd(-0.2, 0.2), 0.32, rnd(-0.15, 0.15))), 0.1, 0.35).then(() => (yolk.scale.y = 0.5));
      drip(above, wpos(small).add(V(0, 0.25, 0)));
      whites++;
      setBowlFill(small, 0.1 + whites * 0.08, '#f4f1e6');
    });
  }, { label: 'Tap each egg', labelY: 0.5 });
  await wait(0.7);
  poofAway(S, carton);
  say.set('<small>Step 3 of 12</small>Now the sugar and a splash of rum');
  await intoBowl(sugar);
  await pourInto(sugar, big, 1.8, '#ffffff');
  burst(S, bigP().add(V(0, 0.4, 0)), { color: '#ffffff', n: 10, size: 0.04 });
  poofAway(S, sugar);
  await intoBowl(rum);
  await pourInto(rum, big, 2.0, '#c8761e');
  pop('🥃', big, { offsetY: 0.8 });
  poofAway(S, rum);
  await stir(big, K.yolkTurns, (p) => {
    setBowlFill(big, 0.45, new THREE.Color('#c99a68').lerp(new THREE.Color('#ddb07a'), p).getStyle());
    yolks.forEach((y) => (y.visible = p < 0.5));
  }, { offsetY: 0.3, label: 'Stir in circles' });
  yolks.forEach((y) => (y.visible = false));

  // 4 — dry ingredients
  step(3, 'Add the flour (salt + baking soda follow)');
  await intoBowl(flour);
  await pourInto(flour, big, 2.2, '#fbf6ea');
  puff(S, bigP().add(V(0, 0.5, 0)), { n: 10, size: 0.18, rise: 1.5 });
  sfx.whoosh();
  poofAway(S, flour);
  for (const o of [salt, soda]) {
    await pourInto(o, big, 2.0, '#ffffff');
    burst(S, bigP().add(V(0, 0.45, 0)), { color: '#ffffff', n: 6, size: 0.03 });
    sfx.pop();
    poofAway(S, o);
  }
  setBowlFill(big, 0.6, '#e6c48e');

  // 5 — whip the whites
  step(4, 'Whip the egg whites until stiff peaks form (keep going!)');
  const peaks = grp(small);
  for (let i = 0; i < 7; i++) {
    const c = cone(0.09, 0.26, '#ffffff', 6);
    const a = (i / 7) * Math.PI * 2;
    at(c, Math.cos(a) * 0.15 * (i ? 1 : 0), 0.22, Math.sin(a) * 0.15 * (i ? 1 : 0), peaks);
  }
  peaks.scale.set(1, 0.01, 1);
  await stir(small, K.whipTurns, (p) => {
    setBowlFill(small, 0.4 + p * 0.25, '#ffffff');
    peaks.scale.set(1, Math.max(0.01, p), 1);
  }, { offsetY: 0.3, label: 'Whisk in circles' });
  // the upside-down test
  await tween(small.position, { y: TOP + 1.2 }, 0.4, ease.outCubic);
  await tween(small.rotation, { x: Math.PI }, 0.5, ease.inOutCubic);
  pop('Stiff peaks! 👌', small, { cls: 'chip', offsetY: 0.6, dur: 1.6 });
  sfx.sparkle();
  await wait(0.9);
  await tween(small.rotation, { x: 0 }, 0.4);
  await tween(small.position, { y: TOP }, 0.3, ease.outBounce);

  // 6 — fold
  step(5, 'Pour the whites into the batter and fold gently');
  await intoBowl(small, { label: 'Drag the whites' });
  await pourInto(small, big, 1.9, '#ffffff');
  peaks.visible = false;
  setBowlFill(small, 0);
  poofAway(S, small);
  setBowlFill(big, 0.7, '#f0dcb4');
  await stir(big, K.foldTurns, (p) => setBowlFill(big, 0.7, new THREE.Color('#f0dcb4').lerp(new THREE.Color('#e2b57a'), p).getStyle()), { offsetY: 0.3, label: 'Fold gently' });

  // 7 — pour into pans
  step(6, 'Pour the batter into the 2 cake pans');
  await tapTimes(big, 2, (c) => {
    const pan = pans[c - 1];
    const pp = wpos(pan);
    sfx.splash();
    pan.userData.batter.visible = true;
    pan.userData.batter.scale.y = 0.01;
    tween(pan.userData.batter.scale, { y: 1 }, 0.5);
    setBowlFill(big, 0.7 - c * 0.3);
    for (let i = 0; i < 4; i++) {
      const d = ball(0.08, '#e2b57a', 0);
      d.position.copy(bigP().add(V(0.3, 0.5, 0)));
      S.add(d);
      hop(d, pp.clone().add(V(rnd(-0.2, 0.2), 0.15, 0)), 0.5, 0.3 + i * 0.05).then(() => S.remove(d));
    }
  }, { offsetY: 0.3, label: 'Tap to pour ×2' });
  await wait(0.5);
  setBowlFill(big, 0);
  poofAway(S, big);

  // 8 — bake
  step(7, 'Put the pans in the oven');
  await clickOn([oven.group], { label: 'Tap the oven', labelY: 2.4 });
  await tween(oven.door.rotation, { x: 1.4 }, 0.4);
  const op = wpos(oven.group);
  const slot = (i) => V(op.x + (i ? 0.38 : -0.38), 0.85, op.z);
  const front = (i) => V(op.x + (i ? 0.38 : -0.38), 0.85, op.z + 1.5);
  for (let i = 0; i < 2; i++) {
    await hop(pans[i], front(i), 0.6, 0.5);
    await tween(pans[i].position, slot(i), 0.35, ease.inOutCubic);
    pans[i].visible = false;
  }
  await tween(oven.door.rotation, { x: 0 }, 0.3);
  sfx.thud();
  say.set('<small>Step 8 of 12</small>Baking… don’t open the oven!');
  const timer = el('div', 'timer', '35:00', ui);
  let peek = 0;
  const offPeek = onPointer('down', () => {
    const r = new THREE.Raycaster();
    r.setFromCamera(pointer.ndc, w.camera);
    if (!r.intersectObject(oven.group, true).length) return;
    peek++;
    sfx.wrong();
    pop(['🙅 Not yet!', '🚫 Patience!', '⏳ Almost!', '🙅‍♀️ Don’t peek!'][peek % 4], oven.group, { cls: 'chip', offsetY: 2.4 });
    animate(0.4, (e, r2) => (oven.group.rotation.z = Math.sin(r2 * Math.PI * 6) * 0.02 * (1 - r2)));
  });
  let last = -1;
  await animate(K.bakeSeconds, (e, r) => {
    const secs = Math.round((1 - r) * 35 * 60);
    const m = Math.floor(secs / 60), s = secs % 60;
    timer.textContent = `⏲️ ${m}:${String(s).padStart(2, '0')}`;
    oven.winMat.emissiveIntensity = 0.8 + Math.sin(r * 40) * 0.15;
    if (m !== last) {
      last = m;
      sfx.tick();
    }
  });
  offPeek();
  timer.remove();
  sfx.ding();
  say.set('<small>Step 8 of 12</small>Ding! Take the cakes out');
  await clickOn([oven.group], { label: 'Tap the oven', labelY: 2.4 });
  await tween(oven.door.rotation, { x: 1.4 }, 0.4);
  puff(S, op.clone().add(V(0, 1.0, 1.2)), { n: 8, size: 0.2 });
  const board = grp(S, 0.85, TOP, FRONT);
  at(box(3.9, 0.08, 1.15, '#c98f5a'), 0, 0.04, 0, board);
  board.add(at(proxy(1.3), 0, 0.3, 0));
  await popIn(board);
  const cakeSpots = [V(0.35, TOP + 0.08, FRONT), V(1.45, TOP + 0.08, FRONT)];
  for (let i = 0; i < 2; i++) {
    const p = pans[i];
    p.userData.batter.visible = false;
    p.userData.cake.visible = true;
    p.position.copy(slot(i));
    p.visible = true;
    await tween(p.position, front(i), 0.35, ease.inOutCubic);
    await hop(p, cakeSpots[i], 0.8, 0.55);
  }
  await tween(oven.door.rotation, { x: 0 }, 0.3);
  oven.winMat.emissiveIntensity = 0;
  oven.light.intensity = 0;
  pop('😍', pans[0], { cls: 'big', offsetY: 0.8 });
  await wait(0.4);

  // 9 — trim + slice
  step(8, 'Swipe across the cakes to trim the tops and slice the layers');
  pans.forEach((p) => {
    p.userData.side.visible = false;
    p.userData.base.visible = false;
  });
  const layers = [];
  let split = false;
  const layerX = [-0.6, 0.35, 1.3, 2.25];
  await swipe(board, K.sliceSwipes, (c) => {
    if (c === 1) {
      pans.forEach((pk) => {
        const d = pk.userData.dome;
        S.attach(d);
        hop(d, wpos(d).add(V(0, 0.6, 0.4)), 0.3, 0.35).then(() => poofAway(S, d));
      });
      pop('😋 snack!', board, { cls: 'chip', offsetY: 0.9 });
      sfx.crunch();
    } else if (!split) {
      split = true;
      pans.forEach((pk, i) => {
        const p = wpos(pk);
        pk.visible = false;
        for (const j of [0, 1]) {
          const d = cyl(0.42, 0.42, 0.1, '#d9a86a', 20);
          at(d, p.x, p.y + 0.06 + j * 0.12, p.z, S);
          layers.push(d);
          hop(d, V(layerX[i * 2 + j], TOP + 0.13, FRONT), 0.5, 0.45);
        }
      });
      sfx.crunch();
    } else {
      layers.forEach((l) => squash(l, 0.3));
    }
  }, { offsetY: 0.3, label: 'Swipe to slice' });
  await wait(0.6);

  // 10 — stack on the turntable
  step(9, 'Stack it up: sponge, chestnut purée, cream… ×3');
  const tt = grp(S, -2.35, TOP, FRONT - 0.3);
  at(cyl(0.25, 0.35, 0.12, '#9aa7b5', 12), 0, 0.06, 0, tt);
  const plate = grp(tt, 0, 0.15, 0);
  at(cyl(0.98, 0.98, 0.05, '#ffffff', 28), 0, 0, 0, plate);
  tt.add(at(proxy(1.0), 0, 0.4, 0));
  labels.push(nameTag(tt, 'Cake stand', { offsetY: -0.15, parent: ui }));
  await popIn(tt);
  const cake = makeChestnutCake();
  cake.group.position.y = 0.03;
  plate.add(cake.group);
  cake.pieces.forEach((p) => (p.visible = false));
  cake.coat.visible = false;
  cake.borders.visible = false;
  cake.toppers.visible = false;
  await tapTimes(tt, cake.pieces.length, (c) => {
    const piece = cake.pieces[c - 1];
    if (piece.userData.kind === 'sponge') {
      const L = layers.shift();
      if (L) hop(L, wpos(piece).add(V(0, 0.4, 0)), 0.6, 0.25).then(() => (L.visible = false));
    }
    const ry = piece.userData.restY;
    const kind = piece.userData.kind;
    pop(kind === 'sponge' ? 'sponge' : kind === 'puree' ? 'chestnut' : 'cream', piece, { cls: 'chip small', offsetY: 0.5, dur: 0.9 });
    wait(kind === 'sponge' ? 0.25 : 0).then(() => {
      piece.visible = true;
      piece.position.y = ry + 0.8;
      sfx.plop();
      tween(piece.position, { y: ry }, 0.3, ease.outBounce);
    });
  }, { offsetY: 0.6, label: 'Tap to stack', labelY: 1.6 });
  layers.forEach((l) => (l.visible = false));
  poofAway(S, board);
  await wait(0.6);

  // 11 — frost
  step(10, 'Mascarpone + white chocolate = frosting. Spin to frost!');
  const cakeTop = wpos(cake.group).add(V(0, cake.H + 0.4, 0));
  await Promise.all([hop(masc, cakeTop, 1, 0.7), hop(choc, cakeTop.clone().add(V(0.15, 0, 0)), 1, 0.75)]);
  masc.visible = false;
  choc.visible = false;
  sfx.plop();
  cake.coat.visible = true;
  cake.coat.material.opacity = 0;
  await stir(tt, K.frostTurns, (p, da) => {
    plate.rotation.y += da;
    cake.coat.material.opacity = Math.min(1, p * 1.1);
  }, { offsetY: 0.6, label: 'Spin in circles', labelY: 1.6 });
  cake.coat.material.opacity = 1;
  cake.coat.material.transparent = false;
  cake.borders.visible = true;
  cake.borders.children.forEach((b, i) => {
    b.scale.setScalar(0.01);
    wait(i * 0.02).then(() => tween(b.scale, { x: 1, y: 1, z: 1 }, 0.3, ease.outBack));
  });
  sfx.sparkle();
  await wait(1);

  // 12 — pipe the Mont Blanc topping
  step(11, 'Hold and drag over the top to pipe the chestnut strands');
  labels.forEach((l) => l.remove());
  const tp = wpos(tt);
  follow = false;
  await w.fly([tp.x, 4.7, tp.z + 2.7], [tp.x, 2.1, tp.z], 1);
  await pipe(cake, tt);
  cake.settleToppers();
  cake.toppers.visible = true;
  cake.toppers.children.forEach((t, i) => {
    const y = t.position.y;
    t.position.y += 1.2;
    wait(i * 0.15).then(() => tween(t.position, { y }, 0.5, ease.outBounce));
  });
  await wait(0.8);
  items.forEach((it) => (it.className = 'rc-step done'));
  say.set('Mom’s Chestnut Cake is ready! 🌰🎂');
  sfx.fanfare();
  celebrate(['🌰', '🎂', '✨']);
  scope.frame((dt) => (plate.rotation.y += dt * 0.6));
  await banner('🎂 Ta-da!', { dur: 2 });
  await wait(0.4);
  await fadeOut();
  ui.remove();
  scope.dispose();
  disposeScene(S);

  // hold + drag over the top to pipe strands
  function pipe(cake, tt) {
    return new Promise((res) => {
      const topWorld = wpos(cake.group).y + cake.topY;
      const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -topWorld);
      const ring = progressRing(tt, 1.9);
      const tag = targetTag(tt, 'Hold & drag here', { offsetY: 1.5, parent: ui });
      setHint({ gesture: 'circle', at: tt, offsetY: cake.topY + 0.2 });
      window.__act = { kind: 'pipe', at: tt, offsetY: cake.topY + 0.2 };
      let down = false;
      let lastT = 0;
      let n = 0;
      const local = new THREE.Vector3();
      const addAt = () => {
        const p = rayPlane(plane);
        if (!p) return;
        cake.group.worldToLocal(local.copy(p));
        const r = Math.hypot(local.x, local.z);
        if (r > cake.R * 1.1) return;
        const k = Math.min(1, (cake.R * 0.6) / Math.max(r, 0.001));
        cake.addStrand(local.x * k, local.z * k);
        n++;
        ring.set(n / K.pipeStrands);
        if (n % 3 === 0) sfx.tick();
        if (n >= K.pipeStrands) finish();
      };
      const offs = [
        onPointer('down', () => {
          down = true;
          tag.style.display = 'none';
          addAt();
        }),
        onPointer('up', () => (down = false)),
        onPointer('move', () => {
          if (!down) return;
          const now = performance.now();
          if (now - lastT > 45) {
            lastT = now;
            addAt();
          }
        }),
      ];
      let finished = false;
      function finish() {
        if (finished) return;
        finished = true;
        offs.forEach((f) => f());
        clearHint();
        ring.remove();
        tag.remove();
        window.__act = null;
        sfx.success();
        res();
      }
    });
  }
}
