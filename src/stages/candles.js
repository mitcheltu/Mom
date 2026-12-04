// Stage 4: her cake with lit candles. She taps each flame out while the cake turns to the next one.
import * as THREE from 'three';
import { setView, Scope, disposeScene } from '../core/engine.js';
import { makeWorld } from '../core/world.js';
import { box, cyl, cone, ball, mesh, mat, umat, at, grp, proxy, puff } from '../core/models.js';
import { el, fadeIn, fadeOut, banner, nextButton, celebrate, instruction } from '../core/ui.js';
import { clickOn } from '../core/interact.js';
import { tween, ease, wait } from '../core/tween.js';
import { sfx, melody, HAPPY_BIRTHDAY } from '../core/sfx.js';
import { makeFinishedCake } from './cake.js';
import { config } from '../config.js';

function makeCandle(color) {
  const g = new THREE.Group();
  at(cyl(0.035, 0.035, 0.42, color, 8), 0, 0.21, 0, g);
  for (let i = 0; i < 3; i++) {
    const s = cyl(0.037, 0.037, 0.04, '#ffffff', 8);
    s.rotation.z = 0.35;
    at(s, 0, 0.08 + i * 0.13, 0, g);
  }
  at(cyl(0.006, 0.006, 0.06, '#333333', 4), 0, 0.45, 0, g);
  const flame = grp(g, 0, 0.53, 0);
  const outer = mesh(new THREE.ConeGeometry(0.045, 0.16, 6), mat('#ff9a2a', { emissive: '#ff7a00', emissiveIntensity: 2.2 }));
  const inner = mesh(new THREE.ConeGeometry(0.022, 0.09, 6), mat('#fff6b0', { emissive: '#ffe680', emissiveIntensity: 3 }));
  inner.position.y = -0.02;
  [outer, inner].forEach((m) => (m.castShadow = false));
  flame.add(outer, inner);
  flame.add(proxy(0.2)); // generous tap area for fingers
  g.userData.flame = flame;
  return g;
}

export async function candles() {
  const scope = new Scope();
  const w = makeWorld(scope, {
    ground: null, decor: false, clouds: false, fog: false, sky: '#1d1420',
    camPos: [0, 3.7, 4.9], look: [0, 2.0, 0], minAspect: 0.9, hemi: 0.75, sun: 0.6, sunPos: [2, 8, 4],
  });
  const S = w.scene;
  // room + table
  at(box(14, 0.2, 10, '#3a2a30'), 0, -0.1, 0, S);
  at(box(14, 8, 0.2, '#4a2f3d'), 0, 4, -3, S);
  at(cyl(1.7, 1.7, 0.1, '#f7e6ea', 28), 0, 1.0, 0, S);
  at(cyl(1.75, 1.6, 0.25, '#ff9fb2', 28), 0, 0.85, 0, S);
  at(cyl(0.18, 0.3, 0.8, '#c99a6b', 8), 0, 0.4, 0, S);
  // bunting / string lights on back wall
  const bulbs = [];
  for (let i = 0; i < 26; i++) {
    const x = -6 + i * 0.48;
    const y = 3.4 - Math.sin((i / 25) * Math.PI) * 0.6;
    const b = ball(0.06, mat(['#ffd166', '#ff8fa3', '#8fd6b4', '#7ab8ff'][i % 4], { emissive: ['#ffb000', '#ff4a75', '#3fd69a', '#3a8bff'][i % 4], emissiveIntensity: 1.6 }), 0);
    at(b, x, y, -2.85, S);
    bulbs.push(b);
  }

  // cake on a stand
  at(cyl(0.95, 0.95, 0.06, '#ffffff', 28), 0, 1.08, 0, S);
  at(cyl(0.15, 0.3, 0.12, '#ffffff', 10), 0, 1.11, 0, S);
  const cake = makeFinishedCake();
  cake.group.position.y = 1.11;
  S.add(cake.group);

  const n = config.candles;
  const cols = ['#ff8fa3', '#7ab8ff', '#ffd166', '#8fd6b4', '#c39bff'];
  const list = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.PI / 2;
    const c = makeCandle(cols[i % cols.length]);
    at(c, Math.cos(a) * cake.R * 0.72, cake.topY, Math.sin(a) * cake.R * 0.72, cake.group);
    c.userData.lit = true;
    list.push(c);
  }
  const glow = new THREE.PointLight('#ffb35c', 6, 6, 1.5);
  glow.position.set(0, cake.topY + 1.9, 0.4);
  S.add(glow);
  const flames = list.map((c) => c.userData.flame);
  // the cake turns so the next candle to blow out is always at the front
  const spin = { v: 0 };
  scope.frame((dt, t) => {
    flames.forEach((f, i) => {
      if (!f.visible) return;
      f.scale.set(1 + Math.sin(t * 17 + i) * 0.08, 1 + Math.sin(t * 23 + i * 2) * 0.15, 1);
      f.rotation.z = Math.sin(t * 7 + i) * 0.08;
    });
    const lit = list.filter((c) => c.userData.lit).length;
    glow.intensity = (lit / n) * (5.5 + Math.sin(t * 19) * 0.6);
    bulbs.forEach((b, i) => b.scale.setScalar(0.8 + 0.4 * (Math.sin(t * 3 + i) > 0 ? 1 : 0.4)));
    cake.group.rotation.y = spin.v + Math.sin(t * 0.8) * 0.03;
  });

  // warm spotlight so the cake itself reads clearly
  const spot = new THREE.SpotLight('#ffe2b8', 12, 12, 0.55, 0.6);
  spot.position.set(1.5, 6, 3);
  spot.target = cake.group;
  S.add(spot);
  setView(S, w.camera, { bloom: 0.55, bloomThreshold: 0.92 });
  const ui = el('div', 'stage-ui');
  const say = instruction(ui, 'top');
  await fadeIn(0.9);
  say.set('Make a wish… then tap each candle to blow it out 🕯️');
  melody(HAPPY_BIRTHDAY, 105);

  // --- blow them out, one at a time ---
  const blowOut = (c) => {
    c.userData.lit = false;
    c.userData.flame.visible = false;
    sfx.blow();
    const p = c.userData.flame.getWorldPosition(new THREE.Vector3());
    puff(S, p, { color: '#bbbbbb', n: 4, size: 0.05, rise: 0.8, dur: 1.5 });
  };
  await wait(1.2);
  for (let i = 0; i < n; i++) {
    // turn the cake until candle i faces her
    if (i > 0) await tween(spin, { v: (i / n) * Math.PI * 2 }, 0.9, ease.inOutCubic);
    say.set(`<small>Candle ${i + 1} of ${n}</small>Make a wish… then tap the candle to blow it out 🕯️`);
    await clickOn([flames[i]], { label: i === 0 ? 'Tap to blow out' : 'Tap!', labelY: 0.45 });
    blowOut(list[i]);
    await wait(0.35);
  }

  // celebrate!
  await wait(0.4);
  sfx.fanfare();
  say.set('');
  celebrate(['🎉', '🎂', '💖'], { count: 16 });
  tween(w.camera.position, { z: 5.6, y: 4.0 }, 2, ease.inOutCubic);
  const h = el('div', 'banner', `Happy Birthday,<br>${config.momName}! 🎉`, ui);
  h.style.whiteSpace = 'nowrap';
  h.style.textAlign = 'center';
  await wait(2.5);
  await nextButton('💌 Read your letter', { parent: ui });
  await fadeOut();
  ui.remove();
  scope.dispose();
  disposeScene(S);
}
