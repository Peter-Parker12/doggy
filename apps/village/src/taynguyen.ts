import * as THREE from 'three';
import ads from './ads.json';
import { sfx } from './audio';
import { Batch, rr } from './build';
import { Dog, Man, V, dist, ease, rand, shape, wrap, type ManDef, type Mission, type P2 } from './game';
import { H, basket, block, boards, fresh, mark, post, relief, rock, sea } from './kit';
import { pick, type L } from './lines';
import type { MapArt } from './minimap';
import { Tour, type Spot, type Tale } from './tour';
import { pop, say } from './ui';
import { banana, jar, land, marks } from './world';

/** Map 5, a Ba Na village near Kon Tum: the rông house, red earth, a coffee field, a stream, forest. x = east, z = south. */
const brook = (z: number) => 25 + Math.sin(z * 0.09) * 2.6, HILLS = [{ x: -34, z: -37, r: 13, h: 4.6 }, { x: 40, z: -35, r: 12, h: 5 }, { x: 38, z: 36, r: 11.5, h: 4.4 }];
const ground = (x: number, z: number) => {
  let y = Math.max(0, -46 - x) * 0.6 + Math.max(0, -47 - z) * 0.7 + Math.max(0, x - 48) * 0.6 + Math.max(0, z - 47) * 0.4; for (const h of HILLS) { const k = Math.max(0, 1 - Math.hypot(x - h.x, z - h.z) / h.r); y = Math.max(y, h.h * Math.min(1, k * k * (3 - 2 * k) * 1.25)); }
  const d = Math.abs(x - brook(z)); return d < 4 ? Math.min(y, -0.85 * (1 - (d / 4) ** 2)) : y;
};
const DEN = { x: 3, z: -37 }, RONG = { x: 0, z: -16 }, FIRE = { x: 0, z: 1 }, FIELD = { x0: 31, x1: 45, z0: -13, z1: 19 }, ROWS = [-42, -38.8, -35.6, -32.4, -29.2, -26];
const TREES = [[-3, -41.5], [8.6, -41], [9.4, -34], [-3.4, -33.4], [3, -44]], WOOD = [{ x: 13.4, z: 12.4 }, { x: -11.6, z: -8.6 }, { x: 10.4, z: -9.4 }];
const LOST = [{ x: 18, z: -26, yaw: 1 }, { x: -37.2, z: -12, yaw: 0 }, { x: 40, z: 12, yaw: -1 }, { x: 14, z: 35, yaw: 2 }], CALLS = ['Kẹt trong bụi cà phê nãy giờ!', 'Tưởng cả bầy bỏ tao rồi!', 'Tao đuổi theo con bướm...', 'Ngủ quên, đừng kể Nâu nghe.'];
const PATH = [{ x: -23, z: 26 }, { x: -34, z: 17 }, { x: -30.8, z: 1 }, { x: -37.2, z: -15 }, { x: -22.4, z: -26 }];
const HOA = 1, TUAN = 2, SEN = 4;

