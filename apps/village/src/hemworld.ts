import * as THREE from 'three';
import ads from './ads.json';
import { Batch, makeMaterials, rnd, rr } from './build';
import { benThanh, buuDien, ducBa, skyline } from './landmarks';
import { tower } from './towers';
import { BED, FEAST, LIMIT, WATER, boxes, cutaway, marks, motorbike, pond, rounds, signSheet, type Box } from './world';

/**
 * Hẻm Sài Gòn, modelled after Bàn Cờ (old District 3): alleys crossing like a chessboard, tube houses, tangled wires,
 * the market inside the alley, the old Nguyễn Thiện Thuật flats, and one busy street.
 * Across the street, moved here from District 1: one square with Bến Thành market, Nhà thờ Đức Bà and the Post Office. x = east, z = south, metres.
 */
export const ROAD = { z0: 31, z1: 41 };
export const RIVAL = { x: 24, z0: -38, z1: 27 };
export const COM = { x: -14.6, z: 3.6 };
export const MARKET = { x: 12.2, z: -25.5 };
/** The square across the street: x0..x1, from the kerb to the fronts of the landmarks. */
export const SQUARE = { x0: -46, x1: 46, z: 62 };
export const CHURCH = { x: -30, z: 54 };
/** Yellow rings: stand here for a picture. cam = where the camera is, to = the landmark, pitch in degrees, side = which side of the frame Mực sits on. */
export const SPOTS = [
  { name: 'Chợ Bến Thành', x: 0, z: 46.4, cam: [-1.7, 41.6], to: [0.3, 62], pitch: 8, fov: 54, side: 1 },
  { name: 'Nhà thờ Đức Bà', x: -29, z: 46.2, cam: [-31.4, 40.8], to: [-30, 62], pitch: 12, fov: 64, side: 1 },
  { name: 'Tháp Bitexco', x: 18.4, z: 48.4, cam: [17.5, 43.6], to: [17.5, 90], pitch: 9.5, fov: 58, side: 1 },
  { name: 'Landmark 81', x: 0, z: 53, cam: [0.4, 57.8], to: [0, 0], pitch: 8, fov: 56, side: 1 },
  // The tower district to the east: these three come after the story
  { name: 'Tháp Sao Việt', x: 64, z: 43.5, cam: [66.5, 48.5], to: [62, 26.5], pitch: 24, fov: 64, side: 1 },
  { name: 'Tháp Bạch Đằng', x: 96, z: 43.5, cam: [98.5, 48.5], to: [96, 26.5], pitch: 26, fov: 64, side: 1 },
  { name: 'Chó vàng quảng trường', x: 86, z: 55, cam: [82, 62], to: [92, 58], pitch: 6, fov: 56, side: 1 },
] as const;
/** The tower district east of the old square. */
export const DISTRICT = { x0: 46, x1: 125, z1: 77 };
export const TOWER_MARKS = ['chân tháp Sao Việt', 'cột đèn phố tháp', 'chân tháp Bạch Đằng', 'tượng chó vàng', 'thùng rác quảng trường', 'trạm xe buýt phố tháp', 'chậu cây quảng trường'];
/** Parked things big enough to hide under. */
export const hides: (Box & { name: string })[] = [];
type R4 = [number, number, number, number];
/** Built-up blocks, for the walls and the minimap. */
export const blocks: R4[] = [
  [-46, 9.8, -25.8, 26.5], [-22.2, 9.8, -2.3, 26.5], [2.3, 9.8, 22.2, 26.5], [25.8, 9.8, 46, 26.5],
  [-46, -12.2, -25.8, 6.2], [-22.2, -12.2, -2.3, -3.4], [2.3, -12.2, 22.2, 6.2], [25.8, -12.2, 46, 6.2],
  [-46, -34.2, -25.8, -15.8], [-22.2, -34.2, -2.3, -15.8], [25.8, -34.2, 46, -15.8],
  [-46, -46, -25.8, -37.8], [-22.2, -46, -2.3, -37.8], [2.3, -46, 22.2, -37.8], [25.8, -46, 46, -37.8],
];
const PAINT = ['#f4d9a2', '#a5d3c4', '#f2bba8', '#bcd6e8', '#f6f0e2', '#eccb70', '#cfe0ae', '#dcbdd2', '#e79a78', '#8fbfc9'], GATE = ['#4f7f96', '#7b8a92', '#3f7d63', '#a9573f', '#596b86', '#c9cdd0'], AWN = ['#d5402b', '#2f7fb0', '#3f9a5a', '#f2b92c'];
const H = Math.PI / 2, V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const solid = (x: number, z: number, w: number, d: number, h: number, low = false) => { const b = { x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, h, low }; boxes.push(b); return b; };
const mark = (x: number, z: number, r: number, name: string, pts: number, say?: string) => marks.push({ x, z, r, name, pts, mine: false, say });
const parked = (name: string, x: number, z: number, w: number, d: number, h: number, ry: number) => { const turned = Math.abs(Math.sin(ry)) > 0.5; hides.push(Object.assign(solid(x, z, turned ? d : w, turned ? w : d, h, true), { name })); };

