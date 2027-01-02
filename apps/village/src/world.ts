import * as THREE from 'three';
import ads from './ads.json';
import { Batch, makeMaterials, rnd, rr } from './build';

/**
 * Xóm quê Bắc Bộ, modelled after Đường Lâm: laterite walls, a house-shaped village gate, banyan + pond,
 * communal house, well, brick lanes, soy-sauce jars. x = east, z = south, metres.
 */
export interface Box { x0: number; z0: number; x1: number; z1: number; h: number; /** Something parked: Mực can crawl under it, nobody else can. */ low?: boolean; /** Ground it stands on, where the land is not flat (h is always counted from zero). */ y0?: number }
export interface Round { x: number; z: number; r: number; h?: number }
export interface Mark { x: number; z: number; r: number; name: string; pts: number; mine: boolean; say?: string }
export const boxes: Box[] = [];
/** Roof overhangs: the camera must stay out, characters may walk under. */
export const eaves: Box[] = [];
export const yards: { x0: number; z0: number; x1: number; z1: number }[] = [];
export const rounds: Round[] = [];
export const marks: Mark[] = [];
export const pond = { x: -17, z: 41, r: 7.5 };
/** Where to drink. */
export const WATER = [{ x: pond.x, z: pond.z, r: pond.r + 1.1 }, { x: 10.6, z: -10.6, r: 1.3 }];
export const HAY = { x: -20.5, z: 25 };
export const BOWL = { x: -9, z: 16.2 };
export const BED = { x: -13.5, z: 16.4 };
export const FEAST = { x: -13, z: -9 };
/** Rice drying in Mực's yard, and the haystack in bà Lụa's yard that nobody talks about. */
export const RICE = { x: -9.4, z: 21, w: 4.6, d: 3.4 };
export const NEST = { x: 17.5, z: 23.4 };
/** Chase view: whatever stands between the camera and Mực is cut open, so the camera never has to move. */
export const cutaway = {
  uCam: { value: new THREE.Vector3() }, uDog: { value: new THREE.Vector3() }, /** 1 while the camera is inside a building: everything in front of Mực opens up. */ uIn: { value: 0 }, mats: [] as THREE.Material[],
  add(m: THREE.Material) {
    this.mats.push(m); m.defines = m.defines ?? {};
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uCam = this.uCam; sh.uniforms.uDog = this.uDog; sh.uniforms.uIn = this.uIn;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n#ifdef CUTAWAY\nvarying vec3 vWP;\n#endif').replace('#include <project_vertex>', '#include <project_vertex>\n#ifdef CUTAWAY\nvec4 cw = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\ncw = instanceMatrix * cw;\n#endif\nvWP = (modelMatrix * cw).xyz;\n#endif');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n#ifdef CUTAWAY\nvarying vec3 vWP; uniform vec3 uCam; uniform vec3 uDog; uniform float uIn;\n#endif').replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        #ifdef CUTAWAY
        { vec3 ab = uDog - uCam; float t = dot(vWP - uCam, ab) / dot(ab, ab);
          float dith = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          if (t < 0.93 && vWP.y > 0.12 + uDog.y - 0.5) { float r = distance(vWP, uCam + ab * t) / max(0.02, t * 2.3 + 0.25);
            if (r < 0.8 + 0.2 * dith) discard; }
          if (uIn > dith && vWP.y > 0.12 + uDog.y - 0.5 && dot(vWP.xz - uCam.xz, ab.xz) < 0.82 * dot(ab.xz, ab.xz)) discard; }
        #endif`);
    };
  },
  set(on: boolean) { for (const m of this.mats) { if (on) m.defines!.CUTAWAY = 1; else delete m.defines!.CUTAWAY; m.needsUpdate = true; } },
};
export const LIMIT = { x0: -99, x1: 152, z0: -66, z1: 112 };
/** Xóm quê's river, east of the village: straight, N-S, `w` metres either side of `x`. The bridge at z = 4 is level ground. Off on every other map. */
export const river = { on: false, x: 80, w: 4.5 };
/** Half the width of the sun's shadow box: the bigger Xóm quê needs more than the others. */
export const SHADOW = { half: 68 };
/** The market stalls of Xóm quê: counter centre, which way the customers stand (f = +1: they stand south of it), what it sells. The vendors are placed from this table too. */
/** What each stall and workshop sells: name on the board, board colour, ink. The first seven are the market stalls in STALLS order. Boards start at row 7 of the sign sheet. */
const SHOP_BOARDS: [string, string, string][] = [
  ['CÁ ĐỒNG TƯƠI', '#2f6fae', '#f3efe2'], ['THỊT HEO', '#a8321f', '#f3efe2'], ['RAU SẠCH', '#2f7d4f', '#f7e8a0'], ['TRÁI CÂY', '#f28c2e', '#fff3c4'], ['DÉP LÀO', '#7a4aa0', '#f3efe2'], ['XÔI - GẠO', '#e0487f', '#fff3c4'], ['GÀ VỊT', '#b9402c', '#f7e8a0'],
  ['BÚN RIÊU', '#c04a78', '#fff3c4'], ['SỬA XE', '#3a3a3a', '#f2c23c'], ['VÁN GỖ', '#7d4a2e', '#f3efe2'], ['MAY ÁO', '#e58a2e', '#3b2b52'], ['NƯỚC MÍA', '#3d6fa5', '#e8f5c8'], ['THUỐC NAM', '#5c7a3a', '#f3efe2'], ['THỢ ĐIỆN', '#3c78c2', '#f2c23c'], ['CÂU ĐỐI', '#8f2416', '#f2d16a'],
];
/** Where the motorbikes ride: closed loops along the roads (centre line; they keep to the right). */
export const CIRCUITS: number[][][] = [
  [[-74, 4], [51.5, 4], [51.5, 52], [-74, 52]], // the ring road round the village
  [[0, 58.2], [76.4, 58.2], [76.4, 95], [0, 95]], // east half of the dike road
  [[0, 58.2], [-75, 58.2], [-75, 95], [0, 95]], // west half
];
export const STALLS = [
  { cx: 29.5, cz: -22, f: 1, g: 'fish', tarp: ['#2f6fae', '#f3efe2'] }, { cx: 35, cz: -22, f: 1, g: 'meat', tarp: ['#d5402b', '#f3efe2'] },
  { cx: 40.5, cz: -22, f: 1, g: 'veg', tarp: ['#2f7d4f', '#f2c23c'] }, { cx: 46, cz: -22, f: 1, g: 'fruit', tarp: ['#f28c2e', '#f2c23c'] },
  { cx: 31, cz: -4.8, f: -1, g: 'shoe', tarp: ['#7a4aa0', '#f3efe2'] }, { cx: 37, cz: -4.8, f: -1, g: 'rice', tarp: ['#e0487f', '#f3efe2'] }, { cx: 43, cz: -4.8, f: -1, g: 'fowl', tarp: ['#b9402c', '#f2c23c'] },
] as const;

const LAT = '#dd9d62', LAT2 = '#d08c55', ROOF = '#bd6844', WOOD = '#7d4a2e', DARK = '#553221', BRICK = '#d69a78', LANE = '#d2b092', LEAF = '#5f8f3a', GOLD = '#dfb24e';
export const solid = (x: number, z: number, w: number, d: number, h = 2) => boxes.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, h });
export const mark = (x: number, z: number, r: number, name: string, pts: number, say?: string) => marks.push({ x, z, r, name, pts, mine: false, say });

export const onLane = (x: number, z: number) => (Math.abs(x) < 2.4 && z > -44 && z < 106) || (Math.abs(z - 4) < 2.2 && x > -96 && x < 136);
/** Maps 3 to 6 are not flat: y is where paws stand (never lower than wading depth), floor is the real bottom of the water. */
export const land: { y: ((x: number, z: number) => number) | null; floor: (x: number, z: number) => number } = { y: null, floor: () => 0 };
export function groundY(x: number, z: number) {
  if (land.y) return land.y(x, z);
  const d = Math.hypot(x - pond.x, z - pond.z);
  if (d < pond.r) return -0.42 * Math.min(1, (pond.r - d) / 1.2);
  if (river.on && Math.abs(z - 4) > 2.3) { const e = Math.abs(x - river.x); if (e < river.w) return -0.42 * Math.min(1, (river.w - e) / 1.2); }
  return 0;
}

export function motorbike(b: Batch, body: string, rider?: { shirt: string; hat: string }) {
  for (const z of [-0.62, 0.62]) {
    b.cyl(0, 0.29 - 0.05, z, 0.29, 0.29, 0.1, 14, '#1c1c1f', { rz: Math.PI / 2 });
    b.cyl(0, 0.29 - 0.06, z, 0.17, 0.17, 0.12, 10, '#b9bec4', { rz: Math.PI / 2 });
  }
  b.box(0, 0.36, 0, 0.2, 0.26, 0.7, body).box(0, 0.62, -0.28, 0.26, 0.12, 0.72, '#26201e').box(0, 0.35, 0.36, 0.3, 0.5, 0.08, body, { rx: -0.35 });
  b.bar([0, 0.3, 0.62], [0, 1.0, 0.38], 0.04, '#c9ced4').bar([-0.32, 1.02, 0.34], [0.32, 1.02, 0.34], 0.025, '#22252b').box(0, 0.82, 0.42, 0.2, 0.18, 0.14, body).ball(0, 0.88, 0.51, 0.08, 0.08, 0.04, '#fff3c4');
  b.bar([0.16, 0.3, -0.1], [0.18, 0.4, -0.85], 0.05, '#a9adb3');
  if (rider) {
    b.ball(0, 0.98, -0.2, 0.2, 0.32, 0.17, rider.shirt).ball(0, 1.42, -0.12, 0.16, 0.17, 0.16, '#d99a6c').ball(0, 1.5, -0.14, 0.2, 0.17, 0.21, rider.hat).box(0, 1.42, 0.05, 0.24, 0.03, 0.1, rider.hat);
    for (const s of [1, -1]) {
      b.bar([s * 0.17, 1.15, -0.15], [s * 0.3, 1.02, 0.3], 0.05, rider.shirt).bar([s * 0.1, 0.74, -0.15], [s * 0.16, 0.62, 0.22], 0.08, '#2c3444').bar([s * 0.16, 0.62, 0.22], [s * 0.15, 0.32, 0.12], 0.06, '#2c3444');
      b.ball(s * 0.055, 1.44, 0.03, 0.026, 0.032, 0.02, '#ffffff').ball(s * 0.055, 1.44, 0.047, 0.013, 0.017, 0.01, '#111111');
    }
  }
  return b;
}

