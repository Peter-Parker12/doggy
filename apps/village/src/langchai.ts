import * as THREE from 'three';
import ads from './ads.json';
import { sfx } from './audio';
import { Batch, rr } from './build';
import { Dog, Man, V, dist, ease, rand, shape, type ManDef, type Mission } from './game';
import { H, basket, block, boards, boat, coracle, cottage, deck, fresh, mark, post, relief, sea } from './kit';
import { pick, type L } from './lines';
import type { MapArt } from './minimap';
import { Tour, type Spot, type Tale } from './tour';
import { el, pop, say } from './ui';
import { land, marks, motorbike, palm, pole, wire } from './world';

/** Map 3, a fishing village on the Thanh Hoá coast. The sea is east. x = east, z = south, metres. */
const shore = (z: number) => 14 + Math.sin(z * 0.11) * 1.6;
const ground = (x: number, z: number) => {
  const d = x - shore(z), hill = Math.max(0, -z - 36), west = Math.max(0, -48 - x); if (hill && x < 40) return Math.min(9, hill * 0.75) * (0.7 + 0.3 * Math.sin(x * 0.3)) * Math.min(1, Math.max(0, (34 - x) / 10)) - (d > 0 ? 0.6 : 0);
  if (d < -9) return west * 0.35; if (d < 0) return -0.16 * ((d + 9) / 9) ** 2; return Math.max(-2.6, -0.16 - d * 0.13);
};
/** Where Vện has been, in order; the last one is the basket boat he slept in. */
const CLUES: { x: number; z: number; t: string }[] = [
  { x: -13.4, z: -6.6, t: 'Mùi Vện đây rồi! Nó nhảy xuống ở đuôi xe này.' }, { x: -2, z: -15.4, t: 'Nó ăn vụng cá ở sạp này. Bị rượt nữa.' }, { x: 3.4, z: 5.6, t: 'Nó tè vào cái thúng này. Đúng giọng Vện.' }, { x: -4.4, z: 24.6, t: 'Nó gặm mất nửa con mực khô rồi chê mặn.' }, { x: 6.4, z: 21, t: 'Lông Vện! Nó ngủ trong cái thúng này.' },
];
const BED3 = { x: 7.6, z: 22 }, GRILL = { x: -5.4, z: 13.2 }, CAT_HOME = { x: 9.4, z: 35.6 }, NETS = [{ x: 4.6, z: -5.4 }, { x: 11, z: -1.2 }, { x: 4.4, z: 0.6 }], RACKS: { x: number; z: number }[] = [];
const LANDING = [{ x: 11.4, z: 5 }, { x: 12, z: 28.4 }, { x: 11.6, z: 38.6 }], SHOES = [{ x: 10.4, z: 14.4, who: 3 }, { x: -25, z: 31, who: 5 }];
const NGAN = 0, MAN = 2;

