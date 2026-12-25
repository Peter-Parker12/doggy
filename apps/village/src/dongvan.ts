import * as THREE from 'three';
import ads from './ads.json';
import { poseMan, type ManMode } from './anim';
import { sfx } from './audio';
import { Batch, rr } from './build';
import { Dog, Man, V, brindle, dist, ease, rand, shape, wrap, type ManDef, type Mission, type P2 } from './game';
import { H, basket, block, boards, cottage, fresh, mark, post, relief, rock } from './kit';
import { pick, type L } from './lines';
import type { MapArt } from './minimap';
import { makeMan } from './rig';
import { Tour, type Spot, type Tale } from './tour';
import { el, pop, say } from './ui';
import { boxes, land, marks, standY } from './world';

/** Map 6, the Đồng Văn stone plateau: earth-walled houses in the valley, a pass going north, a gorge to the east. x = east, z = south. */
const CONES = [[-20, -8, 7, 12], [5, -19, 6.5, 10], [-8, -27, 5.5, 9], [-27, -29, 8, 14], [-38, -8, 7, 11], [18, -46, 5, 9], [-42, 40, 9, 12], [-52, 10, 12, 18], [-56, -20, 12, 22], [-54, -48, 14, 26], [-30, -58, 13, 24], [-8, -60, 13, 21], [14, -60, 12, 25], [46, -40, 11, 16], [50, -10, 12, 20], [48, 20, 11, 15], [54, 46, 13, 22], [-20, 62, 13, 17], [10, 64, 13, 20], [-54, 64, 12, 18]];
const lerp = (z: number, P: number[][]) => { for (let i = 1; i < P.length; i++) if (z <= P[i][0]) { const [a, p] = P[i - 1], [b, q] = P[i]; return p + ((q - p) * Math.max(0, z - a)) / (b - a); } return 0; };
const ground = (x: number, z: number) => {
  let y = lerp(z, [[-64, 10], [-36, 10], [-30, 7], [-22, 7], [-12, 3], [-2, 3], [6, 0], [99, 0]]); if (x <= -30) y += Math.floor((-30 - x) / 4 + 1); if (z > 50) y += (z - 50) * 0.6; if (z < -48) y += (-48 - z) * 0.5;
  for (const [cx, cz, r, h] of CONES) { const d = Math.hypot(x - cx, z - cz); if (d < r) y += h * (1 - d / r) ** 0.85; }
  if (x > 20) y = x < 34 ? Math.max(-14, y - (x - 20) * 4) : Math.max(y, -14 + (x - 34) * 5 > 13 ? 13 + Math.sin(x + z * 0.4) * 1.5 : -14 + (x - 34) * 5); return y;
};
const FIRES = [{ x: 9, z: -7 }, { x: -9, z: -6 }, { x: 12, z: -27 }, { x: -16, z: -38 }, { x: 8, z: -38 }], START = { x: -2, z: 8 }, CAIRNS = [{ x: 12, z: 8 }, { x: -25.5, z: 5.8 }, { x: 0, z: -8 }], PEN = { x: -2, z: 41 };
const TRACK = [{ x: -14.4, z: -1, t: 'Vòng cổ của Vện! Nó chôn lại làm dấu.' }, { x: 13, z: -30, t: 'Dép của bọn trộm. Mùi này không lẫn đâu được.' }, { x: -15, z: -44, t: '' }], DEN = { x: 0, z: -42 }, CAGE = { x: -8, z: -45 }, MOM = { x: 13, z: -39 }, STONES = [[-5.6, -39], [5.4, -45.4], [5.6, -39.4], [-3.4, -46]];
/** Goats keep clear of these, so there is always room to get behind one. */
const ROUND = [...[...FIRES, ...CAIRNS].map((p) => [p.x, p.z, 1.6]), ...CONES.map(([x, z, r]) => [x, z, r + 2.2])];
const PAO = 2, MY = 3, GANG = [5, 6];

