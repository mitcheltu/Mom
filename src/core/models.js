// Procedural low-poly models built from primitives.
import * as THREE from 'three';

// ---------- primitives ----------
const matCache = new Map();
export function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!matCache.has(key)) {
    matCache.set(key, new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.85, metalness: 0, ...opts }));
  }
  return matCache.get(key);
}
/** A material that belongs to one mesh only (safe to recolor). */
export function umat(color, opts = {}) {
  const m = new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.85, metalness: 0, ...opts });
  m.userData.unique = true;
  return m;
}
export function mesh(geo, color, opts) {
  const material = color && color.isMaterial ? color : mat(color, opts);
  const m = new THREE.Mesh(geo, material);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
export const box = (w, h, d, c, o) => mesh(new THREE.BoxGeometry(w, h, d), c, o);
export const ball = (r, c, detail = 1, o) => mesh(new THREE.IcosahedronGeometry(r, detail), c, o);
export const cyl = (rt, rb, h, c, seg = 8, o) => mesh(new THREE.CylinderGeometry(rt, rb, h, seg), c, o);
export const cone = (r, h, c, seg = 6, o) => mesh(new THREE.ConeGeometry(r, h, seg), c, o);
export const torus = (r, t, c, rs = 6, ts = 12, arc = Math.PI * 2) =>
  mesh(new THREE.TorusGeometry(r, t, rs, ts, arc), c);
export const capsule = (r, l, c) => mesh(new THREE.CapsuleGeometry(r, l, 3, 8), c);

export function at(obj, x = 0, y = 0, z = 0, parent = null) {
  obj.position.set(x, y, z);
  if (parent) parent.add(obj);
  return obj;
}
export function grp(parent = null, x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  if (parent) parent.add(g);
  return g;
}
/** Invisible but clickable sphere. */
export function proxy(r, tag = {}) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
  Object.assign(m.userData, tag);
  return m;
}
export function setColor(m, c) {
  m.material.color.set(c);
}

// seeded random for stable decor
export function rng(seed = 1) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

