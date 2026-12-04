// Stage 1: three pediatric cases. The bear shows the symptoms, a chart lists them,
// and she picks the diagnosis.
import * as THREE from 'three';
import { setView, Scope, disposeScene } from '../core/engine.js';
import { makeWorld } from '../core/world.js';
import { makeBear, box, ball, cyl, mesh, mat, at, grp } from '../core/models.js';
import { el, pop, fadeIn, fadeOut, banner, celebrate, instruction } from '../core/ui.js';
import { wait, animate } from '../core/tween.js';
import { sfx } from '../core/sfx.js';
import { progress, save } from '../core/save.js';
import { config } from '../config.js';

const T = config.tuning.clinic;

// Each symptom: [emoji, text, bear symptoms to show, where to pop the emoji]
const CASES = [
  {
    stars: '⭐',
    sticker: '🦖',
    patient: '3 y · 15 kg',
    symptoms: [
      ['🌡️', 'Fever, 101.5°F', ['flush'], 'head'],
      ['👄', 'Painful sores in the mouth', ['mouthOpen', 'sores'], 'mouth'],
      ['🖐️', 'Red spots on palms & soles', ['spots'], 'hands'],
      ['🥤', 'Refusing to eat or drink', [], 'mouth'],
    ],
    dx: [
      { e: '🖐️', t: 'Hand, foot & mouth', ok: true },
      { e: '🐔', t: 'Chickenpox' },
      { e: '🔴', t: 'Measles' },
      { e: '🦠', t: 'Strep throat' },
    ],
  },
  {
    stars: '⭐⭐',
    sticker: '🦄',
    patient: '2 y · 12 kg · unvaccinated',
    cough: true,
    symptoms: [
      ['🌡️', 'High fever, 104°F', ['flush', 'sweat'], 'head'],
      ['😷', 'Hacking cough', [], 'mouth'],
      ['🤧', 'Runny nose', ['runny'], 'mouth'],
      ['👁️', 'Red, watery eyes', ['redEyes'], 'eyes'],
      ['🔴', 'Rash from the face spreading down', ['faceRash', 'rash'], 'head'],
      ['⚪', 'Tiny white spots inside the cheeks', [], 'mouth'],
    ],
    dx: [
      { e: '🔴', t: 'Measles', ok: true },
      { e: '🌹', t: 'Roseola' },
      { e: '🍓', t: 'Scarlet fever' },
      { e: '🤧', t: 'Common cold' },
    ],
  },
  {
    stars: '⭐⭐⭐',
    sticker: '🏆',
    patient: '4 y · 18 kg',
    symptoms: [
      ['🌡️', 'Fever for 5 days', ['flush', 'sweat'], 'head'],
      ['👁️', 'Red eyes, no discharge', ['redEyes'], 'eyes'],
      ['🍓', 'Strawberry tongue', ['mouthOpen', 'strawberry'], 'mouth'],
      ['👄', 'Red, cracked lips', ['cracked'], 'mouth'],
      ['🔴', 'Rash on the body', ['rash'], 'belly'],
      ['🖐️', 'Swollen, red hands & feet', ['swollen'], 'hands'],
      ['🔵', 'Swollen lymph node in the neck', ['node'], 'neck'],
    ],
    dx: [
      { e: '💗', t: 'Kawasaki disease', ok: true },
      { e: '🍓', t: 'Scarlet fever' },
      { e: '🔴', t: 'Measles' },
      { e: '🖐️', t: 'Hand, foot & mouth' },
    ],
  },
];