function build(scene: THREE.Scene) {
  const mats = fresh({ x0: -45, x1: 31, z0: -47, z1: 46 }, [{ x: -6.4, z: 17, r: 1.3 }, { x: 14, z: 31, r: 1.3 }], { x: -14.6, z: 18 }), b = new Batch(32), glow = new Batch();
  relief(b, ground, (x, z, y) => { const s = Math.max(Math.abs(ground(x + 1, z) - ground(x - 1, z)), Math.abs(ground(x, z + 1) - ground(x, z - 1))) / 2; if (s > 0.8) return Math.sin(x * 1.7 + z) > 0.2 ? '#7f837f' : Math.sin(z * 1.3) > 0 ? '#6f746f' : '#8b8e86'; if (y < -8) return '#6f746f'; if (x < -29) return s > 0.3 ? '#a58a52' : Math.round(x / 4) % 2 ? '#d9bb4c' : '#b9b84c'; if (Math.abs(x - 4 + Math.sin(z * 0.2) * 2) < 2.2 && z > 0) return '#c9b48e'; return Math.sin(x * 0.7) * Math.cos(z * 0.6) > 0.25 ? '#8f9a5c' : z < -28 ? '#9a9a72' : '#a3a562'; }, 2, false);
  const river = new THREE.Mesh(new THREE.PlaneGeometry(16, 150), new THREE.MeshLambertMaterial({ color: '#3fc0ac' })); river.rotation.x = -H; river.position.set(29, -13, 8); scene.add(river); const far = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshLambertMaterial({ color: '#8f9a80' })); far.rotation.x = -H; far.position.y = -15; scene.add(far);
  for (let i = 0; i < 22; i++) { const a = i * 0.29 + Math.sin(i) * 0.1, r = rr(82, 120); b.geo(new THREE.ConeGeometry(rr(12, 20), rr(30, 56), 6), ['#7f8a88', '#8f9a96', '#74807e'][i % 3], new THREE.Matrix4().makeTranslation(Math.cos(a) * r, 6, 8 + Math.sin(a) * r), { jit: 0.02 }); }
  // Earth-walled houses with grey yin-yang tiles, a stone fence round each
  const wallOf = (x: number, z: number, w: number, d: number) => { const n = Math.round(Math.max(w, d) / 0.55); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n - 0.5, y = land.floor(x + (w > d ? t * w : 0), z + (w > d ? 0 : t * d)); b.ball(x + (w > d ? t * w : rr(-0.05, 0.05)), y + 0.24, z + (w > d ? rr(-0.05, 0.05) : t * d), 0.36, 0.3, 0.32, i % 3 ? '#8b8e86' : '#767b76', { det: 0, ry: i, jit: 0.04 }).ball(x + (w > d ? t * w : 0), y + 0.62, z + (w > d ? 0 : t * d), 0.32, 0.24, 0.3, i % 2 ? '#7f837f' : '#94978e', { det: 0, ry: i * 2, jit: 0.04 }); } block(x, z, w, d, 0.82, 0, land.floor(x, z)); };
  for (const [x, z, a, w] of [[-19, 13, H, '#d9a95c'], [-19, 25, H, '#cf9c50'], [-18, 37.4, H, '#d9a95c'], [13.4, 17.4, -H, '#cf9c50'], [13.4, 27, -H, '#d9a95c'], [13.6, 38, -H, '#cf9c50']] as const) { cottage(b, x, z, 8.4, 6.2, a, w, '#5f666a', '#6b4a30'); const s = Math.sign(-x); for (let i = 0; i < 7; i++) b.ball(x + s * 2.2, 2.15, z - 3 + i, 0.09, 0.26, 0.09, i % 3 ? '#f0b63c' : '#e09a2c', { det: 0 }); for (const q of [-1, 1]) wallOf(x + s * 5.2, z + q * 3.2, 0.5, 2.6); }
  for (const [x, z] of [[-6.4, 17], [14, 31]]) { b.cyl(x, 0, z, 0.5, 0.55, 0.7, 10, '#9aa7ac').cyl(x, 0.7, z, 0.46, 0.46, 0.02, 10, '#4f8794'); post(x, z, 0.52, 0.72); } mark(-6.4, 17, 1.3, 'lu nước bản', 35);
  // Goat pen: open to the north
  for (const [x, z, w, d] of [[-6, 41, 0.5, 7], [2, 41, 0.5, 7], [-2, 44.6, 8, 0.5], [-4.9, 37.6, 2.2, 0.5], [0.9, 37.6, 2.2, 0.5]]) wallOf(x, z, w, d); mark(-6, 41, 1.6, 'chuồng dê', 50, 'Dê ơi, từ nay tao trông');
  // Stalls, buckwheat flowers, peach trees
  b.box(-10, 0, 9.6, 2.4, 0.7, 1, '#8f6a45').box(-10, 0.7, 9.6, 2.6, 0.05, 1.2, '#c8321f').cyl(-10.6, 0.75, 9.6, 0.3, 0.34, 0.3, 9, '#5f666a'); block(-10, 9.6, 2.5, 1.1, 0.75); for (const s of [-1, 1]) for (const q of [-1, 1]) b.cyl(-10 + s * 1.3, 0, 9.6 + q * 0.7, 0.05, 0.05, 2.3, 5, '#6b4a30'); b.gable(-10, 2.3, 9.6, 3, 2, 0.7, '#a8874e', '#a8874e', 0.3); for (const [x, z, c] of [[-7.8, 8.8, '#f0b63c'], [-12, 7.8, '#c8a2d0'], [11.4, 21.8, '#f0b63c'], [-14.4, 31, '#d5402b']] as const) basket(b, x, 0, z, c, 1.05);
  for (let i = 0; i < 230; i++) { const g = i % 3, x = g === 0 ? rr(-14, -8.6) : g === 1 ? rr(6.8, 18) : rr(-16, -4), z = g === 0 ? rr(-14, -9) : g === 1 ? rr(-3.4, 2.6) : rr(-24, -19.4); if (CONES.some(([a, c, r]) => Math.hypot(x - a, z - c) < r + 0.4)) continue; b.ball(x, land.floor(x, z) + 0.16, z, 0.26, 0.17, 0.26, ['#f0a6c8', '#e88ab4', '#f7cfe0'][i % 3], { det: 0, ry: i }); }
  const peach = (x: number, z: number) => { const y = land.floor(x, z); b.bar([x, y, z], [x + 0.2, y + 1.7, z], 0.13, '#5c4636', 5, 0.08); for (let i = 0; i < 5; i++) { const a = i * 1.26; b.bar([x + 0.2, y + 1.5, z], [x + Math.cos(a) * 1.1, y + 2.5, z + Math.sin(a) * 1.1], 0.05, '#5c4636', 4); b.ball(x + Math.cos(a) * 1.1, y + 2.6, z + Math.sin(a) * 1.1, 0.62, 0.45, 0.62, i % 2 ? '#f4a3bd' : '#f9c4d4', { det: 0, ry: i, jit: 0.03 }); } post(x, z, 0.2); }, fir = (x: number, z: number, h = 5) => { const y = land.floor(x, z); b.cyl(x, y - 0.2, z, 0.17, 0.12, h * 0.4, 6, '#6b5138'); for (let i = 0; i < 3; i++) b.cyl(x, y + h * (0.25 + i * 0.23), z, 1.35 - i * 0.35, 0.05, h * 0.34, 7, ['#3f6b4a', '#4a7a54', '#568a5f'][i]); post(x, z, 0.26); };
  for (const [x, z] of [[-9, 23], [8, 33.6], [-12.4, 4.4], [16.6, 4], [7.4, 12.4]]) peach(x, z); for (const [x, z, h] of [[-26, 18, 5], [-26, 32, 6], [-10, 34, 5], [18, 22, 5], [17.6, 34, 6], [-28, -14, 5], [-30, -4, 5], [-4.4, -14.6, 5], [14.6, -14, 5], [-18, -20, 6], [-14, -31, 5], [17, -34.4, 5], [-24, -42, 6], [-22, -46, 5], [-34, 24, 5], [-38, 28, 6], [-34, -40, 5], [-40, -26, 6]]) fir(x, z, h); mark(-9, 23, 1.5, 'cây đào', 60, 'Tưới cho đào nở sớm'); mark(-26, 18, 1.5, 'cây sa mộc', 40); mark(14.6, -14, 1.5, 'sa mộc bên vực', 80, 'Tè từ đây xuống sông, kỷ lục'); mark(-24, -42, 1.5, 'sa mộc trên đèo', 60);
  // Edge of the gorge: white and red posts, a few stones
  for (let z = -40; z < 44; z += 4.2) { const y = land.floor(18.6, z); if (CONES.some(([a, c, r]) => Math.hypot(18.6 - a, z - c) < r + 0.6)) continue; b.box(18.6, y, z, 0.24, 0.75, 0.24, '#f3efe2').box(18.6, y + 0.52, z, 0.26, 0.16, 0.26, '#d5402b'); post(18.6, z, 0.16, y + 0.75); }
  // Stones to climb: each step is one jump, the cairn stands on the highest
  CAIRNS.forEach((c, i) => { const y = land.floor(c.x, c.z); rock(b, c.x + 3, c.z + 0.4, 1.3, 0.8, '#8b8e86', y); rock(b, c.x + 1.5, c.z + 2.6, 1.3, 1.6, '#7f837f', y); rock(b, c.x, c.z, 1.75, 2.4, '#94978e', y); for (let k = 0; k < 4; k++) b.ball(c.x - 0.7, y + 2.48 + k * 0.17, c.z - 0.5, 0.3 - k * 0.055, 0.1, 0.27 - k * 0.05, k % 2 ? '#d9d4c4' : '#b9b4a4', { det: 0, ry: k }); mark(c.x + 3, c.z + 0.4, 2, ['mỏm đá bờ vực', 'mỏm đá ruộng bậc thang', 'mỏm đá lưng đèo'][i], 70, 'Đá này có tên tao'); });
  for (const f of [START, ...FIRES]) { const y = land.floor(f.x, f.z); for (let i = 0; i < 7; i++) b.ball(f.x + Math.cos(i * 0.9) * 0.62, y + 0.06, f.z + Math.sin(i * 0.9) * 0.62, 0.2, 0.15, 0.18, '#7f837f', { det: 0, ry: i }); b.bar([f.x - 0.5, y + 0.12, f.z], [f.x + 0.5, y + 0.2, f.z + 0.1], 0.08, '#4a3426').bar([f.x, y + 0.12, f.z - 0.5], [f.x, y + 0.2, f.z + 0.5], 0.08, '#4a3426'); post(f.x, f.z, 0.62, y + 0.35); }
  // On the pass: the thieves' lorry, tent and cage, stones round the open ground, Mỷ's hut
  const Y = 10; for (const [x, z] of STONES) rock(b, x, z, 1.15, 1.7, '#8b8e86'); b.at(-13, Y, -41, H * 0.95); b.box(0, 0.45, -0.7, 2, 0.16, 4.8, '#2b2e35').box(0, 0.6, 2.1, 2, 1.7, 1.5, '#4a4f57').box(0, 1.5, 2.87, 1.7, 0.6, 0.04, '#2b2e35').box(0, 0.6, -1.1, 2.1, 1.7, 3.9, '#3a4048'); for (const s of [-1, 1]) for (const z of [-2, 1.9]) b.cyl(s * 0.95 - 0.12, 0.42, z, 0.42, 0.42, 0.26, 10, '#1c1c1f', { rz: -H }); b.origin(); block(-13, -41, 2.1, 5.6, Y + 2.3, H); mark(-11, -39.4, 1.3, 'xe của bọn trộm', 100, 'Xe này đi đâu cũng thối');
  b.gable(-3, Y, -46.4, 3, 2.4, 1.7, '#5a5f4a', '#4a4f3c', 0.05); block(-3, -46.4, 3, 2.2, 1.6, 0, Y); cottage(b, 14, -42.4, 4.4, 3.6, 0, '#d9a95c', '#5f666a', '#6b4a30'); // drawn at 0, lifted below
  const lift = boxes[boxes.length - 1]; lift.h += Y; lift.y0 = Y;
  // The flag tower far up the last peak
  const ty = 30; b.cyl(-8, ty - 12, -60, 3, 2.6, 14, 8, '#b9b4a4').cyl(-8, ty + 2, -60, 3, 3, 0.5, 8, '#8b8e86').cyl(-8, ty + 2.5, -60, 0.14, 0.1, 9, 6, '#d9d4c4'); b.box(-5, ty + 7.6, -60, 5.8, 3.6, 0.08, '#d5281e'); const star: THREE.Vector3[] = []; for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5, r = i % 2 ? 0.44 : 1.1; star.push(V(-5 + Math.sin(a) * r, ty + 9.4 + Math.cos(a) * r, -59.94)); } for (let i = 0; i < 10; i += 2) b.quad(star[(i + 9) % 10], V(-5, ty + 9.4, -59.94), star[(i + 1) % 10], star[i], '#ffde3c');
  for (const [x, z] of [[-15.9, 13], [-15.9, 25], [-15.9, 37.4], [10.3, 17.4], [10.3, 27], [10.5, 38]]) glow.box(x, 1.2, z + 2.2, 0.06, 0.8, 0.9, '#ffc26a');
  const s = boards(b, ads.dongvan, [['BẢN ĐÁ GÂU', '#1f4f3a', '#f5d57a'], ['ĐÈO MÕM CHÓ', '#2f6fae', '#ffffff'], ['CẤM LẠI GẦN', '#c8321f', '#ffffff']]); s.put(0, -10, 2.5, 13.4, 3.6, H * 0.4); s.put(1, 9.8, 2.5, -1.4, 3.6, -0.3); s.put(2, 8.2, 2.5, 21.6, 3.6, -H); s.put(3, -13.6, 2.5, -14.6, 3.6, 0.5); s.put(4, -2.6, 2.6, 5.2, 3.8, 0); s.put(5, -1.6, 2.6, -33.4, 3.8, 0.1); s.put(6, 7.4, 1.6, -43.4, 1.8, -0.5);
  for (const m of b.meshes(mats)) scene.add(m); scene.add(s.mesh()); const g = new THREE.Mesh(glow.single(), new THREE.MeshBasicMaterial({ vertexColors: true })); g.visible = false; scene.add(g); return { mats, night: [g] };
}