/** Canvas-text sprite / plane texture. */
export function textTexture(text, { w = 512, h = 128, font = '600 72px Fredoka', color = '#3d2a2a', bg = null } = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const x = c.getContext('2d');
  if (bg) {
    x.fillStyle = bg;
    x.fillRect(0, 0, w, h);
  }
  x.font = font;
  x.fillStyle = color;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText(text, w / 2, h / 2 + 4);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------- teddy bear patient ----------
export function makeBear() {
  const FUR = '#c8935f', LIGHT = '#f3d9b5', DARK = '#3a2418';
  const g = new THREE.Group();
  const parts = {};
  const tag = (m, part) => ((m.userData.part = part), m);

  // body
  const body = tag(ball(0.72, FUR, 1), 'belly');
  body.scale.set(1, 1.08, 0.88);
  at(body, 0, 0.82, 0, g);
  const belly = tag(ball(0.48, LIGHT, 1), 'belly');
  belly.scale.set(1, 1.1, 0.45);
  at(belly, 0, 0.75, 0.5, g);
  tag(at(proxy(0.32), 0, 1.22, 0.55, g), 'chest');

  // rash (hidden until found)
  parts.rash = grp(g);
  const rr = rng(7);
  for (let i = 0; i < 16; i++) {
    const d = ball(0.045 + rr() * 0.03, '#e0435a', 0);
    const a = (rr() - 0.5) * 1.8, y = 0.45 + rr() * 0.8;
    d.position.set(Math.sin(a) * 0.62, y, Math.cos(a) * 0.62 * 0.88 + 0.02);
    d.scale.set(1, 1, 0.35);
    d.lookAt(d.position.clone().multiplyScalar(2));
    d.userData.noPick = true;
    parts.rash.add(d);
  }
  parts.rash.visible = false;

  // red spots for hands & feet (hidden)
  parts.spots = [];
  const addSpots = (host, n, r, seed) => {
    const sg = grp(host);
    const R2 = rng(seed);
    for (let i = 0; i < n; i++) {
      const d = ball(0.022, '#d61f3c', 0);
      const a = (R2() - 0.5) * 2.2, b = (R2() - 0.5) * 1.6;
      d.position.set(Math.sin(a) * r, Math.sin(b) * r * 0.8, Math.cos(a) * Math.cos(b) * r);
      d.userData.noPick = true;
      sg.add(d);
    }
    sg.visible = false;
    parts.spots.push(sg);
  };

  // legs
  for (const s of [-1, 1]) {
    const leg = capsule(0.2, 0.35, FUR);
    leg.rotation.x = Math.PI / 2.4;
    at(leg, s * 0.38, 0.28, 0.35, g);
    tag(leg, 'feet');
    const pad = tag(ball(0.15, LIGHT, 1), 'feet');
    pad.scale.set(1, 1, 0.4);
    at(pad, s * 0.38, 0.2, 0.68, g);
    addSpots(pad, 6, 0.15, 30 + s);
  }

  // arms (pivot at shoulder)
  parts.hands = [];
  parts.arms = {};
  for (const s of [-1, 1]) {
    const pivot = grp(g, s * 0.62, 1.2, 0.05);
    const arm = capsule(0.17, 0.45, FUR);
    at(arm, 0, -0.32, 0, pivot);
    const paw = tag(mesh(new THREE.IcosahedronGeometry(0.17, 1), umat(LIGHT)), 'hands');
    at(paw, 0, -0.62, 0.02, pivot);
    addSpots(paw, 6, 0.17, 40 + s);
    pivot.rotation.z = s * 0.35;
    pivot.rotation.x = -0.35;
    parts.hands.push(paw);
    parts.arms[s < 0 ? 'L' : 'R'] = pivot;
  }

  // neck node (hidden)
  tag(at(proxy(0.26), 0.0, 1.45, 0.42, g), 'neck');
  parts.node = at(ball(0.11, '#e8a07a', 1), 0.3, 1.5, 0.42, g);
  parts.node.visible = false;

  // head
  const head = grp(g, 0, 1.98, 0);
  parts.head = head;
  const skull = tag(ball(0.62, FUR, 1), 'head');
  skull.scale.set(1, 0.95, 0.95);
  head.add(skull);
  // ears
  for (const s of [-1, 1]) {
    const e = grp(head, s * 0.46, 0.44, -0.02);
    const outer = tag(ball(0.22, FUR, 1), s < 0 ? 'earL' : 'earR');
    outer.scale.set(1, 1, 0.6);
    e.add(outer);
    const inner = ball(0.13, LIGHT, 1);
    inner.scale.set(1, 1, 0.4);
    at(inner, 0, -0.01, 0.1, e);
    inner.userData.part = s < 0 ? 'earL' : 'earR';
    tag(at(proxy(0.3), 0, 0, 0.05, e), s < 0 ? 'earL' : 'earR');
    parts[s < 0 ? 'earL' : 'earR'] = e;
  }
  // snout + mouth
  const snout = tag(ball(0.3, LIGHT, 1), 'mouth');
  snout.scale.set(1.1, 0.82, 0.8);
  at(snout, 0, -0.16, 0.48, head);
  parts.nose = at(ball(0.09, DARK, 1), 0, -0.04, 0.73, head);
  parts.nose.scale.set(1.3, 0.9, 0.8);
  parts.nose.userData.part = 'mouth';
  // closed smile
  parts.smile = mesh(new THREE.TorusGeometry(0.08, 0.018, 4, 10, Math.PI), DARK);
  parts.smile.rotation.z = Math.PI;
  at(parts.smile, 0, -0.2, 0.71, head);
  parts.smile.userData.part = 'mouth';
  // open mouth (hidden)
  parts.mouthOpen = grp(head, 0, -0.27, 0.66);
  const cavity = mesh(new THREE.CircleGeometry(0.13, 10), '#5a1f2b');
  cavity.scale.y = 0.8;
  parts.mouthOpen.add(cavity);
  parts.tongue = mesh(new THREE.CircleGeometry(0.09, 10), umat('#f08aa0'));
  parts.tongue.scale.y = 0.6;
  at(parts.tongue, 0, -0.035, 0.005, parts.mouthOpen);
  parts.seeds = grp(parts.mouthOpen);
  for (let i = 0; i < 7; i++) {
    const sd = mesh(new THREE.CircleGeometry(0.009, 5), '#fff4c2');
    at(sd, (i % 4) * 0.035 - 0.05, -0.02 - Math.floor(i / 4) * 0.03, 0.01, parts.seeds);
  }
  parts.seeds.visible = false;
  parts.lips = mesh(new THREE.TorusGeometry(0.13, 0.025, 4, 14), umat('#e89a9a'));
  parts.lips.scale.y = 0.8;
  parts.mouthOpen.add(parts.lips);
  parts.cracks = grp(parts.mouthOpen);
  for (let i = 0; i < 5; i++) {
    const c = box(0.006, 0.05, 0.01, '#7a1020');
    const a = (i / 5) * Math.PI * 2 + 0.3;
    at(c, Math.cos(a) * 0.13, Math.sin(a) * 0.105, 0.025, parts.cracks);
    c.rotation.z = a + Math.PI / 2;
  }
  parts.cracks.visible = false;
  // mouth sores (hand, foot & mouth)
  parts.sores = grp(parts.mouthOpen);
  for (let i = 0; i < 4; i++) {
    const s = mesh(new THREE.CircleGeometry(0.016, 6), '#fff8f0');
    at(s, -0.05 + i * 0.033, -0.03 - (i % 2) * 0.025, 0.012, parts.sores);
    const ring = mesh(new THREE.RingGeometry(0.016, 0.024, 8), '#d61f3c');
    at(ring, s.position.x, s.position.y, 0.011, parts.sores);
  }
  parts.sores.visible = false;
  parts.mouthOpen.visible = false;
  parts.mouthOpen.traverse((o) => (o.userData.part = 'mouth'));

  // eyes
  parts.eyes = [];
  parts.sclera = [];
  for (const s of [-1, 1]) {
    const e = grp(head, s * 0.22, 0.1, 0.52);
    const sclera = tag(mesh(new THREE.IcosahedronGeometry(0.1, 1), umat('#ffffff')), 'eyes');
    sclera.scale.set(1, 1, 0.6);
    e.add(sclera);
    const pupil = ball(0.065, DARK, 1);
    pupil.scale.set(1, 1, 0.6);
    at(pupil, 0, 0, 0.05, e);
    pupil.userData.part = 'eyes';
    const glint = ball(0.018, '#ffffff', 0);
    at(glint, 0.02, 0.025, 0.09, e);
    parts.eyes.push(e);
    parts.sclera.push(sclera);
  }
  tag(at(proxy(0.2), 0, 0.1, 0.55, head), 'eyes');
  // cheeks
  parts.cheeks = [];
  for (const s of [-1, 1]) {
    const c = mesh(new THREE.CircleGeometry(0.09, 10), umat('#f6a5a5', { transparent: true, opacity: 0.6 }));
    at(c, s * 0.36, -0.12, 0.5, head);
    c.rotation.y = s * 0.55;
    c.userData.noPick = true;
    parts.cheeks.push(c);
  }
  // face rash (measles), hidden
  parts.faceRash = grp(head);
  const RF = rng(17);
  for (let i = 0; i < 18; i++) {
    const a = (RF() - 0.5) * 2.4, b = -0.5 + RF() * 1.3;
    const d = ball(0.035 + RF() * 0.02, '#e0435a', 0);
    d.position.set(Math.sin(a) * Math.cos(b) * 0.61, Math.sin(b) * 0.58, Math.cos(a) * Math.cos(b) * 0.59);
    d.scale.z = 0.4;
    d.lookAt(d.position.clone().multiplyScalar(2));
    d.userData.noPick = true;
    parts.faceRash.add(d);
  }
  parts.faceRash.visible = false;
  // sweat drop + runny nose
  parts.sweat = at(ball(0.06, '#8ccfff', 1), 0.38, 0.35, 0.45, head);
  parts.sweat.scale.set(0.8, 1.3, 0.8);
  parts.sweat.visible = false;
  parts.drip = at(ball(0.035, '#bfe6ff', 1), 0.05, -0.14, 0.76, head);
  parts.drip.scale.set(0.8, 1.5, 0.8);
  parts.drip.visible = false;
  // bandage-ready heart badge for when healed
  parts.heal = at(new THREE.Group(), 0, 0, 0, g);

  // ---------- behaviour ----------
  const sym = {};
  let tugSide = null;
  const api = {
    group: g,
    parts,
    symptoms: sym,
    set(name, on = true) {
      sym[name] = on;
      switch (name) {
        case 'flush':
          parts.cheeks.forEach((c) => {
            c.material.color.set(on ? '#ff5a6a' : '#f6a5a5');
            c.material.opacity = on ? 0.9 : 0.6;
          });
          break;
        case 'sweat':
          parts.sweat.visible = on;
          break;
        case 'runny':
          parts.drip.visible = on;
          break;
        case 'mouthOpen':
          parts.mouthOpen.visible = on;
          parts.smile.visible = !on;
          break;
        case 'redEyes':
          parts.sclera.forEach((s) => s.material.color.set(on ? '#ff8f8f' : '#ffffff'));
          break;
        case 'strawberry':
          parts.tongue.material.color.set(on ? '#e3243b' : '#f08aa0');
          parts.seeds.visible = on;
          break;
        case 'cracked':
          parts.lips.material.color.set(on ? '#c8102e' : '#e89a9a');
          parts.cracks.visible = on;
          break;
        case 'rash':
          parts.rash.visible = on;
          break;
        case 'swollen':
          parts.hands.forEach((h) => {
            h.material.color.set(on ? '#f27b7b' : LIGHT);
            h.scale.setScalar(on ? 1.35 : 1);
          });
          break;
        case 'node':
          parts.node.visible = on;
          break;
        case 'spots':
          parts.spots.forEach((s) => (s.visible = on));
          break;
        case 'sores':
          parts.sores.visible = on;
          break;
        case 'faceRash':
          parts.faceRash.visible = on;
          break;
      }
    },
    reset() {
      for (const k of Object.keys(sym)) api.set(k, false);
      api.tug(null);
    },
    tug(side) {
      tugSide = side;
    },
  };

  // idle animation: breathe, blink, tug at ear
  let blinkT = 2;
  api.update = (dt, t) => {
    const b = 1 + Math.sin(t * 2.2) * 0.012;
    body.scale.set(1 * b, 1.08 * b, 0.88 * b);
    head.position.y = 1.98 + Math.sin(t * 2.2) * 0.01;
    blinkT -= dt;
    const blink = blinkT < 0.12 ? 0.1 : 1;
    if (blinkT < 0) blinkT = 2 + Math.random() * 3;
    parts.eyes.forEach((e) => (e.scale.y = blink));
    for (const side of ['L', 'R']) {
      const p = parts.arms[side];
      const s = side === 'L' ? -1 : 1;
      if (tugSide === side) {
        p.rotation.z += (s * 2.55 - p.rotation.z) * 0.15;
        p.rotation.x += (-0.2 + Math.sin(t * 8) * 0.12 - p.rotation.x) * 0.2;
      } else {
        p.rotation.z += (s * 0.35 + Math.sin(t * 1.5 + s) * 0.03 - p.rotation.z) * 0.1;
        p.rotation.x += (-0.35 - p.rotation.x) * 0.1;
      }
    }
    if (parts.sweat.visible) parts.sweat.position.y = 0.35 - ((t * 0.3) % 0.25);
  };
  return api;
}

// ---------- people (for trivia) ----------
export function makePerson({ shirt = '#5b8def', hair = '#2b1a12', skin = '#f2c9a0', pants = '#3b4a6b' } = {}) {
  const g = new THREE.Group();
  for (const s of [-1, 1]) {
    at(cyl(0.13, 0.12, 0.8, pants, 6), s * 0.16, 0.4, 0, g);
    at(box(0.22, 0.1, 0.34, '#333333'), s * 0.16, 0.05, 0.06, g);
  }
  const torso = at(cyl(0.34, 0.38, 0.85, shirt, 8), 0, 1.22, 0, g);
  torso.scale.z = 0.75;
  const arms = [];
  for (const s of [-1, 1]) {
    const p = grp(g, s * 0.42, 1.55, 0);
    at(cyl(0.09, 0.08, 0.7, shirt, 6), 0, -0.32, 0, p);
    at(ball(0.1, skin, 1), 0, -0.7, 0, p);
    p.rotation.z = s * 0.15;
    arms.push(p);
  }
  const head = grp(g, 0, 1.98, 0);
  at(ball(0.36, skin, 1), 0, 0, 0, head);
  const hairM = mesh(new THREE.SphereGeometry(0.38, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2.1), hair);
  at(hairM, 0, 0.04, -0.02, head);
  hairM.rotation.x = -0.25;
  for (const s of [-1, 1]) at(ball(0.04, '#222222', 0), s * 0.13, 0.03, 0.33, head);
  const smile = mesh(new THREE.TorusGeometry(0.08, 0.018, 4, 10, Math.PI), '#7a3b2e');
  smile.rotation.z = Math.PI;
  at(smile, 0, -0.1, 0.33, head);
  return { group: g, head, arms, smile };
}

export function makeCrown() {
  const g = new THREE.Group();
  const gold = mat('#ffcc33', { metalness: 0.4, roughness: 0.4, emissive: '#553300' });
  const band = mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.16, 10, 1, true), gold);
  band.material.side = THREE.DoubleSide;
  g.add(band);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const p = mesh(new THREE.ConeGeometry(0.07, 0.2, 4), gold);
    at(p, Math.cos(a) * 0.3, 0.17, Math.sin(a) * 0.3, g);
    at(ball(0.035, '#ff5a7a', 0), Math.cos(a) * 0.3, 0.28, Math.sin(a) * 0.3, g);
  }
  return g;
}

