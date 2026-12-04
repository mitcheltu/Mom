// Stage 2: trivia about Mitchel & Carter.
import * as THREE from 'three';
import { setView, Scope, disposeScene, toScreen } from '../core/engine.js';
import { makeWorld } from '../core/world.js';
import { makePerson, makeCrown, box, cyl, ball, mat, at, grp, mesh } from '../core/models.js';
import { el, anchor, pop, fadeIn, fadeOut, banner, setHint, clearHint, celebrate, instruction } from '../core/ui.js';
import { tween, ease, wait, animate } from '../core/tween.js';
import { sfx } from '../core/sfx.js';
import { config } from '../config.js';

function buildStage(scene) {
  at(box(18, 0.2, 12, '#7b4a5a'), 0, -0.1, 0, scene);
  at(box(18, 10, 0.3, '#3b1f3a'), 0, 5, -4, scene);
  // curtains
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const c = cyl(0.45, 0.55, 9, '#c8284e', 6);
      at(c, s * (8.2 - i * 0.75), 4.5, -3.4 + i * 0.12, scene);
    }
  }
  at(box(18, 1.1, 0.6, '#c8284e'), 0, 8.8, -3.3, scene);
  // floor stage
  at(cyl(6, 6.3, 0.5, '#ffd9a8', 24), 0, 0.25, 0, scene);
  // bulbs around arch
  const bulbs = [];
  for (let i = 0; i < 22; i++) {
    const a = Math.PI * (i / 21);
    const b = ball(0.12, mat('#fff3b0', { emissive: '#ffcc33', emissiveIntensity: 1 }), 0);
    at(b, Math.cos(a) * -6.5, 1 + Math.sin(a) * 6.2, -3.6, scene);
    bulbs.push(b);
  }
  return bulbs;
}

function makePodium(color) {
  const g = new THREE.Group();
  at(cyl(0.9, 1.0, 1.0, color, 8), 0, 0.5, 0, g);
  at(cyl(1.0, 1.0, 0.12, '#ffffff', 8), 0, 1.04, 0, g);
  return g;
}

