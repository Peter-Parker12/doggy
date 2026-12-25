import * as THREE from 'three';
import ads from './ads.json';
import { sfx } from './audio';
import { Batch, rr } from './build';
import { Dog, Man, V, dist, ease, rand, shape, wrap, type ManDef, type Mission } from './game';
import { input } from './input';
import { H, basket, block, boards, boat, coracle, cottage, deck, fresh, mark, post, relief, rock, sea } from './kit';
import { pick, type L } from './lines';
import type { MapArt } from './minimap';
import { Tour, type Spot, type Tale } from './tour';
import { el, pop, say } from './ui';
import { banana, land, marks, motorbike, palm, pole, standY, wire } from './world';

/** Map 4, Hàm Ninh on Phú Quốc: a wooden pier, raft houses, islets, and the thieves' depot across a current. x = east, z = south. */
const shore = (z: number) => -6 + Math.sin(z * 0.1) * 1.8;
const DUA = { x: 11, z: 25, r: 8 }, DA = { x: 13, z: -34, r: 5 }, KHO = { x: 36, z: -24, r: 14.5 }, CON = { x: 33, z: 12, r: 6 }, RAFT = { x: 11, z: -10 }, ISLETS = [DUA, DA, KHO, CON];
const ground = (x: number, z: number) => {
  const edge = (d: number, b: number, k: number) => (d < -b ? 0 : d < 0 ? -0.16 * ((d + b) / b) ** 2 : -0.16 - d * k); let y = edge(x - shore(z), 6, 0.2) + Math.max(0, -46 - x) * 0.45;
  for (const i of ISLETS) y = Math.max(y, edge(Math.hypot(x - i.x, z - i.z) - i.r, 3.5, 0.3)); return Math.max(-2.8, y);
};
/** Sideways push of the channel, metres per second towards the south. */
const flow = (x: number) => 2.3 * Math.exp(-(((x - 20.5) / 2.6) ** 2));
const MOUNDS = [{ x: -9.6, z: 14, t: 'Cua! Nó kẹp mũi tao!' }, { x: -10.4, z: 22.6, t: 'Vỏ ốc. Nghe có tiếng biển nè.' }, { x: -9, z: 31, t: 'Xương! Ai giấu kỹ dữ.' }, { x: -11.6, z: 38, t: 'Hũ nước mắm trăm năm... Hắt xì!' }];
const BUOYS = [{ x: 0, z: 13.6 }, { x: 4.6, z: 18.4 }, { x: 11, z: 26 }], LOST = [{ x: 6, z: -18.4, k: 'non', t: 'cái nón' }, { x: 17, z: -16, k: 'noi', t: 'cái nồi' }, { x: 7, z: -2.4, k: 'non', t: 'cái nón nữa' }];
const PENS = [{ x: 36, z: -32.2, ix: 36, iz: -29.6 }, { x: 44.2, z: -24, ix: 41.4, iz: -24 }, { x: 36, z: -15.8, ix: 36, iz: -18.4 }], LAND_AT = { x: 25, z: -18 }, DEN = { x: 27, z: -25.6 };
const UT = 0, NAM = 2, GAC = [6, 7], PEPPER = { x0: -21, x1: -16.4, z0: 32, z1: 38 };