function build(scene: THREE.Scene) {
  const mats = fresh({ x0: -45, x1: 34, z0: -35, z1: 48 }, [{ x: -13.6, z: 10.4, r: 1.3 }, { x: -27.4, z: -9, r: 1.3 }], BED3), b = new Batch(32), glow = new Batch();
  relief(b, ground, (x, z, y) => (x > shore(z) - 16 && y < 0.5 ? (y < -0.1 ? '#cdb684' : '#efdcae') : y > 0.6 ? (Math.sin(x * 0.8) + Math.sin(z) > 0.6 ? '#8d8f86' : '#7f9a52') : Math.abs(x + 20) < 3 ? '#a9a39a' : '#cfc08a'));
  const water = sea(scene, '#8fd3c4', '#2f86a6');
  // The road, and the lorry that comes down from Sài Gòn every night
  b.floor(-22.6, -40, -17.4, 60, 0.02, '#8b8f92'); for (let z = -36; z < 48; z += 4) b.floor(-20.1, z, -19.9, z + 2, 0.03, '#f2e9c8');
  b.at(-13.4, 0, -11.4, 0); b.box(0, 0.45, -0.7, 2, 0.16, 4.8, '#3a4048').box(0, 0.6, 2.1, 2, 1.7, 1.5, '#2f7fb0').box(0, 1.5, 2.87, 1.7, 0.6, 0.04, '#bfe0ea').box(0, 0.6, -1.1, 2.1, 0.9, 3.9, '#dfe6ea'); for (let i = 0; i < 4; i++) b.box(-0.5 + (i % 2), 1.5, -2 + (i >> 1) * 1.4, 0.85, 0.4, 1.1, ['#e9f1ee', '#5aa3c4'][i % 2]); for (const s of [-1, 1]) for (const z of [-2, 1.9]) b.cyl(s * 0.95 - 0.12, 0.42, z, 0.42, 0.42, 0.26, 10, '#1c1c1f', { rz: -H }); b.origin(); block(-13.4, -11.7, 2.1, 5.6, 2.3); mark(-12.3, -9.4, 1.2, 'bánh xe cá', 60, 'Xe này chở tao tới, cảm ơn nhé');
  // Fish market: open hall, tables, baskets
  b.box(-1, 0, -15.5, 14.6, 0.08, 13, '#a9b2b4', { tex: 'stone' }); for (const x of [-7.6, -1, 5.6]) for (const z of [-21, -15.5, -10]) { if (x === -1 && z === -15.5) continue; b.cyl(x, 0, z, 0.16, 0.14, 3.5, 7, '#e9e4d8'); post(x, z, 0.18); }
  b.gable(-1, 3.5, -15.5, 14, 11.6, 2, '#4f8fa8', '#e9e4d8', 0.7);
  for (const [x, z, c] of [[-4.6, -18, '#9fb6c4'], [2.4, -18, '#e08a72'], [-4.6, -13, '#c9d3d8'], [2.4, -12.6, '#7f97a8']] as const) { b.box(x, 0.62, z, 3, 0.1, 1.3, '#d9dfe0').box(x, 0, z, 2.6, 0.62, 0.9, '#6f8f9c'); for (let i = 0; i < 9; i++) b.ball(x - 1.2 + (i % 5) * 0.6, 0.77, z - 0.3 + (i % 2) * 0.55, 0.24, 0.07, 0.1, c, { det: 0, ry: i, jit: 0.05 }); block(x, z, 3, 1.3, 0.76); }
  for (const [x, z, c] of [[-0.4, -10.4, '#9fb6c4'], [0.6, -10.8, '#e08a72'], [-6.6, -9, '#c9d3d8'], [4.6, -9.4, '#9fb6c4'], [13, -14.3, '#c9d3d8'], [20.4, -16.8, '#9fb6c4']] as const) basket(b, x, x > 6 ? 0.6 : 0, z, c, 1.1);
  // The jetty
  deck(b, 5.9, -17.4, 7.1, -13.6, 0.21); deck(b, 7.1, -17.4, 8.3, -13.6, 0.42); deck(b, 8.3, -17.4, 31, -13.6, 0.62); for (const [x, z] of [[14, -17.2], [22, -13.8], [30.6, -17.2], [30.6, -13.8]]) { b.cyl(x, 0.5, z, 0.16, 0.13, 0.75, 7, '#7a4f2c'); post(x, z, 0.16); } mark(30.4, -15.5, 1.5, 'mũi cầu tàu', 70, 'Từ đây ra khơi là của tao'); mark(14, -17.2, 1.2, 'cọc buộc tàu', 35);
  const moored = (x: number, z: number, ry: number, c: string, s: string, L = 8) => { b.at(x, -0.1, z, ry); boat(b, c, s, L); b.origin(); block(x, z, L * 0.32, L * 0.92, 0.9, ry); };
  moored(17, -10.8, H, '#2f7fb0', '#d5402b'); moored(25.4, -10.6, H, '#2f7d6a', '#f2b92c', 7); moored(19, -20.6, -H, '#c8472f', '#2f6fae', 9); moored(27.6, -20.4, -H, '#3a6f9c', '#e9e4d8', 7);
  for (const [x, z, a, c] of [[60, -30, 0.6, '#2f7fb0'], [52, 12, 2, '#c8472f'], [66, 40, 1, '#2f7d6a']] as const) { b.at(x, -0.1, z, a); boat(b, c, '#f2b92c', 9); b.origin(); }
  // Basket boats on the sand, oars leaning
  for (const [x, z, s] of [[3.4, 6.8, 1], [6, 8.6, 1.05], [2.6, 10.8, 1], [BED3.x, BED3.z, 1.15], [4.6, 18.4, 1], [9.4, 33.4, 1], [7, 41, 1.05]]) { coracle(b, x, land.floor(x, z), z, s); post(x, z, 0.95 * s, 0.5 * s); } mark(3.4, 6.8, 1.9, 'thúng của ông Lực', 40, 'Thúng có mùi mới rồi'); mark(7, 41, 1.9, 'thúng cuối bãi', 40);
  for (const [x, z] of [[7, 5.6], [5.8, 19.4]]) b.bar([x, 0, z], [x - 1.1, 0.75, z + 0.6], 0.03, '#a9784c', 5).box(x, 0, z, 0.2, 0.05, 0.4, '#a9784c');
  // Heaps of net
  for (const n of NETS) { for (let i = 0; i < 9; i++) { const a = i * 0.7, r = i ? 0.75 : 0; b.ball(n.x + Math.cos(a) * r, 0.05, n.z + Math.sin(a) * r, 0.65, i ? 0.32 : 0.62, 0.65, ['#3f8f7d', '#4aa58f', '#367c6d'][i % 3], { det: 0, ry: i, jit: 0.04 }); } for (let i = 0; i < 6; i++) b.ball(n.x + Math.cos(i) * 1.05, 0.2, n.z + Math.sin(i) * 1.05, 0.12, 0.12, 0.12, '#f07a2c', { det: 0 }); post(n.x, n.z, 0.95, 0.6); }
  for (let i = 0; i < 2; i++) { const z = -2.5 + i * 6; b.bar([-1.4, 0, z], [-1.4, 2, z], 0.05, '#8c6a3a').bar([3, 0, z], [3, 2, z], 0.05, '#8c6a3a').bar([-1.4, 1.95, z], [3, 1.95, z], 0.03, '#8c6a3a'); for (let k = 0; k < 11; k++) b.bar([-1.4 + k * 0.44, 1.95, z], [-1.2 + k * 0.4, 0.35, z + 0.25], 0.014, '#3f8f7d', 3); for (let k = 1; k < 5; k++) b.bar([-1.4, 1.95 - k * 0.38, z + 0.05 * k], [3, 1.95 - k * 0.38, z + 0.05 * k], 0.012, '#3f8f7d', 3); post(-1.4, z, 0.1); post(3, z, 0.1); }
  // Drying racks
  RACKS.length = 0; for (const z of [27, 31, 35]) for (const x of [-6.4, -1.4]) { RACKS.push({ x, z }); b.box(x, 0.6, z, 3.4, 0.05, 1.7, '#c79a5a'); for (const s of [-1, 1]) for (const q of [-1, 1]) b.bar([x + s * 1.5, 0, z + q * 0.7], [x + s * 1.5, 0.62, z + q * 0.7], 0.045, '#8c6a3a', 4); for (let i = 0; i < 18; i++) b.box(x - 1.45 + (i % 6) * 0.58, 0.655, z - 0.55 + Math.floor(i / 6) * 0.55, 0.42, 0.035, 0.17, i % 3 ? '#c9b48e' : '#e0a58a', { ry: 0.4, jit: 0.06 }); block(x, z, 3.4, 1.7, 0.66); } mark(-8.4, 35, 1.2, 'giàn phơi cá', 45, 'Mực khô vị Mực');
  // Bà Ngần's grill
  b.box(GRILL.x, 0, GRILL.z, 2.6, 0.6, 1, '#8f5b36').box(GRILL.x, 0.6, GRILL.z, 2.8, 0.05, 1.2, '#c43a26'); block(GRILL.x, GRILL.z, 2.7, 1.1, 0.65); b.box(GRILL.x - 2.6, 0, GRILL.z, 1.2, 0.55, 0.6, '#5c4335').box(GRILL.x - 2.6, 0.55, GRILL.z, 1.1, 0.04, 0.5, '#ff8a3c'); block(GRILL.x - 2.6, GRILL.z, 1.2, 0.6, 0.6); b.cyl(GRILL.x + 0.6, 2.3, GRILL.z - 0.5, 2.3, 0.05, 0.6, 8, '#2f7d4f').cyl(GRILL.x + 0.6, 0, GRILL.z - 0.7, 0.05, 0.04, 2.7, 5, '#cfd3d6'); for (const [x, c] of [[-1.6, '#d5402b'], [1.8, '#2f6fae']] as const) b.box(GRILL.x + x, 0, GRILL.z + 1.5, 0.42, 0.32, 0.42, c);
  // Houses
  const W = ['#e8d3a4', '#a9d0c8', '#efc6a0', '#c3d6e2', '#e6e0cc'], R = ['#bd6844', '#a85f3f', '#c4764e'], D = ['#3f7d8f', '#2f7d4f', '#8a4f3a'];
  [-29, -16, -2, 12, 26, 41].forEach((z, i) => cottage(b, -31, z, 9, 7, H, W[i % 5], R[i % 3], D[i % 3])); [[-13, 2.6], [-13, 17], [-13, 27.5], [-13, 41]].forEach(([x, z], i) => cottage(b, x, z, 8, 6, H, W[(i + 2) % 5], R[(i + 1) % 3], D[(i + 1) % 3])); cottage(b, -12, -28, 9, 7, 0, W[1], R[0], D[2]);
  for (const [x, z] of [[-13.6, 10.4], [-27.4, -9]]) { b.cyl(x, 0, z, 0.5, 0.55, 0.7, 10, '#9aa7ac').cyl(x, 0.7, z, 0.46, 0.46, 0.02, 10, '#4f8794'); post(x, z, 0.52, 0.72); } mark(-13.6, 10.4, 1.3, 'lu nước mưa', 35);
  // The small temple at the end of the beach
  b.box(-1, 0, 43.6, 6, 0.3, 4.6, '#c9b49a', { tex: 'stone' }).box(-1, 0.3, 44.4, 4.4, 2.1, 2.4, '#e8c46a'); b.templeRoof(-1, 2.4, 44, 6.6, 5, 1.7, '#b5432f'); for (const s of [-1, 1]) b.cyl(-1 + s * 2, 0.3, 42.2, 0.14, 0.13, 2.2, 8, '#a8301c'); b.box(-1, 0.3, 43.18, 1.3, 1.7, 0.06, '#8f2f20'); block(-1, 44.2, 5, 3.2, 4);
  // Trees and posts
  const pine = (x: number, z: number, h = 6) => { b.bar([x, land.floor(x, z), z], [x + 0.3, h, z + 0.1], 0.16, '#7d6248', 5, 0.07); for (let i = 0; i < 5; i++) b.ball(x + 0.25 + Math.sin(i * 2.2) * 0.6, h * (0.45 + i * 0.13), z + Math.cos(i * 2.2) * 0.6, 1.25 - i * 0.14, 0.7, 1.25 - i * 0.14, i % 2 ? '#5f8258' : '#6f9463', { det: 0, ry: i, jit: 0.03 }); post(x, z, 0.24); };
  for (const [x, z] of [[-7.4, 21], [-8.4, 5], [-7, 40], [2.4, 39], [6, -24.4], [-7.6, -25], [-3, -29]]) pine(x, z, rr(5.6, 7)); for (const [x, z, h] of [[1.4, 15.6, 6], [8.6, 26.4, 6.6], [-24.6, 5, 7], [-25, 19.6, 7], [-24.6, -22, 6.4], [-39, 5, 7], [-9, 47, 7]]) palm(b, x, z, h);
  const P = [[-16.4, -24], [-16.4, -2], [-16.4, 22], [-16.4, 44]]; P.forEach(([x, z]) => pole(b, x, z)); P.slice(1).forEach((q, i) => wire(b, P[i], q));
  b.at(-16.2, 0, 8, 0.2); motorbike(b, '#2f7d4f'); b.origin(); block(-16.2, 8, 0.8, 1.7, 0.76); mark(-16.2, 8, 1.4, 'xe của cô Mận', 80, 'Xe thơm mùi mắm, giờ thêm mùi tao');
  // Lighthouse on the headland
  const hy = land.floor(6, -50); b.cyl(6, hy - 1, -50, 2, 1.3, 10, 12, '#f3efe2').cyl(6, hy + 3, -50, 1.76, 1.62, 1.8, 12, '#d5402b').cyl(6, hy + 9, -50, 1.7, 1.7, 0.2, 12, '#4a3a2c').cyl(6, hy + 9.2, -50, 1, 1, 1.4, 10, '#bfe0ea').cyl(6, hy + 10.6, -50, 1.3, 0.1, 1, 10, '#d5402b'); glow.ball(6, hy + 9.9, -50, 1.05, 0.75, 1.05, '#fff1a8');
  for (const [x, z] of [[-27.4, -16], [-27.4, 12], [-27.4, 26], [-9.9, 17], [-9.9, 27.5]]) glow.box(x + (x < -20 ? 0.12 : 0.15), 1.2, z + 2.2, 0.05, 0.8, 1, '#ffd98a'); for (const x of [-4.6, 2.4]) { b.cyl(x, 2.75, -15.5, 0.24, 0.05, 0.16, 8, '#e9e4d8'); glow.ball(x, 2.7, -15.5, 0.13, 0.13, 0.13, '#fff3c0', { det: 0 }); }
  const s = boards(b, ads.langchai, [['CHỢ CÁ GÂU BIỂN', '#1f4f7a', '#fff3c0'], ['LÀNG CHÀI GÂU BIỂN', '#7c1f14', '#f5d57a'], ['CÁ NƯỚNG BÀ NGẦN', '#c43a26', '#ffe9b0']]);
  s.put(4, -1, 3.75, -9.1, 6, 0, false); s.put(0, 4.4, 3.05, -9.2, 3.4, 0, false); s.put(1, -23.8, 2.5, 34, 4.4, H); s.put(2, -9.8, 2.6, 8, 3.6, H); s.put(3, 12, 2.6, -17.3, 3.2, 0, false); b.bar([10.8, 0.6, -17.35], [10.8, 3, -17.35], 0.05, '#6b5138').bar([13.2, 0.6, -17.35], [13.2, 3, -17.35], 0.05, '#6b5138'); s.put(5, -23.8, 2.6, -32, 4.6, H * 0.2); s.put(6, GRILL.x + 0.2, 2.1, GRILL.z - 0.85, 2.6, 0, false);
  for (const m of b.meshes(mats)) scene.add(m); scene.add(s.mesh()); const g = new THREE.Mesh(glow.single(), new THREE.MeshBasicMaterial({ vertexColors: true })); g.visible = false; scene.add(g); return { mats, night: [g], water };
}