// ---------- nature ----------
export function makeTree({ trunk = '#7a5233', leaves = '#5fa95a', h = 2.2, r = 1.4 } = {}) {
  const g = new THREE.Group();
  const t = at(cyl(0.22, 0.32, h, trunk, 7), 0, h / 2, 0, g);
  t.userData.part = 'trunk';
  const crown = grp(g, 0, h + r * 0.4, 0);
  const R = rng(3);
  for (let i = 0; i < 6; i++) {
    const b = ball(r * (0.55 + R() * 0.3), leaves, 0);
    at(b, (R() - 0.5) * r * 1.2, (R() - 0.3) * r * 0.7, (R() - 0.5) * r * 1.2, crown);
  }
  return { group: g, trunk: t, crown };
}

export function makeBurr() {
  const g = new THREE.Group();
  at(ball(0.2, '#8dbb4a', 1), 0, 0, 0, g);
  const R = rng(11);
  for (let i = 0; i < 14; i++) {
    const s = cone(0.035, 0.18, '#a6cc5c', 4);
    const dir = new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).normalize();
    s.position.copy(dir.clone().multiplyScalar(0.22));
    s.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    g.add(s);
  }
  return g;
}

export function makeChestnut(color = '#7b3f1d') {
  const g = new THREE.Group();
  const shell = mesh(new THREE.IcosahedronGeometry(0.12, 1), umat(color, { roughness: 0.4 }));
  shell.scale.set(1, 0.85, 0.75);
  g.add(shell);
  const base = mesh(new THREE.CircleGeometry(0.08, 8), '#d9b98a');
  base.rotation.x = Math.PI / 2;
  at(base, 0, -0.095, 0, g);
  const tip = at(cone(0.02, 0.05, '#e6d2a6', 4), 0, 0.12, 0, g);
  g.add(proxy(0.24));
  return { group: g, shell, tip };
}