function build(scene: THREE.Scene) {
  const mats = fresh({ x0: -45, x1: 51, z0: -42, z1: 46 }, [{ x: -14.4, z: -9.4, r: 1.4 }, { x: -25.6, z: 26, r: 1.4 }], { x: -14, z: 8 }), b = new Batch(32), glow = new Batch();
  relief(b, ground, (x, z, y) => { const isle = x > 0; if (y < -0.12) return '#d9c9a0'; return isle ? (y > -0.01 ? (Math.hypot(x - KHO.x, z - KHO.z) < 11 ? '#c9a878' : '#a9bf6a') : '#f4e6c2') : x > shore(z) - 8 ? '#f6e9c8' : y > 0.5 ? '#6f9a4a' : Math.abs(x + 30) < 3 ? '#c98a5c' : '#cf9f6c'; });
  const water = sea(scene, '#a5e6d6', '#1f93a8');
  b.floor(-32.4, -56, -27.6, 60, 0.02, '#c07a4c');
  // The long wooden pier of Hàm Ninh, stalls on it, a fishing boat at its end
  deck(b, -11.1, 0.6, -9.9, 4, 0.21); deck(b, -9.9, 0.6, -8.7, 4, 0.42); deck(b, -8.7, 0.6, 9, 4, 0.62, '#9c7650'); deck(b, 3.4, 4, 9, 8.6, 0.62, '#9c7650'); for (const z of [0.7, 3.9]) for (let x = -8; x < 9; x += 2.6) { if (z > 3 && x > 3) continue; b.cyl(x, 0.6, z, 0.06, 0.05, 0.8, 5, '#7a5a3c'); b.bar([x, 1.3, z], [Math.min(8.9, x + 2.6), 1.3, z], 0.035, '#8c6a4a', 4); }
  b.gable(6.2, 3, 6.4, 5, 4, 1.1, '#b7935a', '#a98352', 0.4); for (const x of [3.9, 8.5]) for (const z of [4.6, 8.2]) { b.cyl(x, 0.6, z, 0.08, 0.07, 2.5, 5, '#7a5a3c'); post(x, z, 0.1); } b.box(6.2, 0.62, 7.4, 2.8, 0.7, 0.8, '#8f5b36'); block(6.2, 7.4, 2.8, 0.8, 0.7, 0, 0.62); basket(b, 4.6, 0.62, 5.4, '#e0683c', 0.9); basket(b, 7.8, 0.62, 5.2, '#7f97a8', 0.9); mark(8.7, 2.3, 1.4, 'mũi cầu gỗ', 60, 'Cầu dài thế này mới xứng'); mark(-8.6, 4, 1.2, 'chân cầu gỗ', 35);
  const moored = (x: number, z: number, ry: number, c: string, s: string, L = 7) => { b.at(x, -0.1, z, ry); boat(b, c, s, L); b.origin(); block(x, z, L * 0.32, L * 0.92, 0.9, ry); };
  moored(0, -2.4, H, '#2f8f9c', '#f2b92c'); moored(12.6, 4.4, 0, '#c8472f', '#e9e4d8', 8); moored(23.6, -30.6, 0, '#4a4f57', '#2b2e35', 9);
  for (const [x, z, a, c] of [[64, 30, 0.5, '#2f7fb0'], [30, 60, 2, '#c8472f'], [58, -52, 1, '#2f7d6a']] as const) { b.at(x, -0.1, z, a); boat(b, c, '#f2b92c', 9); b.origin(); }
  // Raft houses: decks on blue barrels, fish pens between them
  const raft = (x: number, z: number, w: number, d: number) => { for (let i = 0; i < w; i += 1.5) for (const s of [-1, 1]) b.cyl(x - w / 2 + 0.7 + i, -0.4, z + s * (d / 2 - 0.4), 0.35, 0.35, 0.52, 7, '#2f6fae'); for (let i = 0; i < d / 0.8; i++) b.box(x, 0.13, z - d / 2 + 0.4 + i * 0.8, w, 0.12, 0.72, '#a5805a', { jit: 0.03 }); block(x, z, w, d, 0.25); };
  raft(RAFT.x, RAFT.z, 9, 7); b.box(RAFT.x + 1.6, 0.25, RAFT.z - 1.4, 4.6, 2.3, 3.4, '#7fb5c4').box(RAFT.x + 0.2, 0.25, RAFT.z + 0.33, 1.1, 1.9, 0.06, '#3f7d8f').box(RAFT.x + 2.6, 1.1, RAFT.z + 0.33, 1.2, 0.8, 0.06, '#f2ead0'); b.gable(RAFT.x + 1.6, 2.6, RAFT.z - 1.2, 5, 4.4, 1.2, '#4f8fa8', '#7fb5c4', 0.4); block(RAFT.x + 1.6, RAFT.z - 1.4, 4.6, 3.4, 3.5); for (const [x, z] of [[-3, 2], [-2.2, 2.6]]) basket(b, RAFT.x + x, 0.25, RAFT.z + z, '#e0683c', 0.8); mark(RAFT.x - 4, RAFT.z + 2.8, 1.2, 'nhà bè cô Út', 60, 'Nhà nổi cũng phải có chủ'); b.cyl(RAFT.x - 4, 0.2, RAFT.z + 2.8, 0.1, 0.08, 1.6, 6, '#7a5a3c');
  raft(3.4, -11.6, 5, 5); for (let i = 0; i < 2; i++) b.cyl(3.4 + i * 1.6 - 0.8, 0.25, -12, 0.4, 0.4, 0.7, 9, '#4f8fa8'); post(2.6, -12, 0.4, 0.95); post(4.2, -12, 0.4, 0.95);
  // Red floats of the first swim, and rocks to rest on
  for (const q of BUOYS.slice(0, 2)) b.ball(q.x, -0.05, q.z, 0.36, 0.36, 0.36, '#e8432c').cyl(q.x, 0.25, q.z, 0.05, 0.04, 0.8, 5, '#f3efe2').box(q.x, 0.85, q.z + 0.2, 0.03, 0.26, 0.42, '#ffc72e');
  for (const [x, z, r, h] of [[13, -34, 1.6, 1.2], [15.6, -36, 1.1, 0.7], [11, -36.6, 1.3, 0.8], [7, 27, 1.4, 1], [14.4, 20.4, 1, 0.6], [36.4, 14.6, 1.1, 0.6], [-9, -30, 1.8, 1.3], [-8, -33, 1.2, 0.7], [-10, 44, 1.6, 1]]) rock(b, x, z, r, h, '#8f8a82'); mark(13, -34, 2, 'Hòn Đá', 70, 'Đảo này nhỏ, vừa một mình tao'); mark(-9, -30, 2.2, 'bãi đá', 40);
  for (const [x, z, h] of [[11, 29, 6.5], [14.6, 26, 5.6], [8.4, 22.4, 6], [31.6, 13.4, 5.4]]) palm(b, x, z, h); mark(11, 29, 1.2, 'dừa Hòn Dừa', 80, 'Đảo hoang có chủ rồi'); mark(31.6, 13.4, 1.2, 'dừa cồn cát', 80);
  // Fish-sauce house: open shed, huge wooden vats bound with rattan
  const nx = -20, nz = -24; b.box(nx, 0, nz, 14, 0.08, 12, '#a9a293', { tex: 'stone' }); for (const x of [-6.6, 0, 6.6]) for (const z of [-5.6, 5.6]) { b.cyl(nx + x, 0, nz + z, 0.14, 0.12, 4, 6, '#6b5138'); post(nx + x, nz + z, 0.16); } b.gable(nx, 4, nz, 14, 12, 2.2, '#8a5a3c', '#a98352', 0.5);
  for (const x of [-4.4, 0, 4.4]) for (const z of [-3, 1.8]) { b.cyl(nx + x, 0, nz + z, 1.5, 1.7, 2.5, 14, '#a8703f', { jit: 0.02 }); for (const y of [0.4, 1.2, 2]) b.cyl(nx + x, y, nz + z, 1.6 + y * 0.05, 1.6 + y * 0.05, 0.16, 14, '#5c3d24'); b.cyl(nx + x, 2.5, nz + z, 1.5, 1.5, 0.04, 14, '#4a2a18'); post(nx + x, nz + z, 1.7); } mark(nx + 4.4, nz + 1.8, 2.5, 'thùng nước mắm', 90, 'Thêm tí đạm cho đậm đà');
  // Pepper garden: green columns in rows, peppercorns drying on a mat
  for (let i = 0; i < 4; i++) for (let j = 0; j < 7; j++) { const x = -42 + i * 2.8, z = 10 + j * 3.4; b.cyl(x, 0, z, 0.5, 0.34, rr(2.5, 3), 6, j % 2 ? '#4f8240' : '#5f9449', { jit: 0.03 }); for (let k = 0; k < 4; k++) b.box(x + Math.cos(k * 1.7) * 0.5, 0.7 + k * 0.5, z + Math.sin(k * 1.7) * 0.5, 0.06, 0.24, 0.06, k % 2 ? '#c8472f' : '#7fae4a'); post(x, z, 0.45); } mark(-33.6, 10, 1.3, 'gốc tiêu', 40, 'Hắt... hắt xì!');
  const P = PEPPER; b.floor(P.x0, P.z0, P.x1, P.z1, 0.03, '#d9c79a').floor(P.x0 + 0.3, P.z0 + 0.3, P.x1 - 0.3, P.z1 - 0.3, 0.05, '#3a2f2a'); for (let i = 0; i < 40; i++) b.ball(rr(P.x0 + 0.4, P.x1 - 0.4), 0.06, rr(P.z0 + 0.4, P.z1 - 0.4), 0.2, 0.05, 0.2, i % 5 ? '#2c2522' : '#8f3a2a', { det: 0 });
  const W = ['#7fb5c4', '#efc6a0', '#e8d3a4', '#c9dcc0'], R = ['#8a5a3c', '#4f8fa8', '#b5563a'], D = ['#3f7d8f', '#2f7d4f', '#8a4f3a'];
  ([[-19, 9, H], [-19, 20, H], [-18, -7, H], [-38, -8, H], [-38, 3, H], [-38, 38, H], [-40, -26, H], [-18, 43, H]] as const).forEach(([x, z, a], i) => cottage(b, x, z, 7.6, 6, a, W[i % 4], R[i % 3], D[i % 3]));
  for (const [x, z] of [[-14.4, -9.4], [-25.6, 26]]) { b.cyl(x, 0, z, 0.5, 0.55, 0.7, 10, '#9aa7ac').cyl(x, 0.7, z, 0.46, 0.46, 0.02, 10, '#4f8794'); post(x, z, 0.52, 0.72); }
  for (const [x, z, h] of [[-10.6, 9.4, 6], [-12, -13, 7], [-9.8, 26.6, 6.6], [-12.4, 35, 7], [-24.6, 13, 7], [-25, -10, 6.4], [-24.6, 42, 7], [-11, -22, 6]]) palm(b, x, z, h); banana(b, -24, 4); banana(b, -34.6, -18); for (const [x, z] of [[-9.4, 18.6], [-8.8, -16]]) { coracle(b, x, 0, z); post(x, z, 0.95, 0.5); } mark(-9.4, 18.6, 1.9, 'thúng trên bãi', 40);
  const T = [[-26.4, -38], [-26.4, -15], [-26.4, 8], [-26.4, 33]]; T.forEach(([x, z]) => pole(b, x, z)); T.slice(1).forEach((q, i) => wire(b, T[i], q)); b.at(-24.6, 0, -4, 0.3); motorbike(b, '#d5402b'); b.origin(); block(-24.6, -4, 0.9, 1.7, 0.76); mark(-24.6, -4, 1.4, 'xe chở tiêu', 80);
  // The thieves' depot: a wire fence all round, a shed, three pens against the fence
  const F = { x0: 29.6, x1: 42.6, z0: -30.8, z1: -17.2 }, side = (a: number, c: number, q: number, alongX: boolean) => { for (let o = a; o <= c + 0.01; o += (c - a) / 5) { const x = alongX ? o : q, z = alongX ? q : o; b.cyl(x, 0, z, 0.09, 0.09, 2.3, 5, '#5a5148'); } for (const y of [0.25, 0.7, 1.15, 1.6, 2.05]) b.bar(alongX ? [a, y, q] : [q, y, a], alongX ? [c, y, q] : [q, y, c], 0.018, '#8f979c', 3); for (let o = a; o < c; o += 0.65) b.bar(alongX ? [o, 0, q] : [q, 0, o], alongX ? [o, 2.2, q] : [q, 2.2, o], 0.012, '#8f979c', 3); block(alongX ? (a + c) / 2 : q, alongX ? q : (a + c) / 2, alongX ? c - a : 0.2, alongX ? 0.2 : c - a, 3.4); };
  side(F.x0, F.x1, F.z0, true); side(F.x0, F.x1, F.z1, true); side(F.z0, F.z1, F.x0, false); side(F.z0, F.z1, F.x1, false);
  b.box(36, 0, -24, 5.4, 2.7, 5.4, '#6d747a', { tex: 'tile' }).box(33.27, 0, -24, 0.08, 2.1, 1.5, '#3a3f45'); b.gable(36, 2.7, -24, 5.6, 5.6, 1, '#57606a', '#6d747a', 0.4); block(36, -24, 5.4, 5.4, 4); for (const [x, z] of [[31.4, -28.6], [31.4, -19.4], [40.8, -29]]) b.box(x, 0, z, 1.4, 0.9, 1, '#7a5a3c').box(x, 0.9, z, 0.9, 0.6, 0.8, '#8a6a48', { ry: 0.3 });
  for (const [x, z, r] of [[27.4, -33.4, 0], [46.6, -30.4, H], [46, -17, 0], [30.6, -13.6, H]]) { b.at(x, 0, z, r).box(0, 0, 0, 1.9, 1, 1, '#7a5a3c').box(0.2, 1, 0, 1.2, 0.7, 0.9, '#8f6a45').origin(); block(x, z, 1.9, 1, 1.7, r); } for (const [x, z, h] of [[26, -31, 6], [47, -23, 6.6], [40, -13.4, 5.6]]) palm(b, x, z, h); mark(30.6, -13.6, 1.6, 'thùng hàng bọn trộm', 100, 'Của tao hết'); for (const p of PENS) b.box(p.x, 0, p.z, 1.6, 0.06, 1.1, '#8a5a34');
  for (const [x, y, z] of [[33.3, 2.4, -24], [RAFT.x + 0.2, 2.35, RAFT.z + 0.5], [6.2, 2.9, 4.6], [-9, 1.7, 0.8], [2, 1.5, 0.7]]) glow.ball(x, y, z, 0.14, 0.14, 0.14, '#fff1a8', { det: 0 }); for (const [x, z] of [[-15.4, 11], [-15.4, 22], [-34.4, 5]]) glow.box(x, 1.2, z, 0.06, 0.8, 1, '#ffd98a');
  const s = boards(b, ads.phuquoc, [['CẦU GỖ HÀM GÂU', '#1f4f7a', '#fff3c0'], ['NHÀ THÙNG CHÚ BA', '#5a3018', '#f5d57a'], ['CẤM VÀO', '#c8321f', '#ffffff']]);
  b.bar([-10.4, 0, 0.4], [-10.4, 3.4, 0.4], 0.08, '#6b5138').bar([-10.4, 0, 4.2], [-10.4, 3.4, 4.2], 0.08, '#6b5138'); s.put(4, -10.4, 2.95, 2.3, 3.7, -H, false); s.put(4, -10.3, 2.95, 2.3, 3.7, H, false); s.put(0, -6.6, 2.5, -5.4, 3.6, -1.1); s.put(1, RAFT.x + 1.6, 2.35, RAFT.z + 0.75, 3, 0, false); s.put(2, -24, 2.5, 18, 4, -H); s.put(3, -20, 3.35, -17.85, 4.4, 0, false); s.put(5, -13, 3, -29.8, 3.6, H * 0.6); s.put(6, 29.45, 1.6, -21, 1.8, -H, false);
  for (const m of b.meshes(mats)) scene.add(m); scene.add(s.mesh()); const g = new THREE.Mesh(glow.single(), new THREE.MeshBasicMaterial({ vertexColors: true })); g.visible = false; scene.add(g); return { mats, night: [g], water };
}