function wall(b: Batch, x0: number, z0: number, x1: number, z1: number, h = 1.9) {
  const w = Math.max(0.42, x1 - x0), d = Math.max(0.42, z1 - z0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, long = w > d;
  // Pieces short enough to stay in their own chunk, with slightly uneven tops like old walls.
  const n = Math.max(1, Math.round((long ? w : d) / 7)), s = (long ? w : d) / n;
  for (let i = 0; i < n; i++) {
    const o = -((n - 1) / 2) * s + i * s, H = h + rr(-0.08, 0.1);
    b.box(cx + (long ? o : 0), 0, cz + (long ? 0 : o), long ? s : 0.42, H, long ? 0.42 : s, i % 2 ? LAT : LAT2, { tex: 'stone', jit: 0.02 });
    b.box(cx + (long ? o : 0), H, cz + (long ? 0 : o), long ? s : 0.58, 0.12, long ? 0.58 : s, '#a85f3f', { tex: 'tile' });
  }
  solid(cx, cz, long ? w : 0.42, long ? 0.42 : d, h + 0.12);
}

function house(b: Batch, cx: number, cz: number, w: number, d: number, front: 1 | -1) {
  const H = 2.35;
  b.box(cx, 0, cz, w + 0.8, 0.16, d + 0.9, '#a98a70', { tex: 'brick' });
  const back = cz - front * (d / 2 - 0.15), face = cz + front * (d / 2 - 1.3);
  b.box(cx, 0.1, back, w, H, 0.3, LAT, { tex: 'stone' });
  for (const s of [-1, 1]) b.box(cx + s * (w / 2 - 0.15), 0.1, cz, 0.3, H, d, LAT2, { tex: 'stone' });
  b.box(cx, 0.1, face, w - 0.3, H, 0.12, WOOD);
  const bays = Math.max(3, Math.round(w / 2.6)), bw = (w - 0.4) / bays;
  for (let i = 0; i < bays; i++) {
    const x = cx - (w - 0.4) / 2 + bw * (i + 0.5);
    for (let k = -1; k <= 1; k++) b.box(x + k * bw * 0.27, 0.2, face + front * 0.08, bw * 0.24, 1.75, 0.06, k ? '#7c4a2f' : '#8a5535');
    b.box(x, 2.0, face + front * 0.08, bw * 0.8, 0.22, 0.05, GOLD);
  }
  for (let i = 0; i <= bays; i++) b.cyl(cx - (w - 0.4) / 2 + bw * i, 0.16, cz + front * (d / 2 - 0.15), 0.12, 0.1, H - 0.1, 7, DARK);
  b.gable(cx, H + 0.05, cz, w, d, d * 0.42, ROOF, LAT);
  solid(cx, cz - front * 0.65, w, d - 1.3, 5);
  eaves.push({ x0: cx - w / 2 - 0.6, x1: cx + w / 2 + 0.6, z0: cz - d / 2 - 0.8, z1: cz + d / 2 + 0.8, h: 5 });
}

export const jar = (b: Batch, x: number, z: number, s = 1) => {
  b.cyl(x, 0, z, 0.24 * s, 0.4 * s, 0.4 * s, 9, '#7a4a33').cyl(x, 0.4 * s, z, 0.4 * s, 0.26 * s, 0.32 * s, 9, '#8b5539').cyl(x, 0.72 * s, z, 0.34 * s, 0.05, 0.22 * s, 9, '#5c4335');
  rounds.push({ x, z, r: 0.4 * s, h: 0.8 * s });
};
export const palm = (b: Batch, x: number, z: number, h = 7) => {
  b.cyl(x, 0, z, 0.15, 0.1, h, 6, '#a79c84').cyl(x, h, z, 0.12, 0.1, 0.7, 6, '#7da04a');
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 6.283 + h, c = Math.cos(a), s = Math.sin(a), up = 0.7 + (i % 2) * 0.35;
    const P = (r: number, y: number, o: number) => new THREE.Vector3(x + c * r - s * o, h + 0.6 + y, z + s * r + c * o);
    b.quad(P(0, 0, 0.05), P(1.0, up, 0.32), P(1.0, up, -0.32), P(0, 0, -0.05), LEAF, { jit: 0.04 }).quad(P(1.0, up, 0.32), P(2.1, up - 0.75, 0.05), P(2.1, up - 0.75, -0.05), P(1.0, up, -0.32), '#6ea044', { jit: 0.04 });
  }
  rounds.push({ x, z, r: 0.2 });
};
export const banana = (b: Batch, x: number, z: number) => {
  for (let k = 0; k < 3; k++) {
    const X = x + rr(-0.7, 0.7), Z = z + rr(-0.7, 0.7), h = rr(1.4, 2.2);
    b.cyl(X, 0, Z, 0.14, 0.09, h, 6, '#8fa35a');
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05 + k, c = Math.cos(a), s = Math.sin(a), P = (r: number, y: number, o: number) => new THREE.Vector3(X + c * r - s * o, h + y, Z + s * r + c * o);
      b.quad(P(0.05, 0, 0.04), P(0.8, 0.8, 0.27), P(0.8, 0.8, -0.27), P(0.05, 0, -0.04), '#78ad3f', { jit: 0.05 }).quad(P(0.8, 0.8, 0.27), P(1.7, 0.25, 0.08), P(1.7, 0.25, -0.08), P(0.8, 0.8, -0.27), '#8bbd4b', { jit: 0.05 });
    }
  }
  rounds.push({ x, z, r: 0.5 });
};
export const hay = (b: Batch, x: number, z: number) => {
  b.cyl(x, 0, z, 1.5, 1.65, 1.2, 12, '#d9b04a').cyl(x, 1.2, z, 1.65, 0.12, 1.9, 12, '#e6c25c').cyl(x, 3, z, 0.05, 0.05, 0.7, 5, '#8c6a3a');
  for (let i = 0; i < 12; i++) { const a = rnd() * 6.28, r = rr(1.6, 2.3); b.box(x + Math.cos(a) * r, 0, z + Math.sin(a) * r, 0.6, 0.05, 0.06, '#e6c25c', { ry: rnd() * 3 }); }
  rounds.push({ x, z, r: 1.6 });
};
export const bamboo = (b: Batch, x: number, z: number) => {
  for (let i = 0; i < 4; i++) { // four stalks and a leaf crown each: the hedges are a third of all the triangles
    const X = x + rr(-1.3, 1.3), Z = z + rr(-1.1, 1.1), h = rr(5, 8), lx = rr(-1.1, 1.1), lz = rr(-0.9, 0.9);
    b.bar([X, 0, Z], [X + lx * 0.4, h * 0.6, Z + lz * 0.4], 0.07, '#86a04a', 4).bar([X + lx * 0.4, h * 0.6, Z + lz * 0.4], [X + lx * 1.6, h, Z + lz * 1.6], 0.055, '#9ab35a', 4, 0.02);
    b.ball(X + lx * 1.3, h * 0.92, Z + lz * 1.3, rr(1.1, 1.7), rr(0.7, 1.1), rr(1.1, 1.6), i % 2 ? '#6c973c' : '#7fab48', { det: 0, ry: rnd() * 3, jit: 0.03 });
    if (i < 2) b.ball(X + lx * 0.5, h * 0.62, Z + lz * 0.5, rr(0.9, 1.3), 0.6, rr(0.9, 1.3), '#5d8736', { det: 0, ry: rnd() * 3, jit: 0.03 });
  }
};
export const pole = (b: Batch, x: number, z: number) => {
  b.box(x, 0, z, 0.26, 6.6, 0.26, '#a9a49a').box(x, 5.9, z, 1.2, 0.12, 0.12, '#6b665e').box(x + 0.2, 4.4, z, 0.36, 0.5, 0.26, '#7f8b8c');
  rounds.push({ x, z, r: 0.22 });
  mark(x, z, 1.5, 'cột điện', 20);
};
export const wire = (b: Batch, a: number[], c: number[]) => {
  for (const [o, sag] of [[-0.5, 0.7], [0, 1.05], [0.5, 0.8]]) {
    let p = [a[0] + o, 6, a[1]];
    for (let i = 1; i <= 5; i++) { const t = i / 5, q = [a[0] + (c[0] - a[0]) * t + o, 6 - sag * 4 * t * (1 - t), a[1] + (c[1] - a[1]) * t]; b.bar(p, q, 0.018, '#2a2523', 3); p = q; }
  }
};

export const tree = (b: Batch, x: number, z: number, h = 2.6, fruit = '') => {
  b.cyl(x, 0, z, 0.2, 0.13, h, 6, '#7d6248');
  for (let i = 0; i < 5; i++) { const a = i * 1.26, r = i ? 0.95 : 0; b.ball(x + Math.cos(a) * r, h + 0.6 + (i ? 0 : 0.65), z + Math.sin(a) * r, 1.15, 0.85, 1.15, i % 2 ? '#5b8f39' : '#6ea345', { ry: a, jit: 0.03 }); }
  if (fruit) for (let i = 0; i < 7; i++) { const a = i * 0.9; b.ball(x + Math.cos(a) * 1.7, h + rr(0, 0.7), z + Math.sin(a) * 1.7, 0.16, 0.18, 0.16, fruit, { det: 0 }); }
  rounds.push({ x, z, r: 0.28 });
};
/** Bougainvillea spilling over a wall. */
const flowers = (b: Batch, x: number, z: number, len: number, along: 'x' | 'z') => {
  for (let i = 0; i < len * 3; i++) { const o = rr(-len / 2, len / 2), q = rr(-0.45, 0.45), X = x + (along === 'x' ? o : q), Z = z + (along === 'x' ? q : o); b.ball(X, rr(1.55, 2.35), Z, rr(0.2, 0.42), rr(0.16, 0.3), rr(0.2, 0.42), i % 3 ? ['#e0487f', '#ec6a9a'][i % 2] : '#5f9340', { det: 0, ry: rnd() * 3, jit: 0.03 }); }
};

function gateOpening(b: Batch, x: number, z: number, alongZ: boolean) {
  for (const s of [-1, 1]) {
    const X = x + (alongZ ? 0 : s * 1.45), Z = z + (alongZ ? s * 1.45 : 0);
    b.box(X, 0, Z, 0.6, 2.35, 0.6, LAT2, { tex: 'stone' }).box(X, 2.35, Z, 0.78, 0.16, 0.78, '#a85f3f').ball(X, 2.68, Z, 0.17, 0.2, 0.17, '#d8c3a0');
    solid(X, Z, 0.6, 0.6, 2.4);
  }
}

/** Walled yard with one gate opening (2.4 m clear). */
function compound(b: Batch, x0: number, z0: number, x1: number, z1: number, side: 'E' | 'W' | 'N' | 'S', g: number) {
  const gap = 1.2; yards.push({ x0, z0, x1, z1 });
  const run = (a: number, c: number, fixed: number, vertical: boolean, open: boolean) => {
    const seg = (p: number, q: number) => (vertical ? wall(b, fixed, p, fixed, q) : wall(b, p, fixed, q, fixed));
    if (!open) return seg(a, c);
    seg(a, g - gap - 0.5); seg(g + gap + 0.5, c); gateOpening(b, vertical ? fixed : g, vertical ? g : fixed, vertical);
  };
  run(z0, z1, x0, true, side === 'W'); run(z0, z1, x1, true, side === 'E');
  run(x0, x1, z0, false, side === 'N'); run(x0, x1, z1, false, side === 'S');
  b.floor(x0 + 0.2, z0 + 0.2, x1 - 0.2, z1 - 0.2, 0.012, BRICK, 'brick');
}


