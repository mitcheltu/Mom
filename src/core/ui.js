// HTML overlay helpers: anchors that follow 3D objects, pops, markers, ghost-hand hints,
// progress rings, fades and banners.
import { onFrame, toScreen, pointer } from './engine.js';
import { wait } from './tween.js';
import { config } from '../config.js';

export const uiRoot = document.getElementById('ui');
const fadeEl = document.getElementById('fade');

export function el(tag, cls = '', html = '', parent = uiRoot) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html) e.innerHTML = html;
  if (parent) parent.appendChild(e);
  return e;
}

/** An absolutely-positioned anchor that tracks a 3D object / point every frame. */
export function anchor(at, { offsetY = 0, dx = 0, dy = 0, cls = '', parent = uiRoot } = {}) {
  const a = el('div', 'anchor ' + cls, '', parent);
  const hiddenObj = () => {
    let o = at && at.isObject3D ? at : null;
    while (o) {
      if (!o.visible) return true;
      o = o.parent;
    }
    return false;
  };
  const place = () => {
    const s = toScreen(at, offsetY);
    a.style.transform = `translate(${s.x + dx}px, ${s.y + dy}px)`;
    a.style.visibility = s.behind || hiddenObj() ? 'hidden' : '';
  };
  place();
  const stop = onFrame(place);
  a.remove = ((orig) => () => {
    stop();
    orig.call(a);
  })(a.remove);
  return a;
}

/** Light celebration: a dozen emoji that pop outward from a point (no canvas, no lag). */
export function celebrate(emojis = ['🎉', '✨', '💖'], { count = 12, x = innerWidth / 2, y = innerHeight * 0.42 } = {}) {
  const box = el('div', 'celebrate');
  box.style.left = x + 'px';
  box.style.top = y + 'px';
  for (let i = 0; i < count; i++) {
    const s = el('span', '', emojis[i % emojis.length], box);
    const a = (i / count) * Math.PI * 2 + Math.random() * 0.4;
    const d = 110 + Math.random() * 110;
    s.style.setProperty('--dx', Math.cos(a) * d + 'px');
    s.style.setProperty('--dy', Math.sin(a) * d - 30 + 'px');
    s.style.animationDelay = Math.random() * 0.12 + 's';
  }
  setTimeout(() => box.remove(), 1700);
}

/** Instruction banner telling her exactly what to do next. */
export function instruction(parent = uiRoot, cls = '') {
  const e = el('div', 'instruction ' + cls, '', parent);
  e.style.display = 'none';
  return {
    set(html) {
      e.innerHTML = html;
      e.style.display = html ? '' : 'none';
      e.classList.remove('flash');
      void e.offsetWidth;
      e.classList.add('flash');
    },
    remove: () => e.remove(),
  };
}

/** Bouncing label + arrow pointing at the thing to click. */
export function targetTag(at, text, { offsetY = 0.6, parent = uiRoot } = {}) {
  const a = anchor(at, { offsetY, parent });
  el('div', 'target-tag', `<span>${text}</span><b>▼</b>`, a);
  return a;
}

/** Small static name label on an object. */
export function nameTag(at, text, { offsetY = 0.5, dy = 0, parent = uiRoot } = {}) {
  const a = anchor(at, { offsetY, dy, parent });
  el('div', 'name-label', text, a);
  return a;
}

/** Floating text/emoji that drifts up and fades. */
export function pop(text, at, { offsetY = 0.4, cls = '', dur = 1.3 } = {}) {
  const s = toScreen(at, offsetY);
  const a = el('div', 'anchor');
  a.style.transform = `translate(${s.x}px, ${s.y}px)`;
  el('div', 'pop ' + cls, text, a);
  setTimeout(() => a.remove(), dur * 1000);
}

/** Pulsing ring that marks something clickable. */
export function marker(at, { offsetY = 0, size = 70, cls = '' } = {}) {
  const a = anchor(at, { offsetY });
  const m = el('div', 'marker ' + cls, '', a);
  m.style.width = m.style.height = size + 'px';
  return a;
}

/** Bouncing arrow above something. */
export function arrow(at, { offsetY = 0.8 } = {}) {
  const a = anchor(at, { offsetY });
  el('div', 'arrow', '⬇', a);
  return a;
}