const wheels = (b: Batch, w: number, d: number, r: number) => { for (const s of [-1, 1]) for (const q of [-1, 1]) b.cyl(s * w, r - 0.1, q * d, r, r, 0.2, 10, '#1c1c1f', { rz: H }).cyl(s * (w + 0.03), r - 0.1, q * d, r * 0.5, r * 0.5, 0.2, 7, '#b9bec4', { rz: H }); };
export function car(b: Batch, x: number, z: number, ry: number, c: string) {
  b.at(x, 0, z, ry); wheels(b, 0.78, 1.25, 0.36);
  b.box(0, 0.6, 0, 1.75, 0.5, 3.9, c).box(0, 1.1, -0.15, 1.5, 0.5, 2.1, '#27343c').box(0, 1.58, -0.15, 1.52, 0.07, 1.9, c);
  for (const s of [-1, 1]) b.box(s * 0.6, 0.8, 1.96, 0.36, 0.16, 0.04, '#fff3c4').box(s * 0.62, 0.8, -1.96, 0.32, 0.16, 0.04, '#c8321f').box(s * 0.76, 1.1, -0.15, 0.05, 0.5, 0.08, c);
  b.box(0, 0.68, 1.97, 0.5, 0.14, 0.03, '#f4f4f0').origin(); parked('xe hơi', x, z, 1.75, 3.9, 1.62, ry);
}
export function lorry(b: Batch, c: string, tarp: string) {
  wheels(b, 0.9, 1.9, 0.44); b.box(0, 0.72, -0.8, 1.9, 0.16, 4.2, '#4a4f55').box(0, 0.72, 2, 1.9, 1.7, 1.5, c).box(0, 1.55, 2.77, 1.6, 0.62, 0.04, '#27343c').box(0, 0.82, 2.78, 1.4, 0.2, 0.05, '#c9ced4');
  for (const s of [-1, 1]) b.box(s * 0.93, 0.88, -0.8, 0.06, 0.55, 4.2, c).box(s * 0.96, 1.6, 2.05, 0.03, 0.5, 0.8, '#27343c').box(s * 0.65, 1.1, 2.78, 0.3, 0.2, 0.05, '#fff3c4');
  if (tarp) b.box(0, 0.88, -0.8, 1.8, 1.5, 4.1, tarp, { tex: 'tile' });
  return b;
}
function truck(b: Batch, x: number, z: number, ry: number, c: string, tarp: string) { b.at(x, 0, z, ry); lorry(b, c, tarp).origin(); parked('xe tải', x, z, 1.95, 5.6, 2.45, ry); }
/** Three-wheeled cargo bike: what every alley is blocked by. */
export function trike(b: Batch, x: number, z: number, ry: number, load: string) {
  b.at(x, 0, z, ry); for (const s of [-1, 1]) b.cyl(s * 0.72, 0.25, 0.55, 0.35, 0.35, 0.09, 12, '#1c1c1f', { rz: H }); b.cyl(0, 0.27, -1.35, 0.33, 0.33, 0.09, 12, '#1c1c1f', { rz: H });
  b.box(0, 0.64, 0.45, 1.5, 0.1, 1.9, '#8a5a34'); for (const s of [-1, 1]) b.box(s * 0.74, 0.74, 0.45, 0.05, 0.3, 1.9, '#2f7fb0'); b.box(0, 0.74, 1.4, 1.5, 0.3, 0.05, '#2f7fb0').box(0, 0.74, -0.5, 1.5, 0.3, 0.05, '#2f7fb0');
  b.box(0, 0.74, 0.45, 1.2, 0.36, 1.5, load).bar([0, 0.35, -1.35], [0, 0.8, -0.5], 0.04, '#2f7fb0').box(0, 0.86, -1.25, 0.26, 0.09, 0.32, '#26201e').bar([0, 0.4, -1.3], [0, 0.86, -1.25], 0.03, '#c9ced4').origin();
  parked('xe ba gác', x, z, 1.55, 3.1, 1.08, ry);
}
/** Steel cart with a glass box: noodles or bánh mì. */
export function cart(b: Batch, x: number, z: number, ry: number, c: string, roof: string, food: string) {
  b.at(x, 0, z, ry); for (const s of [-1, 1]) b.cyl(s * 0.7, 0.2, 0, 0.3, 0.3, 0.07, 12, '#1c1c1f', { rz: H }); for (const s of [-1, 1]) b.bar([s * 0.85, 0, -0.35], [s * 0.85, 0.66, -0.35], 0.03, '#8d9296');
  b.box(0, 0.62, 0, 2, 0.5, 0.95, c).box(0, 1.12, 0, 2.1, 0.05, 1.05, '#d9dee1'); for (const [q, w] of [[-0.9, -0.42], [0.9, -0.42], [-0.9, 0.42], [0.9, 0.42]]) b.bar([q, 1.15, w], [q, 2.05, w], 0.025, '#c9ced4', 4);
  b.box(0, 2.05, 0, 2.4, 0.08, 1.4, roof); b.cyl(-0.55, 1.17, 0, 0.27, 0.3, 0.36, 12, '#b9bec4').cyl(-0.55, 1.53, 0, 0.28, 0.28, 0.02, 12, '#e8c98a'); for (let i = 0; i < 6; i++) b.ball(0.1 + (i % 3) * 0.28, 1.24, i < 3 ? -0.16 : 0.16, 0.13, 0.08, 0.1, food, { det: 0 });
  b.origin(); parked('xe đẩy', x, z, 2, 0.95, 2.1, ry);
}
/** Folding steel table with plastic stools. */
export function table(b: Batch, x: number, z: number, c: string, n = 4) {
  b.box(x, 0.62, z, 1.25, 0.05, 0.8, '#d3d9dc'); for (const [q, w] of [[-0.5, -0.3], [0.5, -0.3], [-0.5, 0.3], [0.5, 0.3]]) b.bar([x + q, 0, z + w], [x + q, 0.62, z + w], 0.02, '#8d9296', 4);
  b.cyl(x - 0.3, 0.67, z, 0.05, 0.05, 0.2, 6, '#c8321f').cyl(x, 0.67, z + 0.1, 0.13, 0.17, 0.09, 9, '#f4f0e6').cyl(x + 0.38, 0.67, z - 0.1, 0.05, 0.06, 0.13, 6, '#c98a4b'); solid(x, z, 1.25, 0.8, 0.67, true);
  for (let i = 0; i < n; i++) { const X = x + (i % 2 ? 0.36 : -0.36), Z = z + (i < 2 ? 0.82 : -0.82); b.cyl(X, 0, Z, 0.2, 0.15, 0.34, 6, c).cyl(X, 0.34, Z, 0.17, 0.17, 0.03, 8, c); }
}
export const umbrella = (b: Batch, x: number, z: number, c: string, r = 1.7) => { b.bar([x, 0, z], [x, 2.7, z], 0.03, '#d9dee1', 5).cyl(x, 2.3, z, r, 0.03, 0.55, 8, c); rounds.push({ x, z, r: 0.08 }); };
export const bench = (b: Batch, x: number, z: number, ry: number) => { b.at(x, 0, z, ry).box(0, 0.4, 0, 1.7, 0.07, 0.46, '#a9784c').box(0, 0.62, -0.22, 1.7, 0.32, 0.06, '#a9784c'); for (const s of [-1, 1]) b.box(s * 0.7, 0, 0, 0.09, 0.62, 0.44, '#4a5450'); b.origin(); const t = Math.abs(Math.sin(ry)) > 0.5; solid(x, z, t ? 0.5 : 1.7, t ? 1.7 : 0.5, 0.47); };
export const crate = (b: Batch, x: number, z: number, c: string, top: string) => { b.box(x, 0, z, 0.9, 0.42, 0.62, c); for (let i = 0; i < 6; i++) b.ball(x - 0.28 + (i % 3) * 0.28, 0.46, z + (i < 3 ? -0.13 : 0.13), 0.15, 0.11, 0.13, top, { det: 0, jit: 0.05 }); solid(x, z, 0.9, 0.62, 0.46); };
const pot = (b: Batch, x: number, z: number, s = 1) => { b.cyl(x, 0, z, 0.16 * s, 0.23 * s, 0.36 * s, 8, '#b5653f').ball(x, 0.62 * s, z, 0.32 * s, 0.36 * s, 0.32 * s, '#5b8f39', { det: 0, jit: 0.05 }).ball(x + 0.1 * s, 0.86 * s, z, 0.2 * s, 0.24 * s, 0.2 * s, '#79ad4a', { det: 0, jit: 0.05 }); rounds.push({ x, z, r: 0.2 * s, h: 0.36 }); };
export const shade = (b: Batch, x: number, z: number, h: number) => { b.cyl(x, 0, z, 0.24, 0.17, h, 7, '#8a7c68'); for (let i = 0; i < 6; i++) { const a = i * 1.05, r = i ? 1.5 : 0; b.ball(x + Math.cos(a) * r, h + 0.8 + (i % 2) * 0.7, z + Math.sin(a) * r, 1.7, 1.2, 1.7, i % 2 ? '#4f8a3a' : '#66a046', { det: 1, jit: 0.03, ry: a }); } b.box(x, 0, z, 1.1, 0.1, 1.1, '#8f8578'); rounds.push({ x, z, r: 0.28 }); };
export const bike = (b: Batch, x: number, z: number, ry: number, c: string) => { b.at(x, 0, z, ry); motorbike(b, c); b.origin(); };

