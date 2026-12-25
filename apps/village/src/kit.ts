import * as THREE from 'three';
import { Batch, makeMaterials, rnd, rr, type Tex } from './build';
import { BED, FEAST, LIMIT, WATER, boxes, cutaway, land, mark, pond, rounds, signSheet } from './world';

/** Building blocks shared by maps 3 to 6: land that is not flat, the sea, boats, cottages. x = east, z = south, metres. */
export const H = Math.PI / 2;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Clears what map 1 keeps in the shared world state and returns the materials. */
export function fresh(limit: typeof LIMIT, water: typeof WATER, bed: { x: number; z: number }) {
  const mats: Record<Tex, THREE.Material> = { ...makeMaterials(true), tile: makeMaterials().tile }; for (const m of Object.values(mats)) cutaway.add(m);
  Object.assign(LIMIT, limit); pond.x = FEAST.x = 999; pond.r = 0; Object.assign(BED, bed); WATER.splice(0, 9, ...water); return mats;
}

/** Draws the ground f as a grid and makes paws follow exactly the drawn triangles. `wade`: water never swallows a dog deeper than its back. */
export function relief(b: Batch, f: (x: number, z: number) => number, paint: (x: number, z: number, y: number) => string, step = 2, wade = true) {
  const X0 = -64, Z0 = -64, NX = Math.ceil(128 / step), NZ = Math.ceil(144 / step), g: number[] = []; for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) g.push(f(X0 + i * step, Z0 + j * step));
  const h = (i: number, j: number) => g[j * (NX + 1) + i];
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const a = h(i, j), c = h(i, j + 1), d = h(i + 1, j + 1), e = h(i + 1, j); if (wade && Math.max(a, c, d, e) < -0.8) continue;
    const x = X0 + i * step, z = Z0 + j * step; b.quad(V(x, a, z), V(x, c, z + step), V(x + step, d, z + step), V(x + step, e, z), paint(x + step / 2, z + step / 2, (a + c + d + e) / 4), { jit: 0.012 });
  }
  land.floor = (x, z) => {
    const u = (x - X0) / step, v = (z - Z0) / step, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i >= NX || j >= NZ) return f(x, z);
    const p = u - i, q = v - j, a = h(i, j), d = h(i + 1, j + 1); return p <= q ? a + q * (h(i, j + 1) - a) + p * (d - h(i, j + 1)) : a + p * (h(i + 1, j) - a) + q * (d - h(i + 1, j));
  };
  land.y = wade ? (x, z) => Math.max(-0.42, land.floor(x, z)) : land.floor;
}
/** Water at -0.15, pale where it is shallow. Its own mesh, because it breathes. */
export function sea(scene: THREE.Scene, shallow: string, deep: string, foam = 0.55) {
  const g = new THREE.PlaneGeometry(128, 144, 48, 54); g.rotateX(-H); g.translate(0, 0, 8); const p = g.attributes.position, c = new Float32Array(p.count * 3), s = new THREE.Color(shallow), d = new THREE.Color(deep), w = new THREE.Color('#e9f7f2'), q = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const y = land.floor(p.getX(i), p.getZ(i)); q.copy(s).lerp(d, Math.min(1, Math.max(0, (-y - 0.3) / 1.8))); if (y > -0.35) q.lerp(w, foam); q.toArray(c, i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true })); m.receiveShadow = true; m.position.y = -0.15;
  const far = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), new THREE.MeshLambertMaterial({ color: deep })); far.rotation.x = -H; far.position.y = -0.22; scene.add(m, far); return m;
}

const turned = (ry: number) => Math.abs(Math.sin(ry)) > 0.5;
/** A solid box w (along local x) by d, turned by ry (quarter turns), standing on y0. */
export const block = (x: number, z: number, w: number, d: number, h: number, ry = 0, y0 = 0, low = false) => { const W = turned(ry) ? d : w, D = turned(ry) ? w : d, q = { x0: x - W / 2, x1: x + W / 2, z0: z - D / 2, z1: z + D / 2, h: y0 + h, y0, low }; boxes.push(q); return q; };
export const post = (x: number, z: number, r: number, h?: number) => { rounds.push({ x, z, r, h }); };