const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** A water buffalo at (x, z) facing yaw a (0 = south). Three circles make the body solid, and it can be marked. */
const buffalo = (b: Batch, x: number, z: number, a: number, s = 1) => {
  b.at(x, 0, z, a).ball(0, 0.95 * s, 0, 0.55 * s, 0.52 * s, 1.0 * s, '#4c4648').ball(0, 1.15 * s, 1.1 * s, 0.27 * s, 0.27 * s, 0.4 * s, '#565052')
    .bar([0.18 * s, 1.35 * s, 1.1 * s], [0.75 * s, 1.5 * s, 0.75 * s], 0.07 * s, '#2e2a2b', 5, 0.02).bar([-0.18 * s, 1.35 * s, 1.1 * s], [-0.75 * s, 1.5 * s, 0.75 * s], 0.07 * s, '#2e2a2b', 5, 0.02)
    .bar([0, 1.25 * s, -0.95 * s], [0.05 * s, 0.5 * s, -1.3 * s], 0.04 * s, '#2e2a2b', 4);
  for (const [q, w] of [[0.3, 0.6], [-0.3, 0.6], [0.3, -0.6], [-0.3, -0.6]]) b.cyl(q * s, 0, w * s, 0.12 * s, 0.15 * s, 0.7 * s, 6, '#433e40');
  b.origin();
  const sx = Math.sin(a), cz = Math.cos(a);
  for (const [t, r] of [[-0.5, 0.62], [0.35, 0.6], [1.15, 0.4]]) rounds.push({ x: x + sx * t * s, z: z + cz * t * s, r: r * s, h: 1.3 * s });
};
/** A white egret standing in the paddy. */
const egret = (b: Batch, x: number, z: number, a: number) => {
  b.at(x, 0, z, a).ball(0, 0.42, 0, 0.09, 0.09, 0.2, '#f7f7f2').bar([0, 0.5, 0.12], [0, 0.82, 0.2], 0.025, '#f7f7f2', 4).ball(0, 0.86, 0.22, 0.04, 0.04, 0.05, '#f7f7f2', { det: 0 })
    .bar([0, 0.86, 0.26], [0, 0.85, 0.36], 0.015, '#f2a32a', 3).bar([0.03, 0, 0], [0.03, 0.32, 0], 0.012, '#3c3a36', 3).bar([-0.03, 0, 0], [-0.03, 0.32, 0], 0.012, '#3c3a36', 3).origin();
};
const scarecrow = (b: Batch, x: number, z: number) => {
  b.bar([x, 0, z], [x, 1.9, z], 0.04, '#8c6a3a').bar([x - 0.8, 1.45, z], [x + 0.8, 1.45, z], 0.035, '#8c6a3a').box(x, 0.6, z, 0.5, 0.9, 0.22, '#3d6fa5').ball(x, 1.72, z, 0.16, 0.16, 0.16, '#e8d9b0').cyl(x, 1.82, z, 0.52, 0.08, 0.16, 9, '#d9b04a');
  rounds.push({ x, z, r: 0.3 }); mark(x, z, 1.5, 'bù nhìn', 60, 'Bù nhìn còn sợ Mực');
};
const fieldHut = (b: Batch, x: number, z: number) => {
  for (const [dx, dz] of [[-1.2, -1], [1.2, -1], [-1.2, 1], [1.2, 1]]) { b.bar([x + dx, 0, z + dz], [x + dx, 2.3, z + dz], 0.09, WOOD, 5); solid(x + dx, z + dz, 0.22, 0.22, 2.3); }
  b.box(x, 1.0, z, 2.8, 0.1, 2.4, '#a67c52').gable(x, 2.3, z, 3.4, 3.0, 0.9, '#c8a24a', '#c8a24a', 0.3, 'plain').bar([x - 0.5, 0, z + 1.9], [x - 0.5, 1.05, z + 1.05], 0.04, WOOD).bar([x + 0.5, 0, z + 1.9], [x + 0.5, 1.05, z + 1.05], 0.04, WOOD);
  mark(x, z, 2.2, 'chòi canh lúa', 50, 'Chòi canh lúa, giờ thêm Mực canh');
};
/** A market stall: counter, awning, goods. The customers stand on the side f points to. */
const stall = (b: Batch, cx: number, cz: number, f: 1 | -1, tarp: readonly string[], g: string) => {
  b.box(cx, 0, cz, 3.0, 0.85, 0.9, WOOD).box(cx, 0.85, cz, 3.2, 0.06, 1.1, '#c9a26a'); solid(cx, cz, 3.2, 1.1, 0.9);
  for (const sx of [-1.5, 1.5]) for (const [dz, h] of [[-1.7, 2.75], [0.85, 2.25]]) { b.bar([cx + sx, 0, cz + f * dz], [cx + sx, h, cz + f * dz], 0.05, '#cfd3d6'); rounds.push({ x: cx + sx, z: cz + f * dz, r: 0.12 }); }
  const zb = cz - f * 1.7, zf = cz + f * 0.95;
  for (let i = 0; i < 6; i++) { const x = cx - 1.8 + i * 0.6, c = tarp[i % 2]; if (zb < zf) b.quad(V3(x, 2.75, zb), V3(x, 2.25, zf), V3(x + 0.6, 2.25, zf), V3(x + 0.6, 2.75, zb), c); else b.quad(V3(x, 2.25, zf), V3(x, 2.75, zb), V3(x + 0.6, 2.75, zb), V3(x + 0.6, 2.25, zf), c); }
  const T = 0.91;
  if (g === 'fish') { b.box(cx - 0.3, T, cz, 1.7, 0.05, 0.7, '#e3f1f3'); for (let i = 0; i < 9; i++) b.ball(cx - 1.0 + (i % 5) * 0.34, T + 0.09, cz + (i % 2 - 0.5) * 0.3, 0.16, 0.05, 0.07, '#c7d2d8', { det: 0, ry: i }); b.cyl(cx + 1.15, T, cz, 0.3, 0.26, 0.3, 9, '#3d6fa5'); }
  else if (g === 'meat') { for (let i = 0; i < 4; i++) b.box(cx - 1.2 + i * 0.5, T, cz, 0.38, 0.14, 0.3, i % 2 ? '#d98a86' : '#e9a7a0'); b.bar([cx - 1.3, 2.05, cz - f * 0.2], [cx + 1.3, 2.05, cz - f * 0.2], 0.03, '#8d8a85'); for (let i = 0; i < 5; i++) b.bar([cx - 1.0 + i * 0.5, 2.05, cz - f * 0.2], [cx - 1.0 + i * 0.5, 1.5, cz - f * 0.2], 0.045, '#a6403a', 5); }
  else if (g === 'veg') { for (let i = 0; i < 3; i++) { const x = cx - 1.0 + i * 1.0; b.cyl(x, T, cz, 0.36, 0.3, 0.22, 9, '#b98e54'); for (let k = 0; k < 4; k++) b.ball(x + (k % 2 - 0.5) * 0.3, T + 0.3, cz + (k > 1 ? 0.15 : -0.15), 0.17, 0.12, 0.17, ['#4f9a3e', '#e2572f', '#7cb342', '#f2a23a'][(i + k) % 4], { det: 0 }); } }
  else if (g === 'fruit') { for (let i = 0; i < 14; i++) b.ball(cx - 1.25 + (i % 7) * 0.4, T + 0.08 + (i > 6 ? 0.14 : 0), cz + (i > 6 ? 0.08 : -0.12), 0.12, 0.12, 0.12, ['#f28c2e', '#e2383a', '#f2d23a', '#7cb342'][i % 4], { det: 0 }); b.ball(cx + 1.0, 0.24, cz + f * 1.2, 0.32, 0.26, 0.32, '#3f8a45', { det: 0 }); }
  else if (g === 'shoe') { for (let i = 0; i < 10; i++) b.box(cx - 1.3 + (i % 5) * 0.55, T, cz + (i > 4 ? 0.22 : -0.2), 0.32, 0.07, 0.13, ['#2f6fae', '#d5402b', '#3a3a3a', '#f2c23c', '#2f7d4f'][i % 5], { ry: 0.3 }); b.bar([cx - 1.3, 2.0, cz - f * 0.3], [cx + 1.3, 2.0, cz - f * 0.3], 0.03, '#8d8a85'); for (let i = 0; i < 5; i++) b.box(cx - 1.0 + i * 0.5, 1.6, cz - f * 0.3, 0.14, 0.34, 0.06, ['#2f6fae', '#d5402b', '#3a3a3a', '#f2c23c', '#2f7d4f'][i]); }
  else if (g === 'rice') { for (let i = 0; i < 3; i++) { const x = cx - 1.0 + i * 1.0; b.cyl(x, T, cz, 0.3, 0.3, 0.32, 10, '#c9ccd0').ball(x, T + 0.34, cz, 0.28, 0.1, 0.28, i % 2 ? '#fff6dc' : '#f2d36a', { det: 0 }); } for (const x of [cx - 1.3, cx + 1.3]) b.box(x, 0, cz + f * 1.6, 0.36, 0.3, 0.36, '#d5402b'); }
  else if (g === 'fowl') { for (let i = 0; i < 2; i++) { const x = cx - 0.8 + i * 1.6; b.box(x, T, cz, 1.1, 0.55, 0.7, '#b9a27a'); b.ball(x - 0.2, T + 0.62, cz, 0.13, 0.11, 0.17, i ? '#f2e7c8' : '#c9762a', { det: 0 }).ball(x + 0.25, T + 0.6, cz + 0.05, 0.13, 0.11, 0.17, i ? '#c9762a' : '#f2e7c8', { det: 0 }); } }
};