function build(scene: THREE.Scene) {
  const mats = fresh({ x0: -45, x1: 47, z0: -46, z1: 46 }, [{ x: brook(4), z: 4, r: 3.4 }, { x: brook(-14), z: -14, r: 3.4 }, { x: 8.6, z: 14.6, r: 1.3 }], { x: -5, z: 14 }), b = new Batch(32), glow = new Batch();
  relief(b, ground, (x, z, y) => { const d = Math.abs(x - brook(z)); if (d < 3) return '#8a7a62'; if (y > 0.35) return Math.sin(x * 0.9) + Math.sin(z * 0.8) > 0.5 ? '#5f8a42' : '#6f9a4c'; if (z < -26 && x > -22) return Math.sin(x) * Math.sin(z * 1.3) > 0.2 ? '#7f8f48' : '#8d7a46'; if (x > 29) return z < FIELD.z1 && z > FIELD.z0 ? '#a5623a' : '#7f9a4c'; if (d < 6) return '#7f9a4c'; return x < -24 ? '#a24f2e' : Math.sin(x * 0.5) * Math.cos(z * 0.4) > 0.3 ? '#bd6a3f' : '#b35f38'; });
  const water = sea(scene, '#7fb8a8', '#5f9a92', 0.1); b.floor(-21.4, -64, -16.6, 64, 0.02, '#c97f52'); for (const x of [-20.2, -17.8]) b.floor(x - 0.25, -46, x + 0.25, 47, 0.03, '#a85a34');
  // The rông house: a roof taller than anything else here
  const R = RONG, w = 6, dd = 3.3, fl = 1.5; for (let i = 0; i < 5; i++) for (const s of [-1, 1]) b.cyl(R.x - 5 + i * 2.5, 0, R.z + s * 2.8, 0.2, 0.17, 4, 7, '#6b4a30'); b.box(R.x, fl - 0.16, R.z, 12.4, 0.2, 6.8, '#8a6540');
  for (const s of [-1, 1]) { b.quad(V(R.x - w, fl, R.z + s * 2.9), V(R.x + w, fl, R.z + s * 2.9), V(R.x + w + 0.3, 3.5, R.z + s * dd), V(R.x - w - 0.3, 3.5, R.z + s * dd), '#c49a5c').quad(V(R.x + w + 0.3, 3.5, R.z + s * dd), V(R.x + w, fl, R.z + s * 2.9), V(R.x - w, fl, R.z + s * 2.9), V(R.x - w - 0.3, 3.5, R.z + s * dd), '#c49a5c'); for (let i = 0; i < 12; i++) b.box(R.x - 5.5 + i, fl + 0.7, R.z + s * 3.08, 0.5, 0.5, 0.05, i % 2 ? '#8f3a26' : '#2f2a26'); }
  for (const s of [-1, 1]) b.box(R.x + s * w, fl, R.z, 0.12, 2, 5.8, '#b58c50');
  const P = [[7.4, 3.1, 4.4], [6.9, 5.2, 3.1], [6.5, 8, 1.8], [6.7, 11.6, 0.12]]; for (let i = 0; i < 3; i++) { const [x0, y0, z0] = P[i], [x1, y1, z1] = P[i + 1], c = ['#a8874e', '#b8965a', '#c4a266'][i]; for (const s of [-1, 1]) { const q = [V(R.x - x0, y0, R.z + s * z0), V(R.x + x0, y0, R.z + s * z0), V(R.x + x1, y1, R.z + s * z1), V(R.x - x1, y1, R.z + s * z1)]; if (s < 0) q.reverse(); b.quad(q[0], q[1], q[2], q[3], c); const e = [V(R.x + s * x0 * 0.97, y0, R.z + z0), V(R.x + s * x0 * 0.97, y0, R.z - z0), V(R.x + s * x1 * 0.97, y1, R.z - z1), V(R.x + s * x1 * 0.97, y1, R.z + z1)]; if (s < 0) e.reverse(); b.quad(e[0], e[1], e[2], e[3], '#8f6f3c'); b.box(R.x, y0 - 0.06, R.z + s * z0, x0 * 2, 0.16, 0.12, '#7a5c32'); } }
  for (let i = 0; i < 11; i++) b.box(R.x - 6 + i * 1.2, 11.5, R.z, 0.16, i % 5 === 0 ? 1.1 : 0.55, 0.1, '#7a4a2c'); b.box(R.x, 11.45, R.z, 13.4, 0.16, 0.2, '#6b4a30');
  b.box(R.x, fl - 0.14, R.z + 4.6, 4, 0.16, 2.4, '#9a744a'); for (const s of [-1, 1]) { b.cyl(R.x + s * 1.8, 0, R.z + 5.6, 0.12, 0.1, 1.5, 6, '#6b4a30'); b.bar([R.x + s * 0.55, 0, R.z + 7.2], [R.x + s * 0.55, fl, R.z + 5.8], 0.09, '#6b4a30'); } for (let i = 1; i < 5; i++) b.box(R.x, i * 0.3 - 0.06, R.z + 7.2 - i * 0.28, 1.1, 0.08, 0.2, '#7a5636'); block(R.x, R.z, 12.4, 6.8, 11); block(R.x, R.z + 4.9, 4, 3, fl); b.box(R.x, fl, R.z + 3, 1.3, 1.7, 0.1, '#4a3020');
  // Homes on stilts round the yard, long side to the yard
  const home = (x: number, z: number, ry: number, wall: string, roof: string) => { b.at(x, 0, z, ry); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) b.cyl(-3.3 + i * 2.2, 0, s * 1.9, 0.13, 0.12, 1.2, 6, '#6b4a30'); for (let i = 0; i < 7; i++) b.box(-2.6 + i * 0.85, 0.1, -0.2, 0.6, 0.75, 1.6, i % 2 ? '#7a5636' : '#8f6a45', { jit: 0.04 }); b.box(0, 1.05, 0, 7.6, 0.16, 4.6, '#9a744a').box(0, 1.2, -0.3, 7, 1.9, 3.6, wall).box(0, 1.2, 1.52, 1.1, 1.6, 0.06, '#4a3020'); for (const s of [-1, 1]) b.box(s * 2.2, 1.9, 1.53, 0.9, 0.7, 0.06, '#4a3020').box(s * 2.2, 1.3, 1.53, 1.6, 0.12, 0.05, '#8f3a26'); b.gable(0, 3.05, 0, 7.4, 4.6, 2, roof, wall, 0.5); b.bar([0, 0, 3.2], [0, 1.1, 2.3], 0.13, '#7a5636'); b.origin(); block(x, z, 7.6, 4.6, 4.6, ry); };
  home(-10.6, 8, H, '#b58c50', '#8a7350'); home(-10.6, -1.6, H, '#c49a5c', '#6f7d86'); home(14.6, -2.6, -H, '#b58c50', '#8a7350'); home(15.4, 7, -H, '#c49a5c', '#8a7350'); home(2, 22, Math.PI, '#b58c50', '#6f7d86'); home(-9, 27, H, '#c49a5c', '#8a7350'); home(13.4, 26, Math.PI, '#b58c50', '#8a7350'); home(-10, -26, H, '#c49a5c', '#6f7d86');
  // The yard: stones round the fire, logs to sit on, pestle and mortar, wine jars under a roof
  for (let i = 0; i < 10; i++) b.ball(FIRE.x + Math.cos(i * 0.63) * 1.15, 0.08, FIRE.z + Math.sin(i * 0.63) * 1.15, 0.24, 0.17, 0.2, '#8d8278', { det: 0, ry: i, jit: 0.04 }); for (let i = 0; i < 4; i++) b.bar([FIRE.x + Math.cos(i * 1.57) * 0.8, 0.08, FIRE.z + Math.sin(i * 1.57) * 0.8], [FIRE.x, 0.4, FIRE.z], 0.09, '#4a3426'); post(FIRE.x, FIRE.z, 1.15, 0.4);
  for (const [x, z, r] of [[-4.4, 3.6, 0.5], [4.4, 3.8, -0.5]]) { const c = Math.cos(r), s = Math.sin(r); b.bar([x - c, 0.2, z - s], [x + c, 0.2, z + s], 0.2, '#7a5636', 7); post(x, z, 0.6, 0.4); } mark(-4.4, 3.6, 1.6, 'khúc gỗ ngồi chơi', 35, 'Khúc gỗ này tao ngồi');
  b.cyl(8.6, 0, 9.4, 0.3, 0.38, 0.75, 9, '#8f6a45').cyl(8.6, 0.72, 9.4, 0.26, 0.26, 0.04, 9, '#5c4030'); post(8.6, 9.4, 0.36, 0.76); for (let i = 0; i < 3; i++) jar(b, 7.4 - i * 0.9, 14.9, 0.9); post(6.5, 14.9, 0.9); b.cyl(8.6, 0, 14.6, 0.5, 0.55, 0.7, 10, '#9aa7ac').cyl(8.6, 0.7, 14.6, 0.46, 0.46, 0.02, 10, '#4f8794'); post(8.6, 14.6, 0.52, 0.72); mark(8.6, 14.6, 1.3, 'lu nước', 35);
  for (const p of WOOD) { for (let i = 0; i < 9; i++) b.bar([p.x - 0.7, 0.12 + Math.floor(i / 3) * 0.2, p.z - 0.25 + (i % 3) * 0.25], [p.x + 0.7, 0.12 + Math.floor(i / 3) * 0.2, p.z - 0.25 + (i % 3) * 0.25], 0.1, i % 2 ? '#8f6a45' : '#7a5636', 6); block(p.x, p.z, 1.4, 0.8, 0.6); } mark(WOOD[0].x, WOOD[0].z, 1.5, 'đống củi', 40, 'Củi ướt một tí cháy càng lâu');
  // Coffee: rows with gaps to slip through
  for (const x of ROWS) for (let i = 0; i < 23; i++) { if (i % 5 === (x === -35.6 || x === -29.2 ? 4 : 2)) continue; const z = -26 + i * 2.4 + rr(-0.15, 0.15), s = rr(0.85, 1.05); b.ball(x, 0.62 * s, z, 0.86 * s, 0.6 * s, 0.95 * s, i % 2 ? '#2f6a38' : '#3a7a42', { det: 0, ry: i, jit: 0.03 }).ball(x, 1.15 * s, z, 0.6 * s, 0.45 * s, 0.62 * s, '#46894a', { det: 0, ry: i * 2, jit: 0.03 }); for (let k = 0; k < 4; k++) b.ball(x + Math.cos(k * 1.6 + i) * 0.72, 0.6 + (k % 3) * 0.2, z + Math.sin(k * 1.6 + i) * 0.78, 0.08, 0.08, 0.08, k % 3 ? '#d5281e' : '#e8a22c', { det: 0 }); post(x, z, 0.72); } mark(-26, -26, 1.7, 'gốc cà phê đầu rẫy', 50, 'Cà phê chồn thì có, cà phê chó thì đây'); mark(-26, 26.8, 1.7, 'gốc cà phê cuối rẫy', 50);
  for (let i = 0; i < 3; i++) { b.floor(-24.2, 6 + i * 3.4, -22, 8.8 + i * 3.4, 0.04, i % 2 ? '#8f3a26' : '#a5482e'); } for (const [x, z] of [[-22.4, 3], [-23.6, 18.4], [-14.4, 15]]) basket(b, x, 0, z, '#c8321f', 1.1);
  // Corn field on the far bank, fenced north and south with a gap on the forest side
  for (let i = 0; i < 8; i++) for (let j = 0; j < 15; j++) { const x = FIELD.x0 + 1 + i * 1.75 + rr(-0.2, 0.2), z = FIELD.z0 + 2 + j * 2 + rr(-0.3, 0.3); if ((i * 7 + j * 3) % 9 === 0) continue; b.bar([x, 0, z], [x + 0.05, 1.75, z], 0.035, '#8fae4a', 4); for (let k = 0; k < 3; k++) { const a = k * 2.2 + i + j, c = Math.cos(a), s = Math.sin(a), y = 0.6 + k * 0.4; b.bar([x, y, z], [x + c * 0.5, y + 0.12, z + s * 0.5], 0.05, k % 2 ? '#6f9a3c' : '#7fae48', 3, 0.01); } b.ball(x + 0.08, 1, z, 0.06, 0.14, 0.06, '#e8c04a', { det: 0 }); }
  for (let z = FIELD.z0; z <= FIELD.z1 + 1; z += 2.3) b.cyl(46, 0, z, 0.07, 0.06, 1.1, 5, '#7a5636'); for (const y of [0.45, 0.9]) b.bar([46, y, FIELD.z0], [46, y, FIELD.z1 + 1], 0.04, '#8f6a45', 4); b.box(33, 0, 23, 2.6, 0.1, 2.2, '#9a744a'); b.gable(33, 1.9, 23, 3, 2.6, 0.9, '#a8874e', '#a8874e', 0.3); for (const [x, z] of [[-1.2, -1], [1.2, -1], [-1.2, 1], [1.2, 1]]) { b.cyl(33 + x, 0, 23 + z, 0.08, 0.07, 1.95, 5, '#6b4a30'); post(33 + x, 23 + z, 0.1); } mark(34.2, 24, 1.3, 'chòi canh rẫy', 60, 'Chòi này đổi ca gác rồi');
  // Forest, the howling rocks, a log over the stream
  const wood = (x: number, z: number, h: number) => { const y = land.floor(x, z); b.bar([x, y - 0.2, z], [x + 0.15, y + h, z], 0.24, '#6f5a48', 6, 0.12); for (let i = 0; i < 3; i++) b.ball(x + 0.1 + Math.sin(i * 2.4 + x) * 0.8, y + h * (0.72 + i * 0.14), z + Math.cos(i * 2.4 + x) * 0.8, 1.9 - i * 0.35, 1.05, 1.8 - i * 0.35, ['#3f7440', '#4a8248', '#588f50'][i], { det: 0, ry: i + x, jit: 0.04 }); post(x, z, 0.36); };
  for (const [x, z] of TREES) wood(x, z, 7); for (const [x, z, h] of [[-15, -33, 8], [-13, -41, 7], [-22.6, -40, 8], [15.6, -38, 8], [18, -31, 7], [14, -27, 6.6], [21, -42, 8], [-22, -32, 6.4], [32, -24, 7], [44, -24, 7], [46, -42, 6], [33, -44, 7], [-42, -45, 6], [-26.6, -45, 7], [-44, -34, 6.6], [30, 30, 6.6], [44, 28, 6.4], [20, 40, 7], [31, 44, 7], [-3, 41, 7], [-14, 40, 6.6], [6.6, 34, 6], [-30, 40, 7], [-40, 36, 7], [18.6, 17, 6.4], [19.4, -13, 6.6], [-24, 34, 6]]) wood(x, z, h); mark(TREES[3][0], TREES[3][1], 1.5, 'cây đầu rừng', 60, 'Rừng này có chủ mới'); mark(19.4, -13, 1.5, 'cây bên suối', 40); mark(-3, 41, 1.5, 'cây cổ thụ', 50);
  for (const h of HILLS) rock(b, h.x, h.z, 1.7, 0.75, '#7f7a72'); HILLS.forEach((h, i) => mark(h.x + 1.8, h.z, 2.2, ['đồi phía tây', 'đồi phía bắc', 'đồi phía nam'][i], 80, 'Đứng đây cả rừng nghe thấy tao')); for (const [x, z, r] of [[22.6, -20, 1], [28.4, 8, 1.1], [20.6, 26, 1], [-8, -34, 0.9]]) rock(b, x, z, r, r * 0.6, '#8d8278');
  b.bar([brook(12) - 4.6, 0.12, 12], [brook(12) + 4.6, 0.12, 12.3], 0.26, '#7a5636', 8); block(brook(12), 12.15, 9, 0.6, 0.36); for (const [x, z] of [[-15, -14], [18, 12.4], [-14.4, 34], [9.6, 31]]) banana(b, x, z);
  for (let i = 0; i < 26; i++) { const x = rr(-20, 20), z = rr(-45, -28); if (Math.hypot(x - DEN.x, z - DEN.z) < 5.4) continue; b.ball(x, 0.2, z, rr(0.4, 0.8), rr(0.3, 0.5), rr(0.4, 0.8), i % 2 ? '#6f8f3c' : '#5a7f3a', { det: 0, ry: i }); }
  for (const [x, z, a] of [[-8.9, 8, 1], [-8.9, -1.6, 1], [12.9, -2.6, 1], [13.7, 7, 1], [2, 20.3, 0]]) glow.box(x, 1.9, z + (a ? 2.2 : 0), a ? 0.08 : 0.9, 0.7, a ? 0.9 : 0.08, '#ffc26a');
  const s = boards(b, ads.taynguyen, [['LÀNG KON GÂU', '#5a3018', '#f5d57a'], ['CÀ PHÊ GÂU ĐẮNG', '#2a1a12', '#ffd89a']]); s.put(0, -15.4, 2.6, 21, 3.8, -H); s.put(1, -22.2, 2.5, -8, 3.8, H); s.put(2, -15, 2.5, -18, 3.6, -H); s.put(3, 21, 2.2, 7, 3, -H * 0.6); s.put(4, -14.6, 3, 30.6, 3.8, -H * 0.6); s.put(5, -22.6, 2.5, 32, 3.8, H * 0.8);
  for (const m of b.meshes(mats)) scene.add(m); scene.add(s.mesh()); const g = new THREE.Mesh(glow.single(), new THREE.MeshBasicMaterial({ vertexColors: true })); g.visible = false; scene.add(g); return { mats, night: [g], water };
}

