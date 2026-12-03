// Tiny promise-based tween system, driven by the engine's frame loop.

export const ease = {
  linear: (t) => t,
  inCubic: (t) => t * t * t,
  outCubic: (t) => 1 - Math.pow(1 - t, 3),
  inOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  outBack: (t) => {
    const c1 = 1.70158, c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  },
  outElastic: (t) =>
    t === 0 ? 0 : t === 1 ? 1 : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1,
  outBounce: (t) => {
    const n1 = 7.5625, d1 = 2.75;
    if (t < 1 / d1) return n1 * t * t;
    if (t < 2 / d1) return n1 * (t -= 1.5 / d1) * t + 0.75;
    if (t < 2.5 / d1) return n1 * (t -= 2.25 / d1) * t + 0.9375;
    return n1 * (t -= 2.625 / d1) * t + 0.984375;
  },
};

const active = new Set();

/** Run fn(easedT, rawT) every frame for `dur` seconds. */
export function animate(dur, fn, easing = ease.linear) {
  return new Promise((res) => {
    if (dur <= 0) {
      fn(1, 1);
      res();
      return;
    }
    active.add({ t: 0, dur, fn, easing, res });
  });
}

/** Tween numeric props of target (works with Vector3 / Euler / plain objects). */
export function tween(target, to, dur = 0.5, easing = ease.outCubic) {
  const from = {};
  for (const k in to) from[k] = target[k];
  return animate(
    dur,
    (e) => {
      for (const k in to) target[k] = from[k] + (to[k] - from[k]) * e;
    },
    easing
  );
}

/** Parabolic hop from current position to `to` (Vector3-like). */
export function hop(obj, to, height = 1, dur = 0.6) {
  const from = obj.position.clone();
  return animate(dur, (e, raw) => {
    obj.position.lerpVectors(from, to, e);
    obj.position.y += Math.sin(raw * Math.PI) * height;
  }, ease.inOutCubic);
}

export const wait = (s) => animate(s, () => {});

export function updateTweens(dt) {
  for (const a of [...active]) {
    a.t += dt;
    const p = Math.min(1, a.t / a.dur);
    try {
      a.fn(a.easing(p), p);
    } catch (e) {
      console.error(e);
    }
    if (p >= 1) {
      active.delete(a);
      a.res();
    }
  }
}