export function buildWorld(scene: THREE.Scene) {
  const mats = makeMaterials(); for (const m of Object.values(mats)) cutaway.add(m);
  const b = new Batch(56, 4);

  // Ground and lanes
  b.floor(-240, -200, 240, 240, -0.45, '#8fae4e');
  // Land, cut around the pond
  const P = pond, seg = 28;
  b.floor(-100, -70, 52, P.z - P.r, 0, '#b59a62').floor(P.x + P.r, P.z - P.r, 52, 58, 0, '#b59a62').floor(-100, P.z - P.r, P.x - P.r, 58, 0, '#b59a62').floor(P.x - P.r, P.z + P.r, P.x + P.r, 58, 0, '#b59a62');
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * 6.2832, a1 = ((i + 1) / seg) * 6.2832;
    const at = (a: number, r: number, y: number) => new THREE.Vector3(P.x + Math.cos(a) * r, y, P.z + Math.sin(a) * r);
    const edge = (a: number) => { const c = Math.cos(a), s = Math.sin(a), k = P.r / Math.max(Math.abs(c), Math.abs(s)); return new THREE.Vector3(P.x + c * k, 0, P.z + s * k); };
    b.quad(at(a0, P.r, 0), edge(a0), edge(a1), at(a1, P.r, 0), '#a8955c');
    b.quad(at(a1, P.r, 0.06), at(a1, P.r, -0.6), at(a0, P.r, -0.6), at(a0, P.r, 0.06), LAT2, { tex: 'stone' });
    b.quad(new THREE.Vector3(P.x, -0.16, P.z), at(a1, P.r, -0.16), at(a0, P.r, -0.16), new THREE.Vector3(P.x, -0.16, P.z), i % 2 ? '#5f8d74' : '#64947a');
  }
  for (let i = 0; i < 22; i++) { const a = rnd() * 6.28, r = rr(2.5, 6.6), x = P.x + Math.cos(a) * r, z = P.z + Math.sin(a) * r; b.cyl(x, -0.15, z, rr(0.3, 0.55), 0.35, 0.03, 8, '#4d8b4a', { jit: 0.05 }); if (i % 4 === 0) b.cyl(x, -0.1, z, 0.05, 0.2, 0.28, 6, '#ee8fae').ball(x, 0.16, z, 0.07, 0.07, 0.07, '#f7d65a', { det: 0 }); }

  b.floor(-2.2, -44, 2.2, 38, 0.02, LANE, 'brick').floor(-96, 2, -2.2, 6, 0.02, LANE, 'brick').floor(2.2, 2, 48, 6, 0.02, LANE, 'brick');
  for (const x of [-2.3, 2.3]) b.floor(x - 0.12, -42, x + 0.12, 1.9, 0.05, '#8f6b52').floor(x - 0.12, 6.1, x + 0.12, 36, 0.05, '#8f6b52');
  for (let i = 0; i < 90; i++) { const x = rr(-96, 70), z = rr(33.5, 55); if (Math.abs(x) < 3 || Math.hypot(x - P.x, z - P.z) < P.r + 0.6) continue; b.ball(x, 0.02, z, rr(0.3, 0.9), 0.05, rr(0.3, 0.8), '#87a048', { det: 0, jit: 0.05 }); }

  // Village gate, house on top and gate below
  for (const s of [-1, 1]) { b.box(s * 3.1, 0, 38, 2.2, 3.1, 4.2, LAT, { tex: 'stone' }); solid(s * 3.1, 38, 2.2, 4.2, 6); }
  b.box(0, 2.95, 36.6, 4.2, 0.28, 0.3, DARK).box(0, 2.95, 39.4, 4.2, 0.28, 0.3, DARK).box(0, 2.95, 38, 4.2, 0.28, 0.3, DARK);
  b.gable(0, 3.1, 38, 8.6, 5, 2.3, ROOF, LAT, 0.7);
  mark(-2.1, 39.6, 1.6, 'cổng làng', 40, 'Cổng làng năm trăm năm, giờ của anh'); mark(3.1, 35.6, 1.7, 'chân cổng', 30);

  // Banyan and tea stall
  const bx = 11, bz = 45;
  for (let i = 0; i < 9; i++) { const a = i * 0.7; b.bar([bx + Math.cos(a) * 1.3, 0, bz + Math.sin(a) * 1.3], [bx + Math.cos(a) * 0.35, 4.2, bz + Math.sin(a) * 0.35], 0.42, i % 2 ? '#7d6a52' : '#8a7659', 6, 0.3); }
  for (let i = 0; i < 12; i++) { const a = i * 0.52, r = rr(2.2, 4); b.bar([bx + Math.cos(a) * r, 0, bz + Math.sin(a) * r], [bx + Math.cos(a) * r * 0.9, 5.2, bz + Math.sin(a) * r * 0.9], 0.06, '#94815f', 4); }
  for (let i = 0; i < 13; i++) { const a = i * 2.4, r = i ? rr(2, 4.6) : 0; b.ball(bx + Math.cos(a) * r, rr(5.6, 7.6), bz + Math.sin(a) * r, rr(2.2, 3), rr(1.4, 2), rr(2.2, 3), i % 3 ? '#4f7d34' : '#679344', { jit: 0.03, ry: a }); }
  rounds.push({ x: bx, z: bz, r: 1.75 }); mark(bx, bz, 3, 'gốc đa', 50, 'Cụ đa mấy trăm tuổi rung rinh');
  b.box(5.9, 0, 43.4, 1.5, 0.62, 0.7, '#8f5b36').box(5.9, 0.62, 43.4, 1.7, 0.06, 0.9, '#a76d42').cyl(5.6, 0.68, 43.3, 0.12, 0.1, 0.24, 8, '#e9e2cf').cyl(6.15, 0.68, 43.5, 0.05, 0.05, 0.1, 6, '#cfe6b0').cyl(6.35, 0.68, 43.3, 0.05, 0.05, 0.1, 6, '#cfe6b0');
  solid(5.9, 43.4, 1.7, 0.9, 0.68); for (const x of [4.9, 6.9]) b.box(x, 0, 44.4, 0.42, 0.3, 0.42, '#d5402b');

  // Mực's home (SW, gate on the lane)
  compound(b, -25, 9, -3, 28, 'E', 18); house(b, -14, 12.4, 15, 5.4, 1); hay(b, HAY.x, HAY.z);
  for (let i = 0; i < 5; i++) jar(b, -7.4 + (i % 3) * 1, 24 + Math.floor(i / 3) * 1.1, i % 2 ? 0.85 : 1); mark(-6.4, 24.4, 1.9, 'chum tương', 45, 'Mẻ tương này đậm đà lắm đây');
  palm(b, -5, 11, 7.5); palm(b, -23, 15, 6.4); banana(b, -23, 20.5);
  b.cyl(BOWL.x, 0.02, BOWL.z, 0.16, 0.26, 0.14, 10, '#4b84b8'); b.cyl(BED.x, 0.01, BED.z, 0.75, 0.6, 0.12, 12, '#e6c25c').cyl(BED.x, 0.08, BED.z, 0.5, 0.5, 0.05, 12, '#c99f3f');
  // Clothes line
  b.bar([-18.4, 0, 19], [-18.4, 1.9, 19], 0.04, '#8c6a3a').bar([-12.6, 0, 22.5], [-12.6, 1.9, 22.5], 0.04, '#8c6a3a').bar([-18.4, 1.85, 19], [-12.6, 1.85, 22.5], 0.012, '#dddddd', 3);
  ['#d5402b', '#f3efe2', '#3d6fa5', '#efb63a'].forEach((c, i) => { const t = 0.18 + i * 0.2; b.box(-18.4 + 5.8 * t, 1.15, 19 + 3.5 * t, 0.75, 0.68, 0.04, c, { ry: -0.54 }); });

  // West neighbour
  compound(b, -48, 9, -26.5, 32, 'N', -37); house(b, -37, 28, 14, 5.4, -1); banana(b, -29, 12); palm(b, -45, 13, 8); hay(b, -44, 20);
  // Bà Lụa (SE, gate on the lane)
  compound(b, 3, 9, 24, 28, 'W', 20); house(b, 14, 12.4, 14, 5.4, 1); palm(b, 21.5, 25.5, 7); banana(b, 6, 26); for (let i = 0; i < 4; i++) jar(b, 19 + (i % 2), 18 + Math.floor(i / 2) * 1.1, 0.9);
  mark(19.5, 18.5, 1.9, 'vại cà bà Lụa', 45, 'Cà muối thêm vị');
  // East yard
  compound(b, 25.5, 9, 48, 32, 'N', 37); house(b, 37, 28, 14, 5.4, -1); hay(b, 29, 14); palm(b, 45, 12, 7.5); palm(b, 28, 29, 6);
  // Headman: today is the feast (NW)
  compound(b, -25, -25, -3, -1, 'E', -12); house(b, -14, -20.6, 16, 5.6, 1); palm(b, -5, -4, 7); palm(b, -23, -4, 8); palm(b, -20.5, -4.5, 6.6);
  b.box(FEAST.x, 0, FEAST.z, 3.2, 0.42, 1.8, '#8f5b36').box(FEAST.x, 0.42, FEAST.z, 3.4, 0.05, 2, '#c43a26'); solid(FEAST.x, FEAST.z, 3.2, 1.8, 0.47);
  b.cyl(FEAST.x, 0.47, FEAST.z, 0.66, 0.7, 0.05, 16, '#d8b15a');
  [['#e8e0d0', '#5f9a3e'], ['#e8e0d0', '#d97b2d'], ['#e8e0d0', '#f3efe2'], ['#e8e0d0', '#b9402c'], ['#e8e0d0', '#e8c04a']].forEach(([a, c], i) => { const q = i * 1.257; b.cyl(FEAST.x + Math.cos(q) * 0.42, 0.52, FEAST.z + Math.sin(q) * 0.42, 0.1, 0.17, 0.08, 9, a).ball(FEAST.x + Math.cos(q) * 0.42, 0.61, FEAST.z + Math.sin(q) * 0.42, 0.13, 0.07, 0.13, c, { det: 0 }); });
  // Red tarpaulin over the yard, the sign of any country party
  for (const [x, z] of [[-18, -14], [-8, -14], [-18, -4.5], [-8, -4.5]]) b.bar([x, 0, z], [x, 3.1, z], 0.05, '#cfd3d6');
  for (let i = 0; i < 10; i++) { const x = -18 + i, V3 = (X: number, Y: number, Z: number) => new THREE.Vector3(X, Y, Z), c = i % 2 ? '#d5402b' : '#f2c23c'; b.quad(V3(x, 3.1, -14), V3(x, 3.6, -9.2), V3(x + 1, 3.6, -9.2), V3(x + 1, 3.1, -14), c).quad(V3(x, 3.6, -9.2), V3(x, 3.1, -4.5), V3(x + 1, 3.1, -4.5), V3(x + 1, 3.6, -9.2), c); }
  for (const [x, z] of [[-10.4, -9], [-15.6, -9], [-13, -6.9], [-13, -11.2]]) b.box(x, 0, z, 0.44, 0.34, 0.44, '#2f6fae');
  b.at(-6.2, 0, -8.6, 0.5); motorbike(b, '#2b2e35'); b.origin(); solid(-6.2, -8.6, 0.9, 1.6, 0.76); mark(-6.2, -8.6, 1.5, 'xe SH con rể trưởng thôn', 150, 'Xe trăm triệu chứ ít gì!');
  // North-west yard
  compound(b, -48, -25, -26.5, -1, 'S', -37); house(b, -37, -20.6, 14, 5.4, 1); banana(b, -30, -5); hay(b, -44, -8); palm(b, -28.5, -22, 7);

  // Well square and shop (NE, open to the lane)
  b.floor(2.6, -25, 24, 1.8, 0.012, '#c08a64', 'brick'); wall(b, 24, -25, 24, -15.8); wall(b, 24, -5.2, 24, 1.6); wall(b, 3, -25.2, 24, -25.2);
  b.cyl(9, 0, -9, 1.25, 1.2, 0.72, 14, LAT, { tex: 'stone' }).cyl(9, 0.72, -9, 1.32, 1.32, 0.1, 14, '#d5b08c').cyl(9, 0.825, -9, 1, 1, 0.01, 14, '#2f5560'); b.cyl(9, 0.004, -9, 2.6, 2.6, 0.03, 18, '#a97a58');
  rounds.push({ x: 9, z: -9, r: 1.3, h: 0.83 }); mark(9, -9, 2.2, 'giếng làng', 40, 'Từ nay nước giếng có vị mới');
  b.bar([10.9, 0, -8], [10.9, 0.0, -8], 0.1, WOOD).cyl(10.6, 0, -10.6, 0.17, 0.21, 0.3, 9, '#9da7ad');
  house(b, 16, -20.8, 13, 5.4, 1);
  b.box(16, 0, -16.6, 5.4, 0.75, 0.9, '#3d7f9e').box(16, 0.75, -16.6, 5.6, 0.07, 1.1, '#e9dfc4'); solid(16, -16.6, 5.4, 0.9, 0.82);
  for (let i = 0; i < 14; i++) b.box(13.7 + (i % 7) * 0.76, 0.82, -16.8 + Math.floor(i / 7) * 0.4, 0.28, rr(0.2, 0.42), 0.22, ['#d5402b', '#f2b92c', '#2f7d4f', '#ee8fae', '#3d6fa5'][i % 5]);
  for (let i = 0; i < 6; i++) { const x = 13.2 + i * 0.95; b.quad(new THREE.Vector3(x, 2.5, -17.8), new THREE.Vector3(x, 2.0, -15.6), new THREE.Vector3(x + 0.95, 2.0, -15.6), new THREE.Vector3(x + 0.95, 2.5, -17.8), i % 2 ? '#f3efe2' : '#2f7d4f'); }
  for (const x of [13.3, 18.8]) b.bar([x, 0, -15.7], [x, 2.05, -15.7], 0.04, '#8d9296');
  b.at(6, 0, -2.6, 1.2); motorbike(b, '#a5231c'); b.origin(); solid(6, -2.6, 1.6, 1, 0.76); mark(6, -2.6, 1.6, 'xe Dream', 80, 'Dream Thái, tè cho thơm');
  // Bicycle by the well
  for (const x of [5.2, 6.2]) { b.geo(new THREE.TorusGeometry(0.32, 0.025, 5, 14), '#25282c', new THREE.Matrix4().makeTranslation(x, 0.34, -12)); } b.bar([5.2, 0.34, -12], [5.6, 0.75, -12], 0.02, '#3d6fa5').bar([5.6, 0.75, -12], [6.1, 0.78, -12], 0.02, '#3d6fa5').bar([6.2, 0.34, -12], [6.08, 0.95, -12], 0.02, '#3d6fa5').bar([5.6, 0.34, -12], [6.1, 0.78, -12], 0.02, '#3d6fa5').box(5.55, 0.78, -12, 0.24, 0.06, 0.12, '#26201e').bar([6.05, 0.95, -12.2], [6.05, 0.95, -11.8], 0.02, '#777777');
  solid(5.7, -12, 1.5, 0.4, 0.8); mark(5.7, -12, 1.4, 'xe đạp', 35);
  // (the north-east yard is now the market, built at the end)

  // Trees and flowers
  tree(b, -20, 26.2, 2.4, '#f0b632'); tree(b, -5.2, 26, 2.2); tree(b, 21.5, 13.5, 2.6, '#f0b632'); tree(b, -30, 28.5, 2.6); tree(b, -44.5, 27, 2.4); tree(b, 45, 26, 2.8); tree(b, 29, 21, 2.4, '#e56a2c'); tree(b, -6, -22, 2.6, '#f0b632'); tree(b, -45, -16, 2.6); tree(b, 21.5, -8, 3); tree(b, 5.2, -21, 2.8); tree(b, 13, -4, 2.6, '#e56a2c');
  tree(b, 19, 35.5, 2.6); tree(b, -26, 47, 3); tree(b, 24, 48, 3); tree(b, -20, -36, 3); tree(b, 20, -38, 3); tree(b, -33, -36, 2.8); tree(b, 34, -40, 3);
  flowers(b, -3, 13.4, 3, 'z'); flowers(b, 3, 25.5, 3.6, 'z'); flowers(b, -3, -5, 3, 'z'); flowers(b, -30, 9, 3.4, 'x'); flowers(b, 14, 9, 4, 'x'); flowers(b, -14, -1, 4, 'x');
  for (let i = 0; i < 110; i++) { const x = rr(-96, 48), z = rr(-64, -27); if (Math.abs(x) < 16.5) continue; b.ball(x, 0.02, z, rr(0.5, 1.4), 0.06, rr(0.4, 1.1), '#8fae4e', { det: 0, jit: 0.05 }); }

  // Communal house, set well back so the road to it is long (DZ metres north of where it first stood)
  const DZ = -14;
  b.floor(-15, -49 + DZ, 15, -30 + DZ, 0.015, '#c4805c', 'brick');
  wall(b, -15, -49 + DZ, -15, -30 + DZ); wall(b, 15, -49 + DZ, 15, -30 + DZ); wall(b, -15, -30 + DZ, -4.4, -30 + DZ, 1.3); wall(b, 4.4, -30 + DZ, 15, -30 + DZ, 1.3);
  for (const s of [-1, 1]) { b.box(s * 3.6, 0, -30 + DZ, 0.95, 4.2, 0.95, '#d9bd92').box(s * 3.6, 4.2, -30 + DZ, 1.25, 0.2, 1.25, '#a85f3f').ball(s * 3.6, 4.85, -30 + DZ, 0.35, 0.55, 0.35, '#d8b15a'); solid(s * 3.6, -30 + DZ, 0.95, 0.95, 5); mark(s * 3.6, -30 + DZ, 1.5, 'trụ biểu đình', 60, 'Đất thiêng có chủ mới'); }
  b.box(0, 0, -41 + DZ, 19, 0.55, 9.6, '#b98d6d', { tex: 'stone' }).box(0, 0, -35.8 + DZ, 5, 0.28, 1, '#c9a384');
  b.box(0, 0.5, -42.6 + DZ, 16.6, 2.9, 5.2, '#7a3b28'); for (let i = 0; i < 9; i++) b.box(-7.2 + i * 1.8, 0.7, -39.95 + DZ, 1.3, 2.3, 0.12, i % 2 ? '#8f4a30' : '#a4572f').box(-7.2 + i * 1.8, 2.55, -39.88 + DZ, 1.4, 0.3, 0.08, GOLD);
  for (let i = 0; i < 6; i++) b.cyl(-8.5 + i * 3.4, 0.55, -37.2 + DZ, 0.24, 0.2, 2.9, 9, '#8f2f20');
  b.templeRoof(0, 3.35, -41.2 + DZ, 22, 12.4, 4.6, '#a94e38'); solid(0, -41 + DZ, 19, 9.6, 6);
  for (const x of [-11, 11]) { b.cyl(x, 0, -34 + DZ, 0.6, 0.75, 0.5, 8, '#8b8f8d').ball(x, 1.5, -34 + DZ, 1.1, 1.0, 1.1, '#4f7d34').ball(x, 2.6, -34 + DZ, 0.7, 0.6, 0.7, '#5f8f3a'); rounds.push({ x, z: -34 + DZ, r: 0.75 }); }

  // Poles and wires
  const poles = [[-2.9, 32], [2.9, 7.4], [-2.9, 0.6], [2.95, -18], [-28, 6.6], [28, 1.4], [44, 6.6]];
  poles.forEach(([x, z]) => pole(b, x, z));
  wire(b, poles[0], poles[1]); wire(b, poles[1], poles[2]); wire(b, poles[2], poles[3]); wire(b, poles[2], poles[4]); wire(b, poles[1], poles[5]); wire(b, poles[5], poles[6]);

  // Bamboo hedge and rice fields around the village
  for (let x = -98; x <= 146; x += 8) { const wet = x > 68 && x < 92; if (!wet) bamboo(b, x, -69); }
  for (let z = -64; z <= 32; z += 8) { bamboo(b, -102, z); bamboo(b, 154, z); }
  b.floor(-2.4, 38, 2.4, 113, 0.015, '#b99c6b');
  for (const [x, z, a] of [[-14, 66, 0.6], [17, 70, 2.2]]) { // water buffalo
    b.at(x, -0.3, z, a).ball(0, 0.95, 0, 0.55, 0.52, 1.0, '#4c4648').ball(0, 1.15, 1.1, 0.27, 0.27, 0.4, '#565052').bar([0.18, 1.35, 1.1], [0.75, 1.5, 0.75], 0.07, '#2e2a2b', 5, 0.02).bar([-0.18, 1.35, 1.1], [-0.75, 1.5, 0.75], 0.07, '#2e2a2b', 5, 0.02);
    for (const [q, w] of [[0.3, 0.6], [-0.3, 0.6], [0.3, -0.6], [-0.3, -0.6]]) b.cyl(q, 0, w, 0.12, 0.15, 0.7, 6, '#433e40'); b.origin();
  }
  for (let i = 0; i < 14; i++) { const x = -180 + i * 30; b.geo(new THREE.ConeGeometry(rr(20, 30), rr(14, 30), 6), '#7d9fa8', new THREE.Matrix4().makeTranslation(x, 5, -136 + (i % 2) * 8), { jit: 0.02 }); }
  for (let i = 0; i < 10; i++) { const x = -130 + i * 32; b.geo(new THREE.ConeGeometry(rr(18, 26), rr(10, 20), 6), '#86a8a2', new THREE.Matrix4().makeTranslation(x, 3, 196 + (i % 2) * 8), { jit: 0.02 }); }

  // Ad positions (frames only; the text is one texture shared by all signs)
  const sign = signSheet(ads.slots, [['LÀNG GÂU', '#8f2416'], ['ĐÌNH LÀNG GÂU', '#5a1810'], ['CHỢ LÀNG GÂU', '#1f5f3a', '#f2d16a'], ...SHOP_BOARDS.map(([t, bg, ink]) => [t, bg, ink])]);
  for (const x of [6.4, 10.6]) b.bar([x, 0, 35.2], [x, 3.7, 35.2], 0.09, '#6a7075'); b.box(8.5, 1.6, 35.2, 4.9, 2.2, 0.1, '#51565a'); rounds.push({ x: 6.4, z: 35.2, r: 0.15 }, { x: 10.6, z: 35.2, r: 0.15 }); mark(6.4, 35.2, 1.3, 'chân biển quảng cáo', 30);
  sign.add(0, 8.5, 2.7, 35.13, 4.7, 2.0, Math.PI); sign.add(0, 8.5, 2.7, 35.27, 4.7, 2.0, 0);
  b.bar([-2.9, 4.5, 0.6], [2.9, 4.5, 0.6], 0.015, '#dddddd', 3); sign.add(1, 0, 3.95, 0.6, 4.6, 0.95, 0); sign.add(1, 0, 3.95, 0.58, 4.6, 0.95, Math.PI);
  sign.add(2, 16, 2.85, -17.75, 5.6, 1.0, 0); b.box(16, 2.3, -17.85, 5.8, 1.1, 0.1, '#4a1a10');
  for (const z of [-1.9, 1.1]) b.bar([21.2, 0, z], [21.2, 2.5, z], 0.06, '#6a7075'); b.box(21.2, 1.0, -0.4, 0.08, 1.6, 3.4, '#51565a'); sign.add(3, 21.13, 1.8, -0.4, 3.2, 1.45, -Math.PI / 2);
  sign.add(4, 0, 3.55, 40.55, 3.4, 0.55, 0); sign.add(4, 0, 3.55, 35.45, 3.4, 0.55, Math.PI); sign.add(5, 0, 3.05, -37.0 + DZ, 4.4, 0.62, 0);
  b.box(0, 3.2, 40.48, 3.6, 0.66, 0.08, '#7c1f14').box(0, 3.2, 35.52, 3.6, 0.66, 0.08, '#7c1f14').box(0, 2.68, -37.1 + DZ, 4.6, 0.74, 0.08, '#4a1410');

  // ---- East of the village: a river with a bridge, three more yards, two huts across the water, a second well and a banyan at the head of the village.
  // Everything is added last so the old scenery and the saved flag numbers stay where they were.
  river.on = true; SHADOW.half = 100; const RV = river, rx0 = RV.x - RV.w, rx1 = RV.x + RV.w, W3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  b.floor(52, -70, rx0, 58, 0, '#b59a62').floor(rx1, -70, 160, 58, 0, '#b59a62');
  for (let z = -70; z < 58; z += 6) b.floor(rx0, z, rx1, Math.min(58, z + 6), -0.16, ((z + 70) / 6) % 2 ? '#5f8d74' : '#64947a');
  b.floor(rx0, 58, rx1, 130, -0.3, '#64947a').floor(rx0, -130, rx1, -70, -0.3, '#64947a');
  for (let z = -70, i = 0; z < 58; z += 8, i++) for (const x of [rx0, rx1]) b.box(x, -0.6, Math.min(54, z + 4), 0.14, 0.62, Math.min(8, 58 - z), i % 2 ? LAT2 : LAT, { tex: 'stone' });
  for (let i = 0; i < 70; i++) { const side = i % 2 ? rx1 + 0.4 : rx0 - 0.4, z = rr(-68, 56); b.bar([side, 0, z], [side + rr(-0.15, 0.15), rr(0.9, 1.6), z], 0.03, '#6f9a45', 3).ball(side, rr(1.0, 1.6), z, 0.05, 0.12, 0.05, '#8a6a3a', { det: 0 }); }
  for (let i = 0; i < 14; i++) { const x = rr(rx0 + 0.8, rx1 - 0.8), z = rr(-68, 56); if (Math.abs(z - 4) < 3) continue; b.cyl(x, -0.15, z, rr(0.3, 0.5), 0.35, 0.03, 8, '#4d8b4a', { jit: 0.05 }); }
  for (let i = 0; i < 50; i++) { const x = rr(52, 150), z = rr(-68, 56); if (x > rx0 - 1 && x < rx1 + 1) continue; b.ball(x, 0.02, z, rr(0.3, 0.9), 0.05, rr(0.3, 0.8), '#87a048', { det: 0, jit: 0.05 }); }
  // the lane carries on to the bridge and over it
  const bx0 = rx0 - 1.2, bx1 = rx1 + 1.2;
  b.floor(48, 2, bx0, 6, 0.02, LANE, 'brick').floor(bx1, 2, 136, 6, 0.02, LANE, 'brick');
  b.box(RV.x, -0.14, 4, bx1 - bx0, 0.16, 3.8, WOOD).floor(bx0, 2.1, bx1, 5.9, 0.03, '#9a6a40', 'brick');
  for (const x of [RV.x - 3.2, RV.x, RV.x + 3.2]) for (const z of [2.3, 5.7]) b.cyl(x, -0.5, z, 0.13, 0.13, 0.62, 6, DARK);
  for (const z of [2.0, 6.0]) { b.bar([bx0, 1.0, z], [bx1, 1.0, z], 0.05, DARK, 5); for (let x = bx0 + 0.4; x < bx1; x += 2) b.bar([x, 0, z], [x, 1.05, z], 0.05, DARK, 5); solid((bx0 + bx1) / 2, z, bx1 - bx0, 0.2, 1.1); }
  // a sampan moored on the north reach
  b.box(RV.x + 1, -0.14, -24, 1.5, 0.4, 4.6, '#6e4a2c').box(RV.x + 1, 0.1, -24, 1.1, 0.04, 4.2, '#a67c52').box(RV.x + 1, 0.1, -22.3, 1.7, 0.18, 0.12, '#5a3a22').box(RV.x + 1, 0.1, -25.7, 1.7, 0.18, 0.12, '#5a3a22').bar([RV.x + 1, 0.15, -21], [RV.x + 1, 1.1, -19.6], 0.04, WOOD); solid(RV.x + 1, -24, 1.5, 4.6, 0.6);
  // three more yards on the east side, and two huts on the far bank
  compound(b, 52, 9, 66, 28, 'N', 59); house(b, 59, 24.2, 11, 5, -1); palm(b, 63.5, 12.5, 7); banana(b, 54, 12); hay(b, 56, 14);
  compound(b, 52, -24, 66, -1, 'S', 59); house(b, 59, -20.4, 11, 5, 1); palm(b, 63.5, -4, 7.4); banana(b, 54, -5); hay(b, 55.5, -8);
  compound(b, 52, -48, 66, -27, 'W', -37); house(b, 59, -42.5, 11, 5, 1); palm(b, 63.5, -30, 7); banana(b, 54, -31);
  compound(b, 85.3, -22, 93.6, -6, 'S', 89.5); house(b, 89.5, -14, 7, 4.2, 1); banana(b, 92, -8); hay(b, 86.8, -8); palm(b, 92, -20, 7);
  compound(b, 85.3, 10, 93.6, 30, 'N', 89.5); house(b, 89.5, 22, 7, 4.2, -1); palm(b, 92, 28, 7.2); banana(b, 87, 29); hay(b, 92, 15.5);
  tree(b, 88, -34, 3); tree(b, 90, 31.8, 2.8); tree(b, 72, -34, 2.8); tree(b, 72, 29, 2.6, '#f0b632');
  pole(b, 60, 7); wire(b, [44, 6.6], [60, 7]); pole(b, 88, 7); wire(b, [60, 7], [88, 7]);
  // the banyan at the head of the village, by the bridge, with a tiny shrine and a bench
  const ax = 70, az = 12;
  for (let i = 0; i < 9; i++) { const a = i * 0.7; b.bar([ax + Math.cos(a) * 1.3, 0, az + Math.sin(a) * 1.3], [ax + Math.cos(a) * 0.35, 4.2, az + Math.sin(a) * 0.35], 0.42, i % 2 ? '#7d6a52' : '#8a7659', 6, 0.3); }
  for (let i = 0; i < 12; i++) { const a = i * 0.52, r = rr(2.2, 3.6); b.bar([ax + Math.cos(a) * r, 0, az + Math.sin(a) * r], [ax + Math.cos(a) * r * 0.9, 5.2, az + Math.sin(a) * r * 0.9], 0.06, '#94815f', 4); }
  for (let i = 0; i < 13; i++) { const a = i * 2.4, r = i ? rr(2, 4) : 0; b.ball(ax + Math.cos(a) * r, rr(5.6, 7.6), az + Math.sin(a) * r, rr(2.2, 3), rr(1.4, 2), rr(2.2, 3), i % 3 ? '#4f7d34' : '#679344', { jit: 0.03, ry: a }); }
  rounds.push({ x: ax, z: az, r: 1.75 });
  b.box(67.6, 0, 9.2, 1.0, 0.7, 0.8, LAT, { tex: 'stone' }).box(67.6, 0.7, 9.2, 1.3, 0.12, 1.1, '#a85f3f', { tex: 'tile' }).cyl(67.6, 0.82, 9.2, 0.04, 0.04, 0.3, 5, '#d5402b'); solid(67.6, 9.2, 1.0, 0.8, 0.82);
  b.box(72.4, 0, 8.4, 2.2, 0.45, 0.6, '#9da7ad', { tex: 'stone' }); solid(72.4, 8.4, 2.2, 0.6, 0.5);
  // the second well, with a roof over it
  const wx = 70.5, wz = -8;
  b.cyl(wx, 0, wz, 1.25, 1.2, 0.72, 14, LAT, { tex: 'stone' }).cyl(wx, 0.72, wz, 1.32, 1.32, 0.1, 14, '#d5b08c').cyl(wx, 0.825, wz, 1, 1, 0.01, 14, '#2f5560').cyl(wx, 0.004, wz, 2.6, 2.6, 0.03, 18, '#a97a58');
  for (const s of [-1, 1]) b.bar([wx + s * 0.95, 0.7, wz], [wx + s * 0.95, 2.4, wz], 0.07, DARK); b.bar([wx - 0.95, 2.35, wz], [wx + 0.95, 2.35, wz], 0.07, DARK).box(wx, 2.4, wz, 2.5, 0.1, 1.7, '#a85f3f', { tex: 'tile' }).box(wx, 2.5, wz, 1.2, 0.2, 0.9, '#bd6844');
  b.cyl(wx + 1.9, 0, wz + 1.5, 0.17, 0.21, 0.3, 9, '#9da7ad'); WATER.push({ x: wx + 1.9, z: wz + 1.5, r: 1.3 });
  rounds.push({ x: wx, z: wz, r: 1.3, h: 0.83 });
  for (let z = -66; z <= 52; z += 7) WATER.push({ x: RV.x, z, r: RV.w + 1.2 });
  mark(ax, az, 3, 'cây đa đầu làng', 50, 'Cụ đa đầu làng nghe đủ chuyện'); mark(wx, wz, 2.2, 'giếng đầu làng', 40, 'Giếng này nước ngọt, giờ thơm thêm'); mark(RV.x - 5.4, 18, 2.2, 'bờ sông', 50, 'Dòng sông này giờ có mùi Mực'); mark(62, 7.5, 1.4, 'cột điện bên sông', 45);

  // ---- Bigger village (all added last, so saved flags keep their numbers): the west end, the market, the east bank, the fields.
  // West end: four more walled yards along the lane, an orchard behind them
  compound(b, -72, 9, -52, 32, 'N', -62); house(b, -62, 28, 14, 5.4, -1); palm(b, -69, 13, 7.5); banana(b, -55, 12); hay(b, -68, 22);
  for (let i = 0; i < 5; i++) b.box(-57, i * 0.12, 23.5, 2.4, 0.1, 0.4, i % 2 ? '#c9a26a' : '#b98e54'); solid(-57, 23.5, 2.4, 0.4, 0.6); mark(-57, 23.5, 1.7, 'đống ván bác Tâm', 45, 'Ván thơm mùi gỗ, giờ thơm thêm mùi Mực');
  compound(b, -72, -24, -52, -1, 'S', -62); house(b, -62, -20.4, 14, 5.4, 1); palm(b, -69, -4, 7); tree(b, -55, -6, 2.6, '#f0b632'); jar(b, -66, -10); jar(b, -65, -10.3, 0.85);
  compound(b, -96, 9, -76, 32, 'N', -86); house(b, -86, 28, 14, 5.4, -1); banana(b, -93, 13); palm(b, -78, 14, 7);
  b.at(-80, 0, 20, 1.2); motorbike(b, '#6b7a3a'); b.origin(); solid(-80, 20, 1.6, 1, 0.76); mark(-80, 20, 1.6, 'xe cà tàng chú Sơn', 70, 'Xe cũ mà tè vào vẫn thơm');
  compound(b, -96, -24, -76, -1, 'S', -86); house(b, -86, -20.4, 14, 5.4, 1); palm(b, -93, -4, 7.4); banana(b, -78, -5); jar(b, -92, -9);
  tree(b, -50, 20, 2.6); tree(b, -50, -14, 2.6, '#e56a2c'); flowers(b, -72, 20, 4, 'z'); flowers(b, -76, -12, 4, 'z');
  for (const [x, z] of [[-60, 4], [-72, 4.4], [-86, 4.4], [-94, 3.8]]) pole(b, x, z + 3.4);
  wire(b, [-28, 6.6], [-60, 7.4]); wire(b, [-60, 7.4], [-72, 7.8]); wire(b, [-72, 7.8], [-86, 7.8]); wire(b, [-86, 7.8], [-94, 7.2]);
  for (let i = 0; i < 7; i++) for (let j = 0; j < 3; j++) tree(b, -90 + i * 9, -40 - j * 9, 2.3 + (i + j) % 2 * 0.3, (i + j) % 3 === 0 ? '#f0b632' : (i + j) % 3 === 1 ? '#e2383a' : '');
  mark(-63, -44.5, 3, 'vườn ổi', 50, 'Vườn ổi này có chủ rồi');

  // The market, where the north-east yard was: a wide opening with an arch, seven stalls, baskets and a mat of bananas
  wall(b, 24, -25.2, 49.5, -25.2, 1.3); wall(b, 49.5, -25.2, 49.5, -1.6, 1.3);
  b.floor(24.3, -25, 49.3, -1.6, 0.012, '#c8a586', 'brick');
  for (const z of [-15.4, -5.6]) { b.box(24, 0, z, 0.7, 3.4, 0.7, '#d9bd92').box(24, 3.4, z, 1.0, 0.18, 1.0, '#a85f3f').ball(24, 3.95, z, 0.3, 0.45, 0.3, '#d8b15a'); solid(24, z, 0.7, 0.7, 3.6); }
  b.box(24, 2.75, -10.5, 0.3, 0.8, 9.6, '#1f5f3a'); sign.add(6, 23.8, 3.15, -10.5, 8.6, 1.0, -Math.PI / 2); sign.add(6, 24.2, 3.15, -10.5, 8.6, 1.0, Math.PI / 2);
  mark(24, -15.4, 1.5, 'cổng chợ', 50, 'Cổng chợ này mùi Mực nhất');
  for (const t of STALLS) stall(b, t.cx, t.cz, t.f, t.tarp, t.g);
  b.floor(37.6, -14.5, 42.4, -11.5, 0.02, '#c9a26a'); for (let i = 0; i < 6; i++) b.bar([38.2 + (i % 3) * 1.5, 0.12, -14 + Math.floor(i / 3) * 1.6], [38.6 + (i % 3) * 1.5, 0.28, -13.6 + Math.floor(i / 3) * 1.6], 0.09, '#f2d23a', 5, 0.05);
  for (const [x, z] of [[31, -15.5], [34.5, -11.5]]) { b.cyl(x, 0, z, 0.5, 0.42, 0.5, 10, '#b98e54'); for (let k = 0; k < 4; k++) b.ball(x + (k % 2 - 0.5) * 0.36, 0.55, z + (k > 1 ? 0.18 : -0.18), 0.17, 0.12, 0.17, ['#e2572f', '#4f9a3e', '#f2a23a', '#7cb342'][k], { det: 0 }); rounds.push({ x, z, r: 0.5, h: 0.5 }); }
  mark(29.5, -22, 2, 'sạp cá bà Bảy', 50, 'Sạp cá nồng mùi, giờ nồng thêm mùi Mực'); mark(40.5, -22, 2, 'sạp rau', 40, 'Rau sạch có mùi chó'); mark(37, -4.8, 2, 'sạp xôi', 45); mark(31, -15.5, 1.3, 'giỏ cà chợ', 35);
  pole(b, 48, -2.5);
  // Woven mats (chiếu) for the two anglers to sit on, with a fish basket beside each
  for (const [mx, mz] of [[73.4, -14], [86.6, -2]]) {
    b.floor(mx - 1.2, mz - 0.9, mx + 1.2, mz + 0.9, 0.022, '#d8b970'); b.floor(mx - 1.2, mz - 0.9, mx + 1.2, mz - 0.78, 0.026, '#a8452f'); b.floor(mx - 1.2, mz + 0.78, mx + 1.2, mz + 0.9, 0.026, '#a8452f');
    for (let k = 1; k < 5; k++) b.floor(mx - 1.2 + k * 0.48, mz - 0.78, mx - 1.16 + k * 0.48, mz + 0.78, 0.024, '#c4a25a');
    b.cyl(mx - 0.4, 0.02, mz + 1.25, 0.26, 0.2, 0.32, 9, '#b98e54'); b.cyl(mx - 0.4, 0.3, mz + 1.25, 0.2, 0.2, 0.03, 9, '#6f8f9a'); rounds.push({ x: mx - 0.4, z: mz + 1.25, r: 0.26, h: 0.35 });
  }

  // The east bank: five walled yards along the lane that carries on past the bridge
  compound(b, 97, -26, 113, -1, 'S', 105); house(b, 105, -22, 11, 5, 1); palm(b, 110, -5, 7); banana(b, 99, -24);
  b.bar([99, 0, -8], [99, 2.2, -8], 0.07, WOOD).bar([107, 0, -8], [107, 2.2, -8], 0.07, WOOD); b.quad(V3(99, 2.0, -8), V3(99, 1.0, -8), V3(107, 1.0, -8), V3(107, 2.0, -8), '#8fa89a').quad(V3(99, 1.0, -8), V3(99, 2.0, -8), V3(107, 2.0, -8), V3(107, 1.0, -8), '#8fa89a'); rounds.push({ x: 99, z: -8, r: 0.1 }, { x: 107, z: -8, r: 0.1 }); mark(107, -8, 1.6, 'lưới phơi bác Hai', 50, 'Lưới phơi thơm mùi sông');
  compound(b, 117, -26, 133, -1, 'S', 125); house(b, 125, -22, 11, 5, 1); banana(b, 119, -5); palm(b, 131, -4, 7.4);
  b.box(123, 0, -9.6, 1.8, 0.9, 0.7, '#3d6fa5').box(123, 0.9, -9.6, 2.0, 0.06, 0.9, '#e9dfc4').cyl(121.9, 0.96, -9.6, 0.18, 0.18, 0.7, 8, '#7cb342').cyl(124.1, 0.96, -9.6, 0.18, 0.18, 0.7, 8, '#7cb342'); solid(123, -9.6, 2.0, 0.9, 1.0); mark(123, -9.6, 1.8, 'xe nước mía', 60, 'Nước mía thêm vị Mực');
  compound(b, 97, 9, 113, 30, 'N', 105); house(b, 105, 26, 11, 5, -1); palm(b, 110, 13, 7.2); hay(b, 99, 25);
  for (const x of [101, 109]) { b.box(x, 0, 16, 2.4, 0.7, 1.4, '#b98e54'); for (let k = 0; k < 6; k++) b.ball(x - 0.9 + k * 0.36, 0.78, 16 + (k % 2 - 0.5) * 0.4, 0.2, 0.1, 0.2, ['#6f8f3a', '#8a6a3a', '#a7b34a'][k % 3], { det: 0 }); solid(x, 16, 2.4, 1.4, 0.7); } mark(109, 16, 1.8, 'nia thuốc thầy Tám', 45, 'Thuốc nam thêm vị chó');
  compound(b, 117, 9, 133, 30, 'N', 125); house(b, 125, 26, 11, 5, -1); banana(b, 119, 28); palm(b, 131, 13, 7); pole(b, 115.5, 10.5);
  compound(b, 137, -14, 151, 22, 'W', 4); house(b, 144.5, -9, 10, 5, 1); palm(b, 141, 16, 7.4); banana(b, 148, 17); hay(b, 147, 6);
  tree(b, 100, 36, 2.8); tree(b, 120, -32, 2.8, '#f0b632'); tree(b, 104, -36, 2.6); tree(b, 140, -30, 2.8); tree(b, 128, 40, 2.6);
  pole(b, 110, 7); pole(b, 132, 7); wire(b, [88, 7], [110, 7]); wire(b, [110, 7], [132, 7]);

  // Paddy fields south of the gate: mud dikes, rice in rows, a few flooded plots, buffaloes, egrets, scarecrows, a field hut
  b.floor(-98, 58, 74, 113, 0.006, '#a58d5a');
  const greens = ['#9cc04a', '#b7c44c', '#8db643'], cols: [number, number][] = [[-98, -76], [-74, -52], [-50, -28], [-26, -4], [4, 26], [28, 50], [52, 74]], rows: [number, number][] = [[60, 76], [78, 94], [96, 111]];
  cols.forEach(([x0, x1], ci) => rows.forEach(([z0, z1], ri) => {
    const wet = (ci * 3 + ri) % 5 === 0, gold = (ci + ri * 2) % 7 === 3;
    b.floor(x0, z0, x1, z1, 0.014, wet ? '#86b6b0' : gold ? '#d9bd55' : greens[(ci + ri) % 3]);
    if (wet) { WATER.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, r: 9 }); return; }
    for (let x = x0 + 0.6; x < x1 - 0.6; x += 1.7) b.floor(x, z0, x + 0.5, z1, 0.02, gold ? '#c4a744' : '#7fa83c');
    for (let k = 0; k < 42; k++) b.cyl(rr(x0 + 0.8, x1 - 0.8), 0, rr(z0 + 0.8, z1 - 0.8), 0.22, 0.03, rr(0.5, 0.8), 3, gold ? '#d9bd55' : '#a9c954', { jit: 0.05 });
  }));
  buffalo(b, -15, 68, 0.6); buffalo(b, -8, 72, -0.4, 0.7); buffalo(b, 38, 86, 2.2); buffalo(b, -62, 85, 1.5); buffalo(b, 62, 104, 0.3);
  mark(-15, 68, 2.2, 'con trâu ông Hai', 60, 'Trâu to mà vẫn phải nhường Mực'); mark(38, 86, 2.2, 'trâu cái bên đường', 60, 'Trâu đen, Mực ghi dấu');
  scarecrow(b, -38, 68); scarecrow(b, 40, 102); scarecrow(b, -64, 102);
  fieldHut(b, -36, 77); hay(b, 30, 77);
  for (const [x, z, a] of [[-18, 64, 0.5], [-20, 84, 2.2], [10, 66, 4], [34, 66, 1], [-55, 66, 3], [58, 84, 5], [46, 104, 2], [-80, 104, 0.3]]) egret(b, x, z, a);
  for (let x = -98; x <= 74; x += 7) bamboo(b, x, 113.5);
  for (let z = 60; z <= 112; z += 7) bamboo(b, -100, z);

  // Roads. A ring road round the village (brick alleys west and east, a road on the field side), the dike road along the edge of the paddies, dirt dikes between the plots.
  const CLAY = '#c9a36b', EDGE = '#8a7044';
  b.floor(-75.6, 4, -72.4, 53.6, 0.02, LANE, 'brick').floor(49.9, 4, 53.1, 53.6, 0.02, LANE, 'brick').floor(-75.6, 50.4, 53.1, 53.6, 0.02, LANE, 'brick');
  for (const x of [-40, 40]) b.floor(x - 1.4, 53.6, x + 1.4, 56.6, 0.02, CLAY);
  b.floor(-99, 56.4, 78, 59.9, 0.024, CLAY).floor(-99, 56.0, 78, 56.4, 0.026, EDGE).floor(-99, 59.9, 78, 60, 0.026, EDGE);
  b.floor(74, 58, 86, 113, 0, '#8fae4e').floor(74.9, 56.4, 78, 112, 0.024, CLAY).floor(74.5, 56.4, 74.9, 112, 0.026, EDGE).floor(78, 56.4, 78.4, 112, 0.026, EDGE);
  for (const z of [77, 95]) b.floor(-98, z - 1, 74.9, z + 1, 0.022, CLAY);
  for (const x of [-75, -51, -27, 27, 51]) b.floor(x - 1, 60, x + 1, 111, 0.022, CLAY);
  b.floor(-2.4, 58, 2.4, 113, 0.026, CLAY);
  for (let x = -90; x <= 70; x += 20) palm(b, x + (x % 40 ? 0 : 6), 55, 6.5 + (x % 3 === 0 ? 1 : 0)); // coconut palms along the dike
  for (let x = -84; x <= 72; x += 24) { b.ball(x, 0.03, 60.4, 0.5, 0.05, 0.3, '#7fa83c', { det: 0, jit: 0.04 }); pole(b, x + 3, 56.2); }
  // Shop boards: each stall shows what it sells on a board under its awning, and the workshops have a board on a post
  STALLS.forEach((t, i) => { const z = t.cz + t.f * 0.99; sign.add(7 + i, t.cx, 1.95, z, 2.9, 0.52, t.f > 0 ? 0 : Math.PI); });
  for (const [k, x, z, ry] of [[7, -88.6, 14, 0], [8, -81.4, 17.4, 0], [9, -58.2, 25.3, 0], [10, -80.4, -5.4, Math.PI], [11, 121.6, -8.6, Math.PI], [12, 103.4, 16.8, Math.PI], [13, 119.4, 12.6, Math.PI], [14, -84.6, -10, Math.PI]] as const) {
    for (const dx of [-0.9, 0.9]) b.bar([x + dx, 0, z], [x + dx, 2.0, z], 0.04, '#6a7075'); b.box(x, 1.55, z + (ry ? 0.05 : -0.05), 2.0, 0.66, 0.05, '#3a2a20'); sign.add(k, x, 1.55, z, 1.9, 0.56, ry); rounds.push({ x: x - 0.9, z, r: 0.1 }, { x: x + 0.9, z, r: 0.1 });
  }

  boxes.push({ x0: -200, x1: 200, z0: -200, z1: LIMIT.z0, h: 9 }, { x0: -200, x1: LIMIT.x0, z0: -200, z1: 200, h: 9 }, { x0: LIMIT.x1, x1: 200, z0: -200, z1: 200, h: 9 }, { x0: -200, x1: 200, z0: LIMIT.z1, z1: 200, h: 0 }, { x0: 86, x1: 200, z0: 58, z1: 200, h: 6 });
  b.floor(RICE.x - RICE.w / 2, RICE.z - RICE.d / 2, RICE.x + RICE.w / 2, RICE.z + RICE.d / 2, 0.035, '#e8bd45'); for (let i = 0; i < 6; i++) b.box(RICE.x - 1.9 + i * 0.76, 0.035, RICE.z, 0.16, 0.035, RICE.d - 0.3, '#f3d16a');
  const q = new Batch(); hay(q, NEST.x, NEST.z); const nest = new THREE.Mesh(q.single(), mats.plain); scene.add(nest); // its own mesh, because it shakes
  for (const m of b.meshes(mats)) scene.add(m);
  scene.add(sign.mesh());
  return { mats, nest };
}

