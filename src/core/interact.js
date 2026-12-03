// Reusable promise-based mini-game gestures. Each one shows its own ghost-hand hint
// and progress ring, and cleans up after itself when it resolves.
import * as THREE from 'three';
import { onPointer, hitTarget, toScreen, pointer, canvas, onFrame, rayPlane } from './engine.js';
import { setHint, clearHint, progressRing, targetTag } from './ui.js';
import { tween, ease } from './tween.js';
import { sfx } from './sfx.js';

function hover(targets) {
  const off = onPointer('move', () => {
    if (pointer.down) return;
    canvas.style.cursor = hitTarget(targets) ? 'pointer' : '';
  });
  return () => {
    off();
    canvas.style.cursor = '';
  };
}

/** Resolve with whichever of `targets` she clicks. */
function clickOn_(targets, { hint = true, offsetY = 0, onMiss } = {}) {
  return new Promise((res) => {
    if (hint) setHint({ gesture: 'tap', at: targets[0], offsetY });
    const offs = [
      hover(targets),
      onPointer('down', () => {
        const h = hitTarget(targets);
        if (h) {
          offs.forEach((f) => f());
          if (hint) clearHint();
          res(h.target);
        } else onMiss?.();
      }),
    ];
  });
}

/** Click every item (in any order). onCollect(item, i, n) per click. */
export async function collect(items, onCollect, opts = {}) {
  const left = [...items];
  let i = 0;
  while (left.length) {
    const t = await clickOn(left, { ...opts, offsetY: opts.offsetY ?? 0 });
    left.splice(left.indexOf(t), 1);
    i++;
    onCollect?.(t, i, items.length);
  }
}

/** Tap target n times. */
function tapTimes_(target, n, onTap, { offsetY = 0, ring = true, ringOffsetY = null } = {}) {
  return new Promise((res) => {
    let c = 0;
    const pr = ring ? progressRing(target, ringOffsetY ?? offsetY) : null;
    setHint({ gesture: 'tap', at: target, offsetY });
    const offs = [
      hover([target]),
      onPointer('down', () => {
        if (!hitTarget([target])) return;
        c++;
        pr?.set(c / n);
        onTap?.(c, n);
        if (c >= n) {
          offs.forEach((f) => f());
          clearHint();
          setTimeout(() => pr?.remove(), 250);
          res();
        }
      }),
    ];
  });
}

/** Press and hold on target for `seconds` total (releasing pauses, never resets). */
function hold_(target, seconds, onProgress, { offsetY = 0, anywhere = false } = {}) {
  return new Promise((res) => {
    let t = 0;
    let holding = false;
    const pr = progressRing(target, offsetY);
    setHint({ gesture: 'hold', at: target, offsetY });
    const offs = [
      hover([target]),
      onPointer('down', () => {
        if (anywhere || hitTarget([target])) holding = true;
      }),
      onPointer('up', () => (holding = false)),
      onFrame((dt) => {
        if (!holding) return;
        pointer.lastActive = performance.now();
        t += dt;
        const p = Math.min(1, t / seconds);
        pr.set(p);
        onProgress?.(p, dt);
        if (p >= 1) {
          holding = false;
          offs.forEach((f) => f());
          clearHint();
          setTimeout(() => pr.remove(), 250);
          res();
        }
      }),
    ];
  });
}

/** Drag in circles around target until `turns` full rotations are accumulated. */
function stir_(center, turns, onProgress, { offsetY = 0 } = {}) {
  return new Promise((res) => {
    let total = 0;
    let last = null;
    let active = false;
    const pr = progressRing(center, offsetY, 'big');
    setHint({ gesture: 'circle', at: center, offsetY });
    const angle = () => {
      const s = toScreen(center, offsetY);
      return { a: Math.atan2(pointer.y - s.y, pointer.x - s.x), d: Math.hypot(pointer.x - s.x, pointer.y - s.y) };
    };
    let lastSound = 0;
    const offs = [
      onPointer('down', () => {
        active = true;
        last = angle().a;
      }),
      onPointer('up', () => (active = false)),
      onPointer('move', () => {
        if (!active) return;
        const { a, d } = angle();
        let da = a - last;
        if (da > Math.PI) da -= 2 * Math.PI;
        if (da < -Math.PI) da += 2 * Math.PI;
        last = a;
        if (d < 12) return;
        total += Math.abs(da);
        const p = Math.min(1, total / (turns * 2 * Math.PI));
        pr.set(p);
        onProgress?.(p, Math.abs(da));
        if (performance.now() - lastSound > 140) {
          lastSound = performance.now();
          sfx.tick();
        }
        if (p >= 1) {
          active = false;
          offs.forEach((f) => f());
          clearHint();
          setTimeout(() => pr.remove(), 250);
          res();
        }
      }),
    ];
  });
}