export function makeCloud() {
  const g = new THREE.Group();
  const R = rng((Math.random() * 1000) | 0);
  for (let i = 0; i < 4; i++) at(ball(0.6 + R() * 0.5, '#ffffff', 0), i * 0.7 - 1, R() * 0.3, R() * 0.4, g);
  g.traverse((o) => (o.castShadow = false));
  return g;
}

export function makeFire() {
  const g = new THREE.Group();
  const R = rng(5);
  for (let i = 0; i < 5; i++) {
    const l = cyl(0.06, 0.06, 0.7, '#6b4226', 5);
    l.rotation.z = Math.PI / 2;
    l.rotation.y = (i / 5) * Math.PI;
    at(l, 0, 0.06, 0, g);
  }
  const flames = [];
  for (let i = 0; i < 3; i++) {
    const f = mesh(new THREE.ConeGeometry(0.16 - i * 0.03, 0.45 - i * 0.08, 5), mat(['#ff7b29', '#ffb627', '#fff07a'][i], { emissive: ['#ff4a00', '#ff9a00', '#ffd400'][i], emissiveIntensity: 1 }));
    f.castShadow = false;
    at(f, (R() - 0.5) * 0.05, 0.28, (R() - 0.5) * 0.05, g);
    flames.push(f);
  }
  const light = new THREE.PointLight('#ff9a3c', 3, 4);
  light.position.y = 0.6;
  g.add(light);
  g.userData.update = (t) => {
    flames.forEach((f, i) => {
      f.scale.y = 1 + Math.sin(t * 13 + i * 2) * 0.15;
      f.rotation.y = t * (2 + i);
    });
    light.intensity = 2.5 + Math.sin(t * 17) * 0.5;
  };
  return g;
}

