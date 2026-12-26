import * as THREE from 'three';
import { Batch } from './build';

/**
 * What says "Sài Gòn" at first sight: Bến Thành market, Nhà thờ Đức Bà, the old Post Office, and far away Bitexco and Landmark 81.
 * Smaller than life and standing side by side, so all of them fit around one square.
 * Each building stands at (x, z) with its front along local +z.
 */
const H = Math.PI / 2, V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** Flat arched opening on a front wall. */
const arch = (b: Batch, x: number, y: number, z: number, w: number, h: number, c: string) => b.box(x, y, z, w, h - w / 2, 0.1, c).cyl(x, y + h - w / 2 - 0.05, z, w / 2, w / 2, 0.1, 14, c, { rx: H });
const pyramid = (b: Batch, x: number, y: number, z: number, r: number, h: number, c: string) => b.cyl(x, y, z, r * Math.SQRT2, 0.02, h, 4, c, { ry: Math.PI / 4 });
/** A clock on the front (s = 0) or on a side (s = 1, -1) of a tower with half-width q. */
function clock(b: Batch, glow: Batch, x: number, y: number, z: number, r: number, s: -1 | 0 | 1) {
  const o = s ? { rz: H } : { rx: H }, at = (d: number): [number, number, number] => (s ? [x + s * d, y - 0.05, z] : [x, y - 0.05, z + d]);
  b.cyl(...at(0), r * 1.16, r * 1.16, 0.1, 20, '#7a4a33', o); b.cyl(...at(0.04), r, r, 0.1, 20, '#fffdf2', o); glow.cyl(...at(0.05), r, r, 0.1, 20, '#fff3c4', o);
  const hand = (a: number, l: number, w: number) => { for (const g of [b, glow]) { const d = 0.12, u = Math.sin(a) * l, v = Math.cos(a) * l; g.bar(s ? [x + s * d, y, z] : [x, y, z + d], s ? [x + s * d, y + v, z - s * u] : [x + u, y + v, z + d], w, '#2a1510', 4); } };
  hand(-0.95, r * 0.55, 0.06); hand(1.05, r * 0.82, 0.045); // ten past ten, like every clock in a shop window
}