/** Swipe across target `count` times. onSwipe(i, n, dirX). */
function swipe_(target, count, onSwipe, { offsetY = 0, minLen = 110, radius = 230 } = {}) {
  return new Promise((res) => {
    let c = 0;
    let start = null;
    let lastP = null;
    let path = 0;
    let near = false;
    let fired = false;
    setHint({ gesture: 'swipe', at: target, offsetY });
    const offs = [
      onPointer('down', () => {
        start = { x: pointer.x, y: pointer.y };
        lastP = { ...start };
        path = 0;
        near = false;
        fired = false;
      }),
      onPointer('move', () => {
        if (!start || fired) return;
        path += Math.hypot(pointer.x - lastP.x, pointer.y - lastP.y);
        lastP = { x: pointer.x, y: pointer.y };
        const s = toScreen(target, offsetY);
        if (Math.hypot(pointer.x - s.x, pointer.y - s.y) < radius) near = true;
        if (near && path > minLen) {
          fired = true;
          c++;
          sfx.whoosh();
          onSwipe?.(c, count, Math.sign(pointer.x - start.x) || 1);
          if (c >= count) {
            offs.forEach((f) => f());
            clearHint();
            res();
          }
        }
      }),
      onPointer('up', () => (start = null)),
    ];
  });
}

/**
 * Drag `obj` onto `target`. Resolves once dropped close enough.
 * obj must live directly in the scene (or a non-transformed group).
 */
function dragTo_(obj, target, { lift = 0.4, radius = 130, targetOffsetY = 0, plane = null, onMiss } = {}) {
  return new Promise((res) => {
    const home = obj.position.clone();
    const pl = plane || new THREE.Plane(new THREE.Vector3(0, 0, 1), -obj.position.z);
    let dragging = false;
    const grabOff = new THREE.Vector3();
    setHint({ gesture: 'drag', at: obj, to: target, toOffsetY: targetOffsetY });
    const offs = [
      hover([obj]),
      onPointer('down', () => {
        if (!hitTarget([obj])) return;
        dragging = true;
        sfx.pop();
        const p = rayPlane(pl);
        if (p) grabOff.copy(obj.position).sub(p);
        grabOff.y = Math.max(grabOff.y, 0) + lift;
        clearHint();
      }),
      onPointer('move', () => {
        if (!dragging) return;
        const p = rayPlane(pl);
        if (p) obj.position.lerp(p.add(grabOff), 0.6);
      }),
      onPointer('up', () => {
        if (!dragging) return;
        dragging = false;
        const s = toScreen(target, targetOffsetY);
        const close = Math.hypot(pointer.x - s.x, pointer.y - s.y) < radius || hitTarget([target]);
        if (close) {
          offs.forEach((f) => f());
          clearHint();
          res();
        } else {
          onMiss?.();
          tween(obj.position, { x: home.x, y: home.y, z: home.z }, 0.4, ease.outBack);
          setHint({ gesture: 'drag', at: obj, to: target, toOffsetY: targetOffsetY });
        }
      }),
    ];
  });
}

// ---------- labelled wrappers: opts.label shows a bouncing tag over the target ----------
// window.__act records the current action so an automated play-through can find its target (testing only).
function tagged(promise, at, opts = {}, extra = null, act = {}) {
  const tags = [];
  if (opts.label) tags.push(targetTag(at, opts.label, { offsetY: opts.labelY ?? (opts.offsetY || 0) + 0.75 }));
  if (extra) tags.push(extra);
  const rec = { at, offsetY: opts.offsetY || 0, ...act };
  window.__act = rec;
  return promise.finally(() => {
    tags.forEach((t) => t.remove());
    if (window.__act === rec) window.__act = null;
  });
}
export const clickOn = (targets, opts = {}) => tagged(clickOn_(targets, opts), targets[0], opts, null, { kind: 'tap' });
export const tapTimes = (target, n, cb, opts = {}) => tagged(tapTimes_(target, n, cb, opts), target, opts, null, { kind: 'tap', n });
export const hold = (target, s, cb, opts = {}) => tagged(hold_(target, s, cb, opts), target, opts, null, { kind: 'hold', s });
export const stir = (target, turns, cb, opts = {}) => tagged(stir_(target, turns, cb, opts), target, opts, null, { kind: 'stir', turns });
export const swipe = (target, n, cb, opts = {}) => tagged(swipe_(target, n, cb, opts), target, opts, null, { kind: 'swipe', n });
export const dragTo = (obj, target, opts = {}) =>
  tagged(
    dragTo_(obj, target, opts),
    obj,
    opts,
    opts.dropLabel ? targetTag(target, opts.dropLabel, { offsetY: (opts.targetOffsetY || 0) + 1.3 }) : null,
    { kind: 'drag', to: target, toOffsetY: opts.targetOffsetY || 0 }
  );