/** One texture holding every written sign: the ad slots first, then plain boards [text, background, letters]. Each is 4 times as wide as high; res = pixels kept. */
export function signSheet(slots: { brand: string; line: string; bg: string; fg: string }[], boards: string[][], res = 1) {
  const H = 256, all = (slots.length + boards.length) * H, c = document.createElement('canvas'); c.width = 1024 * res; c.height = all * res;
  const g = c.getContext('2d')!; g.scale(res, res);
  const fit = (t: string, y: number, max: number, size: number, font: string) => { do { g.font = `${size}px ${font}`; size -= 2; } while (g.measureText(t).width > max); g.fillText(t, 512, y); };
  const paint = () => {
    g.textAlign = 'center'; g.textBaseline = 'middle';
    slots.forEach((s, i) => {
      g.fillStyle = s.bg; g.fillRect(0, i * H, 1024, H); g.strokeStyle = s.fg; g.lineWidth = 8; g.strokeRect(14, i * H + 14, 996, H - 28);
      g.fillStyle = s.fg; fit(s.brand, i * H + 112, 900, 150, 'Lalezar'); fit(s.line, i * H + 200, 880, 54, '"Be Vietnam Pro"');
    });
    boards.forEach(([t, bg, ink], k) => { const y = (slots.length + k) * H; g.fillStyle = bg; g.fillRect(0, y, 1024, H); g.strokeStyle = ink ?? '#e8bf58'; g.lineWidth = 10; g.strokeRect(12, y + 12, 1000, H - 24); g.fillStyle = ink ?? '#f5d57a'; fit(t, y + 138, 920, 200, 'Lalezar'); });
  };
  paint();
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  document.fonts.load('40px Lalezar', 'ƯƠỢ').then(() => document.fonts.ready).then(() => { paint(); tex.needsUpdate = true; });
  const p: number[] = [], n: number[] = [], u: number[] = [];
  return {
    add(row: number, x: number, y: number, z: number, w: number, h: number, ry: number) {
      const cs = Math.cos(ry), sn = Math.sin(ry), v1 = 1 - (row * H) / all, v0 = 1 - ((row + 1) * H) / all;
      const q = (a: number, b: number) => { p.push(x + (cs * a * w) / 2, y + (b * h) / 2, z - (sn * a * w) / 2); n.push(sn, 0, cs); u.push(a > 0 ? 1 : 0, b > 0 ? v1 : v0); };
      q(-1, -1); q(1, -1); q(1, 1); q(-1, -1); q(1, 1); q(-1, 1);
    },
    mesh() {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
      const m = new THREE.MeshLambertMaterial({ map: tex }); cutaway.add(m); return new THREE.Mesh(geo, m);
    },
  };
}