/** Bến Thành market, south gate. Front 32 m wide. The name board goes at y 5.35, 0.85 m in front. */
export function benThanh(b: Batch, glow: Batch, x: number, z: number, ry: number) {
  const wall = '#f3dfae', trim = '#fff6dc', roof = '#b5523a', dark = '#3a2c28'; b.at(x, 0, z, ry); glow.at(x, 0, z, ry);
  for (const s of [-1, 1]) {
    b.box(s * 10.4, 0, -4, 11.8, 3.9, 8, wall, { tex: 'stone' }).box(s * 10.4, 3.9, -4, 12.2, 0.3, 8.6, trim);
    const a = s * 4.5, c = s * 16.4; b.quad(V(Math.min(a, c), 4.2, 0.35), V(Math.max(a, c), 4.2, 0.35), V(Math.max(a, c), 6, -4), V(Math.min(a, c), 6, -4), roof, { tex: 'tile' });
    for (let i = 0; i < 4; i++) { // stalls under striped awnings, goods piled to the top
      const X = s * (6.1 + i * 2.85); b.box(X, 0, 0.05, 2.3, 2.7, 0.12, dark); glow.box(X, 2.3, 0.13, 2.1, 0.12, 0.06, '#fff0c0');
      for (let k = 0; k < 4; k++) b.quad(V(X - 1.3 + k * 0.65, 3.1, 0.1), V(X - 1.3 + k * 0.65, 2.6, 1.25), V(X - 0.65 + k * 0.65, 2.6, 1.25), V(X - 0.65 + k * 0.65, 3.1, 0.1), k % 2 ? '#fff6e0' : ['#d5402b', '#2f7fb0', '#3f9a5a', '#e8a62c'][i]);
      for (let k = 0; k < 6; k++) b.box(X - 0.75 + (k % 3) * 0.75, 0.12 + Math.floor(k / 3) * 0.95, 0.2, 0.62, 0.7, 0.22, ['#e0487f', '#f2c23c', '#6fb7c9', '#efe6d0', '#d5402b', '#79ad4a', '#7a6bb0'][(k * 3 + i) % 7]);
      b.box(X, 3.25, 0.06, 1.5, 0.36, 0.08, '#8fa9a0');
    }
  }
  b.box(0, 0, -3, 9.2, 6.3, 7.6, wall, { tex: 'stone' }).box(0, 6.3, -3, 9.9, 0.34, 8.3, trim).box(0, 4.45, 0.86, 9.5, 0.2, 0.36, trim);
  for (const s of [-1, 1]) { b.box(s * 4.1, 0, 0.92, 0.9, 6.3, 0.3, trim); b.box(s * 2.75, 0, 0.92, 0.35, 4.45, 0.2, trim); arch(b, s * 3.4, 0.6, 0.86, 0.7, 2.6, dark); }
  arch(b, 0, 0, 0.86, 4.6, 4.2, trim); arch(b, 0, 0, 0.92, 4, 3.8, dark); for (let i = 0; i < 5; i++) glow.ball(-1.4 + i * 0.7, 2.4, 0.98, 0.12, 0.12, 0.05, '#ffd98a', { det: 0 }); for (let i = 0; i < 4; i++) b.box(-1.35 + i * 0.9, 0, 0.98, 0.7, 0.8, 0.12, ['#e0487f', '#f2c23c', '#79ad4a', '#6fb7c9'][i]);
  // The clock tower
  b.box(0, 6.64, -2.4, 4.6, 4.9, 4.6, wall, { tex: 'stone' }).box(0, 7.3, -2.4, 4.9, 0.2, 4.9, trim).box(0, 11.2, -2.4, 5.2, 0.34, 5.2, trim); for (const s of [-1, 1]) for (const q of [-1, 1]) b.box(s * 2.15, 6.64, -2.4 + q * 2.15, 0.55, 4.6, 0.55, trim);
  clock(b, glow, 0, 9.35, -0.05, 1.42, 0); clock(b, glow, 2.35, 9.35, -2.4, 1.42, 1); clock(b, glow, -2.35, 9.35, -2.4, 1.42, -1);
  pyramid(b, 0, 11.54, -2.4, 2.75, 1.5, roof); b.box(0, 12.6, -2.4, 0.9, 0.7, 0.9, trim); pyramid(b, 0, 13.3, -2.4, 0.62, 0.7, roof); b.origin(); glow.origin();
}