const SAY: Partial<typeof L> = {
  startle: ['Trời đất ơi!', 'Hết hồn!', 'Con chó này!', 'Ủa, chó đâu ra?'], chase: ['Đứng lại coi!', 'Bắt nó lại!', 'Trả đây!', 'Chó nhà ai vậy?'], giveUp: ['Thôi bỏ đi...', 'Nó bơi lẹ quá!', 'Mệt quá, về.'], caught: ['Bắt được rồi nha!', 'Cho chừa nghe chưa!'], slip: ['Á á á!', 'Trời ơi cái lưng!', 'Đứa nào ị ở đây?!'],
  begNo: ['Hết rồi con ơi.', 'Mới ăn đó mà!'], beg: ['Nè, con cá nhỏ thôi nha.', 'Nhìn cái mặt thấy thương ghê.', 'Ăn đi, ăn lẹ đi.'], chorus: ['Khuya rồi, để người ta ngủ!', 'Nguyên bãi loạn hết rồi!'],
  gooseStart: ['Kho này của ông chủ tao!', 'Gan dữ, dám ra tận đảo!', 'Đi lộn đảo rồi cưng!'], goose: ['Đứng xa hàng rào ra.', 'Tao thức cả đêm đó.', 'Nhìn gì? Kho này cấm vào.'], gooseLost: ['Thôi thôi, tao uống nước biển đủ rồi!', 'Tao nghỉ việc luôn, đại ca.', 'Đại ca bơi giỏi ghê.'],
  foeHit: ['Cho chừa nghe chưa!', 'Về bờ đi cưng!', 'Dễ ợt!'], foeWin: ['Bơi về nhà đi em!', 'Tập thêm rồi quay lại nha!'], foeBored: ['Ủa, chạy hả?', 'Nhát dữ!'], sleep: ['Khò... gió biển mát ghê...', 'Mơ thấy ghẹ luộc...', 'Zzz...'],
};
const HINT: Record<string, string> = { an: 'Nắng đẹp, đi bơi không?', bo: 'Ê, bạn mới! Biết bơi không?', dao: 'Thấy ụ cát là đào. Tao đào cả ngày không chán.', cua: 'Cua chạy ngang. Chặn đường nó về hang!', boi: 'Mệt thì lên bè hay cồn cát mà nghỉ.', mo: 'Thấy bọt nước là có đồ ở dưới. Lặn đi!', sang: 'Nước chảy về phía nam. Nhắm mũi lên phía bắc một chút.', cuu: 'Đừng để đèn pin rọi trúng. Nấp sau thùng gỗ.', trum: 'Con Vằn khoẻ mà không biết bơi. Hiểu chưa?', hoi: 'Vằn biết Vện đi đâu đó. Hỏi đi.', tudo: 'Bơi vòng đảo không?' };
interface Crab { x: number; z: number; yaw: number; v: number; home: { x: number; z: number }; t: number; in: boolean }