const STEP = 0.25;
const clears = (y: number, h: number) => h > 0.2 && y > h - STEP;
/** Height of whatever is under this spot for something at height y: ground, a wall top, a table... */
export function standY(x: number, z: number, y: number) {
  let g = groundY(x, z);
  for (const b of boxes) if (b.h - (b.y0 ?? 0) < 3 && b.h > g && clears(y, b.h) && x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1) g = b.h;
  for (const c of rounds) if (c.h && c.h > g && clears(y, c.h) && Math.hypot(x - c.x, z - c.z) < c.r) g = c.h;
  return g;
}
/** The wall (fence height) this spot is on, if any. */
export const wallAt = (x: number, z: number) => boxes.find((b) => b.h - (b.y0 ?? 0) > 1.2 && b.h - (b.y0 ?? 0) < 2.2 && x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1);
/** Push a circle out of walls. Returns true if something was touched. */
export function collide(p: { x: number; z: number; crawl?: boolean }, r: number, y = 0) {
  let hit = false;
  for (const b of boxes) {
    if ((b.low && p.crawl) || p.x < b.x0 - r || p.x > b.x1 + r || p.z < b.z0 - r || p.z > b.z1 + r) continue;
    const cx = Math.max(b.x0, Math.min(p.x, b.x1)), cz = Math.max(b.z0, Math.min(p.z, b.z1)), dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz);
    if (d >= r || clears(y, b.h)) continue;
    hit = true;
    if (d > 1e-5) { p.x = cx + (dx / d) * r; p.z = cz + (dz / d) * r; continue; }
    const L = p.x - b.x0, R = b.x1 - p.x, T = p.z - b.z0, B = b.z1 - p.z, m = Math.min(L, R, T, B);
    if (m === L) p.x = b.x0 - r; else if (m === R) p.x = b.x1 + r; else if (m === T) p.z = b.z0 - r; else p.z = b.z1 + r;
  }
  for (const c of rounds) {
    if (c.h && clears(y, c.h)) continue;
    const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), R = c.r + r;
    if (d < R && d > 1e-5) { p.x = c.x + (dx / d) * R; p.z = c.z + (dz / d) * R; hit = true; }
  }
  return hit;
}
/** True if a tall obstacle covers this spot (camera and sight checks). */
export const blocked = (x: number, z: number, y: number) => boxes.some((b) => b.h > y && x > b.x0 - 0.2 && x < b.x1 + 0.2 && z > b.z0 - 0.2 && z < b.z1 + 0.2);
