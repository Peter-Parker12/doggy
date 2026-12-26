import * as THREE from 'three';
import ads from './ads.json';
import { Batch, rnd, rr } from './build';
import { bench, bike, bus, car, cart, crate, cyclo, shade, table, umbrella } from './hemworld';
import { block, boat, fresh, post } from './kit';
import { benThanh, bitexco, buuDien, cityHall, ducBa, landmark81, opera } from './landmarks';
import { boxes, cutaway, mark, rounds, signSheet } from './world';

/**
 * Quận 1, made for playing together: 310 by 470 m, sixteen times the area of the alley map.
 * Real streets in their real order, from Nhà thờ Đức Bà down to the river and from Bến Thành market across to Hai Bà Trưng,
 * drawn at 0.4 of their true length and pulled straight. x = towards Hai Bà Trưng, z = towards the river, metres.
 */
export interface Street { name: string; c: number; /** Half the width of the roadway. */ h: number; from: number; to: number }
export const WALK = 3, EDGE = { x0: -193, x1: 120, z0: -222, z1: 246.4 };
/** Streets towards the river (c = x) and across (c = z). */
export const DOWN: Street[] = [
  { name: 'TRƯƠNG ĐỊNH', c: -186, h: 4, from: -219, to: 224 }, { name: 'THỦ KHOA HUÂN', c: -122, h: 3.5, from: -219, to: 224 }, { name: 'NAM KỲ KHỞI NGHĨA', c: -82, h: 5, from: -219, to: 224 }, { name: 'PASTEUR', c: -42, h: 5, from: -219, to: 224 },
  { name: 'NGUYỄN HUỆ', c: 0, h: 15, from: -28, to: 224 }, { name: 'ĐỒNG KHỞI', c: 48, h: 4.5, from: -130, to: 224 }, { name: 'HAI BÀ TRƯNG', c: 112, h: 5, from: -219, to: 224 },
];
export const ACROSS: Street[] = ([['LÊ DUẨN', -214, 5], ['NGUYỄN DU', -130, 4.5], ['LÝ TỰ TRỌNG', -78, 4.5], ['LÊ THÁNH TÔN', -28, 4.5], ['LÊ LỢI', 42, 7], ['MẠC THỊ BƯỞI', 108, 4], ['NGÔ ĐỨC KẾ', 170, 4], ['TÔN ĐỨC THẮNG', 224, 6]] as const).map(([name, c, h]) => ({ name, c, h, from: -190, to: 117 }));
type R4 = [number, number, number, number];
/** Built-up blocks between the pavements, and everything paved around them. */
export const blocks: R4[] = [], pads: R4[] = [];
/** The rings to visit. */
export const SIGHTS = [
  { name: 'Phố đi bộ Nguyễn Huệ', x: 0, z: 62 }, { name: 'Nhà hát Thành phố', x: 59, z: 6 }, { name: 'Nhà thờ Đức Bà', x: 48, z: -150 },
  { name: 'Bưu điện Thành phố', x: 78, z: -166 }, { name: 'Chợ Bến Thành', x: -158, z: 28.6 }, { name: 'Bến Bạch Đằng', x: 0, z: 240 },
] as const;
export const MARKET = { x: -158, z: 24 }, FOUNTAIN = { x: 0, z: 84, r: 3 }, PIER = { x: 24, z: 239 }, PARK: R4 = [-74, -206, -50, -137.5];
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), H = Math.PI / 2;
const PAINT = ['#f4d9a2', '#cfe3dc', '#f2cdbd', '#d3e2ec', '#f6f0e2', '#eed690', '#dbe6c4', '#e6d3df', '#e9b59c', '#c3d9df'];