// ---------- kitchen-ish ----------
export function makeBowl(r = 0.5, color = '#9ed8e6') {
  const g = new THREE.Group();
  const pts = [];
  for (let i = 0; i <= 6; i++) {
    const a = (i / 6) * (Math.PI / 2);
    pts.push(new THREE.Vector2(Math.sin(a) * r, -Math.cos(a) * r * 0.75 + r * 0.75));
  }
  const geo = new THREE.LatheGeometry(pts, 14);
  const m = mesh(geo, umat(color, { side: THREE.DoubleSide }));
  g.add(m);
  // contents disc (scaled to show fill)
  const fill = mesh(new THREE.CylinderGeometry(r * 0.9, r * 0.5, 0.1, 14), umat('#f3e3c2'));
  fill.position.y = 0.12;
  fill.visible = false;
  g.add(fill);
  g.userData.fill = fill;
  g.userData.r = r;
  return g;
}
/** Show bowl contents at level 0..1 with colour. */
export function setBowlFill(bowl, level, color) {
  const f = bowl.userData.fill;
  const r = bowl.userData.r;
  f.visible = level > 0.01;
  if (color) f.material.color.set(color);
  const y = 0.06 + level * r * 0.6;
  const ca = 1 - y / (0.75 * r);
  const rad = Math.sqrt(Math.max(0, 1 - ca * ca)); // interior radius fraction at height y
  f.position.y = y - 0.05;
  const s = Math.max(0.25, (rad * 0.96) / 0.9);
  f.scale.set(s, 1, s);
}