/** Nhà thờ Đức Bà: red brick, two square belfries with grey spires. Front 13 m wide. */
export function ducBa(b: Batch, glow: Batch, x: number, z: number, ry: number) {
  const brick = '#cf6d4c', deep = '#b65a3d', trim = '#ecd3b2', dark = '#33262a', slate = '#8d9aa5'; b.at(x, 0, z, ry); glow.at(x, 0, z, ry);
  b.box(0, 0, -11, 9.4, 7.6, 20, brick, { tex: 'stone' }).quad(V(-4.9, 7.6, -1), V(-4.9, 7.6, -21), V(0, 10.6, -21), V(0, 10.6, -1), '#9a4a38', { tex: 'tile' }).quad(V(4.9, 7.6, -21), V(4.9, 7.6, -1), V(0, 10.6, -1), V(0, 10.6, -21), '#9a4a38', { tex: 'tile' });
  b.box(0, 0, -0.6, 6, 8, 1, brick, { tex: 'stone' }).quad(V(-3, 8, -0.1), V(3, 8, -0.1), V(0, 10.2, -0.1), V(0, 10.2, -0.1), brick).box(0, 7.8, -0.05, 6, 0.24, 0.3, trim).box(0, 4.3, -0.05, 6, 0.2, 0.3, trim);
  for (const s of [-1, 1]) {
    const X = s * 4.7; b.box(X, 0, -1.5, 3.6, 10.2, 3.6, brick, { tex: 'stone' }); for (const y of [4.2, 7.5, 10.1]) b.box(X, y, -1.5, 3.95, 0.28, 3.95, trim); for (const q of [-1, 1]) b.box(X + q * 1.62, 0, 0.32, 0.42, 10.1, 0.14, deep);
    arch(b, X, 0, 0.32, 1.7, 3.1, trim); arch(b, X, 0, 0.38, 1.3, 2.8, dark); for (const q of [-0.62, 0.62]) { arch(b, X + q, 4.9, 0.32, 0.8, 2.1, trim); arch(b, X + q, 4.95, 0.38, 0.52, 1.9, dark); }
    for (const q of [-0.72, 0.72]) { arch(b, X + q, 8, 0.32, 1.05, 1.9, trim); arch(b, X + q, 8, 0.38, 0.76, 1.7, dark); } b.box(X + s * 1.83, 8, -1.5, 0.08, 1.7, 2, dark);
    pyramid(b, X, 10.38, -1.5, 1.75, 6.6, slate); for (const q of [-1, 1]) for (const w of [-1, 1]) pyramid(b, X + q * 1.6, 10.38, -1.5 + w * 1.6, 0.26, 1.2, trim); b.bar([X, 16.8, -1.5], [X, 17.9, -1.5], 0.05, '#d9dee1', 4).box(X, 17.35, -1.5, 0.55, 0.09, 0.09, '#d9dee1');
  }
  arch(b, 0, 0, -0.02, 2.7, 4.1, trim); arch(b, 0, 0, 0.05, 2.2, 3.7, dark); b.cyl(0, 5.95, -0.02, 1.3, 1.3, 0.1, 18, trim, { rx: H }).cyl(0, 5.95, 0.05, 1.08, 1.08, 0.1, 18, '#3f5f74', { rx: H }); for (let i = 0; i < 4; i++) b.box(0, 5.93, 0.12, 2.1, 0.07, 0.05, trim, { rz: (i * Math.PI) / 4 }); glow.cyl(0, 5.95, 0.07, 1.08, 1.08, 0.1, 18, '#ffcf7a', { rx: H });
  b.box(0, 0, 0.9, 13.4, 0.16, 1.9, '#d8cbb4').origin(); glow.origin();
}

/** The Post Office: long yellow front, green shutters, one big arch. The name board goes at y 5.2, 0.9 m in front. */
export function buuDien(b: Batch, glow: Batch, x: number, z: number, ry: number) {
  const wall = '#f0c050', trim = '#fff4d6', green = '#3f7f66', dark = '#4a3a30'; b.at(x, 0, z, ry); glow.at(x, 0, z, ry);
  b.box(0, 0, -5, 25, 6.4, 10, wall, { tex: 'stone' }).box(0, 6.4, -5, 25.6, 0.36, 10.6, trim).box(0, 0, 0.04, 25.2, 0.7, 0.2, '#c9b894').box(0, 3.5, 0.02, 25, 0.16, 0.16, trim); b.quad(V(-12.6, 6.76, 0.1), V(12.6, 6.76, 0.1), V(11, 8.2, -4), V(-11, 8.2, -4), '#a9604a', { tex: 'tile' });
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const X = s * (5.9 + i * 2.55); arch(b, X, 0.75, 0.04, 1.6, 2.6, trim); arch(b, X, 0.8, 0.1, 1.2, 2.35, green); b.box(X, 0.8, 0.16, 0.06, 2.2, 0.04, trim); b.box(X, 4.05, 0.04, 1.5, 1.75, 0.1, trim).box(X - 0.33, 4.15, 0.1, 0.6, 1.5, 0.08, green).box(X + 0.33, 4.15, 0.1, 0.6, 1.5, 0.08, green); glow.box(X, 1, 0.17, 1, 1.4, 0.03, '#ffd98a'); b.box(X + s * 1.27, 0.7, 0.04, 0.34, 5.7, 0.14, trim); }
  b.box(0, 0, 0, 8.4, 7.6, 1.5, wall, { tex: 'stone' }).box(0, 7.6, 0, 9, 0.34, 2, trim); for (const s of [-1, 1]) for (const q of [3.85, 2.95]) b.box(s * q, 0, 0.8, 0.42, 7.6, 0.16, trim);
  arch(b, 0, 0, 0.76, 4.6, 4.7, trim); arch(b, 0, 0, 0.82, 4, 4.35, dark); for (const q of [-1.2, 0, 1.2]) { b.box(q, 0, 0.88, 0.95, 2.4, 0.06, green); glow.box(q, 0.6, 0.93, 0.7, 1.5, 0.03, '#ffe2a0'); } b.quad(V(-4.4, 7.94, 0.8), V(4.4, 7.94, 0.8), V(0, 9.9, 0.8), V(0, 9.9, 0.8), wall).box(0, 7.94, 0.2, 8.8, 0.1, 1.2, trim); clock(b, glow, 0, 8.75, 0.82, 0.72, 0);
  b.box(0, 0, 1.6, 8.4, 0.16, 1.8, '#d8cbb4').origin(); glow.origin();
}