// ------------------------------------------------------------------ house fronts: one painted sheet, a handful of triangles per house
const CELL = 256, N = 4;
/** 0..7 upper floors, 8..11 ground floors, 12 and 13 glass towers, 14 bare wall, 15 hotel. `night` paints only what glows. */
function sheet(night: boolean) {
  const c = document.createElement('canvas'); c.width = c.height = CELL * N; const g = c.getContext('2d')!; let ox = 0, oy = 0;
  const R = (x: number, y: number, w: number, h: number, f: string) => { g.fillStyle = f; g.fillRect(ox + x, oy + y, w, h); }, day = (x: number, y: number, w: number, h: number, f: string) => { if (!night) R(x, y, w, h, f); };
  g.fillStyle = night ? '#000' : '#fff'; g.fillRect(0, 0, c.width, c.height); const lit = new Set([1, 3, 5, 8, 9, 10, 13, 15]);
  const pane = (i: number, x: number, y: number, w: number, h: number, on = lit.has(i)) => { day(x - 9, y - 9, w + 18, h + 18, '#ffffff'); day(x - 9, y + h + 7, w + 18, 7, '#b9b2a6'); R(x, y, w, h, night ? (on ? '#ffd98a' : '#000') : '#4b616c'); day(x, y, w, h * 0.35, '#5f7884'); day(x + w / 2 - 3, y, 6, h, '#f3efe4'); day(x, y + h * 0.35, w, 5, '#f3efe4'); };
  const rail = (y: number) => { day(8, y, 240, 8, '#6b7378'); for (let x = 12; x < 248; x += 16) day(x, y, 5, 256 - y - 14, '#7d868b'); };
  for (let i = 0; i < 16; i++) {
    ox = (i % N) * CELL; oy = Math.floor(i / N) * CELL; g.save(); g.beginPath(); g.rect(ox, oy, CELL, CELL); g.clip();
    if (i < 8 || i === 14) { day(0, 0, 256, 256, '#fbf8f0'); for (let k = 0; k < 9; k++) day(rnd() * 250, 0, 3 + rnd() * 8, 60 + rnd() * 160, 'rgba(90,78,60,0.07)'); if (i !== 14) day(0, 240, 256, 16, '#e3dccb'); }
    if (i === 0) for (const x of [36, 146]) { pane(i, x, 62, 74, 120); day(x - 24, 62, 22, 120, '#7ea394'); day(x + 76, 62, 22, 120, '#7ea394'); }
    if (i === 1) { pane(i, 84, 44, 88, 196); rail(170); }
    if (i === 2) { pane(i, 30, 70, 130, 108); day(182, 150, 58, 44, '#e6e7e3'); day(188, 156, 32, 32, '#6b7478'); }
    if (i === 3) pane(i, 40, 62, 176, 122);
    if (i === 4) { pane(i, 60, 48, 136, 150); for (let k = 0; k < 14; k++) { if (night) break; g.fillStyle = k % 3 ? '#6ea345' : '#4f8a3a'; g.beginPath(); g.arc(ox + 20 + k * 17, oy + 214 + (k % 2) * 8, 17, 0, 7); g.fill(); } }
    if (i === 5) for (const x of [30, 100, 170]) { pane(i, x, 50, 50, 150, x !== 100); if (!night) { g.fillStyle = '#ffffff'; g.beginPath(); g.arc(ox + x + 25, oy + 48, 31, Math.PI, 0); g.fill(); } }
    if (i === 6) { pane(i, 78, 56, 100, 130); rail(176); ['#d5402b', '#f6f0e2', '#3d6fa5', '#efb63a', '#e0487f'].forEach((f, k) => day(22 + k * 44, 150, 34, 46, f)); }
    if (i === 7) for (const x of [34, 144]) pane(i, x, 66, 78, 108);
    if (i === 8) { day(0, 0, 256, 256, '#e9e2d2'); R(18, 60, 220, 196, night ? '#ffe2a0' : '#5a4a3c'); for (let k = 0; k < 18; k++) R(28 + (k % 6) * 34, 74 + Math.floor(k / 6) * 58, 28, 44, night ? '#b98a3a' : ['#e0487f', '#f2c23c', '#6fb7c9', '#efe6d0', '#d5402b', '#79ad4a'][(k * 5) % 6]); day(0, 0, 256, 44, '#c8553a'); }
    if (i === 9) { day(0, 0, 256, 256, '#4a3528'); R(14, 58, 146, 184, night ? '#ffd98a' : '#8fa9b0'); R(176, 58, 64, 198, night ? '#d9a050' : '#6f5140'); day(84, 58, 6, 184, '#4a3528'); day(0, 0, 256, 42, '#33251c'); for (let k = 0; k < 3; k++) R(34 + k * 46, 66, 14, 14, '#ffe2a0'); }
    if (i === 10) { day(0, 0, 256, 256, '#dfe6e6'); R(12, 50, 232, 200, night ? '#dff2ff' : '#7f9fae'); for (const x of [88, 164]) day(x, 50, 6, 200, '#f4f7f7'); day(12, 180, 232, 6, '#f4f7f7'); day(0, 0, 256, 40, '#2f7fb0'); }
    if (i === 11) { day(0, 0, 256, 256, '#d8cfbd'); for (let y = 40; y < 250; y += 9) day(20, y, 216, 6, y % 18 ? '#8d989c' : '#a3adb0'); day(0, 246, 256, 10, '#8f8578'); }
    if (i === 12 || i === 13) { day(0, 0, 256, 256, '#6f9cb3'); for (let y = 0; y < 2; y++) for (let x = 0; x < 4; x++) { const on = i === 13 && (x * 3 + y * 5) % 4 !== 1; R(x * 64 + 4, y * 128 + 6, 56, 116, night ? (on ? '#ffe9b8' : '#0a1420') : (x + y) % 3 ? '#8fbad0' : '#a9cddd'); } }
    if (i === 15) { day(0, 0, 256, 256, '#f3ead6'); for (const x of [16, 100, 184]) pane(i, x, 60, 56, 130, x !== 100); day(0, 236, 256, 20, '#cbbd9d'); }
    g.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
type Buf = { p: number[]; n: number[]; c: number[]; u: number[] };
class Fronts {
  private bufs = new Map<string, Buf>(); private col = new THREE.Color(); private o = [0, 0, 0, 1];
  at(x: number, z: number, ry: number) { this.o = [x, z, Math.sin(ry), Math.cos(ry)]; return this; }
  /** A wall from (ax, az) to (bx, bz), left to right as seen from outside, in the house's own axes. */
  wall(tile: number, ax: number, az: number, bx: number, bz: number, y: number, h: number, color: string) {
    const [X, Z, s, c] = this.o, w = (x: number, z: number) => [X + x * c + z * s, Z - x * s + z * c], A = w(ax, az), B = w(bx, bz), l = Math.hypot(B[0] - A[0], B[1] - A[1]), n = [-(B[1] - A[1]) / l, 0, (B[0] - A[0]) / l], k = `${Math.floor(X / 64)},${Math.floor(Z / 64)}`;
    let b = this.bufs.get(k); if (!b) this.bufs.set(k, (b = { p: [], n: [], c: [], u: [] })); this.col.set(color); const e = 0.004, u0 = (tile % N) / N + e, u1 = u0 + 1 / N - 2 * e, v1 = 1 - Math.floor(tile / N) / N - e, v0 = v1 - 1 / N + 2 * e;
    for (const [q, r] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const P = q ? B : A; b.p.push(P[0], y + r * h, P[1]); b.n.push(n[0], 0, n[2]); b.c.push(this.col.r, this.col.g, this.col.b); b.u.push(q ? u1 : u0, r ? v1 : v0); }
  }
  meshes(mat: THREE.Material) { return [...this.bufs.values()].map((b) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2)); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; return m; }); }
}
const AWN = ['#d5402b', '#2f7fb0', '#3f9a5a', '#f2b92c', '#8a4fc0'], F = 3.2, pick = <T,>(a: readonly T[]) => a[Math.floor(rnd() * a.length)];
/** Shop fronts wide enough for a board: [x, z, ry]. */
const shops: [number, number, number][] = [];
/** Houses side by side along a straight front, w metres long, centred on (x, z) and looking along ry. Now and then a tower takes three plots. */
function row(b: Batch, f: Fronts, x: number, z: number, w: number, ry: number, depth: number) {
  const n = Math.max(1, Math.round(w / 4.3)), s = w / n, cs = Math.cos(ry), sn = Math.sin(ry);
  for (let i = 0; i < n;) {
    const tower = n - i > 4 && i > 0 && rnd() < 0.09, k = tower ? 3 : 1, W = s * k, o = -w / 2 + s * i + W / 2, X = x + o * cs, Z = z - o * sn, floors = tower ? 8 + Math.floor(rnd() * 5) : 3 + Math.floor(rnd() * 3), top = floors * F + 0.4, c = tower ? pick(['#ffffff', '#dfeef4', '#f4e6c8']) : pick(PAINT), glass = rnd() < 0.7; i += k;
    f.at(X, Z, ry); b.at(X, 0, Z, ry); const D = Math.min(depth, tower ? 12 : 8);
    for (let q = 0; q < k; q++) for (let y = 0; y < floors; y++) f.wall(y ? (tower ? (glass ? 12 + Math.floor(rnd() * 2) : 15) : Math.floor(rnd() * 8)) : 8 + Math.floor(rnd() * 4), -W / 2 + q * s, 0, -W / 2 + (q + 1) * s, 0, y * F, y === floors - 1 ? F + 0.4 : F, y || tower ? c : '#ffffff');
    const side = tower && glass ? 12 : 14; if (side === 12) for (let y = 0; y < floors; y += 2) { f.wall(12, W / 2, 0, W / 2, -D, y * F, F * 2, c); f.wall(12, -W / 2, -D, -W / 2, 0, y * F, F * 2, c); } else { f.wall(14, W / 2, 0, W / 2, -D, 0, top, c); f.wall(14, -W / 2, -D, -W / 2, 0, 0, top, c); } f.wall(14, W / 2, -D, -W / 2, -D, 0, top, c);
    b.quad(V(-W / 2, top - 0.1, 0.08), V(W / 2, top - 0.1, 0.08), V(W / 2, top + 0.45, 0.08), V(-W / 2, top + 0.45, 0.08), '#f7f3e8'); if (tower) { b.box(0, 3.1, 0.7, W, 0.18, 1.5, '#f7f3e8'); continue; }
    if (rnd() < 0.5) { const a = pick(AWN); b.quad(V(-W / 2 + 0.2, 3.05, 0.03), V(-W / 2 + 0.2, 2.6, 1.1), V(W / 2 - 0.2, 2.6, 1.1), V(W / 2 - 0.2, 3.05, 0.03), a); } else shops.push([X, Z, ry]);
    if (rnd() < 0.55) for (let y = 1; y < Math.min(floors, 3); y++) { const l = -W / 2 + 0.15, e = W / 2 - 0.15, Y = y * F, c = pick(['#9aa5a8', '#8aa89c', '#c9bda6']); b.quad(V(l, Y, 0), V(e, Y, 0), V(e, Y, 0.76), V(l, Y, 0.76), '#d9d0bd').quad(V(l, Y, 0.76), V(e, Y, 0.76), V(e, Y + 0.8, 0.76), V(l, Y + 0.8, 0.76), c).quad(V(l, Y, 0), V(l, Y, 0.76), V(l, Y + 0.8, 0.76), V(l, Y + 0.8, 0), c).quad(V(e, Y, 0.76), V(e, Y, 0), V(e, Y + 0.8, 0), V(e, Y + 0.8, 0.76), c); } // four sheets, not boxes: there are a thousand of them
  }
  b.origin();
}
/** Tree with a round crown, cheap enough for four hundred of them. */
function tree(b: Batch, x: number, z: number, h = rr(4.6, 6.2)) { b.cyl(x, 0, z, 0.2, 0.13, h, 5, '#8a7c68').ball(x, h + 0.7, z, 1.9, 1.35, 1.9, '#5c9440', { det: 1, jit: 0.04, ry: h }).ball(x + 0.7, h + 1.7, z - 0.5, 1.25, 1, 1.25, '#78ad50', { det: 0, jit: 0.04, ry: x }); post(x, z, 0.24); }
/** A block of houses with fronts on all four sides. */
function houses(b: Batch, f: Fronts, [x0, z0, x1, z1]: R4) {
  const w = x1 - x0, d = z1 - z0, x = (x0 + x1) / 2, z = (z0 + z1) / 2; blocks.push([x0, z0, x1, z1]); boxes.push({ x0, x1, z0, z1, h: 14 });
  row(b, f, x, z1, w, 0, d / 2); row(b, f, x, z0, w, Math.PI, d / 2); row(b, f, x1, z, d, H, w / 2); row(b, f, x0, z, d, -H, w / 2);
}
/** Blocks longer than 40 m get an alley through the middle: shortcuts, and somewhere to hide. */
function split([x0, z0, x1, z1]: R4): R4[] {
  const g = 2.2, x = (x0 + x1) / 2, z = (z0 + z1) / 2; if (x1 - x0 > 40) return [...split([x0, z0, x - g, z1]), ...split([x + g, z0, x1, z1])]; if (z1 - z0 > 40) return [...split([x0, z0, x1, z - g]), ...split([x0, z + g, x1, z1])]; return [[x0, z0, x1, z1]];
}