const SAY: Partial<typeof L> = {
  startle: ['Ối giời ơi!', 'Hú hồn!', 'Rơi cả rổ cá!', 'Con chó nào đây?'], chase: ['Trả cá đây!', 'Đứng lại!', 'Chó nhà ai?', 'Bắt nó!'], giveUp: ['Thôi, con cá thôi mà.', 'Chạy trên cát mệt quá.', 'Mai tao khoá chạn!'],
  begNo: ['Hết cá rồi!', 'Để người ta còn bán.', 'Vừa cho rồi còn gì!'], beg: ['Đây, con cá nhỏ thôi nhé.', 'Nhìn mắt nó kìa.', 'Ăn cẩn thận kẻo hóc.'], chorus: ['Cả bến loạn rồi!', 'Để người ta ngủ!', 'Sủa gì mà vang cả biển!'],
  gooseStart: ['Meo... Bến này là của bọn tao.', 'Chó mà cũng đòi ăn cá?', 'Lũ em, xem anh đây này!'], goose: ['Meo. Đi nhẹ thôi.', 'Nhìn gì? Cá này có chủ.', 'Bến này tao trông.'], gooseLost: ['Meo... thôi, chia đôi cá nhé?', 'Đại ca xơi con nục này không?', 'Em để phần đại ca rồi.'],
  foeHit: ['Meo! Trúng rồi!', 'Chậm quá!', 'Cào nhẹ thôi mà!'], foeWin: ['Về bờ mà ngủ!', 'Chó thì biết gì về cá!'], foeBored: ['Ơ, bỏ đi à?', 'Sợ nước à?'], sleep: ['Khò... sóng ru êm quá...', 'Mơ thấy cá nục kho...', 'Zzz...'],
};
const HINT: Record<string, string> = { an: 'Gió đổi chiều rồi, ngửi xem.', toi: 'Ê, chó lạ! Lại đây.', mui: 'Dí mũi xuống cát mà ngửi. Mùi đâu thì theo đó.', thung: 'Bạn mày ngủ trong thúng. Thử đi, êm lắm.', thuyen: 'Sủa ba nhịp liền, thuyền nghe là vào.', dep: 'Dép nào cũng có mùi chủ. Ngửi rồi mang trả.', canuong: 'Bà Ngần ném dép xa lắm đấy!', phoi: 'Mèo sợ nhất là chó phi tới. Sủa cũng được.', meo: 'Con Mun hay lao. Đứng trước đống lưới mà nhử.', hoi: 'Mun biết hết chuyện ở bến đấy. Hỏi đi.', tudo: 'Biển hôm nay lặng nhỉ.' };