/** The two towers everybody knows, plus nameless neighbours. Drawn without fog, or they would be grey ghosts. */
export function skyline(scene: THREE.Scene, spots: { bitexco: [number, number]; lm81: [number, number] }) {
  const b = new Batch(), glow = new Batch(); bitexco(b, glow, ...spots.bitexco); landmark81(b, glow, ...spots.lm81);
  for (const [x, z, h, q] of [[-46, 122, 26, 11], [-12, 126, 30, 10], [44, 120, 24, 12], [62, 112, 34, 11], [-70, 108, 32, 12], [-34, -96, 34, 11], [30, -100, 38, 10], [58, -92, 28, 13], [-64, -88, 26, 13]]) { b.box(x, 0, z, q, h, q, '#b3c5d1').box(x, h, z, q * 0.6, h * 0.12, q * 0.6, '#a5b9c7'); for (let y = 4; y < h - 2; y += 4) glow.box(x, y, z, q + 0.1, 0.5, q + 0.1, '#ffdf9a'); }
  const day = new THREE.Mesh(b.single(), new THREE.MeshLambertMaterial({ vertexColors: true, fog: false })), night = new THREE.Mesh(glow.single(), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })); scene.add(day, night); return night;
}

/** A lotus bud leaning to one side, with the round helipad sticking out near the top. */
export function bitexco(b: Batch, glow: Batch, bx: number, bz: number) {
  const glass = ['#82aac4', '#8db4cb'], P: [number, number, number][] = [[0, 4.7, 0], [7, 5.3, 0], [15, 5.7, 0.1], [23, 5.6, 0.3], [30, 5, 0.6], [36, 4, 1], [41, 2.9, 1.4], [45, 1.7, 1.8], [48.5, 0.4, 2.2]];
  for (let i = 0; i < P.length - 1; i++) for (let k = 0; k < 3; k++) { const m = (t: number, j: 0 | 1 | 2) => P[i][j] + (P[i + 1][j] - P[i][j]) * t, y0 = m(k / 3, 0), y1 = m((k + 1) / 3, 0); b.geo(new THREE.CylinderGeometry(m((k + 1) / 3, 1), m(k / 3, 1), y1 - y0, 16), glass[(i * 3 + k) % 2], new THREE.Matrix4().compose(V(bx + m(k / 3, 2), (y0 + y1) / 2, bz), new THREE.Quaternion(), V(1, 1, 0.7))); if ((i + k) % 2) glow.geo(new THREE.CylinderGeometry(m(k / 3, 1) * 1.01, m(k / 3, 1) * 1.01, 0.35, 16), i > 5 ? '#ffd98a' : '#9fd4ff', new THREE.Matrix4().compose(V(bx + m(k / 3, 2), y0 + 0.4, bz), new THREE.Quaternion(), V(1, 1, 0.7))); }
  b.cyl(bx - 5.4, 34.2, bz, 1.4, 3.3, 0.9, 18, '#dfe7ea').cyl(bx - 5.4, 35.1, bz, 3.3, 3.3, 0.18, 18, '#f4f7f7'); glow.cyl(bx - 5.4, 34.9, bz, 3.4, 3.4, 0.3, 18, '#ff8a6a');
}
/** A bundle of square tubes, tallest in the middle. */
export function landmark81(b: Batch, glow: Batch, lx: number, lz: number) {
  const w = 2.5, T = [[26, 38, 44, 36, 24], [40, 56, 64, 54, 38], [46, 66, 80, 68, 48], [36, 52, 62, 58, 42], [22, 34, 42, 40, 28]];
  T.forEach((r, j) => r.forEach((h, i) => { const x = lx + (i - 2) * w, z = lz + (j - 2) * w; b.box(x, 0, z, w - 0.12, h, w - 0.12, (i + j) % 2 ? '#8fb2c8' : '#a9c6d6').box(x, h, z, w * 0.7, 0.8, w * 0.7, '#dfe9ee'); for (const q of [-0.8, 0, 0.8]) b.box(x + q, 4, z + w / 2, 0.16, h - 4, 0.12, '#dcebf2'); if ((i + j) % 2 === 0) glow.box(x, 6, z + w / 2 + 0.05, 0.4, h - 7, 0.1, '#bfe4ff'); glow.box(x, h - 0.9, z, w, 0.6, w + 0.2, '#fff0c0'); })); b.bar([lx, 80, lz], [lx, 88, lz], 0.4, '#dfe9ee', 6, 0.08);
}