function wires(b: Batch, a: number[], c: number[], n: number) {
  for (let k = 0; k < n; k++) { const sag = rr(0.3, 1.3), ya = rr(5, 6.3), yc = rr(5, 6.3), ox = rr(-0.4, 0.4); let p = [a[0] + ox, ya, a[1]]; for (let i = 1; i <= 4; i++) { const t = i / 4, q = [a[0] + (c[0] - a[0]) * t + ox, ya + (yc - ya) * t - sag * 4 * t * (1 - t), a[1] + (c[1] - a[1]) * t]; b.bar(p, q, rr(0.014, 0.03), '#232021', 3); p = q; } }
}
function pole(b: Batch, x: number, z: number, name: string) {
  b.cyl(x, 0, z, 0.17, 0.13, 7, 7, '#b0aba0').box(x, 6.1, z, 1.1, 0.1, 0.1, '#6b665e').box(x, 5.2, z, 1, 0.1, 0.1, '#6b665e').box(x, 3.6, z + 0.2, 0.36, 0.55, 0.22, '#7f8b8c').box(x, 1.5, z, 0.31, 0.3, 0.31, '#f2f0e6').box(x, 1.55, z, 0.32, 0.09, 0.32, '#d5402b');
  for (const y of [4.6, 5]) b.geo(new THREE.TorusGeometry(0.34, 0.05, 4, 10), '#1f1c1d', new THREE.Matrix4().compose(V(x + 0.12, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rr(0, 3), 0.3)), V(1, 1, 1)));
  rounds.push({ x, z, r: 0.2 }); mark(x, z, 1.5, name, 25);
}

/** One tube house. The front is at (x, z) looking along ry; `side` paints the wall that shows at a corner. */
function tube(b: Batch, glow: Batch, x: number, z: number, w: number, d: number, ry: number, side: -1 | 0 | 1) {
  const n = 2 + Math.floor(rnd() * 3), top = n * 3 + 0.4, c = PAINT[Math.floor(rnd() * PAINT.length)], g = GATE[Math.floor(rnd() * GATE.length)], trim = rnd() < 0.5 ? '#f7f3e8' : '#d9cdb8', shop = rnd() < 0.45;
  b.at(x, 0, z, ry); glow.at(x, 0, z, ry);
  b.box(0, 0, -d / 2, w, top, d, c, { tex: 'stone' }).box(0, 0, 0.06, w - 0.5, 2.45, 0.1, g, { tex: 'tile' }).box(0, 0, 0.14, w - 0.3, 0.12, 0.28, '#b8b0a4');
  if (shop) { const a = AWN[Math.floor(rnd() * 4)]; for (let i = 0; i < 4; i++) { const X = -w / 2 + 0.2 + ((w - 0.4) / 4) * i, W = (w - 0.4) / 4; b.quad(V(X, 2.95, 0.05), V(X, 2.55, 1.05), V(X + W, 2.55, 1.05), V(X + W, 2.95, 0.05), i % 2 ? '#f7f3e8' : a); } glow.box(0, 2.42, 0.3, w - 1, 0.05, 0.06, '#fff0c0'); }
  for (let f = 1; f < n; f++) {
    const y = f * 3 + 0.2, ww = w * rr(0.36, 0.5), ox = rr(-0.3, 0.3), kind = rnd();
    b.box(ox, y + 0.5, 0.04, ww + 0.16, 1.65, 0.08, trim).box(ox, y + 0.58, 0.08, ww, 1.49, 0.05, '#40555f'); if (rnd() < 0.5) glow.box(ox, y + 0.58, 0.09, ww, 1.49, 0.05, rnd() < 0.7 ? '#ffd98a' : '#d9ecff');
    if (kind < 0.6) { b.box(0, y - 0.12, 0.38, w - 0.2, 0.14, 0.76, trim).box(0, y + 0.75, 0.74, w - 0.24, 0.05, 0.05, g); for (let i = 0; i <= 4; i++) b.box(-w / 2 + 0.14 + ((w - 0.28) / 4) * i, y, 0.74, 0.04, 0.78, 0.04, g); if (kind < 0.25) for (let i = 0; i < 3; i++) b.ball(-w / 2 + 0.6 + i * 0.7, y + 0.35, 0.55, 0.26, 0.3, 0.18, i % 2 ? '#6ea345' : '#4f8a3a', { det: 0, jit: 0.05 }); else if (kind < 0.42) for (let i = 0; i < 3; i++) b.box(-w / 2 + 0.7 + i * 0.75, y + 0.95, 0.6, 0.55, 0.62, 0.03, ['#d5402b', '#f6f0e2', '#3d6fa5', '#efb63a', '#e0487f'][Math.floor(rnd() * 5)]); }
    else b.box(w * 0.3, y + 1.9, 0.22, 0.72, 0.46, 0.36, '#e6e7e3').box(w * 0.3 - 0.08, y + 1.95, 0.41, 0.36, 0.36, 0.02, '#5b6468');
  }
  if (side) { for (let f = 0; f < n; f++) for (const q of [0.3, 0.68]) if (rnd() < 0.7) { b.box(side * (w / 2 + 0.03), f * 3 + 1.2, -d * q, 0.07, 1.1, 0.95, trim).box(side * (w / 2 + 0.05), f * 3 + 1.28, -d * q, 0.07, 0.94, 0.79, '#40555f'); if (rnd() < 0.4) glow.box(side * (w / 2 + 0.06), f * 3 + 1.28, -d * q, 0.07, 0.94, 0.79, '#ffd98a'); } b.bar([side * (w / 2 + 0.08), 0, -d * 0.5], [side * (w / 2 + 0.08), top, -d * 0.5], 0.05, '#d9d6cc', 5); }
  const r = rnd(); b.box(0, top, 0.02, w, 0.5, 0.1, trim); if (r < 0.4) b.cyl(0, top + 1, -1.6, 0.55, 0.55, 1.5, 9, '#c9d2d6', { rz: H, rx: 0 }).box(0, top, -1.6, 0.9, 0.45, 0.9, '#7f8b8c'); else if (r < 0.75) b.box(0, top, -d * 0.45, w * 0.9, 1.9, d * 0.5, '#a9b4b8', { tex: 'tile' });
  b.origin(); glow.origin();
}
/** A row of tube houses along a straight front from a to c. */
function row(b: Batch, glow: Batch, a: number, c: number, fixed: number, ry: number, depth: number, fronts: { x: number; z: number; w: number; ry: number }[]) {
  const n = Math.max(1, Math.round((c - a) / 4.1)), w = (c - a) / n, alongX = Math.abs(Math.sin(ry)) < 0.5, flip = ry === 0 || ry === -H ? 1 : -1; // which end is the house's own right-hand side
  for (let i = 0; i < n; i++) { const q = a + w * (i + 0.5), x = alongX ? q : fixed, z = alongX ? fixed : q, end = i === 0 ? -1 : i === n - 1 ? 1 : 0; tube(b, glow, x, z, w, depth, ry, (end * flip) as -1 | 0 | 1); fronts.push({ x, z, w, ry }); }
}