/** The chief of the thieves: a man who fights by the rules of a dog fight. Comic: he trips, he slips, he gives up. */
class Boss extends Dog {
  m = { mode: 'idle' as ManMode, t: 0, phase: 0, speed: 0, hold: 'net' };
  constructor(mat: THREE.Material, x: number, z: number) { super('Trùm Khoằm', { fur: '', belly: '', accent: '', collar: '' }, mat, x, z, 0.3, makeMan(mat, { shirt: '#2b2e35', pants: '#1b1b20', hat: 'cap', cap: '#131316', mask: true, hold: 'net', belly: 1.45, scale: 1.12 })); this.voice = 'man'; this.tall = 0.95; }
  override sync(dt: number) {
    const g = this.rig.group, p = this.pose, m: ManMode = p.mode === 'move' ? 'walk' : p.mode === 'lunge' ? 'chase' : p.mode === 'growl' ? 'throw' : p.mode === 'dazed' ? 'slip' : p.mode === 'hit' ? 'startle' : p.mode === 'sit' ? 'sit' : 'idle'; g.visible = !this.hidden; if (this.hidden) return;
    if (m !== this.m.mode) { this.m.mode = m; this.m.t = 0; } this.m.speed = p.mode === 'lunge' ? 5 : 1.6; poseMan(this.rig, this.m, dt); g.position.set(this.x, this.y, this.z); g.rotation.y = this.yaw;
  }
}

const SAY: Partial<typeof L> = {
  startle: ['Ôi, giật mình!', 'Chó nhà ai thế?', 'Rơi hết ngô rồi!', 'Hú hồn!'], chase: ['Đứng lại!', 'Trả đây nào!', 'Bắt nó lại!'], giveUp: ['Chạy dốc mệt quá.', 'Thôi, lạnh lắm, về thôi.', 'Nó leo như dê ấy!'], caught: ['Bắt được rồi nhé!', 'Hư quá!'],
  begNo: ['Hết ngô rồi.', 'Vừa cho rồi mà!'], beg: ['Đây, bánh ngô nóng.', 'Ăn cho ấm bụng.', 'Chó xuôi lên à? Ăn đi.'], chorus: ['Cả bản sủa theo rồi!', 'Vang sang tận núi bên kia!'],
  gooseStart: ['Lại con chó đen này!', 'Tao đuổi chúng mày từ đồng bằng lên đây!', 'Vào lưới tao nào!'], goose: ['Đứng xa cái lồng ra!', 'Cái lưới này tao mới vá đấy.', 'Sương gì mà dày thế không biết.'], gooseLost: ['Thôi thôi! Tao bỏ nghề, tao đi bán rau!', 'Tao xin lỗi cả họ nhà chó.', 'Từ mai tao nuôi mèo.'],
  foeHit: ['Cho chừa nhé!', 'Dính lưới chưa!', 'Chó con mà đòi!'], foeWin: ['Về xuôi mà gặm xương!', 'Gọi cả họ mày lên đây!'], foeBored: ['Sợ rồi à?', 'Chạy đi đâu đấy?'], sleep: ['Khò... lạnh mà ngủ ngon...', 'Mơ thấy bếp nhà bà Nụ...', 'Zzz...'],
};
const HINT: Record<string, string> = { an: 'Ăn no thì đỡ rét.', chao: 'Ê, chó xuôi! Chân có run không?', leo: 'Nhìn tảng thấp trước, rồi mới nhảy tảng cao.', lanh: 'Rét thì đừng đứng lại. Chạy tới bếp sau!', de: 'Đứng phía trên mà lùa, dê chạy xuống.', be: 'Đi chậm thôi, chờ em Páo với.', dau: 'Ngửi như Cát, đào như Xoáy, hú như Nâu!', trum: 'Hắn vụng lắm. Cho hắn húc vào đá, rồi hú!', cuu: 'Mở lồng đi, đại ca!', tudo: 'Đứng đây thấy cả sông kìa.' };
interface Goat { x: number; z: number; y: number; yaw: number; v: number; st: 'graze' | 'run' | 'home'; t: number; hop: number }