export async function trivia() {
  const scope = new Scope();
  const w = makeWorld(scope, {
    ground: null, decor: false, clouds: false, fog: false, sky: '#2a1630',
    camPos: [0, 3.6, 11.2], look: [0, 3.0, 0], minAspect: 1.0, hemi: 1.1, sun: 1.6, sunPos: [2, 10, 8],
  });
  const bulbs = buildStage(w.scene);
  const spot = new THREE.SpotLight('#fff4d6', 60, 20, 0.5, 0.6);
  spot.position.set(0, 9, 5);
  spot.target.position.set(0, 1, 0);
  w.scene.add(spot, spot.target);

  const sons = [config.sons.mitchel, config.sons.carter];
  const people = sons.map((s, i) => {
    const x = i === 0 ? -2.3 : 2.3;
    const pod = makePodium(i === 0 ? '#7ab8ff' : '#ff9e6b');
    at(pod, x, 0.5, 0, w.scene);
    const p = makePerson({ shirt: s.shirt, hair: s.hair });
    at(p.group, x, 1.6, 0, w.scene);
    p.group.rotation.y = i === 0 ? 0.15 : -0.15;
    p.base = p.group.position.clone();
    p.son = s;
    return p;
  });
  scope.frame((dt, t) => {
    bulbs.forEach((b, i) => b.scale.setScalar(0.85 + 0.3 * (Math.sin(t * 6 + i * 1.3) > 0 ? 1 : 0)));
    people.forEach((p, i) => {
      if (p.busy) return;
      p.group.position.y = p.base.y + Math.abs(Math.sin(t * 2 + i)) * 0.05;
      p.arms[0].rotation.z = -0.15 - Math.sin(t * 2 + i) * 0.08;
      p.arms[1].rotation.z = 0.15 + Math.sin(t * 2 + i) * 0.08;
    });
  });

  const jump = async (p) => {
    p.busy = true;
    sfx.boing();
    await animate(0.6, (e, r) => {
      p.group.position.y = p.base.y + Math.sin(r * Math.PI) * 1;
      p.arms[0].rotation.z = -2.6 * Math.sin(r * Math.PI);
      p.arms[1].rotation.z = 2.6 * Math.sin(r * Math.PI);
    });
    p.busy = false;
  };
  const shake = async (p) => {
    sfx.wrong();
    await animate(0.6, (e, r) => (p.head.rotation.y = Math.sin(r * Math.PI * 4) * 0.5 * (1 - r)));
  };

  const ui = el('div', 'stage-ui');
  const tags = people.map((p) => {
    const a = anchor(p.group, { offsetY: -0.25, parent: ui });
    el('div', 'name-tag', p.son.name, a);
    return a;
  });

  const say = instruction(ui);
  setView(w.scene, w.camera);
  await fadeIn();

  // ================= Q1: favorite foods =================
  {
    const title = el('div', 'q-title', '🍽️ Favorite foods?', ui);
    say.set('Drag each food onto the son who loves it');
    sfx.pop();
    const tray = el('div', 'food-tray', '', ui);
    const foods = sons
      .flatMap((s, k) => s.favoriteFoods.map((f) => ({ ...f, owner: k })))
      .sort(() => Math.random() - 0.5);
    const need = sons.map((s) => s.favoriteFoods.length);
    const got = [0, 0];
    const misses = [0, 0];
    const plates = people.map((p) => {
      const a = anchor(p.head, { offsetY: 1.05, parent: ui });
      return { a, row: el('div', 'plate', '', a) };
    });

    await new Promise((res) => {
      foods.forEach((f, i) => {
        // the slot keeps the tray layout from shifting while a chip is away
        const slot = el('div', 'food-slot', '', tray);
        const chip = el('div', 'food interactive', `<span class="e">${f.emoji}</span>${f.label}`, slot);
        chip.style.animationDelay = i * 0.06 + 's';
        f.chip = chip;
        f.slot = slot;
        chip.addEventListener('pointerdown', (e) => {
          if (f.placed || f.busy) return;
          e.preventDefault();
          clearHint();
          sfx.pop();
          f.busy = true;
          // keep the touch on the original card (pointer capture) and drag a floating copy instead,
          // so phones never lose track of the finger
          try {
            chip.setPointerCapture(e.pointerId);
          } catch {}
          const r = chip.getBoundingClientRect();
          const ox = e.clientX - r.left, oy = e.clientY - r.top;
          const ghost = chip.cloneNode(true);
          ghost.className = 'food food-ghost';
          Object.assign(ghost.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
          document.body.appendChild(ghost);
          chip.style.visibility = 'hidden';
          const id = e.pointerId;
          const move = (ev) => {
            if (ev.pointerId !== id) return;
            ev.preventDefault();
            ghost.style.left = ev.clientX - ox + 'px';
            ghost.style.top = ev.clientY - oy + 'px';
          };
          const cleanup = () => {
            chip.removeEventListener('pointermove', move);
            chip.removeEventListener('pointerup', up);
            chip.removeEventListener('pointercancel', cancel);
          };
          const goHome = () => {
            const s2 = chip.getBoundingClientRect();
            ghost.style.transition = 'left .35s cubic-bezier(.3,1.5,.5,1), top .35s cubic-bezier(.3,1.5,.5,1)';
            ghost.style.left = s2.left + 'px';
            ghost.style.top = s2.top + 'px';
            setTimeout(() => {
              ghost.remove();
              chip.style.visibility = '';
              f.busy = false;
            }, 380);
          };
          const cancel = (ev) => {
            if (ev.pointerId !== id) return;
            cleanup();
            goHome();
          };
          const up = (ev) => {
            if (ev.pointerId !== id) return;
            cleanup();
            let best = -1, bd = 1e9;
            people.forEach((p, k) => {
              const s2 = toScreen(p.head, -0.4);
              const d = Math.hypot(ev.clientX - s2.x, ev.clientY - s2.y);
              if (d < bd) (bd = d), (best = k);
            });
            const reach = Math.max(120, Math.min(200, innerWidth * 0.3));
            if (bd > reach) return goHome();
            if (f.owner === best) {
              f.placed = true;
              ghost.remove();
              chip.style.visibility = '';
              chip.classList.add('placed');
              chip.classList.remove('glow');
              plates[best].row.appendChild(chip);
              got[best]++;
              sfx.success();
              pop(best === 0 ? '😋' : '🤢', people[best].head, { offsetY: 0.6 });
              jump(people[best]);
              if (got[0] >= need[0] && got[1] >= need[1]) res();
            } else {
              goHome();
              misses[best]++;
              shake(people[best]);
              pop(['🙅', '❌', '🤨'][(Math.random() * 3) | 0], people[best].head, { offsetY: 0.6 });
              if (misses[best] >= 2) {
                const next = foods.find((x) => x.owner === best && !x.placed);
                next?.chip.classList.add('glow');
              }
            }
          };
          chip.addEventListener('pointermove', move);
          chip.addEventListener('pointerup', up);
          chip.addEventListener('pointercancel', cancel);
        });
      });
      setTimeout(() => {
        const first = foods.find((f) => f.owner === 0);
        const r = first.chip.getBoundingClientRect();
        setHint({ gesture: 'drag', at: { x: r.left + r.width / 2, y: r.top + r.height / 2 }, to: people[0].head });
      }, 800);
    });
    clearHint();
    await wait(1.4);
    title.remove();
    tray.remove();
    plates.forEach((p) => p.a.remove());
  }

  // ================= Q2: hospital visits (she's always wrong) =================
  {
    const title = el('div', 'q-title', '🏥 Hospital trips?', ui);
    say.set('Guess with + and −, then press ✓');
    sfx.pop();
    const vals = [0, 0];
    const counters = people.map((p, k) => {
      // counters sit on the podium, below the name tag, clear of the title
      const a = anchor(p.group, { offsetY: -0.95, parent: ui });
      const c = el('div', 'counter', '', a);
      const minus = el('button', '', '–', c);
      el('span', 'h', '🚑', c);
      const n = el('span', 'n', '0', c);
      const plus = el('button', '', '+', c);
      const set = (v) => {
        vals[k] = Math.max(0, Math.min(30, v));
        n.textContent = vals[k];
        sfx.tick();
      };
      minus.addEventListener('click', () => set(vals[k] - 1));
      plus.addEventListener('click', () => set(vals[k] + 1));
      return { a, c, n, plus, minus };
    });
    await wait(0.4);
    const r0 = counters[0].plus.getBoundingClientRect();
    setHint({ gesture: 'tap', at: { x: r0.left + r0.width / 2, y: r0.top + r0.height / 2 } });
    await new Promise((res) => {
      const ok = el('button', 'check-btn', '✓', ui);
      ok.addEventListener('click', () => {
        ok.remove();
        res();
      });
    });
    clearHint();
    // nope. wrong. both of them.
    for (let k = 0; k < 2; k++) {
      const c = counters[k];
      c.minus.disabled = c.plus.disabled = true;
      c.c.classList.add('off');
      await animate(0.7, () => (c.n.textContent = Math.floor(Math.random() * 20)));
      c.n.textContent = '❌';
      sfx.wrong();
      shake(people[k]);
      pop('❌', people[k].head, { offsetY: 1.6, cls: 'big' });
      await wait(0.5);
    }
    say.set('');
    await banner('WRONG!', { dur: 1.2 });
    // ...actually
    counters.forEach((c) => c.a.remove());
    const bubbles = people.map((p) => {
      const a = anchor(p.head, { offsetY: 0.95, parent: ui });
      el('div', 'speech', 'Actually…<br>I don’t remember 🤷', a);
      return a;
    });
    people.forEach((p) => {
      p.busy = true;
      animate(1.2, (e, r) => {
        const s = Math.sin(r * Math.PI);
        p.arms[0].rotation.z = -0.15 - s * 1.1;
        p.arms[1].rotation.z = 0.15 + s * 1.1;
        p.head.rotation.z = s * 0.25;
      }).then(() => (p.busy = false));
    });
    sfx.boing();
    await wait(2.8);
    title.remove();
    bubbles.forEach((b) => b.remove());
  }

  // ================= Q3: better son =================
  {
    const title = el('div', 'q-title', '👑 Better son?', ui);
    say.set('Tap the better son');
    sfx.pop();
    const mkBtn = (p, color) => {
      const b = el('button', 'son-btn', p.son.name, ui);
      b.style.background = color;
      const s = toScreen(p.head, 0.95);
      b.style.left = s.x + 'px';
      b.style.top = s.y + 'px';
      return b;
    };
    const mit = mkBtn(people[0], '#5b8def');
    const car = mkBtn(people[1], '#f08a5d');
    car.tabIndex = -1;
    let flees = 0;
    const flee = () => {
      const r = car.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      let nx, ny, tries = 0;
      do {
        nx = 120 + Math.random() * (innerWidth - 240);
        ny = 120 + Math.random() * (innerHeight - 240);
        tries++;
      } while (Math.hypot(nx - cx, ny - cy) < 260 && tries < 30);
      car.style.left = nx + 'px';
      car.style.top = ny + 'px';
      flees++;
      sfx.boing();
      if (flees === 3) pop('😏', people[1].head, { offsetY: 0.6 });
    };
    const onMove = (e) => {
      const r = car.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const dx = Math.max(Math.abs(e.clientX - cx) - r.width / 2, 0);
      const dy = Math.max(Math.abs(e.clientY - cy) - r.height / 2, 0);
      if (Math.hypot(dx, dy) < 70) flee();
    };
    window.addEventListener('pointermove', onMove);
    car.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      flee();
    });
    car.addEventListener('click', (e) => {
      e.preventDefault();
      flee();
    });
    await new Promise((res) => mit.addEventListener('click', res));
    window.removeEventListener('pointermove', onMove);
    car.remove();
    mit.remove();
    title.remove();

    // crown Mitchel
    const crown = makeCrown();
    w.scene.add(crown);
    const hp = new THREE.Vector3();
    people[0].head.getWorldPosition(hp);
    crown.position.set(hp.x, hp.y + 3, hp.z);
    sfx.fanfare();
    await tween(crown.position, { y: hp.y + 0.38 }, 0.8, ease.outBounce);
    people[0].head.attach(crown);
    celebrate(['👑', '🎉', '💙']);
    jump(people[0]);
    // Carter sulks
    people[1].busy = true;
    tween(people[1].head.rotation, { x: 0.5 }, 0.6);
    tween(people[1].arms[0].rotation, { z: -0.05 }, 0.6);
    tween(people[1].arms[1].rotation, { z: 0.05 }, 0.6);
    pop('😤', people[1].head, { offsetY: 0.7, dur: 2 });
    await banner(`🏆 ${sons[0].name}!`);
  }

  await wait(0.5);
  await fadeOut();
  tags.forEach((t) => t.remove());
  ui.remove();
  scope.dispose();
  disposeScene(w.scene);
}
