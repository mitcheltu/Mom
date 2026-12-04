// Title screen: waving teddy, balloons, a big play button (also unlocks audio).
import * as THREE from 'three';
import { setView, Scope, disposeScene } from '../core/engine.js';
import { makeWorld } from '../core/world.js';
import { makeBear, ball, cyl, at, grp, mesh, umat } from '../core/models.js';
import { el, fadeIn, fadeOut } from '../core/ui.js';
import { unlockAudio, sfx } from '../core/sfx.js';
import { config } from '../config.js';

export async function intro() {
  const scope = new Scope();
  const w = makeWorld(scope, { camPos: [0, 2.6, 7.5], look: [0, 1.9, 0], minAspect: 0.8, decor: true, sky: '#ffd9e2', ground: '#a8dc8a' });
  const bear = makeBear();
  w.scene.add(bear.group);
  bear.group.position.y = 0;

  // balloons
  const balloons = [];
  const cols = ['#ff8fa3', '#ffd166', '#8fd6b4', '#7ab8ff', '#c39bff', '#ff9e6b'];
  for (let i = 0; i < 9; i++) {
    const b = grp(w.scene, (i - 4) * 1.15 + (Math.random() - 0.5) * 0.4, 3 + Math.random() * 2.5, -1.5 - Math.random() * 2);
    const m = mesh(new THREE.IcosahedronGeometry(0.42, 1), umat(cols[i % cols.length], { roughness: 0.35 }));
    m.scale.y = 1.2;
    b.add(m);
    at(cyl(0.006, 0.006, 1.6, '#ffffff', 3), 0, -1.3, 0, b);
    b.userData.phase = Math.random() * 6;
    b.userData.baseY = b.position.y;
    balloons.push(b);
  }
  // bear waves with its right arm
  scope.frame((dt, t) => {
    bear.update(dt, t);
    const arm = bear.parts.arms.R;
    arm.rotation.z = 2.4 + Math.sin(t * 6) * 0.35;
    for (const b of balloons) {
      b.position.y = b.userData.baseY + Math.sin(t + b.userData.phase) * 0.25;
      b.rotation.z = Math.sin(t * 0.8 + b.userData.phase) * 0.1;
    }
  });

  setView(w.scene, w.camera);
  const box = el('div', 'stage-ui');
  el('div', 'title', `Happy Birthday!<small>${config.doctorTitle}, your patient is waiting…</small>`, box);
  await fadeIn();
  await new Promise((res) => {
    const b = el('button', 'play-btn', '▶', box);
    b.addEventListener('click', () => {
      unlockAudio();
      sfx.success();
      res();
    });
  });
  await fadeOut();
  box.remove();
  scope.dispose();
  disposeScene(w.scene);
}