const SAY: Partial<typeof L> = {
  startle: ['Ôi, giật cả mình!', 'Con chó này!', 'Ơ, chó nhà ai?', 'Rơi hết cà phê rồi!'], chase: ['Đứng lại nào!', 'Trả đây!', 'Bắt lấy nó!'], giveUp: ['Thôi, chạy dốc mệt lắm.', 'Nó chui vào rẫy rồi.', 'Lần sau nhé!'], caught: ['Bắt được rồi nhé!', 'Hư quá đi mất!'],
  begNo: ['Hết ngô rồi.', 'Vừa ăn rồi mà!'], beg: ['Đây, bắp ngô nướng.', 'Ăn đi rồi đi rừng.', 'Chó khoẻ, ăn nhiều vào.'], chorus: ['Cả bầy hú rồi!', 'Chó săn đêm nay hăng thế!'],
  gooseStart: ['Khịt! Rừng này của ta!', 'Bầy chó nhỏ kia, lui ra!', 'Khịt khịt! Tránh đường!'], goose: ['Khịt. Đừng phá giấc ngủ của ta.', 'Đàn con ta đói, hiểu chưa?', 'Bước nhẹ thôi, chó nhỏ.'], gooseLost: ['Khịt... đầu ta quay mòng mòng.', 'Bầy của ngươi khá lắm.', 'Ta giữ lời: không vào rẫy nữa.'],
  foeHit: ['Khịt! Nhẹ như lá!', 'Nanh ta còn sắc lắm!', 'Chó phố à?'], foeWin: ['Về làng mà sưởi lửa!', 'Gọi thêm bạn rồi hãy quay lại!'], foeBored: ['Bỏ chạy à? Khôn đấy.', 'Khịt.'], sleep: ['Khò... mùi khói bếp...', 'Mơ thấy ngô nướng...', 'Zzz...'],
};
const HINT: Record<string, string> = { an: 'Đói thì ra rẫy kiếm bắp ngô.', chao: 'Ê, bạn từ biển lên! Lại đây.', hu: 'Lên chỗ cao mà hú, tiếng mới đi xa.', lac: 'Hú lên rồi nghe. Đứa nào nghe thấy sẽ hú lại.', bay: 'Bầy hay lạc trong rẫy. Hú một tiếng là chúng nó về.', heo: 'Đứa chặn, đứa lùa. Đừng để heo chạy vòng lại.', lua: 'Lửa tắt là hội tan. Tha củi mau!', trum: 'Nó mạnh nhưng nóng tính. Nhử nó húc vào cây!', hoi: 'Con Nanh biết đường rừng nào cũng thấy hết.', tudo: 'Chạy một vòng quanh rẫy không?' };
interface Mate { q: Dog; st: 'lost' | 'pack' | 'stray' | 'post' | 'home'; t: number; at: P2 }
interface Pig { q: Dog; st: 'eat' | 'run' | 'out'; t: number; at: P2 }