/** Cyclo: one seat in front, the driver's saddle behind. Low enough to crawl under. */
export function cyclo(b: Batch, x: number, z: number, ry: number, c: string) {
  b.at(x, 0, z, ry); for (const s of [-1, 1]) b.cyl(s * 0.55, 0.3, 0.55, 0.36, 0.36, 0.06, 14, '#1c1c1f', { rz: H }).cyl(s * 0.56, 0.3, 0.55, 0.28, 0.28, 0.07, 14, '#c9ced4', { rz: H }); b.cyl(0, 0.3, -1.15, 0.36, 0.36, 0.06, 14, '#1c1c1f', { rz: H }).cyl(0, 0.3, -1.15, 0.28, 0.28, 0.07, 14, '#c9ced4', { rz: H });
  b.box(0, 0.62, 0.55, 0.9, 0.14, 0.75, c).box(0, 0.76, 0.2, 0.9, 0.62, 0.12, c).box(0, 0.5, 1.15, 0.8, 0.06, 0.45, '#8d9296'); for (const s of [-1, 1]) { b.box(s * 0.47, 0.76, 0.5, 0.06, 0.24, 0.6, '#f2c23c').bar([s * 0.45, 0.62, 0.9], [s * 0.4, 0.5, 1.3], 0.025, '#c9ced4', 4).bar([s * 0.45, 0.9, 0.16], [s * 0.45, 1.75, 0.2], 0.02, '#c9ced4', 4); }
  b.box(0, 1.7, 0.5, 1, 0.05, 1, c).box(0, 1.52, 1, 1, 0.2, 0.03, '#f2c23c'); b.bar([0, 0.34, -1.1], [0, 0.95, -0.85], 0.03, '#c9ced4').bar([0, 0.34, -1.1], [0, 0.6, 0.2], 0.03, '#c9ced4').box(0, 0.95, -0.88, 0.24, 0.08, 0.3, '#26201e').bar([-0.45, 1.05, 0.1], [0.45, 1.05, 0.1], 0.025, '#c9ced4', 4).origin(); parked('xích lô', x, z, 1.15, 2.6, 1.8, ry);
}
/** City bus, Sài Gòn green. */
export function bus(b: Batch, x: number, z: number, ry: number) {
  b.at(x, 0, z, ry); wheels(b, 0.98, 2.6, 0.46); b.box(0, 0.62, 0, 2.2, 1, 8.4, '#2f9a5f').box(0, 1.62, 0, 2.16, 0.85, 8.3, '#27343c').box(0, 2.47, 0, 2.2, 0.42, 8.4, '#e9f1ee').box(0, 1, 0, 2.23, 0.14, 8.42, '#f2c23c');
  for (const s of [-1, 1]) { for (let i = 0; i < 7; i++) b.box(s * 1.08, 1.62, -3.9 + i * 1.3, 0.06, 0.85, 0.12, '#e9f1ee'); b.box(s * 0.75, 0.8, 4.21, 0.36, 0.2, 0.04, '#fff3c4').box(s * 0.8, 0.8, -4.21, 0.3, 0.2, 0.04, '#c8321f'); } b.box(0, 2.52, 4.22, 1.5, 0.28, 0.04, '#1d1d22').origin(); parked('xe buýt', x, z, 2.25, 8.5, 2.9, ry);
}
/** Everything standing on the square. */
function square(b: Batch) {
  for (const s of SPOTS) b.cyl(s.x, 0, s.z, 1, 1, 0.025, 26, '#f2c23c').cyl(s.x, 0, s.z, 0.78, 0.78, 0.032, 26, '#fff3d6');
  for (const [x, z, w, d] of [[-11, 56.4, 5, 2.4], [11, 56.4, 5, 2.4], [31.4, 53.6, 9, 3], [-40, 57.4, 4.4, 3], [-20, 57.4, 4.4, 3]]) { // flower beds
    b.box(x, 0, z, w, 0.3, d, '#cfc4b0').box(x, 0.3, z, w - 0.3, 0.06, d - 0.3, '#5b8f39'); solid(x, z, w, d, 0.36); for (let i = 0; i < Math.round(w * 2); i++) b.ball(x + rr(-w / 2 + 0.4, w / 2 - 0.4), 0.42, z + rr(-d / 2 + 0.4, d / 2 - 0.4), 0.26, 0.2, 0.26, ['#e0487f', '#f2c23c', '#d5402b', '#fff6e0'][i % 4], { det: 0, jit: 0.05 }); }
  for (const [x, z] of [[-12.4, 52], [-42, 50], [42.4, 50.4], [-20, 60.4], [-41.6, 60.6]]) shade(b, x, z, rr(5.2, 6.4));
  cyclo(b, 14.2, 47.4, -1.57, '#a5231c'); cyclo(b, 10.6, 47.4, -1.57, '#2f6fae'); bus(b, 30.6, 42.7, H); b.bar([24.4, 0, 43.9], [24.4, 3.2, 43.9], 0.05, '#8d9296'); rounds.push({ x: 24.4, z: 43.9, r: 0.1 });
  // Cà phê bệt: iced coffee, sitting on newspaper in front of the church
  cart(b, -20.4, 46.1, 0, '#8a5a34', '#5a3420', '#4a2a1c'); for (const [x, z, a] of [[-22.6, 49.4, 0.3], [-20.8, 50.6, 1.1], [-24, 51.2, 0.7], [-18.8, 49, 0.1]]) { b.box(x, 0.012, z, 1.1, 0.012, 0.8, '#eceae2', { ry: a }).box(x + 0.1, 0.022, z, 0.5, 0.01, 0.3, '#b9b6ad', { ry: a }); for (const q of [-0.25, 0.3]) b.cyl(x + q, 0.02, z + q * 0.5, 0.06, 0.08, 0.17, 8, '#8a5a34').cyl(x + q, 0.19, z + q * 0.5, 0.082, 0.082, 0.02, 8, '#fff6e0').bar([x + q, 0.2, z + q * 0.5], [x + q + 0.04, 0.34, z + q * 0.5], 0.01, '#d5402b', 4); }
}

