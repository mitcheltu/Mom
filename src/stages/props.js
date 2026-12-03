// Small kitchen props.
import { cyl, umat, box, at } from '../core/models.js';
import * as THREE from 'three';

export function makeBottle(color = '#c8761e') {
  const g = new THREE.Group();
  at(cyl(0.16, 0.16, 0.45, umat(color, { transparent: true, opacity: 0.85, roughness: 0.2 }), 10), 0, 0.225, 0, g);
  at(cyl(0.05, 0.12, 0.2, color, 8), 0, 0.55, 0, g);
  at(cyl(0.055, 0.055, 0.08, '#3b2a20', 6), 0, 0.68, 0, g);
  at(box(0.2, 0.15, 0.01, '#fff3d6'), 0, 0.22, 0.16, g);
  return g;
}

export function makeJar(color = '#ffffff', label = '#ff9e6b') {
  const g = new THREE.Group();
  at(cyl(0.2, 0.2, 0.42, color, 10), 0, 0.21, 0, g);
  at(cyl(0.21, 0.21, 0.08, label, 10), 0, 0.46, 0, g);
  at(cyl(0.205, 0.205, 0.16, label, 10), 0, 0.21, 0, g);
  return g;
}