/** The town hall at the head of Nguyễn Huệ: cream and white, a belfry in the middle, a pavilion at each end. Front 38 m wide. */
export function cityHall(b: Batch, glow: Batch, x: number, z: number, ry: number) {
  const wall = '#f0d79a', trim = '#fffaea', roof = '#b9553c', dark = '#5a4a40', slate = '#7f8d96'; b.at(x, 0, z, ry); glow.at(x, 0, z, ry);
  b.box(0, 0, -7, 36, 8.4, 13, wall, { tex: 'stone' }).box(0, 8.4, -7, 36.8, 0.4, 13.8, trim).box(0, 4.1, -0.4, 36.4, 0.24, 0.5, trim).box(0, 0, -0.4, 36.4, 0.8, 0.4, '#cbbd9d');
  b.quad(V(-18, 8.8, -0.6), V(18, 8.8, -0.6), V(16, 11.2, -5), V(-16, 11.2, -5), roof, { tex: 'tile' }).quad(V(18, 8.8, -13.4), V(-18, 8.8, -13.4), V(-16, 11.2, -9), V(16, 11.2, -9), roof, { tex: 'tile' }).quad(V(-16, 11.2, -5), V(16, 11.2, -5), V(16, 11.2, -9), V(-16, 11.2, -9), roof);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const X = s * (5.4 + i * 2.5); arch(b, X, 0.8, -0.5, 1.7, 2.9, trim); arch(b, X, 0.8, -0.44, 1.25, 2.6, dark); arch(b, X, 4.7, -0.5, 1.6, 3.1, trim); arch(b, X, 4.75, -0.44, 1.15, 2.75, '#6f8a92'); glow.box(X, 5, -0.36, 0.9, 1.7, 0.03, '#ffd98a'); b.box(X + s * 1.25, 0.8, -0.42, 0.34, 7.6, 0.2, trim); }
  for (const s of [-1, 1]) { // corner pavilions
    const X = s * 16.2; b.box(X, 0, -2.2, 4.4, 10.2, 4.4, wall, { tex: 'stone' }).box(X, 10.2, -2.2, 5, 0.36, 5, trim); arch(b, X, 0.8, 0.04, 2, 3, trim); arch(b, X, 0.8, 0.1, 1.5, 2.7, dark); arch(b, X, 4.9, 0.04, 2, 3.9, trim); arch(b, X, 4.95, 0.1, 1.5, 3.5, '#6f8a92'); for (const q of [-1, 1]) b.box(X + q * 1.95, 0, 0.06, 0.4, 10.2, 0.2, trim); pyramid(b, X, 10.56, -2.2, 2.3, 3.4, slate);
  }
  b.box(0, 0, -2, 7.8, 10.6, 4.4, wall, { tex: 'stone' }).box(0, 10.6, -2, 8.5, 0.36, 5, trim).quad(V(-4, 10.96, 0.3), V(4, 10.96, 0.3), V(0, 13.2, 0.3), V(0, 13.2, 0.3), trim).box(0, 10.96, -1.8, 7.2, 1.2, 3.6, wall); for (const s of [-1, 1]) for (const q of [3.5, 1.35]) b.box(s * q, 0, 0.28, 0.46, 10.6, 0.24, trim);
  for (const q of [-2.45, 0, 2.45]) { arch(b, q, 0, 0.24, 1.7, 3.6, trim); arch(b, q, 0, 0.3, 1.3, 3.3, dark); arch(b, q, 4.9, 0.24, 1.7, 4.4, trim); arch(b, q, 4.95, 0.3, 1.3, 4, '#6f8a92'); glow.box(q, 5.2, 0.38, 1, 2.6, 0.03, '#ffd98a'); }
  b.box(0, 11.6, -3.2, 3.4, 5.2, 3.4, wall, { tex: 'stone' }).box(0, 16.8, -3.2, 4, 0.34, 4, trim); clock(b, glow, 0, 14.9, -1.48, 1, 0); clock(b, glow, 1.72, 14.9, -3.2, 1, 1); clock(b, glow, -1.72, 14.9, -3.2, 1, -1);
  b.cyl(0, 17.14, -3.2, 1.3, 1.2, 1.7, 8, trim).cyl(0, 18.84, -3.2, 1.6, 0.5, 1.5, 8, roof).cyl(0, 20.3, -3.2, 0.3, 0.05, 2.2, 6, slate).box(0, 0, 0.9, 9, 0.16, 1.6, '#d8cbb4').origin(); glow.origin();
}