/** East of the old square: the street goes on between glass towers, a plaza with a golden dog fountain, food carts and a bus stop. */
/** Pee posts of the tower district, added after everything else so saves (which count marks by number) stay valid. */
const late: Parameters<typeof mark>[] = [];
const later = (...a: Parameters<typeof mark>) => { late.push(a); };
function district(b: Batch, glow: Batch) {
  const D = DISTRICT, E = D.x1 + 1;
  // Walls: nothing to climb, nothing to squeeze through
  boxes.push({ x0: D.x0, x1: E + 30, z0: -60, z1: 26.4, h: 400 }, { x0: 60, x1: E + 30, z0: D.z1, z1: D.z1 + 40, h: 400 }, { x0: E, x1: E + 30, z0: -60, z1: D.z1 + 40, h: 400 });
  // North side: three towers with their lobbies on the pavement
  tower(b, glow, 62, 14.5, 20, 22, 88, 1, { glass: '#7fa6c0', frame: '#dfe9ee', stone: '#c9c0ae', crown: 'spire' });
  tower(b, glow, 86, 14.5, 20, 22, 64, 1, { glass: '#8fb8a4', frame: '#eef3ea', stone: '#b9b19c', crown: 'step', lit: '#fff0b8' });
  tower(b, glow, 109, 14.5, 22, 22, 122, 1, { glass: '#5f7fa6', frame: '#cfd9e2', stone: '#b4a993', crown: 'spire', lit: '#bfe4ff' });
  // South side, behind the plaza
  tower(b, glow, 72, 84, 20, 14, 104, -1, { glass: '#b9c8d2', frame: '#f4f7f8', stone: '#c4b8a2', crown: 'flat' });
  tower(b, glow, 96, 84, 20, 14, 78, -1, { glass: '#a3b8c9', frame: '#e6eef3', stone: '#b9ae98', crown: 'round' });
  tower(b, glow, 118, 84, 14, 14, 58, -1, { glass: '#b8a58a', frame: '#f3ecdc', stone: '#a89c86', crown: 'step', lit: '#ffe2a0' });
  // The plaza: a darker ring of paving, the golden dog on a pool
  const F = { x: 92, z: 58 };
  b.cyl(F.x, 0.012, F.z, 9.5, 9.5, 0.02, 28, '#cdbb9e').cyl(F.x, 0.02, F.z, 6.6, 6.6, 0.02, 28, '#e7d9bd').cyl(F.x, 0, F.z, 4.4, 4.4, 0.5, 24, '#b8aa92').cyl(F.x, 0.3, F.z, 4.0, 4.0, 0.22, 24, '#7fc8de');
  b.cyl(F.x, 0.5, F.z, 1.0, 1.2, 1.3, 10, '#8f8676').ball(F.x, 2.3, F.z, 0.7, 0.5, 1.05, '#e0b040').ball(F.x, 2.95, F.z + 0.85, 0.36, 0.33, 0.4, '#e9c25a').ball(F.x - 0.18, 3.25, F.z + 0.85, 0.1, 0.24, 0.1, '#d19c2c').ball(F.x + 0.18, 3.25, F.z + 0.85, 0.1, 0.24, 0.1, '#d19c2c').bar([F.x, 2.3, F.z - 0.9], [F.x, 3.1, F.z - 1.5], 0.09, '#d19c2c');
  for (const [dx, dz] of [[-0.4, 0.6], [0.4, 0.6], [-0.4, -0.6], [0.4, -0.6]]) b.cyl(F.x + dx, 1.3, F.z + dz, 0.12, 0.12, 0.8, 6, '#e0b040');
  rounds.push({ x: F.x, z: F.z, r: 4.4, h: 0.5 }); rounds.push({ x: F.x, z: F.z, r: 1.3, h: 3 });
  glow.ball(F.x, 3.6, F.z, 0.2, 0.2, 0.2, '#ffe9a0'); glow.cyl(F.x, 0.5, F.z, 3.9, 3.9, 0.05, 24, '#7fd0ff'); WATER.push({ x: F.x, z: F.z, r: 4.7 });
  later(F.x, F.z + 4.8, 1.6, 'tượng chó vàng', 70, 'Tượng chó vàng đã có chủ thật');
  // Bus stop, bins, trees, benches, carts
  b.box(68, 0, 44.4, 6, 0.15, 0.2, '#8d9296').box(68, 2.6, 44.4, 6.2, 0.14, 1.6, '#2f7d4f'); for (const x of [65.2, 70.8]) { b.bar([x, 0, 44], [x, 2.6, 44], 0.05, '#8d9296'); rounds.push({ x, z: 44, r: 0.1 }); } b.box(68, 0.45, 44.7, 2.4, 0.1, 0.5, '#cfd3d6'); later(68, 44, 1.6, 'trạm xe buýt phố tháp', 60, 'Bến này có chủ rồi'); bus(b, 72, 38.2, -H);
  b.cyl(78, 0, 66, 0.3, 0.27, 0.9, 10, '#2f7d4f').cyl(78, 0.9, 66, 0.32, 0.32, 0.06, 10, '#3a3a3a'); rounds.push({ x: 78, z: 66, r: 0.32, h: 0.9 }); later(78, 66, 1.4, 'thùng rác quảng trường', 40, 'Thùng rác thơm thêm');
  for (const [x, z, h] of [[66, 58, 5.8], [106, 46, 5.4], [114, 66, 5.6], [60, 72, 5.4]] as const) shade(b, x, z, h);
  for (const [x, z] of [[56, 42.6], [76, 30], [104, 30], [58, 30]] as const) { b.cyl(x, 0, z, 0.17, 0.13, 7, 7, '#b0aba0').box(x, 6.1, z, 0.1, 0.1, 1.1, '#6b665e'); rounds.push({ x, z, r: 0.2 }); glow.ball(x, 6.2, z, 0.18, 0.12, 0.3, '#ffe9a0'); }
  later(80, 30.6, 1.5, 'cột đèn phố tháp', 40, 'Cột đèn mới, đất mới'); b.cyl(80, 0, 30.6, 0.17, 0.13, 7, 7, '#b0aba0'); rounds.push({ x: 80, z: 30.6, r: 0.2 });
  for (const [x, z, ry] of [[82, 64, 0], [102, 64, 0], [84, 52, Math.PI], [101, 52, Math.PI]] as const) { b.at(x, 0, z, ry).box(0, 0.42, 0, 2.2, 0.1, 0.55, '#8a5a34').box(0, 0.5, -0.24, 2.2, 0.5, 0.08, '#8a5a34').box(-1, 0, 0, 0.1, 0.42, 0.5, '#3a3a3a').box(1, 0, 0, 0.1, 0.42, 0.5, '#3a3a3a').origin(); solid(x, z, 2.2, 0.55, 0.9); }
  cart(b, 76.5, 62, Math.PI, '#e0487f', '#f2b92c', '#f0d9a8'); cart(b, 108, 46.5, 0, '#3f7d63', '#d5402b', '#dc9440'); cart(b, 112, 62, H, '#2f7fb0', '#f2b92c', '#c9762a'); umbrella(b, 79.4, 62.4, '#f2b92c', 1.9); table(b, 79, 60.4, '#d5402b'); table(b, 106.2, 48.6, '#2f7fb0'); table(b, 110, 59.8, '#d5402b', 2);
  for (const [x, z] of [[62, 30.4], [96, 30.4], [104, 50.4]] as const) { pot(b, x, z, 1.6); rounds.push({ x, z, r: 0.35, h: 0.8 }); }
  later(62, 29.2, 1.6, 'chân tháp Sao Việt', 60, 'Tháp cao mấy cũng có mùi Mực'); later(96, 29.2, 1.6, 'chân tháp Bạch Đằng', 60, 'Văn phòng sang mà tè vẫn nhẹ'); later(104, 50.4, 1.6, 'chậu cây quảng trường', 50, 'Chậu cây này được tưới miễn phí');
}