/** One-storey house with a tiled roof and a porch, front along ry. */
export function cottage(b: Batch, x: number, z: number, w: number, d: number, ry: number, wall: string, roof = '#bd6844', door = '#3f7d8f') {
  const h = 2.5; b.at(x, 0, z, ry).box(0, 0, 0, w + 0.5, 0.14, d + 0.5, '#b9ac98').box(0, 0.1, -0.5, w, h, d - 1, wall, { tex: 'stone' });
  const f = d / 2 - 1; b.box(0, 0.14, f + 0.03, 1.5, 2, 0.08, door); for (const s of [-1, 1]) b.box(s * w * 0.32, 1, f + 0.03, w * 0.2, 1, 0.08, door).box(s * w * 0.32, 0.9, f + 0.06, w * 0.24, 0.1, 0.14, '#efe6d2').cyl(s * (w / 2 - 0.2), 0.14, d / 2 - 0.2, 0.09, 0.08, h - 0.1, 6, '#efe6d2');
  b.gable(0, h + 0.1, 0, w, d, d * 0.32, roof, wall, 0.45).origin(); block(x, z, w, d, 4, ry);
}
/** Wooden fishing boat, bow towards ry, with the painted eyes every boat here has. Length L. */
export function boat(b: Batch, hull: string, stripe: string, L = 8, cabin = true) {
  const n = 8, W = L * 0.17, S = (i: number) => { const t = -1 + (2 * i) / n, q = W * Math.pow(1 - Math.pow(Math.abs(t), 2.6), 0.75) + 0.04; return { z: (t * L) / 2, w: q, top: 0.75 + (t > 0 ? 0.85 : 0.3) * t * t, bot: -0.35 + 0.35 * t * t }; };
  for (let i = 0; i < n; i++) { const p = S(i), q = S(i + 1), mid = (k: typeof p) => k.top - 0.26; for (const s of [-1, 1]) {
    b.quad(V(s * p.w * 0.6, p.bot, p.z), V(s * q.w * 0.6, q.bot, q.z), V(s * q.w, mid(q), q.z), V(s * p.w, mid(p), p.z), hull).quad(V(s * p.w, mid(p), p.z), V(s * q.w, mid(q), q.z), V(s * q.w, q.top, q.z), V(s * p.w, p.top, p.z), stripe); }
    b.quad(V(-p.w, mid(p) - 0.05, p.z), V(-q.w, mid(q) - 0.05, q.z), V(q.w, mid(q) - 0.05, q.z), V(p.w, mid(p) - 0.05, p.z), '#a9784c'); }
  const e = S(n - 1); for (const s of [-1, 1]) b.ball(s * e.w * 0.98, e.top - 0.24, e.z, 0.05, 0.13, 0.2, '#ffffff', { det: 0 }).ball(s * (e.w * 0.98 + 0.03), e.top - 0.24, e.z + 0.03, 0.04, 0.07, 0.08, '#1a1412', { det: 0 });
  if (cabin) b.box(0, 0.5, -L * 0.2, W * 1.3, 1.25, L * 0.25, '#f3efe2').box(0, 1.1, -L * 0.2 + L * 0.126, W * 1.1, 0.45, 0.03, '#35505c').box(0, 1.75, -L * 0.2, W * 1.6, 0.09, L * 0.32, stripe).bar([0, 0.5, L * 0.12], [0, 3.1, L * 0.12], 0.05, '#8c6a3a').box(0, 2.75, L * 0.12 - 0.35, 0.03, 0.4, 0.65, '#d5281e');
  return b;
}
/** Basket boat: a big woven bowl. */
export function coracle(b: Batch, x: number, y: number, z: number, s = 1) { b.cyl(x, y, z, 0.55 * s, 0.98 * s, 0.42 * s, 12, '#7a4f2c').cyl(x, y + 0.42 * s, z, 1.03 * s, 1.03 * s, 0.07, 12, '#b98a4c').cyl(x, y + 0.47 * s, z, 0.86 * s, 0.86 * s, 0.03, 12, '#4f3420'); }
export function basket(b: Batch, x: number, y: number, z: number, top: string, s = 1) { b.cyl(x, y, z, 0.26 * s, 0.36 * s, 0.34 * s, 9, '#c79a5a'); for (let i = 0; i < 5; i++) b.ball(x + Math.cos(i * 1.3) * 0.17 * s, y + 0.36 * s, z + Math.sin(i * 1.3) * 0.17 * s, 0.15 * s, 0.07 * s, 0.09 * s, top, { det: 0, ry: i, jit: 0.05 }); if (!y) post(x, z, 0.32 * s, 0.4); }
/** Wooden deck on stilts from (x0,z0) to (x1,z1), walking height h. */
export function deck(b: Batch, x0: number, z0: number, x1: number, z1: number, h = 0.6, c = '#a5805a') {
  const alongX = x1 - x0 > z1 - z0, L = alongX ? x1 - x0 : z1 - z0, n = Math.round(L / 0.8), s = L / n; boxes.push({ x0, x1, z0, z1, h });
  for (let i = 0; i < n; i++) { const o = (i + 0.5) * s; if (alongX) b.box(x0 + o, h - 0.1, (z0 + z1) / 2, s - 0.07, 0.1, z1 - z0, c, { jit: 0.03 }); else b.box((x0 + x1) / 2, h - 0.1, z0 + o, x1 - x0, 0.1, s - 0.07, c, { jit: 0.03 }); }
  for (let o = 0.3; o < L; o += 3.6) for (const e of [0.15, 0.85]) { const x = alongX ? x0 + o : x0 + (x1 - x0) * e, z = alongX ? z0 + (z1 - z0) * e : z0 + o; b.cyl(x, -2.4, z, 0.1, 0.09, 2.9 + h, 5, '#6b5138'); }
}
/** Boulder you can stand on (h counted from the ground there). */
export function rock(b: Batch, x: number, z: number, r: number, h: number, c = '#8d9290', y = land.floor(x, z)) { b.geo(new THREE.CylinderGeometry(r * 0.72, r * 1.08, h + 0.5, 7), c, new THREE.Matrix4().compose(V(x, y + h / 2 - 0.25, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rnd() * 3, 0)), V(1, 1, 1)), { jit: 0.03 }); rounds.push({ x, z, r: r * 0.86, h: y + h }); }
/** Boards with frames, on top of signSheet. The ad slots come first. */
export function boards(b: Batch, slots: Parameters<typeof signSheet>[0], texts: string[][]) {
  const s = signSheet(slots, texts, 0.5);
  return { mesh: () => s.mesh(), put(i: number, x: number, y: number, z: number, w: number, ry: number, legs = true) { const g = legs ? land.floor(x, z) : 0; s.add(i, x + Math.sin(ry) * 0.06, y + g, z + Math.cos(ry) * 0.06, w, w / 4, ry); b.at(x, g, z, ry).box(0, y - w / 8 - 0.05, 0, w + 0.12, w / 4 + 0.1, 0.08, '#4a3a2c'); if (legs) for (const q of [-1, 1]) { b.bar([q * w * 0.42, 0, -0.03], [q * w * 0.42, y, -0.03], 0.05, '#6b5138'); post(x + Math.cos(ry) * q * w * 0.42, z - Math.sin(ry) * q * w * 0.42, 0.08); } b.origin(); } };
}
export { mark, rr };