/** New here: swimming against tiredness and a current, digging, diving, and sneaking past torches. */
export class PhuQuoc extends Tour {
  declare crabs: Crab[]; declare safeAt: { x: number; z: number }; declare wet: boolean; declare tired: boolean; declare pals: { q: Dog; free: boolean }[]; declare beams: THREE.Mesh[]; declare streaks: { x: number; z: number }[]; declare ship: THREE.Mesh; declare holes: THREE.Mesh[]; declare sneezeT: number; declare strokeT: number; declare heap: THREE.Mesh[];
  protected override get key() { return 'doggy.phuquoc.v1'; }
  protected override place() { const w = build(this.scene); this.night = w.night; this.water = w.water; return w.mats; }
  protected override cast(mat: THREE.Material) {
    const D = (name: string, fur: string, belly: string, i: number, more = {}) => new Dog(name, { fur, belly, accent: belly, collar: '', scale: 0.92, ...more }, mat, PENS[i].ix, PENS[i].iz, [0, H, Math.PI][i]);
    this.pals = [D('Đốm', '#f4efe4', '#ffffff', 0, { floppy: true }), D('Vàng Mơ', '#e0a94a', '#fff1d0', 1), D('Than', '#4a4650', '#cfc6ba', 2, { floppy: true, thin: 1.15 })].map((q) => ({ q, free: false })); this.safeAt = { x: -12, z: 6 }; this.wet = this.tired = false; this.sneezeT = this.strokeT = 0;
    const loop = [[28.4, -32.4], [44.4, -32.4], [44.4, -15.8], [28.4, -15.8]], thief = (name: string, i: number, shirt: string): ManDef => ({ name, look: { shirt, pants: '#1b1b20', hat: 'cap', cap: '#131316', mask: true, hold: 'torch' }, x: loop[i][0], z: loop[i][1], rest: 'idle', route: [...loop.slice(i), ...loop.slice(0, i)], lick: 'Ơ, con này ở đâu ra?', lines: ['Kho này mà mất chó là chết.', 'Nghe tiếng gì không?', 'Buồn ngủ quá...'] });
    const men: ManDef[] = [
      { name: 'Cô Út nhà bè', look: { shirt: '#e58a2e', pants: '#3b2b52', hat: 'non' }, x: RAFT.x - 2.4, z: RAFT.z + 1, yaw: 0.4, rest: 'idle', gives: 2, lick: 'Ướt nhẹp mà cũng ráng liếm!', lines: ['Sóng đánh rớt hết đồ của cô rồi.', 'Ghẹ mới lên nè, tươi roi rói.', 'Bơi ra tận đây luôn hả con?'] },
      { name: 'Chú Ba nước mắm', look: { shirt: '#6d8fb3', pants: '#4b4540', hair: '#cfcac2', belly: 1.25 }, x: -20, z: -16.6, rest: 'idle', yaw: 0, gives: 1, route: [[-20, -16.6], [-26, -17], [-14, -16.6]], lick: 'Mặn không con? Nước mắm đó!', lines: ['Cá cơm với muối, đợi một năm.', 'Mùi này xuất khẩu đó nha.', 'Đừng có lại gần thùng!'] },
      { name: 'Bà Năm phơi tiêu', look: { shirt: '#b5486a', pants: '#2a2523', hair: '#8d8580', hat: 'bun', hold: 'broom' }, x: -14.6, z: 33, yaw: -H, rest: 'sweep', gives: 1, angry: true, lick: 'Coi chừng cay lưỡi nha con!', lines: ['Tiêu chín đỏ mới thơm.', 'Đừng có giẫm lên tiêu của bà!', 'Nắng này phơi hai bữa.'] },
      { name: 'Anh Đực chạy ghe', look: { shirt: '#2f6fae', pants: '#2d333d', hat: 'cap', cap: '#f2b92c' }, x: 6.6, z: 2.2, yaw: -H, rest: 'idle', gives: 1, lick: 'Đi ghe với anh không cưng?', lines: ['Hôm nay nước chảy xiết à nha.', 'Đảo đằng kia người ta cấm vô.', 'Đi câu mực không?'] },
      { name: 'Bé Ghẹ', look: { shirt: '#ff8fb0', pants: '#2f6fae', scale: 0.7, hat: 'bun' }, x: -11, z: 20, rest: 'idle', gives: 1, route: [[-11, 16], [-10.4, 28], [-13, 24]], lick: 'Há há, nhột quá!', lines: ['Bắt cua với em không?', 'Con cua kẹp em nè!', 'Đào hố nữa đi chó ơi!'] },
      { name: 'Khách áo hoa', look: { shirt: '#f07a5a', pants: '#f3efe2', hat: 'cap', cap: '#ffffff', hold: 'phone', belly: 1.2 }, x: -2, z: 2.2, rest: 'idle', route: [[-7, 2.2], [3, 2.2], [-7, 2.2], [-13, 4]], lick: 'Khoan, để quay cái clip!', lines: ['Biển xanh quá trời!', 'Chó bơi kìa mọi người!', 'Chụp giùm tôi một tấm.'] },
      thief('Tên gác kho', 0, '#26262c'), thief('Tên gác đêm', 2, '#3a2f3f'),
    ];
    this.crew(mat, { say: SAY, hints: HINT, ranks: ['Chó cạn', 'Chó biết bơi', 'Chó lội biển', 'Rái cá bốn chân', 'Đại ca đảo ngọc'], count: ['hi', 'dig', 'crab', 'buoy', 'dive', 'cross', 'free', 'sink', 'sneeze'], home: { x: -13, z: 7.6, yaw: Math.PI }, den: { id: 'trum', ...DEN, r: 7 }, men,
      guide: new Dog('Xoáy', { fur: '#a8622c', belly: '#d9a066', accent: '#3a2a24', collar: '#f2b92c', ridge: '#5e3216' }, mat, -13.4, 0.6), boss: new Dog('Vằn', { fur: (x, _y, z) => (Math.sin(z * 11 + x * 3) > 0.1 ? '#3b3330' : '#8a6a4a'), belly: '#8a7560', accent: '#2e2826', collar: '#c9ced4', scale: 1.3, thin: 1.28 }, mat, DEN.x, DEN.z, -H), more: this.pals.map((p) => p.q) });
    this.hello = 'Say sóng quá, tới đảo rồi'; this.tough = 'Nó lì quá! Né đã.'; this.gate = { x: -18.6, z: 35, label: 'Ngay sân tiêu!', who: NAM, cry: 'Trời ơi, tiêu của bà!' };
    this.food('bone', 16, [[-24, 34], [-34, -14], [11, 22], [-10, -26], [48, -20], [-42, 44]]); this.food('banhmi', 20, [[-8, 1.2, 0.62], [-22.6, 15]]); this.many('ghe', shape((b) => { b.ball(0, 0.07, 0, 0.17, 0.07, 0.13, '#e0683c'); for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) b.bar([s * 0.13, 0.07, -0.07 + i * 0.07], [s * 0.27, 0.01, -0.12 + i * 0.12], 0.014, '#c8472f', 3); b.ball(s * 0.2, 0.08, 0.14, 0.06, 0.035, 0.05, '#f07a4a', { det: 0 }); } }), 8); this.food('ghe', 24, [[RAFT.x - 3.6, RAFT.z - 2, 0.25], [6, 7.4, 1.32], [32, 10], [34.6, 14]]);
    this.many('cua', this.inst.ghe.geometry, 6); this.crabs = [[-9, 12], [-10, 20], [-8.6, 28], [-11, 33], [-9.6, 40], [-9, 24]].map(([x, z]) => ({ x, z, yaw: rand(0, 6), v: 0, home: { x, z }, t: 0, in: false }));
    const hat = shape((b) => { b.cyl(0, 0, 0, 0.26, 0.02, 0.2, 12, '#ead9a4').cyl(0, 0, 0, 0.27, 0.27, 0.015, 12, '#c9b07a'); }), pot = shape((b) => { b.cyl(0, -0.1, 0, 0.15, 0.17, 0.2, 10, '#c9ced4').box(0, 0.02, 0, 0.46, 0.03, 0.05, '#6a7075'); }); this.carries('non', hat, -0.12, 0.3); this.carries('noi', pot, -0.12, 0.34);
    this.heap = MOUNDS.map((m) => this.prop(shape((b) => { b.ball(0, 0, 0, 0.75, 0.3, 0.75, '#e2c990').ball(0.15, 0.1, 0.1, 0.4, 0.26, 0.4, '#d6ba7c'); }), m.x, m.z)); this.holes = PENS.map((p) => { const m = this.prop(shape((b) => { b.cyl(0, 0.05, 0, 0.7, 0.7, 0.02, 12, '#2a1a10'); for (let i = 0; i < 7; i++) b.ball(Math.cos(i) * 0.8, 0.05, Math.sin(i) * 0.8, 0.25, 0.16, 0.25, '#8a5a34', { det: 0 }); }), p.x, p.z); m.visible = false; return m; });
    const cone = new THREE.CircleGeometry(6.4, 10, -0.5, 1); cone.rotateX(-H); cone.rotateY(-H); this.beams = GAC.map(() => { const m = new THREE.Mesh(cone, new THREE.MeshBasicMaterial({ color: '#fff3a8', transparent: true, opacity: 0.3, depthWrite: false })); m.visible = false; this.scene.add(m); return m; });
    this.many('flow', new THREE.PlaneGeometry(0.1, 1.6).rotateX(-H), 60, new THREE.MeshBasicMaterial({ color: '#e9fbf6', transparent: true, opacity: 0.55, depthWrite: false })); this.streaks = Array.from({ length: 60 }, () => ({ x: 20.5 + rand(-3.6, 3.6), z: rand(-46, 50) })); const b0 = new THREE.IcosahedronGeometry(0.09, 0); this.many('bubble', b0, 12, new THREE.MeshBasicMaterial({ color: '#ffffff' }));
    this.ship = this.prop(shape((b) => { boat(b, '#2f7d6a', '#f2b92c', 9); for (let i = 0; i < 4; i++) b.ball(-0.4 + (i % 2) * 0.8, 0.75, 0.2 - (i >> 1) * 0.8, 0.42, 0.3, 0.36, '#c9a86a', { det: 0 }); }), 20, 0, -0.1); this.ship.visible = false;
  }
  protected override jobs(): Mission[] {
    const near = this.nearest.bind(this), x = () => this.x, foe = () => (this.foe ? (this.foe.st === 'daze' ? 'Nó choáng rồi, cắn!' : this.foe.st === 'wind' ? 'Né ngay!' : 'Đứng sát mép nước') : 'Ra trước cổng kho'), tired = () => (this.wet ? `Sức: ${Math.round(this.power)}%` : '');
    return [
      { id: 'bo', sky: 0, title: 'Chó mà say sóng', text: () => 'Có con chó lưng mọc ngược lông đang cười mình ở chân cầu gỗ. Lại hỏi thăm.', prog: () => '', done: () => x().hi > 0, at: () => this.ven },
      { id: 'dao', sky: 0, title: 'Học đào hang', text: () => 'Xoáy chỉ nghề đào. Tới từng ụ cát trên bãi rồi bấm Đào.', prog: () => `${this.dug()}/4 ụ`, done: () => this.dug() >= 4, at: near(() => MOUNDS.filter((_, i) => !(x().dig & (1 << i)))) },
      { id: 'cua', sky: 0, title: 'Săn cua trên bãi', text: () => 'Cua chạy ngang rồi chui xuống cát. Phi tới vồ trước khi nó trốn.', prog: () => `${Math.min(5, this.got('crab'))}/5 con`, done: () => this.got('crab') >= 5, at: near(() => this.crabs.filter((c) => !c.in)) },
      { id: 'boi', note: 'Buổi trưa', sky: 1, title: 'Bơi ra Hòn Dừa', text: () => 'Bơi qua từng phao đỏ. Dưới nước thì mất sức, hết sức là phải kéo vào bờ.', prog: () => tired() || `${x().buoy}/3 chặng`, done: () => x().buoy >= 3, at: () => BUOYS[x().buoy] ?? null },
      { id: 'mo', sky: 1, title: 'Lặn mò đồ rơi', text: () => (this.carry ? 'Tha về cho cô Út trên nhà bè. Tới mép bè thì bấm Nhảy.' : 'Sóng đánh rơi đồ của cô Út xuống biển. Bơi tới chỗ sủi bọt rồi bấm Lặn.'), prog: () => tired() || `${x().dive}/3 món`, done: () => x().dive >= 3, at: () => (this.carry ? this.men[UT] : LOST[x().dive] ?? null) },
      { id: 'sang', note: 'Buổi chiều', sky: 2, title: 'Vượt dòng nước xiết', text: () => 'Kho của bọn trộm ở đảo bên kia. Dòng nước đẩy về phía nam, nghỉ ở nhà bè lấy sức rồi hãy bơi.', prog: tired, done: () => x().cross > 0, at: () => LAND_AT },
      { id: 'cuu', note: 'Trời tối', sky: 3, title: 'Đào hầm cứu bạn', text: () => 'Ba bạn chó bị nhốt sau hàng rào. Đào ở ba chỗ đất nâu, né đèn pin của hai tên gác.', prog: () => (this.men[6].chase > 0 || this.men[7].chase > 0 ? 'Bị lộ, chạy!' : `${this.pals.filter((p) => p.free).length}/3 bạn`), done: () => this.pals.every((p) => p.free), at: near(() => PENS.filter((_, i) => !this.pals[i].free)), start: () => { this.pals.forEach((p, i) => { p.free = false; p.q.hidden = false; Object.assign(p.q, { x: PENS[i].ix, z: PENS[i].iz, yaw: [0, H, Math.PI][i] + Math.PI }); }); if (this.started && dist(this.dog, KHO) > 18) return; } },
      { id: 'trum', sky: 3, title: 'Con Vằn giữ kho', text: () => 'Vằn khoẻ lắm, cắn thẳng không ăn thua. Đứng sát mép nước nhử nó lao xuống biển, rồi hãy Cắn.', prog: foe, done: () => this.n.goose > this.b0.goose, at: () => this.goose },
      { id: 'hoi', note: 'Trời hửng sáng', sky: 4, title: 'Hỏi tin của Vện', text: () => 'Vằn chịu thua rồi. Lại gần rồi bấm nút vàng để hỏi chuyện.', prog: () => '', done: () => false, at: () => this.goose },
      { id: 'tudo', sky: 0, title: 'Tự do quậy', text: () => 'Cắm cờ hết các đảo để thành đại ca đảo ngọc.', prog: () => tired() || `${marks.filter((m) => m.mine).length}/${marks.length} chỗ`, done: () => false, at: near(() => marks.filter((m) => !m.mine)) },
    ];
  }
  protected dug() { let n = 0; for (let i = 0; i < 4; i++) if (this.x.dig & (1 << i)) n++; return n; }
  protected override enter() {
    const m = super.enter(), v = this.ven, w = ({ bo: [-13.4, 0.6], dao: [-11.4, 11], cua: [-13, 26], boi: [-8.4, 9], mo: [RAFT.x - 3.6, RAFT.z + 0.4], sang: [RAFT.x + 3.6, RAFT.z + 2.6], cuu: [24.6, -14.6], trum: [24.6, -14.6], hoi: [24.6, -20], tudo: [-13, 1] } as Record<string, number[]>)[m.id];
    if (w) { v.x = w[0]; v.z = w[1]; } this.hold(''); const isle = ['cuu', 'trum', 'hoi'].includes(m.id); if (isle && dist(this.dog, KHO) > 20) { Object.assign(this.dog, { x: LAND_AT.x, z: LAND_AT.z, y: 0, yaw: H }); this.camYaw = this.vyaw = this.mdir = H; this.trail = []; this.safeAt = { ...LAND_AT }; } // a saved game picks up on the right island
    for (const i of GAC) { const g = this.men[i]; if (m.id !== 'cuu') { g.hidden = true; g.x = g.z = 500; g.chase = 0; } else if (g.hidden || g.x > 400) { g.hidden = false; g.x = g.home.x; g.z = g.home.z; } }
    const gone = this.did.has('cuu'); this.pals.forEach((p, i) => { p.q.hidden = !(m.id === 'cuu' || isle || gone); if (gone && m.id !== 'cuu') { p.free = true; if (isle) { p.q.x = 27.6 + i * 1.1; p.q.z = -14.4; } else { p.q.x = -11 - i * 1.3; p.q.z = -2.6; } } }); this.holes.forEach((h) => { h.visible = gone; });
    this.goose.hidden = !['cuu', 'trum', 'hoi', 'tudo'].includes(m.id); return m;
  }
  protected override spots(): Spot[] {
    const d = this.dog, x = this.x, out: Spot[] = [], on = (q: { x: number; z: number }, r: number, label: string, icon: string, run: () => void, hot = true) => out.push({ x: q.x, z: q.z, r, label, icon, hot, run }), m = this.mid, dig = (q: { x: number; z: number }, dur: number, then: () => void) => { d.yaw = Math.atan2(q.x - d.x, q.z - d.z); this.act = { type: 'dig', t: 0, dur, then }; sfx.dig(); }; if (this.act) return [];
    if (m === 'bo') return [this.greet([[true, 'Mặt xanh lè kìa! Tao là Xoáy, chó Phú Quốc.'], [false, 'Tao tìm thằng Vện. Bọn trộm có kho ở đây phải không?'], [true, 'Có, ở đảo bên kia. Phải bơi, rồi phải đào.'], [true, 'Chân tao có màng, đào cũng giỏi. Để tao dạy.']], () => { x.hi++; })];
    if (m === 'dao') MOUNDS.forEach((q, i) => { if (!(x.dig & (1 << i))) on(q, 1.7, 'Đào', 'dig', () => dig(q, 1.5, () => { x.dig |= 1 << i; say(d, q.t, 3); this.add(60, ['Trúng cua!', 'Trúng ốc!', 'Trúng xương!', 'Trúng mắm!'][i], d.pos(), 'big'); this.gainOai(2); if (i === 0) sfx.yelp(); if (i === 2) this.foods.push({ kind: 'bone', x: q.x, z: q.z, y: 0, val: 16, back: 0, drop: true }); if (i === 3) this.later(0.6, () => sfx.sneeze()); this.save(); })); });
    if (m === 'mo') { const q = LOST[x.dive]; if (q && !this.carry) on(q, 2.2, 'Lặn', 'drink', () => { d.v = 0; d.hidden = true; sfx.splash(); this.burst(V(d.x, 0, d.z), '#cfe8ee', 18, 2.6); this.act = { type: 'dive', t: 0, dur: 1.5, then: () => { d.hidden = false; this.hold(q.k); sfx.splash(); this.burst(V(d.x, 0, d.z), '#cfe8ee', 22, 3); this.add(70, `Vớt được ${q.t}!`, d.pos(), 'big'); } }; }); if (this.carry) on(this.men[UT], 2.8, 'Trả', 'heart', () => { this.hold(''); x.dive++; sfx.aww(); this.power = 100; say(this.men[UT], pick(['Trời ơi, giỏi quá con!', 'Đồ của cô đây rồi!', 'Chó gì mà lặn như rái cá!']), 2.8); this.men[UT].friend = true; this.add(130, 'Trả đồ!', d.pos(), 'big'); this.gainOai(3); this.save(); }); }
    if (m === 'cuu') PENS.forEach((q, i) => { if (!this.pals[i].free) on(q, 1.8, 'Đào', 'dig', () => { say(this.pals[i].q, 'Nhanh lên, nó tới kìa!', 2); dig(q, 2.6, () => { const p = this.pals[i]; p.free = true; this.holes[i].visible = true; p.q.x = q.x; p.q.z = q.z; x.free++; sfx.bark(1.3, 0.4); say(p.q, pick(['Tự do rồi!', 'Cảm ơn đại ca!', 'Tao nhớ biển quá!']), 2.6); this.add(200, `Cứu ${p.q.name}!`, d.pos(), 'big'); this.gainOai(5); }); }); });
    if (m === 'hoi') on(this.goose, 3.2, 'Hỏi', 'talk', () => this.beginCut());
    if (m === 'tudo' && land.floor(d.x, d.z) > -0.05 && standY(d.x, d.z, d.y) < 0.1 && this.sandy(d)) on({ x: d.x, z: d.z }, 1, 'Đào', 'dig', () => { const f = this.fwd(0.6); dig(f, 1.4, () => { if (Math.random() < 0.4) { this.foods.push({ kind: 'ghe', x: f.x, z: f.z, y: 0, val: 24, back: 0, drop: true }); if (this.foods.filter((q) => q.kind === 'ghe').length > 8) this.foods.splice(this.foods.findIndex((q) => q.kind === 'ghe' && q.drop), 1); this.add(30, 'Trúng ghẹ!', d.pos()); } else pop('Chỉ có cát', d.pos()); }); }, false);
    return out;
  }
  protected sandy(d: { x: number; z: number }) { return d.x > shore(d.z) - 7 && !this.men.some((m) => dist(m, d) < 2.4) && !this.foods.some((f) => f.back <= 0 && dist(f, d) < 1.6); }

  // ------------------------------------------------------------------ swimming
  protected override stepDog(dt: number) {
    const d = this.dog, had = this.power; if (this.act?.type === 'dive') input.press.act = false; super.stepDog(dt); if (this.over || this.cut) return; const deep = land.floor(d.x, d.z) < -0.4 && d.y < -0.2; this.wet = deep;
    if (!deep) { if (!this.air && land.floor(d.x, d.z) > -0.1) this.safeAt = { x: d.x, z: d.z }; else if (!this.air && d.y > 0.2) this.safeAt = { x: d.x, z: d.z }; if (this.tired) { this.tired = false; } return; }
    d.z = Math.min(45.5, d.z + flow(d.x) * dt); this.power = Math.max(0, Math.min(had, this.power) - dt * (this.did.has('boi') ? 5 : 6.5)); this.strokeT -= dt; if (Math.abs(d.v) > 0.5 && this.strokeT < 0) { this.strokeT = 0.42; this.burst(V(d.x - Math.sin(d.yaw) * 0.4, 0, d.z - Math.cos(d.yaw) * 0.4), '#e9fbf6', 4, 1, 0.05, 4, 0.5); if (Math.random() < 0.4) sfx.plop(); }
    if (this.power < 25 && !this.tired) { this.tired = true; pop('Đuối rồi! Vào bờ!', d.pos(), 'bad big'); sfx.whine(); }
    if (this.power <= 0 && this.act?.type !== 'dive' && this.act?.type !== 'hit') { // nobody drowns: Xoáy tows him back
      this.x.sink++; this.combo = 0; this.gainOai(-2); el.fade.style.opacity = '1'; this.act = { type: 'hit', t: 0, dur: 0.8, then: () => { Object.assign(d, { x: this.safeAt.x, z: this.safeAt.z, y: standY(this.safeAt.x, this.safeAt.z, 1), v: 0 }); this.trail = []; this.power = 60; this.tired = this.winded = false; el.fade.style.opacity = '0'; say(d, 'Phù... Xoáy, cảm ơn nha.', 2.6); } };
    }
  }
  protected override stepNpc(dt: number) {
    super.stepNpc(dt); const d = this.dog, x = this.x; for (const s of this.streaks) { s.z += (flow(s.x) + 0.3) * dt; if (s.z > 50) s.z = -46; } if (!this.started || this.cut) return;
    if (this.mid === 'boi' && this.jobDone <= 0) { const q = BUOYS[x.buoy]; if (q && dist(q, d) < (x.buoy === 2 ? 5 : 1.6)) { x.buoy++; this.add(80, x.buoy === 3 ? 'Lên đảo!' : 'Qua phao!', d.pos(), 'big'); this.gainOai(3); this.power = Math.min(100, this.power + 25); } }
    if (this.mid === 'sang' && !x.cross && dist(d, KHO) < KHO.r - 1.5 && !this.wet) { x.cross++; this.add(200, 'Vượt dòng nước xiết!', d.pos(), 'big'); this.gainOai(6); }
    // Pepper makes everybody sneeze
    this.sneezeT -= dt; const P = PEPPER; if (this.sneezeT < 0 && d.y < 0.4 && d.x > P.x0 && d.x < P.x1 && d.z > P.z0 && d.z < P.z1) { this.sneezeT = 2.4; x.sneeze++; sfx.sneeze(); d.pose.bark = 0.22; pop('Hắt xì!', d.pos(), 'big'); this.burst(V(d.x, 0.3, d.z), '#3a2f2a', 14, 2, 0.04, 3); this.shake = 0.06; const m = this.men[NAM]; if (dist(m, d) < 12) this.anger(m, 'Xuống khỏi sân tiêu mau!'); }
    // Crabs
    const hunt = this.mid === 'cua' && this.jobDone <= 0; for (const c of this.crabs) { c.t -= dt; const e = dist(c, d); if (c.in) { if (c.t < 0 && e > 3) { c.in = false; c.t = 0; } continue; }
      if (e < 0.75 && d.y < 0.4) { c.in = true; c.t = 6; const a = rand(0, 7); c.x = c.home.x + Math.cos(a) * 2; c.z = c.home.z + Math.sin(a) * 3; if (hunt || Math.abs(d.v) > 3) { x.crab++; sfx.chomp(); this.add(35, 'Vồ được cua!', d.pos()); this.belly = Math.min(100, this.belly + 6); } continue; }
      if (e < 4.2) { if (c.v < 1) c.t = 2.4; c.v = 4.4; const a = Math.atan2(c.x - d.x, c.z - d.z); c.yaw += wrap(a + H * (Math.sin(c.home.x * 7) > 0 ? 0.7 : -0.7) - c.yaw) * ease(6, dt); if (c.t < 0) { c.in = true; c.t = 2.5; c.v = 0; pop('Chui mất rồi!', V(c.x, 0.5, c.z)); this.burst(V(c.x, 0.1, c.z), '#e2c990', 6, 1.2); continue; } } else { c.v = Math.sin(this.time + c.home.z) > 0.3 ? 0.6 : 0; if (dist(c, c.home) > 4) c.yaw = Math.atan2(c.home.x - c.x, c.home.z - c.z); }
      c.x += Math.sin(c.yaw) * c.v * dt; c.z += Math.cos(c.yaw) * c.v * dt; c.x = Math.max(-14, Math.min(shore(c.z) - 0.6, c.x)); }
    // The rescued ones run to the boat and wait
    if (this.mid === 'cuu') this.pals.forEach((p, i) => { if (p.free) { const at = { x: 27.6 + i * 1.1, z: -14.4 }; if (dist(p.q, at) > 0.8) { if (this.roll(p.q, p.q.z > -15 || p.q.x < 28 ? at : { x: 27, z: p.q.z < -30 && p.q.x > 28 ? -33.8 : -14.4 }, 5.4, dt)) p.q.pose.mode = 'sit'; if (dist(p.q, d) > 26) { p.q.x = at.x; p.q.z = at.z; } } else p.q.pose.mode = 'sit'; } else { p.q.pose.mode = dist(p.q, d) < 6 ? 'beg' : 'sit'; } }); else for (const p of this.pals) if (!p.q.hidden) { p.q.pose.mode = 'sit'; if (dist(p.q, d) < 8) p.q.turn(Math.atan2(d.x - p.q.x, d.z - p.q.z), dt, 3); }
  }
  protected override stepMan(m: Man, dt: number) {
    const g = GAC.indexOf(this.men.indexOf(m)), d = this.dog, was = m.chase > 0;
    if (g >= 0) { m.toss = 9; if (!was && this.started && this.jobDone <= 0 && m.wait <= 0 && (m.mode === 'walk' || m.mode === 'idle') && dist(m, d) < 6.4 && Math.abs(wrap(Math.atan2(d.x - m.x, d.z - m.z) - m.yaw)) < 0.52 && this.see(m, d)) this.anger(m, pick(['Đứa nào đó?!', 'Chó sổng! Bắt nó!', 'Ê, đứng lại!'])); if (was && land.floor(m.x, m.z) < -0.2) { say(m, 'Nước lạnh quá, thôi!'); this.quit(m); } }
    super.stepMan(m, dt); if (g >= 0 && m.chase <= 0 && was) { m.back = false; m.path = []; m.wait = 3; }
  }
  protected override hurt(m: Man | undefined, n: number) {
    super.hurt(m, n); if (!m || !GAC.includes(this.men.indexOf(m)) || !this.act) return;
    this.act.then = () => { Object.assign(this.dog, { x: LAND_AT.x, z: LAND_AT.z, y: 0, v: 0 }); this.trail = []; this.camYaw = this.mdir = H; pop('Bị quăng ra bãi!', this.dog.pos(), 'bad big'); for (const i of GAC) { const q = this.men[i]; q.chase = 0; q.go('idle'); q.wait = 3; } };
  }
  protected override stepFoe(dt: number) {
    super.stepFoe(dt); const f = this.foe; if (!f) return; const q = f.q; if (land.floor(q.x, q.z) > -0.3) return;
    if (f.st === 'rush') { sfx.splash(); this.burst(V(q.x, 0, q.z), '#cfe8ee', 30, 3.4); f.st = 'daze'; f.t = 2.6; this.maul(2, 'Tõm! Uống nước biển!'); if (this.foe) this.foe.t = 2.4; const a = Math.atan2(DEN.x - q.x, DEN.z - q.z); while (land.floor(q.x, q.z) < -0.2) { q.x += Math.sin(a) * 0.3; q.z += Math.cos(a) * 0.3; } }
    else if (f.st === 'eye') { const a = Math.atan2(DEN.x - q.x, DEN.z - q.z); q.x += Math.sin(a) * 4 * dt; q.z += Math.cos(a) * 4 * dt; }
  }
  protected override syncAll(dt: number) {
    super.syncAll(dt); this.crabs.forEach((c, i) => { if (c.in) this.inst.cua.setMatrixAt(i, this.ZERO); else this.put('cua', i, c.x, land.floor(c.x, c.z) + Math.abs(Math.sin(this.time * 20 + i)) * 0.03 * Math.min(1, c.v), c.z, c.yaw + H, 1.2); });
    this.streaks.forEach((s, i) => this.put('flow', i, s.x, -0.1, s.z, 0, 1)); const q = this.mid === 'mo' && !this.carry ? LOST[this.x.dive] : null; for (let i = 0; i < 12; i++) { const u = (this.time * 0.8 + i / 12) % 1; if (q) this.put('bubble', i, q.x + Math.sin(i * 2.4) * 0.7, -0.15 + u * 0.35, q.z + Math.cos(i * 2.4) * 0.7, 0, 1 - u * 0.7); else this.inst.bubble.setMatrixAt(i, this.ZERO); } for (const k of ['cua', 'flow', 'bubble']) this.inst[k].instanceMatrix.needsUpdate = true;
    this.beams.forEach((b, i) => { const m = this.men[GAC[i]]; b.visible = !m.hidden && !this.cut; b.position.set(m.x, 0.07, m.z); b.rotation.y = m.yaw; (b.material as THREE.MeshBasicMaterial).color.set(m.chase > 0 ? '#ff6a4a' : '#fff3a8'); }); this.heap.forEach((h, i) => { h.scale.y = this.x.dig & (1 << i) ? 0.25 : 1; });
  }
  protected override tale(): Tale {
    return { id: 'hoi', says: [[0.1, 'Mực', 'Con vện vện bị nhốt ở đây phải không? Nó đâu rồi?'], [3.4, 'Vằn', 'Thằng đó hả? Vào kho có một đêm, đào hầm trốn mất!'], [6.8, 'Vằn', 'Nó chui vào bao tiêu, theo ghe về đất liền, lên cao nguyên.'], [10.4, 'Mực', 'Cao nguyên nào?'], [12, 'Vằn', 'Tây Nguyên. Ông chủ tao cho người đuổi theo rồi.'], [15.2, 'Xoáy', 'Ghe chở tiêu sắp chạy kìa. Nhảy lên đi, tao lo mấy đứa này!'], [18.6, '', '']],
      ride: { mesh: this.ship, x: 20, z: -8, yaw: Math.PI * 0.86, v: 3.2, up: 0.9, back: -2.4, side: 1, bye: 'Giữ gìn nha, Xoáy!', last: 'Chờ tao, Vện. Lên rừng tao cũng tìm.' }, title: 'Tạm biệt đảo ngọc', lead: 'Vện trốn trong bao tiêu lên Tây Nguyên, người của bọn trộm đang đuổi theo.', next: ['taynguyen', 'Lên Tây Nguyên tìm Vện'], stay: 'Cắm cờ hết các đảo' };
  }
  override mapArt(): MapArt {
    return { places: [['Cầu gỗ', 0, 1], ['Nhà bè cô Út', RAFT.x, RAFT.z], ['Hòn Dừa', DUA.x, DUA.z], ['Hòn Đá', DA.x, DA.z], ['Kho bọn trộm', 37, -24], ['Cồn cát', CON.x, CON.z], ['Nước mắm', -20, -24], ['Vườn tiêu', -38, 20], ['Sân tiêu', -18, 35]], paint: (box, dot) => {
      box(-56, -56, 56, 74, '#4fb3c0'); box(17.500, -56, 23.5, 74, '#7fd0d0'); for (let z = -56; z < 74; z += 2) { box(-56, z, shore(z) - 6, z + 2, '#d3aa78'); box(shore(z) - 6, z, shore(z), z + 2, '#f6e6bd'); } for (const i of ISLETS) { dot(i.x, i.z, i.r, '#f6e6bd'); dot(i.x, i.z, i.r - 2.5, '#a9bf6a'); } box(-32.4, -56, -27.6, 74, '#b8693f'); box(-11, 0.6, 9, 4, '#8a6340'); box(3.4, 4, 9, 8.6, '#8a6340'); box(RAFT.x - 4.5, RAFT.z - 3.5, RAFT.x + 4.5, RAFT.z + 3.5, '#4f8fa8'); box(0.9, -14.1, 5.9, -9.1, '#8a6340'); box(29.6, -30.8, 42.6, -17.2, '#8f979c'); box(33.3, -26.7, 38.7, -21.3, '#57606a');
      box(-27, -30, -13, -18, '#8a5a3c'); for (let i = 0; i < 4; i++) for (let j = 0; j < 7; j++) dot(-42 + i * 2.8, 10 + j * 3.4, 0.9, '#4f8240'); box(PEPPER.x0, PEPPER.z0, PEPPER.x1, PEPPER.z1, '#3a2f2a'); for (const [x, z] of [[-19, 9], [-19, 20], [-18, -7], [-38, -8], [-38, 3], [-38, 38], [-40, -26], [-18, 43]]) box(x - 3, z - 3.8, x + 3, z + 3.8, '#b5563a');
    } };
  }
}