/** Circular progress ring that follows a target. */
export function progressRing(at, offsetY = 0, cls = '') {
  const a = anchor(at, { offsetY, cls: 'ring-anchor' });
  const r = el('div', 'ring ' + cls, '', a);
  r.style.setProperty('--p', 0);
  return {
    set(p) {
      r.style.setProperty('--p', Math.max(0, Math.min(1, p)));
      if (p >= 1) r.classList.add('full');
    },
    remove() {
      r.classList.add('out');
      setTimeout(() => a.remove(), 300);
    },
  };
}

// ---------- ghost hand hints ----------
let hintSpec = null;
let ghost = null;
let ghostShownAt = 0;

/** spec: { gesture: 'tap'|'hold'|'circle'|'swipe'|'drag', at, to?, offsetY? , toOffsetY? } */
export function setHint(spec) {
  hideGhost();
  hintSpec = spec;
}
export function clearHint() {
  hintSpec = null;
  hideGhost();
}
function showGhost() {
  const s = hintSpec;
  ghost = { a: el('div', 'anchor ghost-anchor') };
  const g = el('div', `ghost g-${s.gesture}`, '', ghost.a);
  el('div', 'ghost-ripple', '', g);
  el('div', 'ghost-hand', '👆', g);
  ghost.g = g;
  ghostShownAt = performance.now();
}
function hideGhost() {
  if (ghost) {
    ghost.a.remove();
    ghost = null;
  }
}
onFrame(() => {
  if (!hintSpec) return;
  const idle = (performance.now() - pointer.lastActive) / 1000;
  const want = !pointer.down && idle > config.tuning.hintDelay;
  if (want && !ghost) showGhost();
  if (!want && ghost) hideGhost();
  if (ghost) {
    const s = toScreen(hintSpec.at, hintSpec.offsetY || 0);
    ghost.a.style.transform = `translate(${s.x}px, ${s.y}px)`;
    if (hintSpec.to) {
      const t = toScreen(hintSpec.to, hintSpec.toOffsetY || 0);
      ghost.g.style.setProperty('--tx', `${t.x - s.x}px`);
      ghost.g.style.setProperty('--ty', `${t.y - s.y}px`);
    }
  }
});

// ---------- screen transitions ----------
export async function fadeOut(dur = 0.5) {
  fadeEl.style.transition = `opacity ${dur}s ease`;
  fadeEl.classList.add('on');
  await wait(dur);
}
export async function fadeIn(dur = 0.6) {
  fadeEl.style.transition = `opacity ${dur}s ease`;
  fadeEl.classList.remove('on');
  await wait(dur);
}

/** Big centered celebratory text (or emoji). */
export async function banner(html, { cls = '', dur = 1.6 } = {}) {
  const b = el('div', 'banner ' + cls, html);
  await wait(dur);
  b.classList.add('out');
  await wait(0.4);
  b.remove();
}

/** A stamp/sticker that slams in, then flies to a screen point. */
export async function stamp(emoji, to = null, { size = 160 } = {}) {
  const s = el('div', 'stamp', emoji);
  s.style.fontSize = size + 'px';
  await wait(0.9);
  if (to) {
    const r = to.getBoundingClientRect();
    s.style.transition = 'all .6s cubic-bezier(.5,-0.3,.6,1)';
    s.style.left = r.left + r.width / 2 + 'px';
    s.style.top = r.top + r.height / 2 + 'px';
    s.style.fontSize = r.height * 0.8 + 'px';
    s.style.opacity = '0.2';
    await wait(0.6);
  } else {
    s.classList.add('out');
    await wait(0.4);
  }
  s.remove();
}

/** Step dots ● ● ○ ○ at top center. */
export function stepDots(n, parent = uiRoot) {
  const d = el('div', 'dots', '', parent);
  const dots = Array.from({ length: n }, () => el('span', '', '', d));
  return {
    set(i) {
      dots.forEach((x, j) => {
        x.className = j < i ? 'done' : j === i ? 'now' : '';
      });
    },
    remove: () => d.remove(),
  };
}

/** Big pulsing "next" button; resolves when clicked. */
export function nextButton(label = '➜', { cls = '', parent = uiRoot } = {}) {
  return new Promise((res) => {
    const b = el('button', 'next-btn ' + cls, label, parent);
    b.addEventListener('click', () => {
      b.classList.add('out');
      setTimeout(() => b.remove(), 300);
      res();
    });
  });
}

export function shakeScreen(px = 8) {
  const c = document.getElementById('gl');
  c.animate(
    [
      { transform: 'translate(0,0)' },
      { transform: `translate(${px}px,${-px / 2}px)` },
      { transform: `translate(${-px}px,${px / 2}px)` },
      { transform: 'translate(0,0)' },
    ],
    { duration: 220 }
  );
}