export function buildQuanMot(scene: THREE.Scene) {
  const mats = fresh({ x0: EDGE.x0 + 0.3, x1: EDGE.x1 - 0.3, z0: EDGE.z0 + 0.3, z1: EDGE.z1 }, [{ x: FOUNTAIN.x, z: FOUNTAIN.z, r: 4.3 }, { x: -146, z: 31, r: 1.6 }, { x: 34, z: -146, r: 1.6 }, { x: -60, z: -170, r: 1.6 }, { x: 40, z: 236.5, r: 1.6 }], { x: -5.5, z: 20 });
  const b = new Batch(64, 4), glow = new Batch(64, 4), f = new Fronts();

  // Ground: asphalt everywhere, paving on top of it
  b.floor(-200, -230, 130, 247, -0.03, '#666b70'); const pad = (r: R4, c = '#d8c6ab') => { pads.push(r); b.floor(...r, 0.015, c, 'brick'); b.box((r[0] + r[2]) / 2, -0.02, r[3], r[2] - r[0], 0.05, 0.16, '#efeadd').box((r[0] + r[2]) / 2, -0.02, r[1], r[2] - r[0], 0.05, 0.16, '#efeadd'); };
  const cell = (i: number, j: number, i1 = i): R4 => [DOWN[i].c + DOWN[i].h, ACROSS[j].c + ACROSS[j].h, DOWN[i1 + 1].c - DOWN[i1 + 1].h, ACROSS[j + 1].c - ACROSS[j + 1].h], inner = ([a, c, d, e]: R4): R4 => [a + WALK, c + WALK, d - WALK, e - WALK];
  const special = new Set(['2,0', '3,0', '4,0', '5,0', '3,1', '4,1', '3,2', '4,2', '0,3', '5,3', '3,5']);
  for (let j = 0; j < 7; j++) for (let i = 0; i < 6; i++) if (!special.has(`${i},${j}`)) { const c = cell(i, j); pad(c); for (const q of split(inner(c))) houses(b, f, q); }
  { const c = cell(3, 1, 4); pad(c); for (const q of split(inner(c))) houses(b, f, q); }
  // Closed off by houses on three sides, by the river on the fourth
  const rim = (x: number, z: number, w: number, ry: number) => row(b, f, x, z, w, ry, 6); rim(-36.5, EDGE.z0, 313, 0); rim(EDGE.x0, 12, 468, H); rim(EDGE.x1, 12, 468, -H);
  pad([EDGE.x0, EDGE.z0, EDGE.x1, -219]); pad([EDGE.x0, -219, -190, 247]); pad([117, -219, EDGE.x1, 247]); boxes.push({ x0: -210, x1: 140, z0: -240, z1: EDGE.z0, h: 14 }, { x0: -210, x1: EDGE.x0, z0: -240, z1: 260, h: 14 }, { x0: EDGE.x1, x1: 140, z0: -240, z1: 260, h: 14 });

  // Lines on the road, and a zebra at every corner
  const long = (s: Street, v: boolean) => { if (s.h > 10) return; const other = v ? ACROSS : DOWN; for (let q = s.from; q < s.to; q += 7) if (!other.some((o) => Math.abs(q + 1.5 - o.c) < o.h + 5 && s.c >= o.from - 1 && s.c <= o.to + 1)) { if (v) b.floor(s.c - 0.08, q, s.c + 0.08, q + 3, 0, '#f2e9c8'); else b.floor(q, s.c - 0.08, q + 3, s.c + 0.08, 0, '#f2e9c8'); } };
  DOWN.forEach((s) => long(s, true)); ACROSS.forEach((s) => long(s, false));
  for (const d of DOWN) for (const a of ACROSS) { if (a.c < d.from - 1 || Math.abs(d.c) > 180 || a.c < -200) continue;
    for (const s of [-1, 1]) for (let q = -a.h + 0.6; q < a.h - 0.5; q += 1.3) { const x = d.c + s * (d.h + 1.6); b.floor(x - 1.3, a.c + q, x + 1.3, a.c + q + 0.6, 0.002, '#f0ede4'); } }

  // Nguyễn Huệ: the walking street down the middle, fountain, flower beds, benches
  for (const [z0, z1] of [[-20.5, 35], [49, 104], [112, 166], [174, 218]]) { pad([-8, z0, 8, z1], '#e6dcc8'); for (const s of [-1, 1]) for (let z = z0 + 5; z < z1 - 3; z += 11) { tree(b, s * 6.6, z, 4.4); bench(b, s * 4.6, z + 5.5, s * -H); } for (let z = z0 + 6; z < z1 - 4; z += 16) if (z > 12 && Math.abs(z - FOUNTAIN.z) > 9) { b.box(0, 0, z, 2.6, 0.36, 4.4, '#cfc4b0').box(0, 0.36, z, 2.3, 0.06, 4.1, '#5b8f39'); block(0, z, 2.6, 4.4, 0.42); for (let i = 0; i < 9; i++) b.ball(rr(-1, 1), 0.48, z + rr(-1.8, 1.8), 0.26, 0.2, 0.26, ['#e0487f', '#f2c23c', '#d5402b', '#fff6e0'][i % 4], { det: 0, jit: 0.05 }); } }
  b.cyl(0, 0, FOUNTAIN.z, 3.1, 3, 0.5, 20, '#cfc4b0').cyl(0, 0.44, FOUNTAIN.z, 2.7, 2.7, 0.08, 20, '#7cc3d6').cyl(0, 0, FOUNTAIN.z, 0.5, 0.32, 1.5, 8, '#e9e2d2').cyl(0, 1.5, FOUNTAIN.z, 0.4, 1.1, 0.24, 12, '#e9e2d2').cyl(0, 1.7, FOUNTAIN.z, 0.8, 0.05, 1, 8, '#d6eef4'); rounds.push({ x: 0, z: FOUNTAIN.z, r: 3.05, h: 0.5 }, { x: 0, z: FOUNTAIN.z, r: 0.6 });

  // The town hall and its garden
  { const c = cell(3, 2, 4); pad(c); cityHall(b, glow, 0, -37, 0); block(0, -44, 37, 14, 9); boxes.push({ x0: -18.5, x1: 18.5, z0: -51, z1: -37, h: 14 }); houses(b, f, [-34, -70.5, 40.5, -56]); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) shade(b, s * (24 + i * 3.6) + 1.5, -38 - (i % 2) * 5, 4.8); }
  // Công xã Paris: the cathedral at the head of Đồng Khởi, the Post Office beside it, trees all around
  { const c = cell(3, 0, 5); pad(c, '#e0cfb2'); ducBa(b, glow, 48, -158, 0); boxes.push({ x0: 41, x1: 55, z0: -180, z1: -157.4, h: 14 }); buuDien(b, glow, 88, -166, -H); boxes.push({ x0: 87.4, x1: 99, z0: -179, z1: -153, h: 14 }); houses(b, f, [84, -206, 104, -184]); houses(b, f, [84, -149, 104, -137.5]); houses(b, f, [-34, -206, -10, -137.5]);
    b.cyl(48, 0, -144, 2.2, 2.1, 0.36, 18, '#cfc4b0').cyl(48, 0.3, -144, 1.9, 1.9, 0.1, 18, '#5b8f39'); rounds.push({ x: 48, z: -144, r: 2.15, h: 0.4 }); for (let i = 0; i < 14; i++) b.ball(48 + Math.cos(i * 2.4) * 1.4, 0.5, -144 + Math.sin(i * 2.4) * 1.4, 0.26, 0.2, 0.26, i % 2 ? '#e0487f' : '#f2c23c', { det: 0 });
    for (const [x, z] of [[0, -200], [10, -196], [22, -201], [34, -196], [2, -178], [16, -182], [28, -176], [4, -160], [18, -163], [30, -157], [2, -143], [20, -145], [66, -198], [74, -190], [70, -142], [64, -176]]) shade(b, x, z, rr(5.4, 7)); for (const [x, z, a] of [[10, -188, 0], [24, -168, H], [12, -152, 0], [66, -152, -H], [30, -186, 0]]) bench(b, x, z, a); }
  // Công viên 30 Tháng 4
  { const c = cell(2, 0); pad(c); b.floor(...PARK, 0.03, '#9dbb62'); b.floor(-63.4, -206, -60.6, -137.5, 0.045, '#e0cfb2', 'brick'); b.floor(-74, -173, -50, -170.4, 0.045, '#e0cfb2', 'brick'); for (const x of [-71, -66.5, -57.5, -53]) for (let z = -202; z < -139; z += 9.5) if (Math.abs(z + 171) > 3) shade(b, x + rr(-0.6, 0.6), z + rr(-1, 1), rr(5.6, 7.4)); for (const z of [-195, -180, -160, -146]) { bench(b, -64.6, z, H); bench(b, -59.4, z + 3, -H); } }
  // Bến Thành market and the square in front of it
  { const c = cell(0, 3); pad(c, '#e0cfb2'); benThanh(b, glow, MARKET.x, 22, 0); b.box(MARKET.x, 0, -3, 33, 4.2, 34, '#f3dfae', { tex: 'stone' }).gable(MARKET.x, 4.2, -3, 33, 34, 5, '#b5523a', '#f3dfae'); boxes.push({ x0: MARKET.x - 16.6, x1: MARKET.x + 16.6, z0: -20.5, z1: 22.8, h: 14 });
    for (const [x, z, k] of [[-176, 27, '#d5402b'], [-171, 27.6, '#2f7fb0'], [-145.6, 27, '#3f9a5a'], [-140.6, 27.4, '#f2b92c'], [-179, 8, '#d5402b'], [-179, -4, '#2f7fb0'], [-136.6, 10, '#f2b92c'], [-136.6, -2, '#3f9a5a']] as const) { umbrella(b, x, z, k, 1.9); crate(b, x - 0.6, z - 1.2, '#8a5a34', k); crate(b, x + 0.7, z - 1.2, '#2f7fb0', '#79ad4a'); } cyclo(b, -164.5, 31.6, H, '#a5231c'); cyclo(b, -168.5, 31.6, H, '#2f6fae'); for (const x of [-184 + 6, -133]) shade(b, x, 20, 5.8); }
  // Lam Sơn square and the Opera House
  { const c = cell(5, 3); pad(c, '#e0cfb2'); opera(b, glow, 68, 6, -H); boxes.push({ x0: 67, x1: 89, z0: -2.8, z1: 14.8, h: 14 }); houses(b, f, [57.5, -20.5, 104, -7.4]); houses(b, f, [57.5, 19.4, 104, 32]); houses(b, f, [93.6, -3, 104, 15]); for (const [x, z] of [[58, -4], [58, 16]]) shade(b, x, z, 5); }
  // Bitexco
  { const c = cell(3, 5); pad(c, '#d9dbd6'); bitexco(b, glow, -26, 139); rounds.push({ x: -26, z: 139, r: 6 }); b.cyl(-26, 0, 139, 6.4, 6.4, 0.3, 20, '#c9d2d6'); houses(b, f, [-34, 115, -18, 126]); houses(b, f, [-34, 152, -18, 163]); }

  // Trees along every kerb, between the houses and the road
  const open = (x: number, z: number) => (Math.abs(x) < 15 && Math.abs(z + 33) < 2) || (Math.abs(x - 48) < 10 && z > -140 && z < -130) || (Math.abs(x - MARKET.x) < 13 && z > 28 && z < 40) || (x < 56 && x > 50 && Math.abs(z - 6) < 9); // nothing in front of the landmarks
  const W = 2.35, kerb = (x: number, z: number) => { if (!open(x, z)) tree(b, x, z); }; for (const [x0, z0, x1, z1] of pads) if (z1 - z0 > 20 && x1 - x0 > 17) { const n = Math.floor((x1 - x0 - 10) / 17), m = Math.floor((z1 - z0 - 10) / 17); for (let i = 0; i <= n; i++) for (const z of [z0 + WALK - W, z1 - WALK + W]) kerb(x0 + 7 + i * 17, z); for (let i = 0; i <= m; i++) for (const x of [x0 + WALK - W, x1 - WALK + W]) kerb(x, z0 + 9 + i * 17); }

  // The river bank: promenade, railing, pier, boats, and the new city on the other side
  pad([-190, 230, 117, 247], '#e6dcc8'); for (let x = -186; x < 115; x += 9) if (Math.abs(x - PIER.x) > 6) { b.bar([x, 0, 246.8], [x, 1.05, 246.8], 0.05, '#dfe5e6', 5); if (x < 106) b.bar([x, 1, 246.8], [x + 9, 1, 246.8], 0.035, '#dfe5e6', 4).bar([x, 0.5, 246.8], [x + 9, 0.5, 246.8], 0.025, '#dfe5e6', 4); }
  for (let x = -182; x < 112; x += 15) if (Math.abs(x) > 8 && Math.abs(x - PIER.x) > 6) { tree(b, x, 233.4); bench(b, x + 7, 243.6, 0); }
  b.box(PIER.x, 0, 243.6, 9, 0.12, 4.6, '#a5805a').box(PIER.x, 2.9, 243.6, 9.6, 0.16, 5, '#2f7fb0'); for (const x of [-4.2, 4.2]) for (const z of [241.6, 245.6]) { b.bar([PIER.x + x, 0, z], [PIER.x + x, 2.9, z], 0.07, '#f4f7f7'); post(PIER.x + x, z, 0.1); }
  const far = new Batch(), lights = new Batch(); far.floor(-420, 247, 420, 330, -1.3, '#6f9a94'); far.floor(-420, 330, 420, 520, -0.6, '#8fae6a'); far.box(0, -1.3, 247.2, 320, 1.3, 0.5, '#a39c8f');
  for (const [x, z, a, h, s] of [[-60, 253, H, '#2f6fae', '#d5402b'], [-120, 256, -H, '#3f7d63', '#f2c23c'], [84, 255, H, '#a5231c', '#2f7fb0']] as const) { far.at(x, -1.2, z, a); boat(far, h, s, 8); } far.at(PIER.x, -1.2, 251, H).box(0, 0, 0, 3.4, 1.1, 13, '#f2c23c').box(0, 1.1, -0.6, 3, 1.5, 10, '#dfeef4').box(0, 1.5, -0.6, 3.06, 0.7, 9.4, '#35505c').box(0, 2.6, -0.6, 3.4, 0.16, 11, '#f7f3e8').origin();
  for (let i = 0; i < 26; i++) { const x = -260 + i * 20, h = rr(9, 34); far.box(x, -0.6, rr(345, 375), rr(9, 15), h, 10, pick(['#b3c5d1', '#c3cfd6', '#a5b9c7'])); for (let y = 4; y < h - 3; y += 5) lights.box(x, y, 339, 7, 0.6, 0.3, '#ffdf9a'); } landmark81(far, lights, 92, 340);
  const away = new THREE.Mesh(far.single(), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false })), awayLit = new THREE.Mesh(lights.single(), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })); scene.add(away, awayLit);

  // Parked things and pavement business
  for (const [x, z, a, c] of [[-89.4, -100, 0, '#f2efe6'], [-37.4, 76, 0, '#a5231c'], [-128, 78, 0, '#2f6fae'], [52, 86, 0, '#c9ced4'], [106, -52, 0, '#1d1d22'], [106, 140, 0, '#f2efe6'], [-77.8, 194, 0, '#3f7d63'], [80, -209.9, H, '#a5231c'], [-150, -125.8, H, '#c9ced4'], [-100, 36, H, '#f2b92c'], [84, 47.8, H, '#2f7fb0']] as const) car(b, x, z, a, c); bus(b, -140, 47.6, H); bus(b, 70, 219.4, H);
  for (const [x, z, a, c, r, d] of [[60.6, -150, -H, '#f2c23c', '#d5402b', '#dc9440'], [5.6, -4, 0, '#3f7d63', '#2f7fb0', '#e8a62c'], [-5.6, 124, 0, '#d9dee1', '#d5402b', '#f0d9a8'], [-20, 236, Math.PI, '#8a5a34', '#5a3420', '#4a2a1c'], [-155, 33, Math.PI, '#f2c23c', '#3f9a5a', '#dc9440']] as const) cart(b, x, z, a, c, r, d);
  for (const [x, z, c] of [[62.6, -146, '#d5402b'], [3.4, 0.4, '#2f7fb0'], [-3.6, 127.6, '#d5402b'], [-24, 238.6, '#2f7fb0'], [-16.6, 239, '#d5402b'], [-150, 34, '#d5402b']] as const) table(b, x, z, c);
  for (const [x, z] of [[-94.6, 60], [55.6, 134], [-34.4, 184], [104.4, 72], [-134, -40], [60, -118]]) { for (let i = 0; i < 4; i++) bike(b, x + (i - 1.5) * 0.95, z, 0.2, ['#1d1d22', '#a5231c', '#2f6fae', '#e9e4d8'][i]); block(x, z, 4, 1.7, 0.76); }
  for (const [x, z, c] of [[-146, 31, '#d5402b'], [34, -146, '#2f7fb0'], [-60, -170, '#3f9a5a'], [40, 236.5, '#2f7fb0']] as const) { b.cyl(x, 0, z, 0.36, 0.45, 0.26, 12, c).cyl(x, 0.2, z, 0.41, 0.41, 0.02, 12, '#8fd0de'); }
  for (const s of SIGHTS) b.cyl(s.x, 0.02, s.z, 1.3, 1.3, 0.03, 26, '#f2c23c').cyl(s.x, 0.02, s.z, 1.02, 1.02, 0.036, 26, '#fff3d6');

  // Written signs. Lamp posts carry the street names and are what the dogs fight over.
  const A = ads.quanmot.length, streets = [...DOWN.map((s) => s.name), ...ACROSS.map((s) => s.name), 'HUỲNH THÚC KHÁNG', 'HẢI TRIỀU'], T0 = A + streets.length, shopNames = [['CÀ PHÊ SỮA ĐÁ', '#5a3420', '#fff3c4'], ['PHỞ BÒ', '#c8321f', '#fff3c4'], ['BÁNH MÌ', '#f2b92c', '#8f2416'], ['TIỆM VẢI', '#8a4fc0', '#ffffff'], ['ÁO DÀI', '#e0487f', '#ffffff'], ['HOA TƯƠI', '#2f7d4f', '#fff6d8'], ['SÁCH CŨ', '#4a2a1c', '#f5d57a'], ['TRÀ SỮA', '#f6f0e2', '#c9785a'], ['HỚT TÓC', '#f6f0e2', '#1f5f8b'], ['KHÁCH SẠN', '#1f4f9b', '#ffffff']];
  const sign = signSheet(ads.quanmot, [...streets.map((s) => [s, '#1f4f9b', '#ffffff']), ...shopNames, ['CHỢ BẾN THÀNH', '#f3dfae', '#b3321f'], ['BƯU ĐIỆN', '#f0c050', '#5a3420'], ['NHÀ HÁT', '#ecc9a8', '#7a3b28'], ['BẾN BẠCH ĐẰNG', '#2f7fb0', '#ffffff']], 0.5), L0 = T0 + shopNames.length;
  const board = (i: number, x: number, y: number, z: number, w: number, ry: number) => { sign.add(i, x + Math.sin(ry) * 0.05, y, z + Math.cos(ry) * 0.05, w, w / 4, ry); b.at(x, 0, z, ry).box(0, y - w / 8 - 0.04, 0, w + 0.1, w / 4 + 0.08, 0.06, '#3a3432').origin(); };
  const lamp = (x: number, z: number, i: number, ry: number) => { b.cyl(x, 0, z, 0.12, 0.07, 5.4, 6, '#5f6b66').cyl(x, 0, z, 0.24, 0.16, 0.5, 8, '#4a5450').ball(x, 5.5, z, 0.3, 0.3, 0.3, '#fff6dc', { det: 0 }); glow.ball(x, 5.5, z, 0.36, 0.36, 0.36, '#ffe2a0', { det: 0 }); post(x, z, 0.16); for (const r of [ry, ry + Math.PI]) sign.add(i, x + Math.sin(r) * 0.1, 2.75, z + Math.cos(r) * 0.1, 1.9, 0.48, r); const s = streets[i - A]; mark(x, z, 1.3, `cột đèn ${s.toLowerCase().replace(/(^| )\p{L}/gu, (q) => q.toUpperCase())}`, 25); };
  DOWN.forEach((s, i) => ACROSS.slice(0, 7).forEach((a, j) => { const n = ACROSS[j + 1], z = (a.c + n.c) / 2 + 3; if (z > s.from && (i + j) % 2 === 0) lamp(s.c + (s.h > 10 ? 7.6 : s.h + 0.55), z, A + i, H); }));
  ACROSS.forEach((s, j) => DOWN.slice(0, 6).forEach((d, i) => { const x = (d.c + DOWN[i + 1].c) / 2 + (i === 3 && j < 3 ? 6 : 2.5); if ((i + j) % 2 && !(j === 0 && i > 3)) lamp(x, j === 7 ? 230.6 : s.c + s.h + 0.55, x < 0 && j === 5 ? A + 15 : x < 0 && j === 6 ? A + 16 : A + 7 + j, 0); }));
  mark(FOUNTAIN.x, FOUNTAIN.z, 3.5, 'đài phun nước', 80, 'Nước này giờ có thêm vị'); mark(48, -144, 2.6, 'bồn hoa Đức Bà', 70, 'Tưới hoa giùm thôi'); mark(-164.5, 31.6, 1.5, 'xích lô trước chợ', 70, 'Khách sộp đây'); mark(PIER.x - 4.2, 241.6, 1.3, 'bến tàu', 80, 'Từ đây ra biển là đất anh'); mark(60.6, -150, 1.5, 'xe bánh tráng', 50); mark(-26, 139, 6.6, 'chân tháp Bitexco', 100, 'Cao mấy cũng tè tới chân'); mark(-18, 233, 1, 'cây bờ sông', 30);
  board(L0, MARKET.x, 5.36, 23.02, 6.2, 0); board(L0 + 1, 87.12, 5.5, -166, 4.6, -H); board(L0 + 2, 67.2, 8.1, 6, 3.4, -H); board(L0 + 3, PIER.x, 3.5, 241, 5, Math.PI);
  // Ads hang where people look: both ends of the walking street, over the market square, on the river bank
  for (const [i, x, z, ry] of [[0, 0, 33.4, 0], [1, 0, 50.6, Math.PI], [2, -158, 37.4, Math.PI], [3, -9, 232, Math.PI]] as const) { for (const q of [-2.9, 2.9]) { b.bar([x + q, 0, z], [x + q, 4.4, z], 0.07, '#6a7075'); post(x + q, z, 0.1); } board(i, x, 4.1, z, 6, ry); if (i < 2) board(i, x, 4.1, z + (ry ? 0.1 : -0.1), 6, ry + Math.PI); }
  shops.forEach(([x, z, ry], i) => { if (i % 3 === 0) board(T0 + ((i / 3) % shopNames.length), x + Math.sin(ry) * 0.1, 2.95, z + Math.cos(ry) * 0.1, 3, ry); });

  const day = sheet(false), night = sheet(true), wall = new THREE.MeshLambertMaterial({ map: day, vertexColors: true, emissive: '#ffffff', emissiveMap: night, emissiveIntensity: 0, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide }); cutaway.add(wall);
  const town = [...b.meshes(mats), ...f.meshes(wall)], lit = new THREE.MeshBasicMaterial({ vertexColors: true }); cutaway.add(lit); const lamps = glow.meshes({ plain: lit, stone: lit, tile: lit, brick: lit }); for (const m of lamps) m.castShadow = m.receiveShadow = false;
  for (const m of [...town, ...lamps]) { m.geometry.computeBoundingSphere(); scene.add(m); } scene.add(sign.mesh());
  return { mats, town, lamps, away: awayLit, wall };
}