export function makeBucket(color = '#9aa7b5') {
  const g = new THREE.Group();
  const b = mesh(new THREE.CylinderGeometry(0.32, 0.25, 0.5, 10, 1, true), umat(color, { side: THREE.DoubleSide, metalness: 0.3 }));
  b.position.y = 0.25;
  g.add(b);
  at(cyl(0.25, 0.25, 0.03, color, 10), 0, 0.015, 0, g);
  const fill = cyl(0.3, 0.26, 0.04, '#ffffff', 10);
  fill.position.y = 0.04;
  fill.visible = false;
  g.add(fill);
  g.userData.fill = fill;
  g.userData.setLevel = (p) => {
    fill.visible = p > 0.02;
    fill.position.y = 0.04 + p * 0.42;
    const s = 0.85 + p * 0.15;
    fill.scale.set(s, 1, s);
  };
  return g;
}

export function makePot(color = '#5b6b7a') {
  const g = new THREE.Group();
  const b = mesh(new THREE.CylinderGeometry(0.42, 0.36, 0.45, 12, 1, true), umat(color, { side: THREE.DoubleSide, metalness: 0.4, roughness: 0.5 }));
  b.position.y = 0.225;
  g.add(b);
  at(cyl(0.36, 0.36, 0.03, color, 12), 0, 0.015, 0, g);
  for (const s of [-1, 1]) at(box(0.14, 0.05, 0.08, '#333333'), s * 0.48, 0.38, 0, g);
  const fill = mesh(new THREE.CylinderGeometry(0.4, 0.37, 0.05, 12), umat('#ffffff'));
  fill.position.y = 0.2;
  g.add(fill);
  g.userData.fill = fill;
  return g;
}

