// The Hong Kong–style chestnut cake: 4 sponge layers, chestnut purée + mascarpone frosting,
// smooth coat, piped borders and a Mont Blanc pile of chestnut strands on top.
import * as THREE from 'three';
import { mesh, mat, umat, cyl, cone, at, grp } from '../core/models.js';
import { makeChestnut } from '../core/models.js';

const SPONGE = '#d9a86a';
const PUREE = '#a8703f';
const FROST = '#fff3dd';
const STRAND = '#b27a45';

export function makeChestnutCake({ R = 0.85, layerH = 0.2, thin = 0.05 } = {}) {
  const g = new THREE.Group();
  const order = ['sponge', 'puree', 'frost', 'sponge', 'puree', 'frost', 'sponge', 'puree', 'frost', 'sponge'];
  const pieces = [];
  let y = 0;
  for (const kind of order) {
    const h = kind === 'sponge' ? layerH : thin;
    const r = kind === 'sponge' ? R * 0.96 : R * 0.93;
    const m = cyl(r, r, h, kind === 'sponge' ? SPONGE : kind === 'puree' ? PUREE : FROST, 24);
    m.position.y = y + h / 2;
    m.userData.kind = kind;
    m.userData.restY = m.position.y;
    g.add(m);
    pieces.push(m);
    y += h;
  }
  const H = y;
  const coatMat = umat(FROST, { transparent: true, opacity: 1, roughness: 0.6 });
  const coat = mesh(new THREE.CylinderGeometry(R, R, H + 0.04, 32), coatMat);
  coat.position.y = (H + 0.04) / 2;
  g.add(coat);

  // piped borders
  const borders = grp(g);
  const starMat = mat('#fff8ea', { roughness: 0.6 });
  for (const [yy, rr, n, s] of [[H + 0.04, R * 0.82, 16, 0.11], [0.05, R * 1.02, 20, 0.09]]) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const st = mesh(new THREE.ConeGeometry(s, s * 1.7, 7), starMat);
      st.position.set(Math.cos(a) * rr, yy + s * 0.6, Math.sin(a) * rr);
      st.rotation.y = a * 3;
      borders.add(st);
    }
  }

  // Mont Blanc strands
  const strands = grp(g);
  const strandMat = mat(STRAND, { roughness: 0.75 });
  const topY = H + 0.04;
  const maxR = R * 0.6;
  const allPts = [];
  const addStrand = (lx, lz) => {
    const count = strands.children.length;
    const pts = [];
    let x = lx, z = lz;
    const a0 = Math.random() * Math.PI * 2;
    for (let i = 0; i < 6; i++) {
      const r = Math.hypot(x, z);
      const mound = Math.max(0, 1 - r / (maxR + 0.05));
      const yy = topY + 0.03 + mound * (0.12 + Math.min(1, count / 60) * 0.45) + Math.random() * 0.03;
      pts.push(new THREE.Vector3(x, yy, z));
      const a = a0 + Math.sin(i * 1.7) * 1.2;
      x += Math.cos(a) * 0.09;
      z += Math.sin(a) * 0.09;
      const rr = Math.hypot(x, z);
      if (rr > maxR) {
        x *= maxR / rr;
        z *= maxR / rr;
      }
    }
    allPts.push(...pts);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 18, 0.026, 4), strandMat);
    tube.castShadow = true;
    strands.add(tube);
    return tube;
  };
  const fillStrands = (n) => {
    for (let i = 0; i < n; i++) {
      const r = Math.sqrt(Math.random()) * maxR;
      const a = Math.random() * Math.PI * 2;
      addStrand(Math.cos(a) * r, Math.sin(a) * r);
    }
  };

  // candied chestnuts on top
  const toppers = grp(g);
  for (let i = 0; i < 3; i++) {
    const c = makeChestnut('#6b2f0e');
    c.shell.material.roughness = 0.2;
    c.shell.material.metalness = 0.1;
    const a = (i / 3) * Math.PI * 2 + 0.4;
    c.group.position.set(Math.cos(a) * 0.22, topY + 0.2, Math.sin(a) * 0.22);
    c.group.scale.setScalar(1.3);
    toppers.add(c.group);
  }

  /** Rest each candied chestnut on top of the piped strands beneath it (no floating). */
  const settleToppers = () => {
    for (const t of toppers.children) {
      let y = topY + 0.05;
      for (const p of allPts) {
        if (Math.hypot(p.x - t.position.x, p.z - t.position.z) < 0.14) y = Math.max(y, p.y);
      }
      t.position.y = y + 0.1;
    }
  };

  return { group: g, pieces, coat, borders, strands, toppers, addStrand, fillStrands, settleToppers, topY, R, H };
}

/** A finished cake, ready for candles. */
export function makeFinishedCake() {
  const c = makeChestnutCake();
  c.fillStrands(70);
  c.settleToppers();
  return c;
}