/** The last map: cliffs, mist and cold, and everything Mực learned on the way. */
export class DongVan extends Tour {
  declare venDog: Dog; declare friends: Dog[]; declare goats: Goat[]; declare warm: number; declare safeAt: P2; declare cage: THREE.Mesh; declare ship: THREE.Mesh; declare fallT: number; declare cryT: number;
  protected override sheer(p: P2) { const g = this.slope(p.x, p.z); return Math.hypot(g.x, g.z) > 0.85; }
  protected override get key() { return 'doggy.dongvan.v1'; }
  protected override get mates() { return this.did.has('dau') ? this.friends : []; }
  protected override get partner() { return this.venDog; }
  protected override place() { const w = build(this.scene); this.night = w.night; this.water = null; return w.mats; }
  protected override cast(mat: THREE.Material) {
    this.warm = 100; this.safeAt = { x: -2, z: 28 }; this.fallT = this.cryT = 0; const far = (n: string, o: ConstructorParameters<typeof Dog>[1]) => { const q = new Dog(n, o, mat, 500, 500); q.hidden = true; return q; };
    this.friends = [far('Cát', { fur: '#c58a4c', belly: '#f3dcb4', accent: '#7a4f30', collar: '#2f8f9c' }), far('Xoáy', { fur: '#a8622c', belly: '#d9a066', accent: '#3a2a24', collar: '#f2b92c', ridge: '#5e3216' }), far('Nâu', { fur: '#7a4a2c', belly: '#c99a6a', accent: '#4a2c1c', collar: '#c8321f', scale: 1.04 }), far('Mì Gói', { fur: (x, _y, z) => (Math.sin(z * 13 + Math.sin(x * 9) * 2) > 0 ? '#e6b45c' : '#f0cf8a'), belly: '#fff3d6', accent: '#e8c07a', collar: '#e0487f', floppy: true, scale: 0.9, thin: 0.92 })];
    this.venDog = far('Vện', { fur: brindle, belly: '#e8d2ae', accent: '#d6a566', collar: '', floppy: true });
    const men: ManDef[] = [
      { name: 'Bà Dính bán bánh ngô', look: { shirt: '#2f3f7a', pants: '#26242b', hat: 'scarf', cap: '#c8321f', wrap: '#7a2f5a', trim: '#f0b63c' }, x: -10, z: 8.2, yaw: Math.PI, rest: 'idle', gives: 2, angry: true, lick: 'Tay bà dính bột ngô, ngọt không?', lines: ['Bánh ngô nóng đây!', 'Trời này sắp có sương.', 'Có cái xe lạ đỗ trên đèo mấy hôm rồi.'] },
      { name: 'Anh Sính dắt ngựa', look: { shirt: '#26242b', pants: '#26242b', hat: 'cap', cap: '#26242b', trim: '#2f8f9c' }, x: 4, z: 22, rest: 'idle', gives: 1, route: [[4, 14], [3, 34], [6, 24]], lick: 'Chó này gan thật, leo tận đây!', lines: ['Dốc này đi mãi rồi quen.', 'Đá nhiều hơn đất, mà ngô vẫn mọc.', 'Sương xuống là không thấy vực đâu.'] },
      { name: 'Em Páo', look: { shirt: '#d5402b', pants: '#26242b', scale: 0.68, hat: 'cap', cap: '#26242b', trim: '#f0b63c' }, x: -4, z: 12, rest: 'idle', gives: 1, lick: 'Hí hí, ấm quá!', lines: ['Mẹ em ở trên đèo.', 'Chó ơi, đuôi bạn Cộc đâu rồi?', 'Em không sợ sương đâu... hơi sợ thôi.'] },
      { name: 'Chị Mỷ', look: { shirt: '#26242b', pants: '#26242b', hat: 'scarf', cap: '#2f3f7a', wrap: '#b5486a', trim: '#2f8f9c' }, x: MOM.x, z: MOM.z, yaw: 0, rest: 'idle', gives: 2, lick: 'Lạnh thế mà vẫn chạy chơi à?', lines: ['Gió trên này thổi cả ngày.', 'Bọn lạ mặt kia làm chị lo quá.', 'Ngô treo gác bếp, sang năm mới ăn.'] },
      { name: 'Ông Chá thổi khèn', look: { shirt: '#26242b', pants: '#26242b', hair: '#e9e6e0', trim: '#c8321f' }, x: -2, z: 10.6, yaw: Math.PI, rest: 'sit', gives: 1, lick: 'Hà hà, lưỡi ấm như than hồng.', lines: ['Ngồi sưởi với ông đã.', 'Đi đêm thì đi từ bếp này sang bếp kia.', 'Đá không đuổi ai, chỉ thử chân người thôi.'] },
      { name: 'Tên trộm áo xám', look: { shirt: '#4a4f57', pants: '#1b1b20', hat: 'cap', cap: '#26262c', mask: true, hold: 'torch' }, x: -9.6, z: -42.6, yaw: 0.6, rest: 'idle', lick: 'Eo, nó liếm tôi, đại ca ơi!', lines: ['Lạnh thế này ai mà đi trộm.', 'Con vện vện này ngáy to quá.', 'Đại ca bảo canh thì canh.'] },
      { name: 'Tên trộm gầy', look: { shirt: '#3a2f3f', pants: '#1b1b20', hat: 'cap', cap: '#131316', mask: true, belly: 0.85 }, x: -5.4, z: -43.2, yaw: 0.3, rest: 'idle', lick: 'Á! Nó liếm hay nó cắn đấy?', lines: ['Xe chết máy, đời chết theo.', 'Hôm nay ăn mì gói tiếp à?', 'Nghe tiếng chó hú không?'] },
    ];
    this.crew(mat, { say: SAY, hints: HINT, ranks: ['Chó miền xuôi', 'Chó biết leo', 'Chó không sợ rét', 'Dê núi có đuôi', 'Đại ca năm miền'], count: ['hi', 'cairn', 'fire', 'goat', 'child', 'track', 'free', 'fall', 'cold'], home: { x: -2, z: 28, yaw: Math.PI }, den: { id: 'trum', ...DEN, r: 7 }, men,
      guide: new Dog('Cộc', { fur: '#2f3038', belly: '#8f8a86', accent: '#e8e2d4', collar: '#d5402b', bob: true, shaggy: true, scale: 1.04, thin: 1.12 }, mat, 0.6, 21), boss: new Boss(mat, DEN.x, DEN.z), more: [this.venDog, ...this.friends] });
    this.hello = 'Ngủ một giấc trên bao cà phê, mở mắt ra toàn núi'; this.tough = 'Quần dày hai lớp! Né đã.'; this.gate = { x: -10, z: 7, label: 'Ngay sạp bánh ngô!', who: 0, cry: 'Ối, sạp của bà!' }; for (const p of [START, ...FIRES]) void p;
    this.many('ngo', shape((b) => { b.cyl(0, 0, 0, 0.17, 0.15, 0.07, 9, '#f0b63c').cyl(0, 0.07, 0, 0.1, 0.1, 0.01, 8, '#d9902c'); }), 14); this.food('ngo', 20, [[-8, 11.4], [6, 30], [-14, 21.4], [12, -10], [-24, -18], [10, -41], [-33, 12]]); this.food('bone', 16, [[-24, 38], [16, 14.6], [-10, -16], [14, -22], [-20, -36], [-38, 4], [6, 43]]);
    const goat = shape((b) => { b.ball(0, 0.52, 0, 0.2, 0.2, 0.36, '#f1ece0').ball(0, 0.72, 0.36, 0.1, 0.14, 0.12, '#f1ece0').ball(0, 0.76, 0.5, 0.075, 0.08, 0.13, '#d9d0c0').ball(0, 0.6, 0.5, 0.03, 0.09, 0.03, '#cfc6b4', { det: 0 }); for (const s of [-1, 1]) { b.bar([s * 0.05, 0.86, 0.4], [s * 0.1, 1.05, 0.28], 0.025, '#5c5248', 4, 0.01).ball(s * 0.075, 0.8, 0.5, 0.018, 0.022, 0.022, '#17120f', { det: 0 }).ball(s * 0.13, 0.78, 0.4, 0.07, 0.025, 0.04, '#e2d9c8', { det: 0 }); for (const z of [-0.22, 0.22]) b.cyl(s * 0.11, 0, z, 0.04, 0.05, 0.4, 5, '#d9d0c0'); } b.ball(0, 0.66, -0.36, 0.04, 0.09, 0.04, '#f1ece0', { det: 0 }); });
    this.many('de', goat, 6); this.goats = [[-3, -8], [3, -5], [10, -11], [-12, -11], [13, -4], [-6, -13]].map(([x, z], i) => ({ x, z, y: 0, yaw: i, v: 0, st: 'graze', t: i, hop: 0 }));
    this.many('flame', shape((b) => { b.cyl(0, 0, 0, 0.4, 0.03, 1, 6, '#ff8a2c').cyl(0.15, 0, 0.1, 0.24, 0.02, 0.8, 5, '#ffb03c').cyl(0, 0, 0, 0.22, 0.02, 0.7, 5, '#fff0a0'); }), 6, new THREE.MeshBasicMaterial({ vertexColors: true }));
    this.cage = this.prop(shape((b) => { b.box(0, 0, 0, 1.7, 0.08, 1.3, '#4a4f57').box(0, 1.3, 0, 1.7, 0.08, 1.3, '#4a4f57'); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) b.cyl(-0.8 + i * 0.32, 0.08, s * 0.62, 0.025, 0.025, 1.22, 4, '#8f979c'); for (let i = 1; i < 4; i++) for (const s of [-1, 1]) b.cyl(s * 0.8, 0.08, -0.62 + i * 0.31, 0.025, 0.025, 1.22, 4, '#8f979c'); }), CAGE.x, CAGE.z);
    this.ship = this.prop(shape((b) => { b.box(0, 0.45, -0.7, 2, 0.16, 4.8, '#3a4048').box(0, 0.6, 2.1, 2, 1.7, 1.5, '#2f7d4f').box(0, 1.5, 2.87, 1.7, 0.6, 0.04, '#bfe0ea').box(0, 0.6, -1.1, 2.1, 0.5, 3.9, '#8f6a45'); for (let i = 0; i < 26; i++) b.ball(-0.8 + (i % 5) * 0.4, 1.16, -2.7 + Math.floor(i / 5) * 0.7, 0.24, 0.16, 0.24, ['#f0a6c8', '#e88ab4', '#f7cfe0', '#a3b562'][i % 4], { det: 0, ry: i }); for (const s of [-1, 1]) for (const z of [-2, 1.9]) b.cyl(s * 0.95 - 0.12, 0.42, z, 0.42, 0.42, 0.26, 10, '#1c1c1f', { rz: -H }); }), 4, 6); this.ship.visible = false;
  }
  protected override jobs(): Mission[] {
    const near = this.nearest.bind(this), x = () => this.x, foe = () => (this.foe ? (this.foe.st === 'daze' ? (this.callT <= 0 ? 'Choáng rồi! Lùi ra hú gọi bạn, hoặc cắn!' : 'Hắn choáng rồi, cắn!') : this.foe.st === 'wind' ? 'Né ngay!' : 'Đứng trước tảng đá') : 'Vào bãi trống trên đèo'), n = (m: number) => { let k = 0; for (; m; m >>= 1) k += m & 1; return k; };
    return [
      { id: 'chao', sky: 0, title: 'Núi gì mà nhọn thế', text: () => 'Con chó cụt đuôi giữa bản đang nhìn mình từ đầu tới chân. Lại chào.', prog: () => '', done: () => x().hi > 0, at: () => this.ven },
      { id: 'leo', sky: 0, title: 'Học leo đá', text: () => 'Có ba mỏm đá xếp như bậc thang. Nhảy từ tảng thấp lên tảng cao, tới đỉnh thì bấm Xếp đá.', prog: () => `${n(x().cairn)}/3 mỏm`, done: () => n(x().cairn) >= 3, at: near(() => CAIRNS.filter((_, i) => !(x().cairn & (1 << i)))) },
      { id: 'lanh', note: 'Trời tối', sky: 3, title: 'Đêm lạnh trên đèo', text: () => 'Chạy từ bếp lửa này sang bếp lửa kia trước khi cóng. Tới nơi thì đứng sưởi cho ấm.', prog: () => `Ấm ${Math.round(this.warm)}%, ${x().fire}/5 bếp`, done: () => x().fire >= 5, at: () => FIRES[x().fire] ?? null, start: () => { this.warm = 100; } },
      { id: 'de', note: 'Sáng sớm, sương mù', sky: 5, title: 'Lùa dê trong sương', text: () => 'Sáu con dê lạc trên sườn đèo. Đứng phía trên mà lùa chúng xuống bản, coi chừng bờ vực.', prog: () => `${this.goats.filter((g) => g.st === 'home').length}/6 con về bản`, done: () => this.goats.every((g) => g.st === 'home'), at: near(() => this.goats.filter((g) => g.st !== 'home')), start: () => this.goats.forEach((g, i) => { [g.x, g.z] = [[-3, -8], [3, -5], [10, -10], [-12, -11], [13, -4], [-5, -12]][i]; g.st = 'graze'; }) },
      { id: 'be', sky: 5, title: 'Dẫn em Páo qua đèo', text: () => 'Mẹ em Páo ở trên đỉnh đèo. Đi chậm cho em theo kịp, sát bờ vực thì phải đứng cạnh em.', prog: () => { const m = this.men[PAO], e = dist(m, this.dog); return e > 6 ? 'Em Páo đang chờ!' : `Còn ${Math.round(dist(m, MOM))} m`; }, done: () => x().child > 0, at: () => (dist(this.men[PAO], this.dog) > 6 ? this.men[PAO] : MOM) },
      { id: 'dau', note: 'Buổi chiều', sky: 2, title: 'Dấu vết của Vện', text: () => ['Bấm Ngửi để tìm mùi Vện, tới nơi thì Đào.', 'Bọn trộm đi lối này. Ngửi tiếp rồi Đào.', 'Mùi dẫn lên đỉnh đèo. Tới nơi thì Hú gọi bạn bè.', ''][x().track], prog: () => `${x().track}/3 dấu`, done: () => x().track >= 3, at: () => (this.smell.t > 0 ? TRACK[x().track] ?? null : null) },
      { id: 'trum', note: 'Trời hửng sáng', sky: 4, title: 'Trùm trộm chó', text: () => 'Bạn bè năm miền tới đủ rồi! Nhử tên trùm húc vào đá, rồi Hú cho cả bọn xông vào.', prog: foe, done: () => this.n.goose > this.b0.goose, at: () => this.goose },
      { id: 'cuu', note: 'Nắng lên', sky: 0, title: 'Mở lồng cho Vện', text: () => 'Bọn trộm ngồi im chờ công an xã. Vện đang ở trong lồng, ra mở cho nó.', prog: () => '', done: () => false, at: () => CAGE },
      { id: 'tudo', sky: 0, title: 'Tự do quậy', text: () => 'Cắm cờ hết bản và đèo để thành đại ca năm miền.', prog: () => `${marks.filter((m) => m.mine).length}/${marks.length} chỗ`, done: () => false, at: near(() => marks.filter((m) => !m.mine)) },
    ];
  }
  protected override enter() {
    const m = super.enter(), v = this.ven, w = ({ chao: [0.6, 21], leo: [0.6, 21], lanh: [-4, 9], de: [-4, 34], be: [-6, 12], dau: [-4, 4], trum: [5.6, -35], cuu: [2, -42], tudo: [0.6, 21] } as Record<string, number[]>)[m.id]; if (w) { v.x = w[0]; v.z = w[1]; v.y = land.floor(v.x, v.z); } this.hold('');
    const won = m.id === 'cuu' || m.id === 'tudo'; this.friends.forEach((q, i) => { q.hidden = !this.did.has('dau'); if (!q.hidden && dist(q, this.dog) > 25) this.join(q, i); });
    const p = this.venDog; p.hidden = !this.did.has('dau'); if (this.did.has('cuu')) Object.assign(p, { x: 3, z: 26, yaw: Math.PI }); else Object.assign(p, { x: CAGE.x, z: CAGE.z, yaw: 0.5 }); this.cage.visible = !this.did.has('cuu');
    for (const i of GANG) if (won) { const t = this.men[i]; t.x = -9.8 + (i - 5) * 1.1; t.z = -41.4; t.home = { x: t.x, z: t.z }; t.d.rest = 'sit'; t.d.lines = ['Tôi khai hết.', 'Chó ở đây đoàn kết quá...', 'Biết thế ở nhà trồng rau.']; }
    if (m.id !== 'be') { const c = this.men[PAO]; if (this.did.has('be')) { c.x = MOM.x + 1.2; c.z = MOM.z + 0.6; c.home = { x: c.x, z: c.z }; } } if (m.id === 'lanh') this.safeAt = { ...START }; return m;
  }
  protected override spots(): Spot[] {
    const d = this.dog, x = this.x, out: Spot[] = [], m = this.mid, on = (q: P2, r: number, label: string, icon: string, run: () => void, hot = true) => out.push({ x: q.x, z: q.z, r, label, icon, hot, run }); if (this.act) return [];
    if (m === 'chao') return [this.greet([[true, 'Chó xuôi hả? Tao là Cộc. Đuôi cộc bẩm sinh, đừng hỏi.'], [false, 'Tao tìm thằng Vện. Bọn trộm chở nó lên đây.'], [true, 'Có xe lạ trên đỉnh đèo. Đường lên toàn đá với vực.'], [true, 'Muốn tới đó thì học leo đã. Chân trước, rồi mới tới gan.']], () => { x.hi++; })];
    if (m === 'leo') CAIRNS.forEach((q, i) => { if (!(x.cairn & (1 << i)) && d.y > land.floor(q.x, q.z) + 2.1) on(q, 2, 'Xếp đá', 'dig', () => { x.cairn |= 1 << i; sfx.plop(); this.act = { type: 'eat', t: 0, dur: 0.8, fired: true }; this.add(120, 'Lên tới đỉnh!', d.pos(), 'big'); this.gainOai(4); say(d, pick(['Cao ghê... đừng nhìn xuống!', 'Tao là dê!', 'Cộc ơi, thấy tao không?']), 2.6); this.save(); }); });
    if (m === 'dau') { const q = TRACK[x.track]; if (q) on(q, 2.2, x.track === 2 ? 'Hú' : 'Đào', x.track === 2 ? 'howl' : 'dig', () => { if (x.track === 2) { this.howl(() => { x.track++; this.arrive(); }); return; } d.yaw = Math.atan2(q.x - d.x, q.z - d.z); this.act = { type: 'dig', t: 0, dur: 1.6, then: () => { x.track++; this.smell.t = 0; say(d, q.t, 3.4); this.add(90, 'Đúng dấu rồi!', d.pos(), 'big'); this.gainOai(3); this.save(); } }; sfx.dig(); }); }
    if (m === 'cuu') on(CAGE, 3, 'Mở', 'heart', () => { this.cage.visible = false; sfx.slap(); this.burst(V(CAGE.x, 11, CAGE.z), '#8f979c', 18, 2.6); this.venDog.x = CAGE.x + 1.2; this.venDog.z = CAGE.z + 1.6; this.beginCut(); });
    return out;
  }
  /** Everyone he met on the way answers the howl. */
  protected arrive() { const t = ['Cát đây! Theo mùi mày từ biển lên!', 'Xoáy tới rồi! Bơi rồi đi nhờ xe đấy!', 'Nâu nghe tiếng hú là chạy ngay!', 'Mì Gói cũng lên nè, lạnh quá trời!']; this.friends.forEach((q, i) => this.later(0.6 + i * 1.5, () => { q.hidden = false; this.join(q, i); sfx.bark(0.9 + i * 0.2, 0.5); say(q, t[i], 2.6); pop(`${q.name} tới!`, q.pos(), 'big'); })); this.add(200, 'Bạn bè năm miền!', this.dog.pos(), 'big'); this.gainOai(8); }
  protected override skill() { if (this.act || this.carry) return null; if (this.mid === 'dau' && this.x.track < 3) return { label: 'Ngửi', icon: 'sniff', hot: this.smell.t <= 0, run: () => { this.smell.color.set('#ffb45a'); this.sniffTo(() => TRACK[this.x.track] ?? null, () => { this.smell.t = 20; pop('Mùi Vện!', this.dog.pos()); }); } }; return this.mid === 'tudo' ? { label: 'Hú', icon: 'howl', run: () => this.howl(() => { for (const q of this.friends) q.pose.bark = 0.3; sfx.bark(1.2, 0.4); }) } : null; }

  // ------------------------------------------------------------------ cliffs
  /** Which way is up, and how steep. */
  protected slope(x: number, z: number) { return { x: (land.floor(x + 0.4, z) - land.floor(x - 0.4, z)) / 0.8, z: (land.floor(x, z + 0.4) - land.floor(x, z - 0.4)) / 0.8 }; }
  protected override stepDog(dt: number) {
    const d = this.dog, ox = d.x, oz = d.z, oy = land.floor(ox, oz); super.stepDog(dt); if (this.cut || this.over) return; const y = land.floor(d.x, d.z);
    if (this.fallT > 0) { this.fallT -= dt; if (this.fallT <= 0) { Object.assign(d, { x: this.safeAt.x, z: this.safeAt.z, y: land.floor(this.safeAt.x, this.safeAt.z), v: 0 }); this.air = false; this.vy = 0; this.trail = []; this.act = null; el.fade.style.opacity = '0'; say(d, pick(['Cộc kéo mình lên... bằng khăn!', 'Mắc cành cây. Hú vía!', 'Thôi, đi giữa đường nhé chân.']), 3); } return; }
    if (d.x > 21 && d.y < -3) { this.fallT = 0.9; this.x.fall++; this.combo = 0; this.gainOai(-2); sfx.yelp(); pop('Áaaa!', d.pos(), 'bad big'); el.fade.style.opacity = '1'; this.act = { type: 'hit', t: 0, dur: 2 }; return; }
    const g = this.slope(d.x, d.z), k = Math.hypot(g.x, g.z), on = d.y - y < 0.4; if (on && k > 1) { if (y > oy) { d.x = ox; d.z = oz; d.v *= 0.4; } d.x -= (g.x / k) * 4.5 * dt; d.z -= (g.z / k) * 4.5 * dt; d.y = Math.max(d.y - 6 * dt, land.floor(d.x, d.z)); } else if (on && k < 0.8 && d.x < 17.5) this.safeAt = { x: d.x, z: d.z };
  }
  protected override walk(m: Man, to: P2, sp: number, dt: number) { const ox = m.x, oz = m.z, r = super.walk(m, to, sp, dt), e = Math.hypot(m.x - ox, m.z - oz), up = land.floor(m.x, m.z) - land.floor(ox, oz); if (Math.abs(up) > e * 1.05 + 0.001 || m.x > 18) { m.x = ox; m.z = oz; m.stuck += dt * 2; } return r; }
  protected override roll(q: Dog, to: P2, sp: number, dt: number) { const ox = q.x, oz = q.z, r = super.roll(q, to, sp, dt), e = Math.hypot(q.x - ox, q.z - oz); if (Math.abs(land.floor(q.x, q.z) - land.floor(ox, oz)) > e * 1.05 + 0.001) { q.x = ox; q.z = oz; } return r; }
  protected override stepNpc(dt: number) {
    super.stepNpc(dt); const d = this.dog, x = this.x, m = this.mid; if (this.cut) return; if (this.did.has('dau')) this.friends.forEach((q, i) => { if (!q.hidden) this.follow(q, i, dt); }); else for (const q of this.friends) if (!q.hidden) { q.pose.mode = 'sit'; q.turn(Math.atan2(d.x - q.x, d.z - q.z), dt, 4); }
    const v = this.venDog; if (!v.hidden) { v.pose.mode = 'sit'; if (dist(v, d) < 12) v.turn(Math.atan2(d.x - v.x, d.z - v.z), dt, 3); if (this.started && m === 'trum' && dist(v, d) < 14 && Math.random() < dt * 0.12) say(v, pick(['Mực! Đằng sau!', 'Cắn gấu quần nó ấy!', 'Tao biết mày sẽ tới mà!'])); } if (!this.started) return;
    if (m === 'lanh' && this.jobDone <= 0 && this.fallT <= 0) {
      const f = [START, ...FIRES].some((q, i) => i <= x.fire + 1 && dist(q, d) < 2.6), lit = FIRES[x.fire]; this.warm = Math.max(0, Math.min(100, this.warm + dt * (f ? 45 : this.dash ? -8 : -10.5))); if (lit && dist(lit, d) < 2.6 && this.warm > 80) { x.fire++; this.safeAt = { x: d.x, z: d.z }; sfx.whoosh(); this.add(80, 'Ấm rồi!', d.pos(), 'big'); this.gainOai(3); this.save(); } if (this.warm < 30 && this.time % 1.6 < dt) { pop('Cầm cập...', d.pos(), 'bad'); d.x += rand(-0.03, 0.03); }
      if (this.warm <= 0) { this.warm = 100; x.cold++; const b = x.fire ? FIRES[x.fire - 1] : START; el.fade.style.opacity = '1'; this.act = { type: 'hit', t: 0, dur: 0.9, then: () => { Object.assign(d, { x: b.x + 1.3, z: b.z + 1, y: land.floor(b.x + 1.3, b.z + 1), v: 0 }); this.trail = []; el.fade.style.opacity = '0'; say(d, 'Rét run! Cộc lôi mình về bếp.', 3); } }; }
    }
    if (m === 'de') this.stepGoats(dt); if (m === 'be' && this.jobDone <= 0) { const c = this.men[PAO]; if (dist(c, MOM) < 5.5) { x.child++; sfx.aww(); say(c, 'Mẹ ơi! Chó dẫn con lên đấy!', 3); this.later(1.6, () => say(this.men[MY], 'Cảm ơn nhé! Vào sưởi với hai mẹ con.', 3)); c.friend = this.men[MY].friend = true; this.add(250, 'Em Páo gặp mẹ!', d.pos(), 'big'); this.gainOai(7); } }
  }
  protected stepGoats(dt: number) {
    const d = this.dog, bark = this.time - this.barkAt < 0.3; for (const [i, g] of this.goats.entries()) {
      g.t -= dt; const e = dist(g, d), go = (yaw: number, sp: number) => { g.yaw += wrap(yaw - g.yaw) * ease(8, dt); const x = g.x + Math.sin(g.yaw) * sp * dt, z = g.z + Math.cos(g.yaw) * sp * dt, up = land.floor(x, z) - land.floor(g.x, g.z); if ((x > 17.4 && x > g.x) || (x < -14 && x < g.x) || (z < -16 && z < g.z) || Math.abs(up) > sp * dt * 1.05) { g.yaw += (i % 2 ? 1 : -1) * dt * 7; return; } g.x = x; g.z = z; g.v = sp; const q = { x: g.x, z: g.z }; for (const [a, b, c] of ROUND) { const l = Math.hypot(q.x - a, q.z - b); if (l < c) { g.x = a + ((q.x - a) / l) * c; g.z = b + ((q.z - b) / l) * c; } } };
      if (g.st === 'home') { const a = { x: PEN.x - 2 + (i % 3) * 2, z: PEN.z - 1 + (i >> 1) * 0.9 }, to = g.z < 36 ? { x: PEN.x, z: 37 } : a; if (dist(g, to) > 0.5) go(Math.atan2(to.x - g.x, to.z - g.z), 4.4); else g.v = 0; continue; }
      if (e < 5.2 || (bark && e < 10)) { if (g.st !== 'run' && Math.random() < 0.5) sfx.bleat(0.7); g.st = 'run'; g.t = 1.4; go(Math.atan2(g.x - d.x, g.z - d.z), 5); } else if (g.st === 'run') { go(g.yaw, 3.4); if (g.t < 0) g.st = 'graze'; } else { g.v = 0; if (g.t < 0) { g.t = rand(3, 7); g.yaw += rand(-1, 1); } if (Math.random() < dt * 0.04 && e < 20) sfx.bleat(0.4); }
      if (g.z > 7.5 && this.jobDone <= 0) { g.st = 'home'; this.x.goat++; sfx.bleat(); this.add(70, 'Một con về bản!', V(g.x, g.y + 1, g.z), 'big'); this.gainOai(2); }
    }
  }
  protected override stepMan(m: Man, dt: number) {
    if (m !== this.men[PAO] || this.mid !== 'be' || this.jobDone > 0 || !this.started) { super.stepMan(m, dt); return; }
    const d = this.dog, e = dist(m, d), edge = m.x > 14.5 && e > 2.8; this.cryT -= dt; m.scare -= dt; if (dist(m, d) > 40) { m.x = m.home.x; m.z = m.home.z; }
    if (e > 7 || edge) { m.go('idle'); m.yaw += wrap(Math.atan2(d.x - m.x, d.z - m.z) - m.yaw) * ease(4, dt); if (this.cryT < 0) { this.cryT = 4; say(m, edge ? 'Cao quá, lại đây với em!' : 'Chờ em với!', 2.2); } if (!edge) return; if (e > 7) return; }
    if (e < 1.5) { m.go('idle'); return; } m.go('walk'); const T = this.trail, to = this.see(m, d) ? d : T[Math.max(0, T.length - 5)] ?? d; this.walk(m, to, edge ? 1.2 : 3.4, dt); if (m.stuck > 1.2) { m.stuck = 0; const q = T[Math.max(0, T.length - 3)]; if (q) { m.x = q.x; m.z = q.z; } }
  }
  protected override bonk() { const q = this.foe!.q; if (STONES.some(([x, z]) => Math.hypot(q.x - x, q.z - z) < 1.9)) { this.burst(V(q.x, 11.4, q.z), '#b9b4a4', 18, 2.4, 0.07, 6); this.maul(2, 'Húc vào đá!'); if (this.foe) this.foe.t = 3; } else this.maul(1, 'Cốp!'); }
  protected override beaten(q: Dog) { super.beaten(q); for (const i of GANG) this.later(0.6 + i * 0.1, () => say(this.men[i], 'Đại ca ngã rồi! Đầu hàng!', 2.6)); }
  protected override syncAll(dt: number) {
    super.syncAll(dt); const de = this.mid === 'de' || this.did.has('de'); this.goats.forEach((g, i) => { if (!de) { this.inst.de.setMatrixAt(i, this.ZERO); return; } if (this.mid !== 'de' && g.st !== 'home') { g.st = 'home'; g.x = PEN.x - 2 + (i % 3) * 2; g.z = PEN.z - 1 + (i >> 1) * 0.9; g.v = 0; } g.y = standY(g.x, g.z, land.floor(g.x, g.z)); this.put('de', i, g.x, g.y + Math.abs(Math.sin(this.time * 9 + i)) * 0.16 * Math.min(1, g.v), g.z, g.yaw, 1); }); this.inst.de.instanceMatrix.needsUpdate = true;
    const lit = this.mid === 'lanh'; [START, ...FIRES].forEach((f, i) => { if (!lit && i) this.inst.flame.setMatrixAt(i, this.ZERO); else this.put('flame', i, f.x, land.floor(f.x, f.z) + 0.1, f.z, this.time * 1.5 + i, (i <= this.x.fire || !lit ? 1.15 : 0.55) + Math.sin(this.time * 12 + i) * 0.08); }); this.inst.flame.instanceMatrix.needsUpdate = true;
  }
  protected override stepCut(dt: number) {
    const s = this.tale().says, end = s[s.length - 1][0], t0 = this.cut!.t; super.stepCut(dt); const c = this.cut; if (!c || c.t < end + 0.6) return; const v = this.venDog, d = this.dog;
    v.x = d.x - 0.75; v.z = d.z - 0.2; v.y = d.y; v.yaw = d.yaw - 0.2; v.pose.mode = d.pose.mode === 'howl' ? 'howl' : 'sit'; if (t0 < end + 0.6) [this.ven, ...this.friends].forEach((q, i) => { q.hidden = false; q.x = i % 2 ? 0 : 7.6; q.z = 16 + i * 3.6; q.y = land.floor(q.x, q.z); }); for (const q of [this.ven, ...this.friends]) { q.turn(Math.atan2(d.x - q.x, d.z - q.z), dt, 6); q.pose.mode = d.pose.mode === 'howl' ? 'howl' : 'sit'; }
  }
  protected override tale(): Tale {
    return { id: 'cuu', says: [[0.1, 'Vện', 'Mực! Mày đi bộ từ quê lên tận đây hả?'], [3.2, 'Mực', 'Xe cá, tàu cá, ghe tiêu, xe cà phê. Bơi một đoạn, hắt xì một đoạn.'], [7.2, 'Vện', 'Tao để dấu khắp nơi, chỉ sợ mày ngủ quên.'], [10.6, 'Mực', 'Rủ đi chơi phố mà bỏ tao lại. Về bà Nụ mắng cho.'], [14, 'Vện', 'Thế... lần sau đi đâu thì đi cùng nhé?'], [16.8, 'Mực', 'Ừ. Mà về ăn cơm đã.'], [19, '', '']],
      ride: { mesh: this.ship, x: 4, z: 7, yaw: 0, v: 3.2, up: 1.2, back: 1.4, side: -1, bye: 'Cảm ơn cả bọn! Về quê tao chơi nhé!', last: 'Bà Nụ ơi, tụi con về đây!' }, title: 'Về nhà thôi!', lead: 'Mực tìm được Vện, bọn trộm chó bị công an xã dẫn đi, và cả năm miền đều có bạn. Cảm ơn bạn đã đi hết chặng đường.', next: ['xomque', 'Về Xóm quê'], stay: 'Cắm cờ hết núi đá' };
  }
  override mapArt(): MapArt {
    return { places: [['Bản', -2, 24], ['Bếp lửa', -2, 9], ['Ruộng bậc thang', -38, 14], ['Chuồng dê', -2, 41], ['Đỉnh đèo', -4, -44], ['Vực', 28, 14], ['Hoa tam giác mạch', 2, -4], ['Nhà chị Mỷ', 14, -35]], paint: (box, dot) => {
      box(-56, -56, 56, 74, '#a3a562'); box(-56, -56, 20, -30, '#9a9a72'); for (let i = 0; i < 7; i++) box(-34 - i * 4, -56, -30 - i * 4, 74, i % 2 ? '#d9bb4c' : '#b9b84c'); box(20, -56, 56, 74, '#7f837f'); box(23.6, -56, 34.4, 74, '#3fc0ac'); box(2, 0, 6, 46, '#d9c9a0'); for (const [x, z, r] of CONES) { dot(x, z, r, '#7f837f'); dot(x - r * 0.15, z - r * 0.15, r * 0.5, '#a9aca4'); } for (const c of CAIRNS) dot(c.x, c.z, 1.6, '#d9d4c4'); for (const f of [START, ...FIRES]) dot(f.x, f.z, 1.1, '#ff8a2c');
      for (const [x, z] of [[-19, 13], [-19, 25], [-18, 37.4], [13.4, 17.4], [13.4, 27], [13.6, 38]]) box(x - 3.1, z - 4.2, x + 3.1, z + 4.2, '#5f666a'); box(-6, 37.6, 2, 44.6, '#8b8e86'); box(-5, 38.6, 1, 43.6, '#a3a562'); box(-15.8, -42, -10.2, -40, '#26262c');
    } };
  }
}
