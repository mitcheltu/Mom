// Stage 5: an envelope opens and the letter unfolds.
import * as THREE from 'three';
import { setView, Scope, disposeScene } from '../core/engine.js';
import { makeWorld } from '../core/world.js';
import { box, cyl, mesh, mat, umat, at, grp, proxy } from '../core/models.js';
import { el, fadeIn, fadeOut, nextButton, instruction } from '../core/ui.js';
import { clickOn } from '../core/interact.js';
import { tween, ease, wait } from '../core/tween.js';
import { sfx } from '../core/sfx.js';
import { config } from '../config.js';

function heartShape(s = 1) {
  const h = new THREE.Shape();
  h.moveTo(0, -0.3 * s);
  h.bezierCurveTo(-0.5 * s, 0.05 * s, -0.25 * s, 0.4 * s, 0, 0.18 * s);
  h.bezierCurveTo(0.25 * s, 0.4 * s, 0.5 * s, 0.05 * s, 0, -0.3 * s);
  return h;
}

export async function letter() {
  const scope = new Scope();
  const w = makeWorld(scope, {
    ground: null, decor: false, clouds: false, fog: false, sky: '#ffe9ee',
    camPos: [0, 4.2, 3.4], look: [0, 1.0, 0], minAspect: 0.85, hemi: 1.5, sun: 1.6, sunPos: [3, 8, 5],
  });
  const S = w.scene;
  at(box(10, 0.2, 8, '#e9c9a6'), 0, 0.9, 0, S);
  // scattered petals / confetti on the table
  for (let i = 0; i < 30; i++) {
    const p = mesh(new THREE.CircleGeometry(0.06, 5), mat(['#ff8fa3', '#ffd166', '#ffffff', '#c39bff'][i % 4]));
    p.rotation.x = -Math.PI / 2;
    p.rotation.z = Math.random() * 3;
    at(p, (Math.random() - 0.5) * 6, 1.01, (Math.random() - 0.5) * 3.5, S);
  }

  const env = grp(S, 0, 1.02, 0.2);
  const W = 2.2, H = 1.4;
  at(box(W, 0.04, H, '#ffb3c4'), 0, 0, 0, env);
  // inner letter
  const paper = at(box(W * 0.85, 0.02, H * 0.8, '#fffdf6'), 0, 0.035, 0.05, env);
  paper.visible = false; // tucked away until the flap opens
  // flap (hinged at the top edge)
  const hinge = grp(env, 0, 0.03, -H / 2);
  const tri = new THREE.Shape();
  tri.moveTo(-W / 2, 0);
  tri.lineTo(W / 2, 0);
  tri.lineTo(0, H * 0.62);
  tri.closePath();
  const flap = mesh(new THREE.ShapeGeometry(tri), umat('#ff9fb4', { side: THREE.DoubleSide }));
  flap.rotation.x = Math.PI / 2;
  hinge.add(flap);
  // seal
  const seal = mesh(new THREE.ExtrudeGeometry(heartShape(0.5), { depth: 0.05, bevelEnabled: false }), '#e0304e');
  seal.rotation.x = -Math.PI / 2;
  at(seal, 0, 0.04, -H / 2 + H * 0.58, hinge);
  seal.position.set(0, 0.03, H * 0.55);
  seal.rotation.x = -Math.PI / 2;
  hinge.add(seal);
  env.add(at(proxy(1.2), 0, 0, 0));
  scope.frame((dt, t) => {
    if (!env.userData.open) env.position.y = 1.02 + Math.abs(Math.sin(t * 2)) * 0.06;
    seal.scale.setScalar(1 + Math.sin(t * 4) * 0.06);
  });

  setView(S, w.camera);
  const ui = el('div', 'stage-ui');
  const say = instruction(ui, 'top');
  await fadeIn();
  say.set('You’ve got mail! Tap the envelope 💌');
  await clickOn([env]);
  env.userData.open = true;
  say.set('');
  sfx.pop();
  await tween(hinge.rotation, { x: -2.6 }, 0.6, ease.outBack);
  sfx.whoosh();
  // lift the letter straight up out of the envelope (clear of the flap), then tilt it toward her
  paper.visible = true;
  await tween(paper.position, { y: 0.9 }, 0.6, ease.outCubic);
  await tween(paper.rotation, { x: 0.9 }, 0.4, ease.inOutCubic);

  // HTML letter
  const L = config.letter;
  const wrap = el('div', 'letter-wrap', '', ui);
  const card = el('div', 'letter', '', wrap);
  el('p', '', `<b>${L.greeting}</b>`, card);
  L.paragraphs.forEach((p) => el('p', '', p, card));
  el('p', 'sig', `${L.signoff}<br><b>${L.names}</b> 💕`, card);
  [...card.querySelectorAll('p')].forEach((p, i) => (p.style.animationDelay = 1 + i * 0.7 + 's'));
  sfx.sparkle();
  await wait(1.2 + card.querySelectorAll('p').length * 0.7);
  await nextButton('📸 See the photos', { parent: ui, cls: 'corner' });
  await fadeOut();
  ui.remove();
  scope.dispose();
  disposeScene(S);
}