function buildRoom(scene) {
  at(box(16, 0.2, 12, '#ead6b8'), 0, -0.1, 0, scene).castShadow = false;
  at(box(16, 8, 0.2, '#cdeee2'), 0, 3.9, -3.2, scene);
  at(box(16, 1.4, 0.24, '#a7dccb'), 0, 0.7, -3.1, scene);
  at(box(0.2, 8, 12, '#f6e3d3'), -7, 3.9, 0, scene);
  at(box(0.2, 8, 12, '#f6e3d3'), 7, 3.9, 0, scene);
  // window
  const win = grp(scene, 3.6, 4.2, -3.05);
  at(box(2.4, 2, 0.1, '#ffffff'), 0, 0, 0, win);
  at(box(2.1, 1.7, 0.12, mat('#bfe8ff', { emissive: '#9fd8ff', emissiveIntensity: 0.5 })), 0, 0, 0.01, win);
  at(box(0.08, 1.7, 0.14, '#ffffff'), 0, 0, 0.02, win);
  at(box(2.1, 0.08, 0.14, '#ffffff'), 0, 0, 0.02, win);
  // growth chart
  const gc = grp(scene, -4.3, 0.8, -3.0);
  ['#ff8fa3', '#ffb86b', '#ffd166', '#8fd6b4', '#7ab8ff', '#c39bff'].forEach((c, i) => at(box(0.7, 0.75, 0.05, c), 0, 0.4 + i * 0.75, 0, gc));
  for (let i = 0; i < 12; i++) at(box(i % 2 ? 0.2 : 0.35, 0.03, 0.06, '#ffffff'), -0.2, 0.2 + i * 0.37, 0.02, gc);
  at(ball(0.35, mat('#ffd166', { emissive: '#ffb000', emissiveIntensity: 0.25 }), 1), -4.3, 5.6, -2.95, scene);
  // poster with heart
  const poster = grp(scene, 0, 5.1, -3.05);
  at(box(1.6, 1.2, 0.05, '#ffffff'), 0, 0, 0, poster);
  const heart = new THREE.Shape();
  heart.moveTo(0, -0.3);
  heart.bezierCurveTo(-0.5, 0.05, -0.25, 0.4, 0, 0.18);
  heart.bezierCurveTo(0.25, 0.4, 0.5, 0.05, 0, -0.3);
  at(mesh(new THREE.ExtrudeGeometry(heart, { depth: 0.05, bevelEnabled: false }), '#ff6f8e'), 0, 0, 0.03, poster);
  // exam table
  at(box(3.4, 0.95, 1.7, '#7ab8ff'), 0, 0.48, 0, scene);
  at(box(3.5, 0.15, 1.8, '#f7f7f7'), 0, 1.02, 0, scene);
  at(box(1.4, 0.02, 1.82, '#ffffff'), 0, 1.11, 0, scene);
  at(box(0.6, 0.6, 1.4, '#6aa3e6'), -1.6, 1.3, 0, scene).rotation.z = 0.3;
  // cabinet
  at(box(1.6, 2.2, 1, '#ffffff'), 5.6, 1.1, -2.4, scene);
  at(box(0.7, 0.9, 0.05, '#e1f3ff'), 5.25, 1.5, -1.88, scene);
  at(box(0.7, 0.9, 0.05, '#e1f3ff'), 5.95, 1.5, -1.88, scene);
  at(ball(0.18, '#ff8fa3', 1), 5.4, 2.4, -2.4, scene);
  at(box(0.4, 0.5, 0.3, '#ffd166'), 5.9, 2.45, -2.4, scene);
  // stethoscope hanging on a hook, just for looks
  at(cyl(0.04, 0.04, 0.3, '#9aa7b5', 5), 2.2, 3.6, -3.05, scene).rotation.x = Math.PI / 2;
}