export function buildHem(scene: THREE.Scene) {
  const mats = makeMaterials(true); for (const m of Object.values(mats)) cutaway.add(m);
  const b = new Batch(32), glow = new Batch(), fronts: { x: number; z: number; w: number; ry: number }[] = [];
  Object.assign(LIMIT, { x0: -45, x1: DISTRICT.x1, z0: -45, z1: DISTRICT.z1 }); pond.x = FEAST.x = 999; pond.r = 0; Object.assign(BED, { x: -19.8, z: -1.6 });
  WATER.splice(0, 9, { x: -20.6, z: 4.8, r: 1.6 }, { x: 20.6, z: -17.4, r: 1.6 }, { x: 16, z: 43.6, r: 1.6 });

  // Ground
  b.floor(-150, -150, 150, 150, -0.05, '#9a958c'); b.floor(-46, -46, 46, 26.5, 0, '#cdbda4', 'brick'); b.floor(-46, 26.5, 46, ROAD.z0, 0.01, '#d8c3a8', 'brick'); b.floor(-54, ROAD.z1, 54, 64, 0.01, '#e0cfb2', 'brick'); b.floor(-150, ROAD.z0, 150, ROAD.z1, 0, '#62666b'); b.floor(46, 26.5, DISTRICT.x1 + 2, ROAD.z0, 0.01, '#d8c3a8', 'brick'); b.floor(54, ROAD.z1, DISTRICT.x1 + 2, DISTRICT.z1, 0.01, '#e0cfb2', 'brick');
  for (const z of [ROAD.z0, ROAD.z1]) b.floor(-150, z - 0.15, 150, z + 0.15, 0.03, '#ece7da'); for (let x = -66; x < 128; x += 4) b.floor(x, 35.92, x + 2, 36.08, 0.012, '#f2e9c8'); for (let i = 0; i < 9; i++) b.floor(-2, ROAD.z0 + 0.55 + i * 1.05, 2, ROAD.z0 + 1.05 + i * 1.05, 0.014, '#f2efe6');
  for (let z = -40; z < 26; z += 6) b.floor(-0.35, z, 0.35, z + 0.7, 0.012, '#7f7a72'); // drain covers
  b.floor(2.3, -34.2, 22.2, -15.8, 0.012, '#c2b196', 'brick'); b.floor(-22.2, -3.4, -2.3, 6.2, 0.012, '#c2b196', 'brick');

  // Blocks of houses: fronts on every alley
  for (const [x0, z0, x1, z1] of blocks) {
    solid((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, 14); const D = 6.5, W = x0 > -40, E = x1 < 40, top = z0 > -40, tall = z1 - z0 > 10, dz = tall ? (z1 - z0) / 2 : z1 - z0;
    if (tall) { if (W) row(b, glow, z0, z1, x0, -H, D, fronts); if (E) row(b, glow, z0, z1, x1, H, D, fronts); }
    const a = x0 + (tall && W ? D : 0), c = x1 - (tall && E ? D : 0); row(b, glow, a, c, z1, 0, dz, fronts); if (top && tall) row(b, glow, a, c, z0, Math.PI, dz, fronts);
  }
  // Alleys end at somebody's front door
  for (const z of [8, -14, -36]) for (const s of [-1, 1]) { tube(b, glow, s * 45.4, z, 3.6, 5, s > 0 ? -H : H, 0); solid(s * 47, z, 3, 4, 10); }
  for (const x of [-24, 0, 24]) { tube(b, glow, x, -45.4, x ? 3.6 : 4.6, 5, 0, 0); solid(x, -47, 6, 3, 10); }

  // South side of the street: the square with the landmarks, the old flats at one end, shops at the other
  row(b, glow, 46.5, 62, 46, -H, 8, fronts); boxes.push({ x0: -60, x1: 60, z0: SQUARE.z - 0.3, z1: 90, h: 14 }, { x0: 45.6, x1: 60, z0: 46, z1: 90, h: 14 }, { x0: -60, x1: -45.6, z0: 46, z1: 90, h: 14 });
  benThanh(b, glow, 0, SQUARE.z, Math.PI); ducBa(b, glow, CHURCH.x, SQUARE.z, Math.PI); buuDien(b, glow, 31.4, SQUARE.z, Math.PI); for (let i = 0; i < 12; i++) b.box(-51 + i * 9, 0, 92, 8.8, rr(6, 11), 7, PAINT[Math.floor(rnd() * 10)], { tex: 'stone' }); square(b);
  b.at(-46, 0, 54.5, H); glow.at(-46, 0, 54.5, H);
  b.box(0, 0, -4, 15.8, 16.4, 8, '#e3cf9c', { tex: 'stone' });
  for (let f = 0; f < 5; f++) { const y = f * 3.2 + 0.1; b.box(0, y + 3, 0.3, 15.8, 0.2, 1.3, '#cdb988'); if (f) b.box(0, y - 0.1, 0.9, 15.8, 0.9, 0.08, f % 2 ? '#d9c28c' : '#cfe0c8', { tex: 'stone' }); for (let i = 0; i < 4; i++) { const x = -6.2 + i * 3.95; b.box(x - 0.8, y, 0.02, 0.95, 2.2, 0.08, ['#4f7f96', '#3f7d63', '#a9573f'][(i + f) % 3]).box(x + 0.7, y + 1, 0.02, 1.1, 1.1, 0.08, '#40555f'); if (rnd() < 0.45) glow.box(x + 0.7, y + 1, 0.05, 1.1, 1.1, 0.08, '#ffd98a'); b.box(x + 1.95, y, 0.85, 0.22, 3, 0.22, '#cdb988'); if (f && rnd() < 0.6) for (let k = 0; k < 3; k++) b.box(x - 1 + k * 0.62, y + 0.75, 1.02, 0.5, 0.7, 0.03, ['#d5402b', '#f6f0e2', '#3d6fa5', '#efb63a', '#e0487f', '#5b8f39'][Math.floor(rnd() * 6)]); } }
  b.origin(); glow.origin();

  // The street goes on both ways, with towers far behind
  for (const s of [-1]) for (let i = 0; i < 9; i++) for (const z of [21, 51]) b.box(s * (49 + i * 6 + (z > 41 ? 9 : 0)), 0, z, 5.9, rr(7, 14), 11, PAINT[Math.floor(rnd() * 10)], { tex: 'stone' });
  const lights = skyline(scene, { bitexco: [17.5, 120], lm81: [0, -80] });

  // Bà Sáu's broken-rice corner on the empty lot, and the parked things Mực crawls under
  b.box(COM.x, 0, COM.z, 1.5, 0.7, 0.55, '#6b6f73').box(COM.x, 0.7, COM.z, 1.4, 0.03, 0.45, '#d9582b'); for (let i = 0; i < 9; i++) b.box(COM.x - 0.62 + i * 0.155, 0.73, COM.z, 0.02, 0.02, 0.55, '#2a2523'); solid(COM.x, COM.z, 1.5, 0.55, 0.73);
  b.box(-10.2, 0, 1.5, 2.4, 0.95, 0.7, '#2f7fb0').box(-10.2, 0.95, 1.5, 2.5, 0.06, 0.85, '#d9dee1'); for (let i = 0; i < 6; i++) b.cyl(-11.1 + i * 0.36, 1.01, 1.5, 0.13, 0.17, 0.09, 8, '#c9ced4').ball(-11.1 + i * 0.36, 1.1, 1.5, 0.14, 0.05, 0.14, ['#f7f3e8', '#c9762a', '#79ad4a', '#efb63a', '#d5402b', '#f7f3e8'][i], { det: 0 }); solid(-10.2, 1.5, 2.5, 0.85, 1.01);
  umbrella(b, -13.4, 1.6, '#d5402b', 1.9); umbrella(b, -8.2, 2.6, '#2f7fb0', 1.9); table(b, -7.8, 4.6, '#d5402b'); table(b, -11.4, 5, '#2f7fb0'); table(b, -17.6, 4.2, '#d5402b', 2);
  car(b, -19, -0.6, H, '#f2efe6'); car(b, -5.2, -1.9, H, '#a5231c'); b.box(BED.x - 1.6, 0, BED.z - 0.9, 1.1, 0.35, 0.8, '#c79a62'); // a cardboard box somebody left
  b.cyl(-20.6, 0, 4.8, 0.36, 0.45, 0.26, 12, '#2f7fb0').cyl(-20.6, 0.2, 4.8, 0.41, 0.41, 0.02, 12, '#8fd0de');
  trike(b, 1.35, 17.2, 0, '#c98a4b'); trike(b, -13, -14.9, H, '#9fcf6a'); trike(b, 24.9, -5, 0, '#d9d2c2'); trike(b, 34, 7.3, H, '#c98a4b'); truck(b, -31, 32.1, H, '#2f6fae', '#5d7d4a'); car(b, 15.5, 32, -H, '#c9ced4');
  mark(-30, 30.8, 1.4, 'bánh xe tải', 60, 'Xe chạy tới đâu, đất anh tới đó'); mark(-4, -0.8, 1.3, 'bánh xe hơi đỏ', 60); mark(1.4, 19, 1.1, 'xe ba gác', 40);
  // Chess corner: this is Bàn Cờ after all
  b.box(-4.6, 0, 3, 0.8, 0.46, 0.8, '#8a5a34').box(-4.6, 0.46, 3, 0.86, 0.04, 0.86, '#e8cf9a'); for (let i = 0; i < 10; i++) b.cyl(-4.9 + (i % 4) * 0.2, 0.5, 2.72 + Math.floor(i / 4) * 0.24, 0.07, 0.07, 0.03, 8, i % 2 ? '#d5402b' : '#2f4a3a'); solid(-4.6, 3, 0.86, 0.86, 0.5);

  // Market square inside the alley
  const M = MARKET; for (const [x, z, c] of [[5, -32.4, '#d5402b'], [9, -32.6, '#2f7fb0'], [15, -32.6, '#3f9a5a'], [19.4, -32.2, '#f2b92c'], [20.6, -27, '#d5402b'], [20.6, -22.5, '#2f7fb0'], [3.9, -27.5, '#3f9a5a']] as const) umbrella(b, x, z, c, 1.9);
  for (const [x, z, c, t] of [[4.4, -33.2, '#8a5a34', '#5b8f39'], [5.7, -33.2, '#8a5a34', '#d5402b'], [8.5, -33.3, '#2f7fb0', '#c9d2d6'], [9.7, -33.3, '#2f7fb0', '#f2bba8'], [14.5, -33.3, '#8a5a34', '#efb63a'], [15.7, -33.3, '#8a5a34', '#79ad4a'], [19, -33, '#d5402b', '#e79a78'], [21.4, -28, '#8a5a34', '#5b8f39'], [21.4, -26.4, '#2f7fb0', '#c9d2d6'], [21.4, -23, '#8a5a34', '#d5402b'], [3, -28.4, '#8a5a34', '#efb63a'], [3, -26.8, '#8a5a34', '#79ad4a']] as const) crate(b, x, z, c, t);
  truck(b, 17.8, -29.6, 0, '#a5231c', ''); trike(b, 6.4, -29.4, H, '#79ad4a'); cart(b, 8.4, -18.4, 0, '#d9dee1', '#d5402b', '#f0d9a8'); table(b, 5, -20.6, '#d5402b'); table(b, 18.6, -19.6, '#2f7fb0');
  b.cyl(20.6, 0, -17.4, 0.4, 0.48, 0.5, 12, '#d5402b').cyl(20.6, 0.44, -17.4, 0.44, 0.44, 0.02, 12, '#8fd0de'); rounds.push({ x: 20.6, z: -17.4, r: 0.45, h: 0.5 });
  for (const x of [3.6, 20.9]) { b.box(x, 0, -16.2, 0.4, 4.1, 0.4, '#c8321f'); solid(x, -16.2, 0.4, 0.4, 4.1); } b.box(12.2, 3.5, -16.2, 17.2, 0.25, 0.3, '#c8321f'); mark(3.6, -16.2, 1.4, 'cổng chợ', 60, 'Chợ này từ nay thu thuế bằng xương');
  for (let k = 0; k < 4; k++) for (let i = 0; i <= 12; i++) { const t = i / 12, x = 3 + t * 18.6, z = -19 - k * 4.6, y = 3.9 - Math.sin(t * Math.PI) * 0.7; if (i < 12) { const u = (i + 1) / 12; b.bar([x, y, z], [3 + u * 18.6, 3.9 - Math.sin(u * Math.PI) * 0.7, z], 0.012, '#232021', 3); } glow.ball(x, y - 0.1, z, 0.08, 0.1, 0.08, ['#ffe08a', '#ff9d6a', '#fff3c4'][(i + k) % 3], { det: 0 }); }

  // Pavements: bánh mì cart, xe ôm corner, guitars, snails across the street
  cart(b, 6.4, 28.8, Math.PI, '#f2c23c', '#d5402b', '#dc9440'); umbrella(b, 8.6, 29.2, '#f2b92c', 1.7); table(b, 11.6, 29, '#2f7fb0'); table(b, -34, 28.8, '#d5402b'); table(b, -21, 28.6, '#2f7fb0');
  bike(b, -5.2, 29.6, 1.1, '#2f7d4f'); solid(-5.2, 29.6, 1.6, 1.1, 0.76); mark(-5.2, 29.6, 1.5, 'xe ôm anh Năm', 70, 'Xe này chở đất của anh'); for (let i = 0; i < 5; i++) bike(b, 27 + i * 0.95, 28.2, 0.2, ['#1d1d22', '#a5231c', '#2f6fae', '#e9e4d8', '#7b8a92'][i]); solid(28.9, 28.2, 5, 1.7, 0.76); mark(26.4, 28.2, 1.2, 'bãi giữ xe', 60);
  cart(b, 11, 44.2, 0, '#3f7d63', '#2f7fb0', '#6b5a48'); table(b, 7.4, 43.4, '#d5402b'); table(b, 13.9, 43.2, '#d5402b', 2); b.cyl(16, 0, 43.6, 0.36, 0.45, 0.26, 12, '#d5402b').cyl(16, 0.2, 43.6, 0.41, 0.41, 0.02, 12, '#8fd0de'); shade(b, 7.6, 46.6, 5.6); mark(7.6, 46.6, 1.4, 'gốc cây bên kia đường', 60, 'Qua đường chỉ để làm việc này');
  for (const x of [-40, -26, -12, 18, 38]) { shade(b, x, 29.8, rr(5, 6.2)); mark(x, 29.8, 1.4, 'gốc cây vỉa hè', 25); } for (const x of [-38, -22, -11, 24, 38]) shade(b, x, 43, rr(5, 6.2));
  for (const [x, z] of [[-1.9, 24.5], [1.9, 12], [-1.9, 11], [-1.9, -8], [1.9, -11], [-1.9, -30], [-25.4, 14], [-22.7, -4], [25.4, 16], [25.5, -9], [22.6, -30], [-30, 9.4], [-36, -15.4], [32, -12.6], [38, 9.4], [-8, 6.5]]) pot(b, x, z, rr(0.85, 1.25));

  // Poles and their nests of cable
  const P = [[-1.95, 22.5], [1.95, 8.6], [-1.95, -4.6], [1.95, -19.4], [-1.95, -34], [-25.4, 10.4], [-22.6, -13], [-25.4, -33.6]], K = [[22.7, 23], [25.4, 10.6], [22.7, 1], [25.4, -11.6], [22.7, -24], [25.4, -33.4]];
  P.forEach(([x, z]) => pole(b, x, z, 'cột điện')); K.forEach(([x, z]) => pole(b, x, z, 'cột điện hẻm 47')); for (let i = 0; i < 4; i++) wires(b, P[i], P[i + 1], 6); for (let i = 0; i < 5; i++) wires(b, K[i], K[i + 1], 5); wires(b, P[5], P[6], 5); wires(b, P[6], P[7], 5); wires(b, P[1], K[1], 4); wires(b, P[2], P[6], 3); wires(b, P[3], K[3], 3);
  const S = [-44, -30, -16, -3, 13, 30, 44]; S.forEach((x) => { b.cyl(x, 0, 30.6, 0.17, 0.13, 7, 7, '#b0aba0').box(x, 6.1, 30.6, 0.1, 0.1, 1.1, '#6b665e'); rounds.push({ x, z: 30.6, r: 0.2 }); mark(x, 30.6, 1.4, 'cột điện mặt đường', 30); }); for (let i = 0; i < 6; i++) wires(b, [S[i], 30.6], [S[i + 1], 30.6], 5);

  const db = new Batch(40, 4); district(db, glow);

  // Written signs: four ad slots, then boards
  const N = ads.saigon.length, sign = signSheet(ads.saigon, [['CƠM TẤM BÀ SÁU', '#c8321f', '#fff3c4'], ['HỦ TIẾU GÕ', '#1f5f8b', '#ffffff'], ['BÁNH MÌ CÔ HAI', '#f2b92c', '#8f2416'], ['CHỢ BÀN CỜ', '#8f2416', '#f5d57a'], ['HẺM 51', '#1f4f9b', '#ffffff'], ['HẺM 47', '#1f4f9b', '#ffffff'], ['ĐÀN GHI-TA', '#4a2a1c', '#f5d57a'], ['HỚT TÓC NAM', '#f6f0e2', '#1f5f8b'], ['SỬA XE', '#f6f0e2', '#c8321f'], ['ỐC ĐÊM', '#2f7d4f', '#fff3c4'], ['TRÀ ĐÁ', '#2f7fb0', '#ffffff'], ['TẠP HOÁ', '#3f9a5a', '#fff6d8'], ['CHỢ BẾN THÀNH', '#f3dfae', '#b3321f'], ['BƯU ĐIỆN', '#f0c050', '#5a3420'], ['CÀ PHÊ BỆT', '#5a3420', '#fff3c4'], ['XE BUÝT', '#2f7d4f', '#ffffff'], ['KHOAN CẮT BÊ TÔNG', '#cfc7b6', '#8a4a3a'], ['TRUNG TÂM SAO VIỆT', '#1f4f7a', '#e8f2f8'], ['CAO ỐC BẠCH ĐẰNG', '#3f6a5a', '#f2f0d8'], ['THÁP SÔNG VÀNG', '#1c2a44', '#f2d16a'], ['KHÁCH SẠN HOA SEN', '#7a2f4a', '#fbe6ee'], ['TRUNG TÂM ĐẠI PHÁT', '#4a4a52', '#f2d16a'], ['QUẢNG TRƯỜNG PHỐ THÁP', '#8f2416', '#f5d57a'], ['BẾN XE BUÝT', '#2f7d4f', '#ffffff']], 0.5);
  const board = (i: number, x: number, y: number, z: number, w: number, ry: number) => { sign.add(i, x + Math.sin(ry) * 0.05, y, z + Math.cos(ry) * 0.05, w, w / 4, ry); b.at(x, 0, z, ry).box(0, y - w / 8 - 0.04, 0, w + 0.1, w / 4 + 0.08, 0.06, '#3a3432').origin(); };
  board(N, -10.2, 2.35, 1.1, 3.4, 0); board(N + 1, 8.4, 2.5, -17.72, 2.4, 0); board(N + 2, 6.4, 2.5, 28.1, 2.4, Math.PI); board(N + 2, 6.4, 2.5, 29.5, 2.4, 0); board(N + 3, 12.2, 4.15, -16, 5, 0); board(N + 9, 11, 2.5, 43.5, 2.4, Math.PI);
  for (const x of [-2.3, 2.3]) b.bar([x, 0, 26.6], [x, 4.2, 26.6], 0.05, '#7f8b8c'); board(N + 4, 0, 4.1, 26.6, 3.4, 0); for (const x of [22.2, 25.8]) b.bar([x, 0, 26.6], [x, 4.2, 26.6], 0.05, '#7f8b8c'); board(N + 5, 24, 4.1, 26.6, 2.8, 0);
  board(N + 12, 0, 5.36, SQUARE.z - 1.02, 6.2, Math.PI); board(N + 13, 31.4, 5.5, SQUARE.z - 0.88, 4.6, Math.PI); board(N + 14, -20.4, 2.5, 46.7, 2.4, Math.PI); board(N + 15, 24.4, 2.9, 43.9, 1.7, Math.PI); // names of the landmarks and the corners of the square
  for (const [x, z, ry] of [[-2.24, 14.6, H], [2.24, -5, -H], [-25.74, 22, H], [22.26, 6.4, H], [-22.26, -7, -H]]) sign.add(N + 16, x, 1.35, z, 1.5, 0.38, ry); // stencilled on every wall in town
  // The tower district's names (boards N+17 to N+23)
  board(N + 17, 62, 6.2, 26.3, 8, 0); board(N + 18, 96, 6.2, 26.3, 8, 0); board(N + 19, 115, 6.2, 26.3, 6, 0); board(N + 20, 72, 6.2, 77 - 0.2, 8, Math.PI); board(N + 21, 96, 6.2, 77 - 0.2, 8, Math.PI); board(N + 22, 118, 6.2, 77 - 0.2, 6, Math.PI); board(N + 23, 76, 2.6, 44.6, 2.4, Math.PI);
  // Ads hang where people look: over the street, at the market, by the crossing
  board(0, -8, 5.2, 26.7, 6, 0); board(1, 33, 5.2, 26.7, 6, 0); board(2, 2.36, 3.7, 3.2, 3, -H); board(3, 12.2, 4.6, -34.05, 5.4, 0);
  const extra = [6, 7, 8, 10, 11]; let e = 0; fronts.forEach((f, i) => { if (i % 4 !== 1 || (f.z > 26 && Math.abs(f.x) < 14 && f.z < 27)) return; board(N + extra[e++ % 5], f.x + Math.sin(f.ry) * 0.12, 2.95, f.z + Math.cos(f.ry) * 0.12, Math.min(3, f.w - 0.7), f.ry); });

  for (const m of [...b.meshes(mats), ...db.meshes(mats)]) scene.add(m); scene.add(sign.mesh());
  const night = new THREE.Mesh(glow.single(), new THREE.MeshBasicMaterial({ vertexColors: true })); cutaway.add(night.material); scene.add(night); // both switched on by setSky
  // New posts go last: saves remember them by number
  mark(14.2, 47.4, 1.5, 'xích lô', 60, 'Khách sộp đây'); mark(24.4, 43.9, 1.4, 'trạm xe buýt', 60, 'Bến này từ nay là bến chó'); mark(-12.4, 52, 1.6, 'cây dầu quảng trường', 60, 'Trung tâm thành phố luôn');
  for (const m of late.splice(0)) mark(...m);
  return { mats, night: [night, lights] };
}