/** New here: a howl. It carries, it finds the lost ones and it brings the pack back. */
export class TayNguyen extends Tour {
  declare pack: Mate[]; declare pigs: Pig[]; declare flame: THREE.Mesh; declare fire: number; declare party: number; declare gongT: number; declare callT: number; declare ship: THREE.Mesh;
  protected override ford = -0.5; // the brook can be waded
  protected override get key() { return 'doggy.taynguyen.v1'; }
  protected override place() { const w = build(this.scene); this.night = w.night; this.water = w.water; return w.mats; }
  protected override cast(mat: THREE.Material) {
    const D = (name: string, fur: string, belly: string, i: number, more = {}): Mate => ({ q: new Dog(name, { fur, belly, accent: belly, collar: '', scale: 0.94, ...more }, mat, LOST[i].x, LOST[i].z, LOST[i].yaw), st: 'lost', t: 5 + i * 2, at: { x: 0, z: 0 } });
    this.pack = [D('Sim', '#4b3a44', '#c9a58a', 0), D('Mít', '#e0b04c', '#fff1d0', 1, { floppy: true }), D('Bắp', '#c98a4c', '#f3dcb4', 2), D('Gừng', '#9a5a34', '#e8c49a', 3, { floppy: true })];
    this.pigs = Array.from({ length: 5 }, (_, i) => { const q = new Dog('Heo con', { fur: (x) => (Math.abs(Math.sin(x * 26)) > 0.75 ? '#c9a070' : '#6b4a38'), belly: '#a87f5c', accent: '#4a3226', collar: '', kind: 'boar', scale: 0.66 }, mat, 36 + i * 1.8, i * 3 - 4); q.voice = 'pig'; q.hidden = true; return { q, st: 'eat' as const, t: i, at: { x: 38, z: i * 5 - 6 } }; });
    this.fire = 60; this.party = 0; this.gongT = this.callT = 0;
    const men: ManDef[] = [
      { name: 'Già A Nhơn', look: { shirt: '#26242b', pants: '#26242b', hair: '#f0ede6', trim: '#c8321f' }, x: -5.4, z: -7.4, yaw: 0.6, rest: 'sit', gives: 2, lick: 'Hà hà, chó ngoan. Có mùi biển nhỉ?', lines: ['Mái nhà rông cao thì khách xa mới thấy.', 'Con chó săn giỏi là con biết nghe bầy.', 'Đêm nay trời trong, đốt lửa được.'] },
      { name: 'Chị Y Hoa hái cà phê', look: { shirt: '#26242b', pants: '#3a2a22', hat: 'bun', wrap: '#2f2a3a', trim: '#e0b050' }, x: -23.4, z: -2, rest: 'idle', gives: 1, route: [[-23.4, -20], [-23.4, 22], [-23.4, 0]], lick: 'Tay chị dính nhựa cà phê, đắng đấy!', lines: ['Quả đỏ mới hái, quả xanh để lại.', 'Heo rừng phá rẫy mấy đêm nay rồi.', 'Mít ơi, Sim ơi, chạy đâu hết rồi?'] },
      { name: 'Anh A Tuân đánh chiêng', look: { shirt: '#26242b', pants: '#2d2a33', trim: '#c8321f', hold: 'gong' }, x: 5.6, z: -7.6, yaw: 0, rest: 'idle', gives: 1, lick: 'Đừng liếm chiêng, nó kêu đấy!', lines: ['Tối nay cả làng đánh chiêng.', 'Mỗi người một nhịp, nghe nhau mới thành bài.', 'Bong... nghe vang không?'] },
      { name: 'Bé Y Mai', look: { shirt: '#c8472f', pants: '#26242b', scale: 0.7, hat: 'bun', trim: '#e0b050' }, x: 4, z: 7, rest: 'idle', gives: 1, route: [[4, 7], [-5, 8], [-4, -3], [6, -2]], lick: 'Hí hí, lưỡi ráp quá!', lines: ['Chó ơi, chơi đuổi bắt đi!', 'Em có bắp ngô nè!', 'Tối nay được thức khuya!'] },
      { name: 'Cô Y Sen giã gạo', look: { shirt: '#3a2a4a', pants: '#26242b', hat: 'scarf', cap: '#8f3a26', wrap: '#26242b', trim: '#c8321f', hold: 'broom' }, x: 9.8, z: 10.4, yaw: -2.2, rest: 'sweep', gives: 1, angry: true, lick: 'Ấy, cô đang giã gạo!', lines: ['Gạo mới thơm nhé.', 'Đứa nào vừa chạy qua đấy?', 'Củi để dành cho đêm nay.'] },
      { name: 'Chú Toản xe tải', look: { shirt: '#e9e4d8', pants: '#39424f', hat: 'cap', cap: '#2f7d4f', belly: 1.25 }, x: -15.4, z: 24, yaw: -H, rest: 'idle', gives: 1, lick: 'Thôi, chú còn phải lái xe!', lines: ['Mai chú chở cà phê ra Bắc.', 'Đường đèo sương mù lắm.', 'Có cái xe lạ chở lồng chạy qua đây.'] },
    ];
    this.crew(mat, { say: SAY, hints: HINT, ranks: ['Chó miền biển', 'Chó đi rẫy', 'Chó săn tập sự', 'Tiếng hú vang rừng', 'Thủ lĩnh bầy'], count: ['hi', 'howl', 'found', 'way', 'pig', 'fest', 'call', 'wood'], home: { x: -2, z: 11.6, yaw: Math.PI }, den: { id: 'trum', ...DEN, r: 7 }, men,
      guide: new Dog('Nâu', { fur: '#7a4a2c', belly: '#c99a6a', accent: '#4a2c1c', collar: '#c8321f', scale: 1.04 }, mat, -3, 5.6), boss: new Dog('Nanh', { fur: '#4a3a34', belly: '#6b5348', accent: '#2a201c', collar: '', kind: 'boar', scale: 1.5, thin: 1.25 }, mat, DEN.x, DEN.z), more: [...this.pack.map((p) => p.q), ...this.pigs.map((p) => p.q)] });
    this.goose.voice = 'pig'; this.hello = 'Trong bao tiêu ra, hắt xì tới Kon Tum'; this.tough = 'Da dày quá! Né đã.'; this.gate = { x: 9.8, z: 8.6, label: 'Ngay cối giã gạo!', who: SEN, cry: 'Ối, chỗ cô giã gạo!' };
    this.many('bap', shape((b) => { b.ball(0, 0.07, 0, 0.18, 0.06, 0.06, '#f0c04a').ball(-0.17, 0.06, 0, 0.1, 0.05, 0.07, '#8fae4a', { det: 0 }); }), 16); this.food('bap', 18, [[-7, 13], [31.6, -4], [36, 21.4], [-23.6, 12], [10.6, 18.6], [-15, 2], [38, -14.6]]); this.food('bone', 16, [[-39, 31], [-15.6, -38], [30, -30], [5, -28], [43, 24], [7, 38]]);
    this.carries('cui', shape((b) => { for (const [y, z] of [[0, 0], [0.08, 0.05], [-0.02, 0.12]]) b.bar([-0.4, y, z], [0.4, y, z], 0.05, '#8f6a45', 6); }), -0.06, 0.24);
    const f = new Batch(); f.cyl(0, 0, 0, 0.7, 0.05, 1.7, 7, '#ff8a2c').cyl(0.3, 0, 0.2, 0.4, 0.03, 1.2, 6, '#ffb03c').cyl(-0.3, 0, -0.1, 0.42, 0.03, 1.1, 6, '#ffb03c').cyl(0, 0, 0, 0.42, 0.03, 1.1, 6, '#fff0a0'); this.flame = new THREE.Mesh(f.single(), new THREE.MeshBasicMaterial({ vertexColors: true })); this.flame.position.set(FIRE.x, 0.15, FIRE.z); this.scene.add(this.flame);
    this.many('spark', new THREE.IcosahedronGeometry(0.05, 0), 24, new THREE.MeshBasicMaterial({ color: '#ffc24a' }));
    this.ship = this.prop(shape((b) => { b.box(0, 0.45, -0.7, 2, 0.16, 4.8, '#3a4048').box(0, 0.6, 2.1, 2, 1.7, 1.5, '#2f7d4f').box(0, 1.5, 2.87, 1.7, 0.6, 0.04, '#bfe0ea').box(0, 0.6, -1.1, 2.1, 0.5, 3.9, '#c9a86a'); for (let i = 0; i < 6; i++) b.ball(-0.5 + (i % 2), 1.15, -2.2 + (i >> 1) * 1.1, 0.52, 0.32, 0.52, '#c9a86a', { det: 0, ry: i, jit: 0.04 }); for (const s of [-1, 1]) for (const z of [-2, 1.9]) b.cyl(s * 0.95 - 0.12, 0.42, z, 0.42, 0.42, 0.26, 10, '#1c1c1f', { rz: -H }); }), -18.8, 26, 0, Math.PI); block(-18.8, 26, 2.1, 5.6, 2.3); mark(-17.6, 28, 1.2, 'bánh xe cà phê', 60, 'Xe này chở mùi tao ra Bắc');
  }
  protected override jobs(): Mission[] {
    const near = this.nearest.bind(this), x = () => this.x, foe = () => (this.foe ? (this.foe.st === 'daze' ? (this.callT <= 0 ? 'Choáng rồi! Lùi ra hú gọi bầy, hoặc cắn!' : 'Nó choáng rồi, cắn!') : this.foe.st === 'wind' ? 'Né ngay!' : 'Đứng trước gốc cây') : 'Vào khoảng trống trong rừng'), n = (m: number) => { let k = 0; for (; m; m >>= 1) k += m & 1; return k; };
    return [
      { id: 'chao', sky: 0, title: 'Đất đỏ dính chân', text: () => 'Con chó săn lông nâu giữa sân làng đang ngửi mùi tiêu trên người mình. Lại chào.', prog: () => '', done: () => x().hi > 0, at: () => this.ven },
      { id: 'hu', sky: 0, title: 'Học hú', text: () => 'Tiếng hú ở đây đi xa mấy quả đồi. Leo lên ba tảng đá cao rồi bấm Hú.', prog: () => `${n(x().howl)}/3 đồi`, done: () => n(x().howl) >= 3, at: near(() => HILLS.filter((_, i) => !(x().howl & (1 << i)))) },
      { id: 'lac', note: 'Buổi chiều', sky: 2, title: 'Gọi bầy lạc', text: () => 'Bốn đứa trong bầy lạc mất. Bấm Hú rồi nghe tiếng đáp, chạy theo vệt sáng mà tìm.', prog: () => `${n(x().found)}/4 bạn`, done: () => n(x().found) >= 4, at: () => null },
      { id: 'bay', note: 'Trời tối', sky: 3, title: 'Dẫn bầy qua rẫy', text: () => 'Dẫn cả bầy xuyên rẫy cà phê trong đêm. Đứa nào la cà thì Hú cho nó về.', prog: () => { const k = this.pack.filter((p) => dist(p.q, this.dog) < 7).length; return `Chặng ${x().way}/5, đủ bầy ${k}/4`; }, done: () => x().way >= 5, at: () => PATH[x().way] ?? null, start: () => { this.x.way = 0; } },
      { id: 'heo', note: 'Trời hửng sáng', sky: 4, title: 'Dàn đội hình', text: () => 'Heo con phá rẫy ngô. Bấm Canh để đặt từng bạn đứng chặn, rồi lùa heo chạy về phía bắc, ra khỏi rẫy.', prog: () => `${this.pigs.filter((p) => p.st === 'out').length}/5 con ra khỏi rẫy`, done: () => this.pigs.every((p) => p.st === 'out'), at: () => { const p = this.pigs.filter((q) => q.st !== 'out').sort((a, c) => dist(a.q, this.dog) - dist(c.q, this.dog))[0]; return p?.q ?? null; }, start: () => this.pigs.forEach((p, i) => { p.st = 'eat'; p.t = i; p.q.hidden = false; p.q.x = 35 + (i % 3) * 3.4; p.q.z = -4 + i * 4.4; }) },
      { id: 'lua', note: 'Buổi tối', sky: 3, title: 'Giữ lửa đêm hội', text: () => (this.carry === 'cui' ? 'Tha củi về đống lửa giữa sân rồi bấm Thêm.' : 'Cả làng đánh chiêng quanh lửa. Lửa sắp tàn thì tha củi về thêm.'), prog: () => `Lửa ${Math.round(this.fire)}%, còn ${Math.max(0, Math.ceil(70 - this.party))} giây`, done: () => this.party >= 70, at: () => (this.carry === 'cui' ? FIRE : near(() => WOOD)()), start: () => { this.fire = 60; this.party = 0; } },
      { id: 'trum', note: 'Rạng sáng', sky: 4, title: 'Heo rừng đầu đàn', text: () => 'Nanh da dày, cắn thẳng không ăn thua. Nhử nó húc vào gốc cây, rồi Hú gọi cả bầy xông vào.', prog: foe, done: () => this.n.goose > this.b0.goose, at: () => this.goose },
      { id: 'hoi', note: 'Buổi sáng', sky: 0, title: 'Hỏi tin của Vện', text: () => 'Nanh chịu thua rồi. Lại gần rồi bấm nút vàng để hỏi chuyện.', prog: () => '', done: () => false, at: () => this.goose },
      { id: 'tudo', sky: 0, title: 'Tự do quậy', text: () => 'Dẫn bầy đi cắm cờ hết làng, rẫy và rừng.', prog: () => `${marks.filter((m) => m.mine).length}/${marks.length} chỗ`, done: () => false, at: near(() => marks.filter((m) => !m.mine)) },
    ];
  }
  protected override enter() {
    const m = super.enter(), v = this.ven, w = ({ chao: [-3, 5.6], hu: [-3, 5.6], lac: [-4, 6], bay: [-20, 28], heo: [28.4, 21], lua: [-3.4, 5.4], trum: [-6.4, -31], hoi: [-3, -31.6], tudo: [-3, 5.6] } as Record<string, number[]>)[m.id]; if (w) { v.x = w[0]; v.z = w[1]; } this.hold('');
    this.pack.forEach((p, i) => { const in_ = this.did.has('lac') || !!(this.x.found & (1 << i)); p.st = !in_ ? 'lost' : m.id === 'lua' ? 'home' : 'pack'; if (p.st === 'lost') Object.assign(p.q, { x: LOST[i].x, z: LOST[i].z }); else if (p.st === 'home') Object.assign(p.q, { x: FIRE.x + Math.cos(i * 0.6 + 2.2) * 4.6, z: FIRE.z + Math.sin(i * 0.6 + 2.2) * 4.6 }); else if (dist(p.q, this.dog) > 25) this.join(p, i); });
    this.ship.visible = true; this.ship.position.set(-18.8, 0, 26); this.ship.rotation.y = Math.PI; for (const p of this.pigs) p.q.hidden = m.id !== 'heo'; this.flame.visible = m.id === 'lua'; if (m.id === 'trum' || m.id === 'hoi' || m.id === 'tudo') this.goose.hidden = false; return m;
  }
  /** Beside Mực, on open ground. */
  protected join(p: Mate, i: number) { const d = this.dog, t = this.trail[this.trail.length - 3 - i] ?? { x: d.x + (i % 2 ? 1 : -1) * 1.2, z: d.z + 1 + i * 0.5 }; p.q.x = t.x; p.q.z = t.z; p.q.y = land.y!(t.x, t.z); }
  /** The howl: does what the moment needs. */
  protected call() {
    const x = this.x; this.howl(() => {
      x.call++; const d = this.dog, h = HILLS.findIndex((q) => dist(q, d) < 3); if (this.mid === 'hu' && h >= 0 && !(x.howl & (1 << h))) { x.howl |= 1 << h; this.add(90, 'Cả rừng nghe!', d.pos(), 'big'); this.gainOai(3); this.later(0.9, () => { sfx.howl(); say(this.ven, 'Ú uuu! Nghe rõ lắm!', 2.4); }); this.save(); return; }
      if (this.mid === 'lac') { const c = this.pack.filter((p) => p.st === 'lost').sort((a, b) => dist(a.q, d) - dist(b.q, d))[0]; if (c) this.later(0.8, () => { sfx.howl(); c.q.pose.bark = 0.5; say(c.q, 'Ú uuu!', 2); pop('Có tiếng đáp!', d.pos()); this.smell.color.set('#8fd8ff'); this.smell.path = this.route(d, c.q); this.smell.t = 14; }); return; }
      let k = 0; for (const p of this.pack) if (p.st === 'stray' || p.st === 'post') { p.st = 'pack'; p.t = rand(8, 15); k++; p.q.pose.bark = 0.3; } if (k) { this.add(20 * k, 'Bầy về!', d.pos()); sfx.bark(1.2, 0.4); }
      if (this.foe && this.foe.st === 'daze' && this.callT <= 0) this.charge();
    });
  }
  /** Everybody piles on. Nobody is hurt: the boar is only made very dizzy. */
  protected charge() { this.callT = 14; const q = this.foe!.q; this.foe!.t = 2.6; this.pack.forEach((p, i) => { p.st = 'pack'; p.q.x = q.x + Math.cos(i * 1.57) * 2.2; p.q.z = q.z + Math.sin(i * 1.57) * 2.2; p.q.yaw = Math.atan2(q.x - p.q.x, q.z - p.q.z); p.q.pose.bark = 0.6; }); for (let i = 0; i < 6; i++) sfx.bark(rand(0.8, 1.5), 0.35, i * 0.12); this.shake = 0.12; this.maul(3, 'Cả bầy xông vào!'); }
  protected override spots(): Spot[] {
    const d = this.dog, x = this.x, out: Spot[] = [], m = this.mid, on = (q: P2, r: number, label: string, icon: string, run: () => void, hot = true) => out.push({ x: q.x, z: q.z, r, label, icon, hot, run }); if (this.act) return [];
    if (m === 'chao') return [this.greet([[true, 'Hắt xì! Mùi tiêu Phú Quốc. Tao là Nâu, chó săn của làng.'], [false, 'Tao tìm thằng Vện. Nó trốn trong bao tiêu lên đây.'], [true, 'Rừng rộng lắm. Một mình tìm không ra đâu.'], [true, 'Phải có bầy. Mà muốn có bầy thì phải biết hú.']], () => { x.hi++; })];
    if (m === 'hu') HILLS.forEach((q, i) => { if (!(x.howl & (1 << i))) on(q, 2.8, 'Hú', 'howl', () => this.call()); });
    if (m === 'lac') this.pack.forEach((p, i) => { if (p.st === 'lost') on(p.q, 2.6, 'Gọi', 'heart', () => { p.st = 'pack'; p.t = 12; x.found |= 1 << i; this.smell.t = 0; sfx.bark(1.3, 0.4); say(p.q, CALLS[(i + 1) % 4], 2.8); this.add(110, `${p.q.name} về bầy!`, d.pos(), 'big'); this.gainOai(4); this.save(); }); });
    if (m === 'heo' && d.x > FIELD.x0 - 3) { const p = this.pack.find((q) => q.st !== 'post'); on(d, 1, p ? 'Canh' : 'Hú', p ? 'wake' : 'howl', () => { if (!p) { this.call(); return; } p.st = 'post'; p.at = { x: d.x, z: d.z }; sfx.bark(1, 0.4); say(p.q, 'Rõ!', 1.4); }, !!p && this.pack.filter((q) => q.st === 'post').length < 3); }
    if (m === 'lua') { if (this.carry === 'cui') on(FIRE, 2.7, 'Thêm', 'wake', () => { this.hold(''); x.wood++; this.fire = Math.min(100, this.fire + 38); sfx.whoosh(); this.burst(V(FIRE.x, 0.8, FIRE.z), '#ffb03c', 24, 2.6, 0.06, 1); this.add(50, 'Lửa bùng lên!', d.pos(), 'big'); this.gainOai(1); }); else for (const q of WOOD) on(q, 1.9, 'Tha', 'eat', () => { this.hold('cui'); sfx.munch(); }); }
    if (m === 'hoi') on(this.goose, 3.4, 'Hỏi', 'talk', () => this.beginCut());
    return out;
  }
  protected override skill() { return this.act || this.carry || !['hu', 'lac', 'bay', 'tudo'].includes(this.mid) ? null : { label: 'Hú', icon: 'howl', hot: (this.mid === 'lac' && this.smell.t <= 0) || (this.mid === 'bay' && this.pack.some((p) => p.st === 'stray')), run: () => this.call() }; }
  protected override context() { const f = this.foe; if (f && !this.act && f.q === this.goose && f.st === 'daze' && this.callT <= 0 && dist(f.q, this.dog) > 2.7) return { label: 'Hú', icon: 'howl', hot: true, run: () => { this.howl(); const a = this.act!; a.dur = 0.8; if (this.foe) this.foe.t = Math.max(this.foe.t, 1.6); a.then = () => { if (this.foe) this.charge(); }; } }; return super.context(); }

