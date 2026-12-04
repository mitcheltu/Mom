// Shared outdoor/indoor scene setup.
import * as THREE from 'three';
import { mesh, ball, cone, cyl, at, grp, rng, makeCloud } from './models.js';
import { tween, ease } from './tween.js';

export function makeWorld(scope, {
  sky = '#bfe8ff',
  ground = '#9ad17a',
  groundR = 14,
  fog = true,
  camPos = [0, 5, 10],
  look = [0, 1, 0],
  decor = true,
  clouds = true,
  fov = 45,
  sunPos = [6, 12, 6],
  hemi = 1.6,
  sun = 2.4,
  seed = 1,
  minAspect = 1.5, // narrowest screen (w/h) that still shows everything without widening the view
} = {}) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(sky);
  if (fog) scene.fog = new THREE.Fog(sky, 28, 70);

  scene.add(new THREE.HemisphereLight('#ffffff', '#c7a77e', hemi));
  const dl = new THREE.DirectionalLight('#fff1dc', sun);
  dl.position.set(...sunPos);
  dl.castShadow = true;
  dl.shadow.mapSize.set(2048, 2048);
  const c = dl.shadow.camera;
  c.left = -16;
  c.right = 16;
  c.top = 16;
  c.bottom = -16;
  c.near = 1;
  c.far = 50;
  dl.shadow.bias = -0.0004;
  dl.shadow.normalBias = 0.03;
  scene.add(dl);

  if (ground) {
    const g = mesh(new THREE.CylinderGeometry(groundR, groundR * 1.03, 1, 28), ground);
    g.position.y = -0.5;
    g.castShadow = false;
    scene.add(g);
    // dirt skirt
    const skirt = mesh(new THREE.CylinderGeometry(groundR * 1.03, groundR * 0.8, 2.2, 28), '#b48a5e');
    skirt.position.y = -2.1;
    skirt.castShadow = false;
    scene.add(skirt);
  }

  if (decor && ground) {
    const R = rng(seed);
    for (let i = 0; i < 70; i++) {
      const a = R() * Math.PI * 2;
      const r = 5.5 + R() * (groundR - 6.5);
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      const k = R();
      if (k < 0.55) {
        const t = cone(0.08 + R() * 0.06, 0.25 + R() * 0.2, R() < 0.5 ? '#6fb85a' : '#86c96a', 4);
        at(t, x, 0.12, z, scene);
        t.castShadow = false;
      } else if (k < 0.8) {
        const f = grp(scene, x, 0, z);
        at(cyl(0.015, 0.015, 0.3, '#5c9a48', 4), 0, 0.15, 0, f);
        at(ball(0.07, ['#ff8fa3', '#ffd166', '#ffffff', '#c39bff'][(R() * 4) | 0], 0), 0, 0.32, 0, f);
      } else {
        const r2 = ball(0.15 + R() * 0.25, '#a9a9a9', 0);
        r2.scale.y = 0.6;
        at(r2, x, 0.05, z, scene);
      }
    }
  }

  const cloudList = [];
  if (clouds) {
    for (let i = 0; i < 5; i++) {
      const cl = makeCloud();
      at(cl, -20 + i * 9, 9 + Math.random() * 3, -14 - Math.random() * 8, scene);
      cloudList.push(cl);
    }
  }

  const camera = new THREE.PerspectiveCamera(fov, innerWidth / innerHeight, 0.1, 200);
  camera.userData.minAspect = minAspect;
  camera.position.set(...camPos);
  const lookAt = new THREE.Vector3(...look);
  camera.lookAt(lookAt);
  // per-frame: drift clouds, aim camera, run any object's userData.update(t, dt)
  scope.frame((dt, t) => {
    for (const cl of cloudList) {
      cl.position.x += dt * 0.4;
      if (cl.position.x > 26) cl.position.x = -26;
    }
    camera.lookAt(lookAt);
    scene.traverse((o) => o.userData.update && o.userData.update(t, dt));
  });

  /** Fly camera to new position + look target. */
  const fly = (pos, look2, dur = 1.2) =>
    Promise.all([
      tween(camera.position, { x: pos[0], y: pos[1], z: pos[2] }, dur, ease.inOutCubic),
      tween(lookAt, { x: look2[0], y: look2[1], z: look2[2] }, dur, ease.inOutCubic),
    ]);

  return { scene, camera, look: lookAt, sun: dl, fly };
}
