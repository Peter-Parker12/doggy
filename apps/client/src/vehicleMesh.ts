import * as THREE from 'three';
import { Batch } from '../../village/src/build';
import { motorbike } from '../../village/src/world';
import type { DogView } from './dogMesh';

// Cars and bikes are built with the village maps' own builders (flat colours, one merged mesh each), so every map looks the same.
const PAINT = ['#c0392b', '#2c3e50', '#e8e6df', '#e1b12c', '#2f9e6a', '#7f8c8d', '#2f7fd0', '#8e44ad'];
const SHIRTS = ['#d9302c', '#2f7fd0', '#f2f2ee', '#e1b12c', '#2f9e6a', '#8e44ad'];
const HELMETS = ['#d9302c', '#2f7fd0', '#f2f2ee', '#222226', '#e1b12c', '#2f9e6a'];
export const vehicleMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
const H = Math.PI / 2;
const cache = new Map<string, THREE.BufferGeometry>();

/** Same shape as the village car (see hemworld.ts): chunky body, dark cabin, round wheels, lights. */
export function carGeo(c: string): THREE.BufferGeometry {
  const key = `car|${c}`;
  let g = cache.get(key);
  if (!g) {
    const b = new Batch();
    for (const s of [-1, 1]) for (const q of [-1, 1]) b.cyl(s * 0.78, 0.36 - 0.1, q * 1.25, 0.36, 0.36, 0.2, 10, '#1c1c1f', { rz: H }).cyl(s * 0.81, 0.36 - 0.1, q * 1.25, 0.18, 0.18, 0.2, 7, '#b9bec4', { rz: H });
    b.box(0, 0.6, 0, 1.75, 0.5, 3.9, c).box(0, 1.1, -0.15, 1.5, 0.5, 2.1, '#27343c').box(0, 1.58, -0.15, 1.52, 0.07, 1.9, c);
    for (const s of [-1, 1]) b.box(s * 0.6, 0.8, 1.96, 0.36, 0.16, 0.04, '#fff3c4').box(s * 0.62, 0.8, -1.96, 0.32, 0.16, 0.04, '#c8321f').box(s * 0.76, 1.1, -0.15, 0.05, 0.5, 0.08, c);
    b.box(0, 0.68, 1.97, 0.5, 0.14, 0.03, '#f4f4f0');
    g = b.single();
    cache.set(key, g);
  }
  return g;
}

export function bikeGeo(c: string, shirt?: string, hat?: string): THREE.BufferGeometry {
  const key = `bike|${c}|${shirt}|${hat}`;
  let g = cache.get(key);
  if (!g) { const b = new Batch(); motorbike(b, c, shirt && hat ? { shirt, hat } : undefined); g = b.single(); cache.set(key, g); }
  return g;
}

function view(g: THREE.BufferGeometry): DogView {
  const group = new THREE.Group();
  const model = new THREE.Group();
  group.add(model);
  const mesh = new THREE.Mesh(g, vehicleMat);
  mesh.castShadow = true;
  model.add(mesh);
  const hidden = () => new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, opacity: 0 }));
  const label = hidden();
  const hpBg = hidden();
  const hpFg = hidden();
  label.visible = hpBg.visible = hpFg.visible = false;
  group.add(label, hpBg, hpFg);
  return { group, model, legs: [], tail: new THREE.Mesh(), mats: [], label, hpBg, hpFg, hpWidth: 1, walkPhase: 0, scale: 1 };
}

/** A moving car. Returned as a DogView so remotes can share the same bookkeeping (label etc. are inert). */
export function createCarMesh(variant: number): DogView {
  return view(carGeo(PAINT[variant % PAINT.length]));
}

/** A moving Saigon motorbike with a helmeted rider. */
export function createBikeMesh(variant: number): DogView {
  return view(bikeGeo(PAINT[variant % PAINT.length], SHIRTS[variant % SHIRTS.length], HELMETS[(variant * 5) % HELMETS.length]));
}