  protected override stepNpc(dt: number) {
    super.stepNpc(dt); const d = this.dog, x = this.x, m = this.mid; this.callT -= dt; if (this.cut) return;
    this.pack.forEach((p, i) => {
      const q = p.q; p.t -= dt; if (p.st === 'lost' || p.st === 'home') { q.pose.mode = 'sit'; if (dist(q, d) < 9) q.turn(Math.atan2(d.x - q.x, d.z - q.z), dt, 3); return; }
      if (p.st === 'post') { if (this.roll(q, p.at, 6, dt)) { q.pose.mode = 'idle'; const g = this.pigs.filter((c) => c.st !== 'out').sort((a, b) => dist(a.q, q) - dist(b.q, q))[0]; if (g) q.turn(Math.atan2(g.q.x - q.x, g.q.z - q.z), dt, 5); } return; }
      if (p.st === 'stray') { if (this.roll(q, p.at, 2.4, dt)) { q.pose.mode = 'eat'; if (p.t < 0) { p.t = 4; say(q, pick(['Mùi gì thơm thế?', 'Quả đỏ này ăn được không?', 'Con dế!']), 2); } } return; }
      if (dist(q, d) > 24) this.join(p, i); if (m === 'bay' && this.started && this.jobDone <= 0 && p.t < 0 && this.pack.filter((o) => o.st === 'stray').length < 2 && Math.abs(d.v) > 1) { p.st = 'stray'; p.t = 0.5; const a = rand(0, 6.3); p.at = { x: q.x + Math.cos(a) * 3.4, z: q.z + Math.sin(a) * 3.4 }; return; }
      const T = this.trail, e = dist(q, d), to = T[Math.max(0, T.length - 3 - i * 2)] ?? d; if (e > 2 + i * 0.9 && !(this.foe && this.callT > 11)) this.roll(q, { x: to.x + (i % 2 ? 0.5 : -0.5), z: to.z }, Math.min(7.4, 2.4 + e * 0.8), dt); else { q.pose.mode = Math.abs(d.v) > 0.5 ? 'idle' : 'sit'; q.turn(Math.atan2(d.x - q.x, d.z - q.z), dt, 4); }
    });
    if (!this.started) return;
    if (m === 'bay' && this.jobDone <= 0) { const g = PATH[x.way]; if (g && dist(d, g) < 2.6) { if (this.pack.every((p) => dist(p.q, d) < 7)) { x.way++; this.add(80, 'Đủ bầy!', d.pos(), 'big'); this.gainOai(2); } else if (this.time % 3 < dt) pop('Chưa đủ bầy, hú đi!', d.pos(), 'bad'); } }
    if (m === 'heo') this.stepPigs(dt);
    if (m === 'lua' && this.jobDone <= 0) {
      this.party += dt; this.fire -= dt * 2.6; this.gongT -= dt; if (this.gongT < 0) { this.gongT = 1.5; sfx.gong(); this.men[TUAN].rig.group.position.y += 0.02; }
      if (this.fire <= 0) { this.fire = 60; this.party = Math.max(0, this.party - 25); say(this.men[0], 'Lửa tàn rồi! Nhóm lại nào.', 3); this.gainOai(-2); } else if (this.fire < 25 && this.time % 4 < dt) pop('Lửa sắp tắt!', V(FIRE.x, 1.4, FIRE.z), 'bad');
      if (dist(d, FIRE) < 1.9 && Math.random() < dt * 0.6) say(d, 'Nóng! Ấm! Nóng!', 1.6);
    }
  }
  protected stepPigs(dt: number) {
    const d = this.dog, F = FIELD; for (const p of this.pigs) {
      const q = p.q; p.t -= dt; if (p.st === 'out') { if (!q.hidden) { this.roll(q, { x: 30, z: -34 }, 6, dt); if (dist(q, d) > 22 || q.z < -31) q.hidden = true; } continue; }
      let ax = 0, az = 0, near = 99; const from = (o: P2, r: number, k: number) => { const e = dist(q, o); if (e < r) { ax += ((q.x - o.x) / e) * k * (1 - e / r); az += ((q.z - o.z) / e) * k * (1 - e / r); near = Math.min(near, e); } }; from(d, 6.5, 2); for (const o of this.pack) if (o.st === 'post') from(o.q, 5, 1.4);
      if (near < 98) { if (p.st !== 'run') { p.st = 'run'; if (Math.random() < 0.5) sfx.oink(1.7, 0.6); } p.t = 1.2; if (q.x > F.x1 - 2.5) ax -= 0.8; if (q.x < F.x0 + 2.5) ax += 0.8; if (q.z > F.z1 - 2.5) az -= 0.8; const y = Math.atan2(ax, az - 0.12); q.yaw += wrap(y - q.yaw) * ease(9, dt); this.roll(q, { x: q.x + Math.sin(q.yaw) * 2, z: q.z + Math.cos(q.yaw) * 2 }, 4.9, dt); }
      else if (p.st === 'run') { if (p.t < 0) p.st = 'eat'; else this.roll(q, { x: q.x + Math.sin(q.yaw) * 2, z: q.z + Math.cos(q.yaw) * 2 }, 3, dt); }
      else if (dist(q, p.at) < 0.7) { q.pose.mode = 'eat'; if (p.t < 0) { p.t = rand(2, 5); p.at = { x: rand(F.x0 + 2, F.x1 - 2), z: rand(F.z0 + 6, F.z1 - 2) }; } } else this.roll(q, p.at, 1.6, dt);
      q.x = Math.max(F.x0, Math.min(F.x1, q.x)); q.z = Math.min(F.z1, q.z);
      if (q.z < F.z0) { p.st = 'out'; this.x.pig++; sfx.oink(1.5, 0.8); say(q, pick(['Éc! Chạy về rừng thôi!', 'Éc éc! Mẹ ơi!']), 1.8); this.add(60, 'Ra khỏi rẫy!', q.pos(), 'big'); this.gainOai(3); }
    }
  }
  protected override stepMan(m: Man, dt: number) {
    if (this.mid !== 'lua' || m.chase > 0 || m.mode === 'startle' || m.mode === 'slip' || m.mode === 'laugh') { super.stepMan(m, dt); return; }
    const i = this.men.indexOf(m), a = i * 0.62 - 2.9, at = { x: FIRE.x + Math.cos(a) * 4.2, z: FIRE.z + Math.sin(a) * 4.2 }; m.scare -= dt; if (dist(m, at) > 12) { m.x = at.x; m.z = at.z; } if (dist(m, at) > 0.4) { m.go('walk'); this.walk(m, at, 1.6, dt); } else { m.go(i ? 'idle' : 'sit'); m.yaw += wrap(Math.atan2(FIRE.x - m.x, FIRE.z - m.z) - m.yaw) * ease(4, dt); }
  }
  protected override bonk() { const q = this.foe!.q; if (TREES.some(([x, z]) => Math.hypot(q.x - x, q.z - z) < 1.5)) { this.burst(V(q.x, 2, q.z), '#588f50', 20, 2, 0.08, 4); this.maul(2, 'Húc gốc cây!'); if (this.foe) this.foe.t = 3; } else this.maul(1, 'Cốp!'); }
  protected override syncAll(dt: number) {
    super.syncAll(dt); const k = this.fire / 100, s = 0.35 + k * 0.9; this.flame.scale.set(s, s * (1 + Math.sin(this.time * 13) * 0.09), s); this.flame.rotation.y = this.time * 1.7; const on = this.mid === 'lua'; for (let i = 0; i < 24; i++) { const u = (this.time * 0.35 + i / 24) % 1; if (on) this.put('spark', i, FIRE.x + Math.sin(i * 2.4 + u * 4) * (0.3 + u), 0.6 + u * 4, FIRE.z + Math.cos(i * 2.4 + u * 3) * (0.3 + u), 0, 1 - u); else this.inst.spark.setMatrixAt(i, this.ZERO); } this.inst.spark.instanceMatrix.needsUpdate = true;
    if (this.cut) for (const p of [...this.pigs, ...this.pack]) if (dist(p.q, this.goose) < 2.4) p.q.rig.group.visible = false;
  }
  protected override tale(): Tale {
    return { id: 'hoi', says: [[0.1, 'Mực', 'Đại ca Nanh, có thấy con vện vện nào chạy qua rừng không?'], [3.6, 'Nanh', 'Có. Nó ngủ nhờ hang ta một đêm, ngáy còn to hơn cả đàn con ta.'], [7.4, 'Nanh', 'Sáng ra, bọn trộm chó tới. Nó nhử chúng chạy theo để đàn con ta thoát.'], [11.4, 'Nanh', 'Chúng bắt được nó, chở lồng lên núi đá phía Bắc rồi.'], [15, 'Mực', 'Vện mà cũng anh hùng thế à?'], [17.4, 'Nâu', 'Xe cà phê chạy ra Bắc sáng nay. Lên đi, tao hú báo cho bạn bè!'], [21, '', '']],
      ride: { mesh: this.ship, x: -18.8, z: 24, yaw: Math.PI, v: 3.4, up: 1.4, back: 1.2, side: -1, bye: 'Giữ bầy nhé, Nâu!', last: 'Vện, cố lên. Tao mang theo cả tiếng hú đây.' }, title: 'Tạm biệt làng trên cao nguyên', lead: 'Vện bị bọn trộm chó chở lên núi đá phía Bắc. Phải đi cứu thôi.', next: ['dongvan', 'Lên núi đá cứu Vện'], stay: 'Dẫn bầy cắm cờ khắp nơi' };
  }
  override mapArt(): MapArt {
    return { places: [['Nhà rông', 0, -16], ['Sân lửa', 0, 2], ['Rẫy cà phê', -34, 4], ['Suối', brook(26), 27], ['Rẫy ngô', 38, 4], ['Rừng', 3, -38], ['Đồi tây', -34, -36], ['Đồi bắc', 40, -34], ['Đồi nam', 38, 36]], paint: (box, dot) => {
      box(-56, -56, 56, 74, '#b8643c'); box(-22, -56, 56, -26, '#6f8f45'); box(28, -56, 56, 74, '#7f9a4c'); box(-56, 46, 56, 74, '#6f8f45'); box(-21.4, -56, -16.6, 74, '#d99a6c'); for (let z = -56; z < 74; z += 2) box(brook(z) - 2.6, z, brook(z) + 2.6, z + 2, '#5fa8b0'); for (const x of ROWS) for (let i = 0; i < 23; i++) dot(x, -26 + i * 2.4, 1, '#2f6a38'); box(FIELD.x0, FIELD.z0, FIELD.x1, FIELD.z1, '#d9b04a'); for (const h of HILLS) { dot(h.x, h.z, h.r - 3, '#5f8a42'); dot(h.x, h.z, h.r - 7, '#86a85c'); } for (const [x, z] of TREES) dot(x, z, 1.4, '#3f7440');
      box(-7, -20.4, 7, -11.6, '#a8874e'); box(-7, -16.6, 7, -15.6, '#6b4a30'); for (const [x, z, a] of [[-10.6, 8, 1], [-10.6, -1.6, 1], [14.6, -2.6, 1], [15.4, 7, 1], [2, 22, 0], [-9, 27, 1], [13.4, 26, 0], [-10, -26, 1]]) box(x - (a ? 2.3 : 3.8), z - (a ? 3.8 : 2.3), x + (a ? 2.3 : 3.8), z + (a ? 3.8 : 2.3), '#7a5636'); dot(FIRE.x, FIRE.z, 1.6, '#ff8a2c');
    } };
  }
}