/** The Opera House: one huge arch between two short wings, a barrel roof behind. Front 17 m wide. The name board goes at y 8.1, 0.75 m in front. */
export function opera(b: Batch, glow: Batch, x: number, z: number, ry: number) {
  const wall = '#ecc9a8', trim = '#fff3df', roof = '#b0584a', dark = '#4c3a38', R = 4.6; b.at(x, 0, z, ry); glow.at(x, 0, z, ry);
  b.box(0, 0, -11, 16.4, 7, 21, wall, { tex: 'stone' }).box(0, 7, -11, 17, 0.36, 21.6, trim).cyl(0, 7.36 - 10, -11, 5.6, 5.6, 20, 18, roof, { rx: H });
  b.box(0, 0, -0.4, 10.6, 8.2, 1.6, wall, { tex: 'stone' }).cyl(0, 8.2 - 0.8, -0.4, 5.3, 5.3, 1.6, 24, wall, { rx: H }); arch(b, 0, 2.9, 0.42, R * 2, 10.2 - 0.4, trim); arch(b, 0, 2.9, 0.48, R * 2 - 1, 9.2, '#c98f7a'); arch(b, 0, 3.1, 0.54, R * 2 - 2.6, 7.6, dark); glow.box(0, 3.4, 0.6, 5, 3.4, 0.04, '#ffd08a');
  for (const s of [-1, 1]) { b.cyl(s * 1.6, 2.9, 1, 0.34, 0.28, 4.4, 9, trim).box(s * 1.6, 7.3, 1, 0.8, 0.3, 0.8, trim); b.box(s * 6.9, 0, -0.1, 3, 7, 1.4, wall, { tex: 'stone' }); arch(b, s * 6.9, 0.7, 0.62, 1.5, 2.7, trim); arch(b, s * 6.9, 0.7, 0.68, 1.1, 2.4, dark); arch(b, s * 6.9, 4, 0.62, 1.5, 2.6, trim); arch(b, s * 6.9, 4.05, 0.68, 1.1, 2.3, '#6f8a92'); for (const q of [-1.3, 1.3]) b.box(s * 6.9 + q, 0, 0.64, 0.3, 7, 0.14, trim); b.ball(s * 5.9, 8.4, 0, 0.34, 0.8, 0.34, trim).ball(s * 5.9, 9.4, 0, 0.24, 0.26, 0.24, trim); }
  for (let i = 0; i < 3; i++) { b.box((i - 1) * 2.7, 0, 0.5, 1.9, 2.7, 0.14, dark); glow.box((i - 1) * 2.7, 0.3, 0.6, 1.5, 2.1, 0.03, '#ffe2a0'); } b.box(0, 2.7, 1, 10, 0.24, 1.7, trim); for (let i = 0; i < 3; i++) b.box(0, i * 0.12, 2.6 - i * 0.5, 11 - i * 0.6, 0.12, 2.4, '#d8cbb4');
  b.origin(); glow.origin();
}