interface Cat { q: Dog; st: 'in' | 'eat' | 'run' | 'wait'; t: number; at: { x: number; z: number } }

/** Mực learns to follow a smell. New here: the smell trail, waves that carry him ashore, and cats. */
export class LangChai extends Tour {
  declare cats: Cat[]; declare lost: number; declare fleet: { m: THREE.Mesh; k: number; home: { x: number; z: number } }[]; declare shoesOut: THREE.Mesh[]; declare foam: THREE.Mesh; declare waveT: number; declare rode: boolean; declare ship: THREE.Mesh; declare grilled: THREE.Mesh;
  protected override get key() { return 'doggy.langchai.v1'; }
  protected override place() { const w = build(this.scene); this.night = w.night; this.water = w.water; return w.mats; }
  protected override cast(mat: THREE.Material) {
    const cat = (name: string, fur: string, belly: string, x: number, z: number, s = 0.72) => { const q = new Dog(name, { fur, belly, accent: belly, collar: '', kind: 'cat', scale: s, thin: 0.92 }, mat, x, z); q.voice = 'cat'; return q; };
    this.cats = ([['Mướp', '#a98a5c', '#efe3c8'], ['Vàng Hoe', '#e8a24c', '#fff1d8'], ['Khoang', '#f4efe4', '#ffffff'], ['Tro', '#8f959c', '#dfe3e6']] as const).map(([n, a, c], i) => ({ q: cat(n, a, c, CAT_HOME.x + i * 0.9, CAT_HOME.z + (i % 2)), st: 'wait', t: i * 1.5, at: { x: 0, z: 0 } })); this.lost = 0; this.waveT = 0; this.rode = false;
    const men: ManDef[] = [
      { name: 'Bà Ngần cá nướng', look: { shirt: '#b5486a', pants: '#2a2523', hair: '#8d8580', hat: 'bun', hold: 'fan' }, x: GRILL.x - 0.8, z: GRILL.z - 1.4, yaw: 0, rest: 'idle', gives: 1, angry: true, lick: 'Tay bà toàn mùi cá, thích hả?', lines: ['Cá nục nướng đây!', 'Lửa to quá, cháy mất vây.', 'Đứa nào rình chạn của bà?'] },
      { name: 'Ông Lực đan lưới', look: { shirt: '#6d8fb3', pants: '#4b4540', hair: '#e9e6e0' }, x: 0.8, z: -1.2, yaw: 0, rest: 'sit', gives: 1, lick: 'Ơ, rối cả mắt lưới của ông!', lines: ['Mắt lưới phải đều tay.', 'Con Mun nó mắc lưới tôi suốt.', 'Biển đẹp thế này, mai được cá.'] },
      { name: 'Cô Mận phơi cá', look: { shirt: '#e58a2e', pants: '#3b2b52', hat: 'non' }, x: -3.9, z: 29, rest: 'idle', gives: 2, route: [[-3.9, 25], [-3.9, 37], [-9.2, 37], [-9.2, 25]], lick: 'Tay cô mặn lắm, liếm gì!', lines: ['Nắng này hai hôm là khô.', 'Mèo ở đâu ra lắm thế!', 'Trông hộ cô mẻ cá nhé.'] },
      { name: 'Anh Hải đi biển', look: { shirt: '#2f6fae', pants: '#2d333d', hat: 'cap', cap: '#d5402b' }, x: 12, z: -15, yaw: -H, rest: 'idle', gives: 1, lick: 'Khoẻ thế, đi biển với anh không?', lines: ['Đêm qua sóng to gớm.', 'Ai thấy chiếc dép của tôi đâu không?', 'Bốn giờ sáng là thuyền về.'] },
      { name: 'Bé Sóng', look: { shirt: '#ff8fb0', pants: '#2f6fae', scale: 0.7, hat: 'bun' }, x: 2, z: 20, rest: 'idle', gives: 1, route: [[2, 20], [8, 16], [10, 25], [3, 23]], lick: 'Hí hí, nhột quá!', lines: ['Em nhặt được vỏ ốc này!', 'Chó ơi, đắp lâu đài cát đi!', 'Sóng tới kìa, chạy mau!'] },
      { name: 'Chú Quyền xe cá', look: { shirt: '#e9e4d8', pants: '#39424f', hat: 'cap', cap: '#2f7fb0', belly: 1.3 }, x: -11, z: -8, yaw: H, rest: 'idle', lick: 'Ơ con này đi nhờ xe chú đây mà!', lines: ['Lại sắp chạy chuyến nữa.', 'Mất toi một chiếc dép.', 'Có con vện vện cũng nhảy xe này.'] },
      { name: 'Cụ Vạn', look: { shirt: '#efe6d2', pants: '#5a4a3c', hair: '#f4f1ea', hold: 'fan' }, x: 3.4, z: 43, yaw: Math.PI, rest: 'sit', gives: 2, lick: 'Hà hà, ngoan, ngoan.', lines: ['Cụ nghe sóng là biết thời tiết.', 'Đêm nay có người về muộn.', 'Chó khôn thì người mừng.'] },
    ];
    this.crew(mat, { say: SAY, hints: HINT, ranks: ['Chó xe cá', 'Chó quen bến', 'Chó đi biển', 'Mũi thính nhất bãi', 'Đại ca bến cá'], count: ['hi', 'clue', 'nap', 'land', 'dep', 'ca', 'meo', 'wave'], home: { x: -5, z: 3, yaw: Math.PI }, den: { id: 'meo', x: 7.6, z: -3, r: 6.5 }, men,
      guide: new Dog('Cát', { fur: (x, y, z) => (y > 0.08 && Math.abs(x) < 0.12 && z < 0.2 ? '#6b452a' : '#c58a4c'), belly: '#f3dcb4', accent: '#7a4f30', collar: '#2f8f9c' }, mat, -4, -3.4), boss: cat('Mun', '#26242b', '#3a3742', 7.6, -3, 1.32), more: this.cats.map((c) => c.q) });
    this.hello = 'Quá giang xe cá, tới biển rồi'; this.tough = 'Nó cào! Né đã.'; this.gate = { x: GRILL.x, z: GRILL.z + 1.4, label: 'Ngay quán cá nướng!', who: NGAN, cry: 'Ối, chỗ người ta ăn uống!' };
    const fish = (c: string) => shape((b) => { b.ball(0, 0.06, 0, 0.2, 0.055, 0.075, c).quad(V(-0.17, 0.06, 0), V(-0.32, 0.12, 0.05), V(-0.32, 0.0, -0.05), V(-0.17, 0.06, 0), c).ball(0.13, 0.09, 0.04, 0.018, 0.018, 0.018, '#17120f', { det: 0 }); }), shoe = shape((b) => { b.ball(0, 0.04, 0, 0.09, 0.03, 0.2, '#3f8fd0').box(0, 0.07, 0.05, 0.16, 0.035, 0.04, '#f2b92c'); }), brown = fish('#b5702c');
    this.many('ca', fish('#8fb0c4'), 14); this.food('ca', 18, [[-9.4, -14], [8.4, 12], [-1, 22.4], [1.6, 35], [-24, 41], [-26, -22], [26, -15.6, 0.62]]); this.food('bone', 16, [[-24.6, 12.4], [-9, 32], [4, 26], [-16, -30], [-38, 20]]); this.food('banhmi', 20, [[-24, -4], [-8.4, 44]]);
    this.carries('ca', brown); this.carries('dep', shoe, -0.1, 0.24); this.grilled = this.prop(brown, GRILL.x - 0.5, GRILL.z, 0.66); this.shoesOut = SHOES.map((s) => this.prop(shoe, s.x, s.z, 0, 1));
    this.fleet = LANDING.map((l, i) => { const m = this.prop(shape((b) => boat(b, ['#2f7fb0', '#c8472f', '#2f7d6a'][i], ['#f2b92c', '#e9e4d8', '#d5402b'][i], 7)), 46, l.z, -0.1, -H); m.visible = false; return { m, k: 0, home: { x: 46, z: l.z + (i - 1) * 6 } }; }); this.ship = this.prop(shape((b) => boat(b, '#2f6fae', '#d5402b', 9)), 24, -5, -0.1); this.ship.visible = false;
    const f = new THREE.PlaneGeometry(1, 100, 2, 50); f.rotateX(-H); f.translate(0, 0, 8); const p = f.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * (0.7 + 0.4 * Math.sin(p.getZ(i) * 0.9)) + shore(p.getZ(i))); this.foam = new THREE.Mesh(f, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8, depthWrite: false })); this.foam.position.y = -0.09; this.scene.add(this.foam);
  }
  protected override jobs(): Mission[] {
    const near = this.nearest.bind(this), x = () => this.x, foe = () => (this.foe ? (this.foe.st === 'daze' ? 'Nó choáng rồi, cắn!' : this.foe.st === 'wind' ? 'Né ngay!' : '') : 'Ra bãi lưới cạnh cầu tàu'), clue = () => CLUES[Math.min(4, x().clue)];
    return [
      { id: 'toi', note: 'Buổi chiều', sky: 2, title: 'Mùi gì mặn thế', text: () => 'Con chó lông cát trước chợ đang hít hít về phía mình. Lại chào hỏi xem.', prog: () => '', done: () => x().hi > 0, at: () => this.ven },
      { id: 'mui', sky: 2, title: 'Lần theo mùi Vện', text: () => 'Bấm Ngửi (nút vàng) để thấy vệt mùi, rồi chạy theo. Tới nơi thì ngửi tiếp.', prog: () => `${x().clue}/5 dấu`, done: () => x().clue >= 5, at: () => (this.smell.t > 0 ? clue() : null) },
      { id: 'thung', note: 'Trời tối', sky: 3, title: 'Ngủ trong thúng', text: () => 'Tối rồi. Vào đúng cái thúng Vện đã nằm mà ngủ một giấc, chờ thuyền về.', prog: () => '', done: () => x().nap > 0, at: () => BED3 },
      { id: 'thuyen', note: 'Bốn giờ sáng', sky: 4, title: 'Đón thuyền về', text: () => 'Thuyền không thấy bờ. Đứng vào chỗ mũi tên rồi sủa đúng nhịp ba tiếng để gọi vào.', prog: () => `${this.fleet.filter((f) => f.k >= 1).length}/3 thuyền`, done: () => this.fleet.every((f) => f.k >= 1), at: near(() => LANDING.filter((_, i) => !this.fleet[i].k)), start: () => { for (const f of this.fleet) f.k = 0; } },
      { id: 'dep', note: 'Buổi sáng', sky: 0, title: 'Dép này của ai', text: () => (this.carry === 'dep' ? 'Ngửi dép xem mùi dẫn tới ai, rồi lại gần bấm Trả.' : 'Trên bãi có chiếc dép lạc. Lại gần rồi bấm Tha.'), prog: () => `${x().dep}/2 chiếc`, done: () => x().dep >= 2, at: () => (this.carry === 'dep' ? (this.smell.t > 0 ? this.men[SHOES[x().dep]?.who ?? 3] : null) : SHOES[x().dep] ?? null) },
      { id: 'canuong', note: 'Buổi trưa', sky: 1, title: 'Trộm cá nướng', text: () => (this.carry === 'ca' ? 'Chạy! Tha cá về chỗ Cát, né dép.' : 'Cát thèm cá nướng của bà Ngần. Rình lúc bà quay đi rồi bấm Trộm.'), prog: () => `${this.got('ca')}/2 con`, done: () => this.got('ca') >= 2, at: () => (this.carry === 'ca' ? this.ven : GRILL) },
      { id: 'phoi', sky: 1, title: 'Giữ mẻ cá phơi', text: () => 'Lũ mèo bến cảng mò tới giàn phơi của cô Mận. Phi thẳng vào chúng hoặc sủa cho chạy.', prog: () => `Đuổi ${Math.min(10, this.got('meo'))}/10, mất ${this.lost}/6 con cá`, done: () => this.got('meo') >= 10, at: () => { let b = null, t = 1e9; for (const c of this.cats) if (c.st === 'in' || c.st === 'eat') { const e = dist(c.q, c.at); if (e < t) { t = e; b = c.q; } } return b ?? { x: -3.9, z: 31 }; }, start: () => { this.lost = 0; this.cats.forEach((c, i) => { c.st = 'wait'; c.t = 1 + i * 1.6; }); } },
      { id: 'meo', note: 'Chiều xuống', sky: 2, title: 'Mèo trùm bến cảng', text: () => 'Mun nhanh lắm, cắn thẳng là bị cào. Đứng trước đống lưới cho nó lao vào mắc lưới, rồi hãy Cắn.', prog: foe, done: () => this.n.goose > this.b0.goose, at: () => this.goose },
      { id: 'hoi', sky: 2, title: 'Hỏi tin của Vện', text: () => 'Mun chịu thua rồi. Lại gần rồi bấm nút vàng để hỏi chuyện.', prog: () => '', done: () => false, at: () => this.goose },
      { id: 'tudo', sky: 0, title: 'Tự do quậy', text: () => 'Cắm cờ hết làng chài để thành đại ca bến cá.', prog: () => `${marks.filter((m) => m.mine).length}/${marks.length} chỗ`, done: () => false, at: near(() => marks.filter((m) => !m.mine)) },
    ];
  }
  protected override enter() {
    const m = super.enter(), v = this.ven, w = ({ toi: [-4, -3.4], mui: [-4, -3.4], thung: [5, 24], thuyen: [8.4, 17], dep: [6, 12], canuong: [3.4, 36], phoi: [-9.4, 31], meo: [0.6, 2.4], hoi: [0.6, 2.4], tudo: [-3, 6] } as Record<string, number[]>)[m.id];
    if (w) { v.x = w[0]; v.z = w[1]; } this.hold(''); for (const [i, f] of this.fleet.entries()) { f.m.visible = m.id === 'thuyen'; if (m.id !== 'thuyen') f.k = 0; void i; } return m;
  }
  protected override spots(): Spot[] {
    const d = this.dog, x = this.x, out: Spot[] = [], on = (q: { x: number; z: number }, r: number, label: string, icon: string, run: () => void, hot = true) => out.push({ x: q.x, z: q.z, r, label, icon, hot, run }), m = this.mid;
    if (m === 'toi') return [this.greet([[true, 'Mày thơm mùi Sài Gòn. Tao là Cát, chó Lài.'], [false, 'Tao tìm thằng Vện, lông vện, đi xe cá xuống đây.'], [true, 'Có mùi lạ thật! Mũi tao chưa sai bao giờ.'], [true, 'Để tao dạy: dí mũi xuống cát, hít một hơi.']], () => { x.hi++; })];
    if (m === 'mui' && !this.act && x.clue < 5) { const c = CLUES[x.clue]; on(c, 1.9, 'Ngửi', 'sniff', () => { this.act = { type: 'sniff', t: 0, dur: 1.2, then: () => { x.clue++; this.smell.t = 0; say(d, c.t, 3.4); this.add(60, 'Đúng mùi!', d.pos()); this.gainOai(2); this.save(); } }; sfx.sniff(); }); }
    if (m === 'thung') on(BED3, 2.4, 'Ngủ', 'sleep', () => { Object.assign(d, { x: BED3.x, z: BED3.z, y: 0.55, yaw: -2.2, v: 0 }); this.act = { type: 'sleep', t: 0, dur: 4.6, then: () => { x.nap++; el.fade.style.opacity = '0'; d.pose.mode = 'idle'; } }; say(d, 'Còn ấm mùi Vện...', 2.4); this.later(3, () => { if (this.act?.type === 'sleep') el.fade.style.opacity = '1'; }); });
    if (m === 'dep') { const s = SHOES[x.dep]; if (s && !this.carry) on(s, 1.5, 'Tha', 'eat', () => { this.hold('dep'); this.smell.path = []; sfx.munch(); pop('Mùi chân ai thế này!', d.pos()); });
      if (this.carry === 'dep' && this.smell.path.length) for (const q of this.men) on(q, 2.3, 'Trả', 'heart', () => { if (this.men.indexOf(q) !== s?.who) { say(q, pick(['Dép này đâu phải của tôi!', 'Eo, mùi gì ghê thế!', 'Chân tôi to gấp đôi nhé.'])); return; } this.hold(''); x.dep++; q.friend = true; sfx.aww(); say(q, 'Dép tôi đây rồi! Khôn quá!', 3); this.add(140, 'Trả dép!', d.pos(), 'big'); this.gainOai(4); this.save(); }, this.smell.t > 0); }
    if (m === 'canuong') { if (!this.carry) on(GRILL, 2.4, 'Trộm', 'eat', () => { d.yaw = Math.atan2(GRILL.x - d.x, GRILL.z - d.z); this.act = { type: 'eat', t: 0, dur: 0.5, fired: true, then: () => { this.hold('ca'); this.power = Math.max(this.power, 85); this.winded = false; this.add(60, 'Trộm được cá!', d.pos(), 'big'); this.anger(this.men[NGAN], 'Bớ làng, chó tha cá!'); } }; }); else on(this.ven, 2.6, 'Chia', 'heart', () => { this.hold(''); x.ca++; sfx.munch(); this.belly = Math.min(100, this.belly + 25); say(this.ven, pick(['Cháy cạnh, đúng gu!', 'Mày được đấy!']), 2.4); this.add(150, 'Chia đôi con cá!', d.pos(), 'big'); this.gainOai(4); for (const q of this.men) if (q.chase > 0) this.quit(q); }); }
    if (m === 'hoi') on(this.goose, 3.2, 'Hỏi', 'talk', () => this.beginCut());
    return out;
  }
  protected override skill() {
    const m = this.mid, to = m === 'mui' ? () => CLUES[this.x.clue] ?? null : m === 'dep' && this.carry === 'dep' ? () => this.men[SHOES[this.x.dep]?.who] ?? null : m === 'tudo' ? () => this.nearest(() => this.foods.filter((f) => f.back <= 0))() : null;
    return to && !this.act ? { label: 'Ngửi', icon: 'sniff', hot: this.smell.t <= 0 && m !== 'tudo', run: () => { this.smell.color.set(m === 'mui' ? '#ffb45a' : m === 'dep' ? '#a8e05a' : '#8fd8ff'); this.sniffTo(to, () => pop(m === 'mui' ? 'Mùi Vện!' : m === 'dep' ? 'Mùi chân!' : 'Mùi đồ ăn!', this.dog.pos())); } } : null;
  }
  protected override hurt(m: Man | undefined, n: number) { const c = this.carry; super.hurt(m, n); if (c === 'ca' && n >= 5) { this.hold(''); if (m) say(m, 'Cá của bà! Cho mày chừa.', 2.4); } }
  protected override bark() {
    const t = this.barkAt; super.bark(); if (this.barkAt === t) return; const d = this.dog;
    for (const c of this.cats) if ((c.st === 'in' || c.st === 'eat') && dist(c.q, d) < 3.5 + this.chain * 2.3) this.shooCat(c);
    if (this.mid === 'thuyen' && this.chain >= 3) LANDING.forEach((l, i) => { const f = this.fleet[i]; if (!f.k && dist(l, d) < 3.4) { f.k = 0.001; sfx.honk(0.5); this.add(80, 'Thuyền nghe rồi!', d.pos(), 'big'); } });
  }
  protected shooCat(c: Cat) { c.st = 'run'; c.t = 3; sfx.meow(1.3); say(c.q, pick(['Méo!', 'Chó dữ! Chuồn!', 'Méo ngoéo!']), 1.4); this.x.meo++; this.add(20, 'Mèo chạy!', c.q.pos()); }
  protected override stepNpc(dt: number) {
    super.stepNpc(dt); const d = this.dog, job = this.mid === 'phoi' && this.started && this.jobDone <= 0, boss = this.mid === 'meo';
    this.cats.forEach((c, i) => {
      const q = c.q; c.t -= dt; const e = dist(q, d); if (this.cut) return;
      if (!job) { const at = boss ? { x: 7.6 + Math.cos(i * 1.7 + 0.6) * 5.6, z: -3 + Math.sin(i * 1.7 + 0.6) * 5 } : { x: CAT_HOME.x + (i % 2) * 1.6, z: CAT_HOME.z + i * 0.9 }; if (dist(q, at) > 0.8 && c.st !== 'run') this.roll(q, at, 2.6, dt); else if (e < 1.6 && Math.abs(d.v) > 3) { c.st = 'run'; c.t = 1.2; q.yaw = Math.atan2(q.x - d.x, q.z - d.z); sfx.meow(); } else if (c.st === 'run') { this.roll(q, { x: q.x + Math.sin(q.yaw) * 3, z: q.z + Math.cos(q.yaw) * 3 }, 5, dt); if (c.t < 0) c.st = 'wait'; } else { q.pose.mode = 'sit'; if (e < 7) q.turn(Math.atan2(d.x - q.x, d.z - q.z), dt, 3); } return; }
      if (c.st === 'wait') { q.pose.mode = 'sit'; if (c.t < 0) { c.st = 'in'; const k = pick(RACKS); c.at = { x: k.x + rand(-1.4, 1.4), z: k.z + (q.z > k.z ? 1.25 : -1.25) }; } return; }
      if ((c.st === 'in' || c.st === 'eat') && e < 1.7 && Math.abs(d.v) > 4) { this.shooCat(c); return; }
      if (c.st === 'in') { if (this.roll(q, c.at, 2.3, dt)) { c.st = 'eat'; c.t = 2.6; } }
      else if (c.st === 'eat') { q.pose.mode = 'eat'; if (c.t < 0) { c.st = 'run'; c.t = 3; this.lost++; pop('Mất một con cá!', q.pos(), 'bad'); if (this.lost >= 6) { this.lost = 0; this.b0 = { ...this.n }; say(this.men[MAN], 'Ôi mẻ cá của cô! Trông lại từ đầu nhé.', 3.4); this.gainOai(-3); } } }
      else { this.roll(q, { x: CAT_HOME.x + i, z: CAT_HOME.z }, 5.6, dt); if (c.t < 0) { c.st = 'wait'; c.t = rand(0.4, 2.4); } }
    });
    // Boats coming in at first light
    if (this.mid === 'thuyen') this.fleet.forEach((f, i) => { const l = LANDING[i]; if (f.k && f.k < 1) { f.k = Math.min(1, f.k + dt / 6); if (f.k === 1) { sfx.wave(); this.add(120, 'Cập bến!', V(l.x, 1, l.z), 'big'); this.gainOai(3); this.foods.push({ kind: 'ca', x: l.x - 0.6, z: l.z + 1, y: 0, val: 18, back: 0, drop: true }); } } const u = f.k * (2 - f.k), wait = Math.sin(this.time * 0.5 + i) * 2; f.m.position.set(f.home.x + wait * (1 - u) + (shore(l.z) + 5 - f.home.x) * u, -0.1 + Math.sin(this.time * 1.4 + i) * 0.05, f.home.z + (l.z - f.home.z) * u); f.m.rotation.z = Math.sin(this.time * 1.1 + i) * 0.04; });
    // Waves: one every seven seconds runs up the sand
    this.waveT = (this.waveT + dt) % 7; const u = this.waveT / 7, fx = u < 0.62 ? 8 - (u / 0.62) * 9 : -1 + ((u - 0.62) / 0.38) * 1.6; this.foam.position.x = fx; (this.foam.material as THREE.MeshBasicMaterial).opacity = u < 0.62 ? 0.25 + u * 0.95 : Math.max(0, 1 - (u - 0.62) / 0.3) * 0.84; if (this.waveT < dt && this.started && d.x > 2) sfx.wave();
    const edge = shore(d.z) + fx; if (this.started && !this.cut && !this.over && u < 0.62 && land.floor(d.x, d.z) < -0.14 && Math.abs(d.x - edge) < 0.55 && d.y < 0.3) { if (this.lift < 0.25) { d.x -= dt * 2.6; if (!this.rode) { this.rode = true; sfx.splash(); this.burst(V(d.x, 0.2, d.z), '#e9f7f2', 16, 2.6); pop('Ào! Bị sóng đẩy', d.pos(), 'bad'); } } else if (!this.rode) { this.rode = true; this.x.wave++; this.add(30, 'Nhảy qua sóng!', d.pos()); } } if (u > 0.7) this.rode = false;
  }
  protected override syncAll(dt: number) { super.syncAll(dt); this.grilled.visible = this.mid === 'canuong' && !this.carry; this.shoesOut.forEach((m, i) => { m.visible = this.mid === 'dep' && this.x.dep === i && this.carry !== 'dep'; }); }
  /** Cats and nets do not mix. */
  protected override bonk() { const q = this.foe!.q; if (NETS.some((n) => dist(n, q) < 1.9)) { this.burst(V(q.x, 0.6, q.z), '#4aa58f', 16, 2.2, 0.07, 5); this.maul(2, 'Mắc lưới!'); if (this.foe) this.foe.t = 2.6; } else this.maul(1, 'Cốp!'); }
  protected override tale(): Tale {
    return { id: 'hoi', says: [[0.1, 'Mực', 'Con vện vện ngủ trong thúng kia, mày biết nó đi đâu không?'], [3.6, 'Mun', 'Thằng đó hả? Ngủ nhờ hai đêm, trả tao nửa con mực khô.'], [7, 'Mun', 'Rồi bọn trộm chó mò xuống đây tìm. Nó nhảy lên tàu trốn.'], [10.6, 'Mực', 'Tàu đi đâu?'], [12, 'Mun', 'Phú Quốc. Mà bọn kia cũng có kho ở ngoài đó, cẩn thận.'], [15.6, 'Mun', 'Tàu anh Hải sắp ra khơi. Lên đi, đại ca!'], [18, '', '']],
      ride: { mesh: this.ship, x: 20, z: -4, yaw: H, v: 3.2, up: 0.9, back: -1.8, side: -1, bye: 'Cảm ơn nhé, cả bến!', last: 'Chờ tao, Vện. Lần này tao đi tàu.' }, title: 'Tạm biệt làng chài', lead: 'Vện lên tàu trốn ra Phú Quốc, mà bọn trộm chó có kho ở ngoài đó.', next: ['phuquoc', 'Ra Phú Quốc tìm Vện'], stay: 'Cắm cờ hết làng chài' };
  }
  override mapArt(): MapArt {
    return { places: [['Chợ cá', -1, -16], ['Cầu tàu', 22, -15.5], ['Bãi lưới', 7, -2], ['Bà Ngần', GRILL.x, GRILL.z], ['Giàn phơi cá', -4, 31], ['Lăng cuối bãi', -1, 44], ['Đường làng', -20, 6], ['Bãi thúng', 7, 21]], paint: (box, dot) => {
      box(-56, -56, 56, 74, '#5fb3c4'); for (let z = -56; z < 74; z += 2) { box(-56, z, shore(z) - 13, z + 2, '#c9c487'); box(shore(z) - 13, z, shore(z), z + 2, '#f3dfae'); } box(-56, -56, 26, -36, '#7f9a52'); box(-22.6, -56, -17.4, 74, '#9aa0a4'); box(-8, -21.4, 6, -9.6, '#4f8fa8'); box(6, -17.4, 31, -13.6, '#a5805a');
      for (const z of [-29, -16, -2, 12, 26, 41]) box(-34.500, z - 4.5, -27.5, z + 4.5, '#c8553a'); for (const z of [2.6, 17, 27.5, 41]) box(-16, z - 4, -10, z + 4, '#c8553a'); for (const r of RACKS) box(r.x - 1.7, r.z - 0.85, r.x + 1.7, r.z + 0.85, '#b98a4c'); for (const n of NETS) dot(n.x, n.z, 1.3, '#3f8f7d'); dot(BED3.x, BED3.z, 1.2, '#7a4f2c'); box(-3.5, 42.6, 1.5, 45.8, '#a8301c');
    } };
  }
}