export async function clinic() {
  const scope = new Scope();
  const w = makeWorld(scope, {
    ground: null, decor: false, clouds: false, fog: false, sky: '#f6e3d3',
    camPos: [-1.1, 2.9, 5.4], look: [-1.1, 2.15, 0], minAspect: 0.9, sunPos: [3, 10, 7], hemi: 1.7, sun: 2.0,
  });
  buildRoom(w.scene);

  const bear = makeBear();
  bear.group.position.set(0, 1.1, -0.1);
  w.scene.add(bear.group);
  const anchors = {};
  bear.group.traverse((o) => {
    const p = o.userData.part;
    if (p && !anchors[p]) anchors[p] = o;
  });
  anchors.hands = bear.parts.hands[1];
  anchors.head = bear.parts.head;

  let coughing = false;
  let coughT = 2;
  scope.frame((dt, t) => {
    // narrow screens: centre the bear (the symptom chart sits above it instead of beside it)
    const cx = w.camera.aspect < 1.1 ? 0 : -1.1;
    w.camera.position.x += (cx - w.camera.position.x) * 0.2;
    w.look.x += (cx - w.look.x) * 0.2;
    bear.update(dt, t);
    if (!coughing) return;
    coughT -= dt;
    if (coughT < 0) {
      coughT = 1.8 + Math.random() * 1.5;
      sfx.crunch();
      pop('💨', anchors.mouth, { cls: 'small', offsetY: 0.1 });
      animate(0.35, (e, r) => (bear.parts.head.rotation.x = Math.sin(r * Math.PI * 2) * 0.18));
    }
  });

  const ui = el('div', 'stage-ui');
  const stickers = el('div', 'stickers', '', ui);
  const stickerSlots = CASES.map((c, i) => el('span', i < (progress.clinicCase || 0) ? 'got' : '', c.sticker, stickers));

  const say = instruction(ui, 'top');
  setView(w.scene, w.camera);
  await fadeIn();

  const bounce = (kind) => {
    const g = bear.group;
    if (kind === 'no') {
      sfx.wrong();
      return animate(0.6, (e, r) => (bear.parts.head.rotation.y = Math.sin(r * Math.PI * 4) * 0.4 * (1 - r)));
    }
    sfx.boing();
    return animate(0.7, (e, r) => (g.position.y = 1.1 + Math.sin(r * Math.PI) * 0.7)).then(() => (g.position.y = 1.1));
  };

  for (let ci = progress.clinicCase || 0; ci < CASES.length; ci++) {
    const c = CASES[ci];
    bear.reset();
    coughing = false;

    // case intro
    const card = el('div', 'case-card', `<div class="stars">${c.stars}</div><div class="icons">🧸🩺</div>`, ui);
    sfx.pop();
    await wait(1.5);
    card.classList.add('out');
    setTimeout(() => card.remove(), 400);

    say.set(`<small>Patient ${ci + 1} of 3</small>Read Teddy’s symptoms…`);
    // symptom chart: each line appears and the bear shows it
    const chart = el('div', 'chart sx', '', ui);
    el('div', 'stars', c.stars, chart);
    el('div', 'pt', `<span class="face">🧸</span><span>Teddy<br><small>${c.patient}</small></span>`, chart);
    const list = el('ul', 'sx-list', '', chart);
    await wait(0.5);
    for (const [emoji, text, show, where] of c.symptoms) {
      el('li', '', `<span class="e">${emoji}</span>${text}`, list);
      show.forEach((s) => bear.set(s));
      if (text.toLowerCase().includes('cough')) coughing = !!c.cough;
      pop(emoji, anchors[where] || anchors.head, { cls: 'big', offsetY: 0.35 });
      sfx.pop();
      await wait(0.9);
    }
    await wait(0.3);

    // diagnosis
    say.set(`<small>Patient ${ci + 1} of 3</small>What’s the diagnosis? Tap one 👇`);
    const row = el('div', 'dx-row', '', ui);
    const opts = [...c.dx].sort(() => Math.random() - 0.5);
    let wrong = 0;
    await new Promise((res) => {
      opts.forEach((o, i) => {
        const b = el('button', 'dx-card', `<span class="e">${o.e}</span>${o.t}`, row);
        b.style.animationDelay = i * 0.08 + 's';
        b.addEventListener('click', () => {
          if (o.ok) {
            b.classList.add('right');
            res();
          } else {
            b.classList.add('wrong');
            b.disabled = true;
            bounce('no');
            wrong++;
            if (wrong >= T.wrongDxBeforeGlow) [...row.children][opts.findIndex((x) => x.ok)].classList.add('glow');
          }
        });
      });
    });
    sfx.success();
    await wait(0.8);
    row.remove();

    // healed!
    say.set(`Correct! Teddy feels better 💖`);
    coughing = false;
    bear.reset();
    pop('💖', anchors.head, { cls: 'big', offsetY: 1 });
    await bounce('happy');
    celebrate(['💖', '⭐', '✨']);
    save({ clinicCase: ci + 1 });
    stickerSlots[ci].classList.add('got');
    sfx.fanfare();
    await wait(1.2);
    chart.remove();
  }

  await banner('🩺 ⭐⭐⭐');
  await fadeOut();
  ui.remove();
  scope.dispose();
  disposeScene(w.scene);
}