export function makeSack(color = '#d8c39a') {
  const g = new THREE.Group();
  const s = ball(0.4, color, 1);
  s.scale.set(1, 1.2, 0.9);
  at(s, 0, 0.45, 0, g);
  at(cyl(0.12, 0.2, 0.2, color, 6), 0, 0.95, 0, g);
  at(torus(0.12, 0.03, '#8b6b3e'), 0, 0.9, 0, g).rotation.x = Math.PI / 2;
  g.userData.body = s;
  return g;
}

/** Wooden table/counter top. */
export function makeTable(w = 6, d = 3, h = 1, color = '#c99a6b') {
  const g = new THREE.Group();
  at(box(w, 0.15, d, color), 0, h, 0, g);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) at(box(0.15, h, 0.15, '#a77a4f'), sx * (w / 2 - 0.2), h / 2, sz * (d / 2 - 0.2), g);
  return g;
}

/** Puff of smoke/steam particles (auto-removes). */
export function puff(scene, pos, { color = '#ffffff', n = 6, rise = 1.2, size = 0.12, dur = 1.2 } = {}) {
  const items = [];
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(size * (0.6 + Math.random() * 0.8), 0), new THREE.MeshStandardMaterial({ color, transparent: true, opacity: 0.85, flatShading: true }));
    m.position.copy(pos).add(new THREE.Vector3((Math.random() - 0.5) * 0.3, 0, (Math.random() - 0.5) * 0.3));
    m.userData.v = new THREE.Vector3((Math.random() - 0.5) * 0.6, rise * (0.6 + Math.random() * 0.6), (Math.random() - 0.5) * 0.6);
    m.userData.noPick = true;
    scene.add(m);
    items.push(m);
  }
  let t = 0;
  const step = () => {
    t += 1 / 60;
    for (const m of items) {
      m.position.addScaledVector(m.userData.v, 1 / 60);
      m.scale.multiplyScalar(1.01);
      m.material.opacity = Math.max(0, 0.85 * (1 - t / dur));
    }
    if (t < dur) requestAnimationFrame(step);
    else items.forEach((m) => {
      scene.remove(m);
      m.geometry.dispose();
      m.material.dispose();
    });
  };
  requestAnimationFrame(step);
}

/** Burst of small pieces flying outward (crumbs, feathers, sparkles). */
export function burst(scene, pos, { color = '#ffd166', n = 10, speed = 2.5, size = 0.06, dur = 0.9, gravity = 6 } = {}) {
  const items = [];
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(new THREE.TetrahedronGeometry(size * (0.6 + Math.random() * 0.8)), mat(color));
    m.position.copy(pos);
    const a = Math.random() * Math.PI * 2;
    m.userData.v = new THREE.Vector3(Math.cos(a) * speed * Math.random(), speed * (0.5 + Math.random()), Math.sin(a) * speed * Math.random());
    m.userData.noPick = true;
    scene.add(m);
    items.push(m);
  }
  let t = 0;
  const step = () => {
    t += 1 / 60;
    for (const m of items) {
      m.userData.v.y -= gravity / 60;
      m.position.addScaledVector(m.userData.v, 1 / 60);
      m.rotation.x += 0.2;
      m.rotation.y += 0.15;
      m.scale.setScalar(Math.max(0.01, 1 - t / dur));
    }
    if (t < dur) requestAnimationFrame(step);
    else items.forEach((m) => {
      scene.remove(m);
      m.geometry.dispose();
    });
  };
  requestAnimationFrame(step);
}
