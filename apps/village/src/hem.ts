import * as THREE from 'three';
import { myLook } from './look';
import { sfx } from './audio';
import { clearFloats, el, banner, pop, postcard, say, sheet, talk } from './ui';
import { Dog, Game, Man, V, dist, ease, goTo, rand, shape, wrap, type Food, type ManDef, type Mission } from './game';
import { CHURCH, COM, DISTRICT, MARKET, RIVAL, ROAD, SPOTS, SQUARE, TOWER_MARKS, blocks, buildHem, hides, lorry } from './hemworld';
import { input } from './input';
import { HEM_L, L, MIGOI, RANKS, RANK_AT, VEN, pick } from './lines';
import type { MapArt } from './minimap';
import { boxes, cutaway, marks, motorbike, type Box, type Mark } from './world';

const H = Math.PI / 2;
interface Bird { x: number; z: number; y: number; yaw: number; home: { x: number; z: number }; r: number; t: number; /** 0 on the ground, else how far along its flight (0..1). */ fly: number; from: { x: number; z: number }; to: { x: number; z: number }; v: number }
/** Who is who in `men`. */
const SAU = 0, TAM = 1, HAI = 2, NAM = 3, LUOI = 8, BAY = 9, CHUP = 10;
/** pic = which postcards he has (one bit each), wed = good wedding photos. */
type Extra = { pic: number; wed: number; hi: number; hide: number; dish: number; cross: number; bat: number; greetE: number };
const SPOTS4 = SPOTS.slice(0, 4);

/**
 * Map 2, Hẻm Sài Gòn. Same dog, same buttons; what is new is the city: crawling under parked cars, traffic that flows
 * around a dog who walks steadily, a dogcatcher with a net, three food stalls with three tempers, a boss who rams things,
 * and the square with the landmarks: postcards, and pigeons that must fly at the right moment.
 * The base constructor calls place(), cast(), traffic() and jobs(), so fields here are `declare`d and filled in there.
 */
export class Hem extends Game {
  declare night: THREE.Mesh[]; declare lorry: THREE.Mesh;
  /** The parked thing Mực is under now, for how long, and which ones he has done in this mission. */
  declare under: Box | null; declare underT: number; declare tried: Set<Box>;
  declare lanes: { z: number; dir: 1 | -1; v: number }[];
  declare kerb: 'n' | 's'; declare clean: boolean; declare bumpT: number; declare honkT: number;
  declare lostT: number; declare nabbed: boolean; declare huntAt: number;
  declare birds: Bird[]; declare flock: THREE.InstancedMesh; declare wings: THREE.InstancedMesh;
  /** The camera is somewhere else for a moment: a postcard, a wedding photo, or the opening flight. Mực cannot be steered meanwhile. */
  declare card: { t: number; dur: number; cam: THREE.Vector3; aim: THREE.Vector3; fov: number; title: string; fly?: boolean; done?: () => void } | null;
  /** The photographer's count: seconds since "một", negative = not yet. */
  declare cue: number;
  get x() { return this.n as typeof this.n & Extra; }
  get x0() { return this.b0 as typeof this.n & Extra; }
  protected override get key() { return 'doggy.saigon.v1'; }

  protected override place() { const { mats, night } = buildHem(this.scene); this.night = night; return mats; }
  protected override cast(mat: THREE.Material) {
    Object.assign(L, HEM_L); Object.assign(VEN, MIGOI); RANKS.splice(0, 9, [RANK_AT[0], 'Chó mới lên'], [RANK_AT[1], 'Chó quen mặt'], [RANK_AT[2], 'Chó đầu hẻm'], [RANK_AT[3], 'Chó gộc'], [RANK_AT[4], 'Đại ca hẻm']);
    Object.assign(this.n, { pic: 0, wed: 0, hi: 0, hide: 0, dish: 0, cross: 0, bat: 0, greetE: 0 } satisfies Extra);
    this.under = null; this.underT = 0; this.tried = new Set(); this.kerb = 'n'; this.clean = true; this.bumpT = this.honkT = this.lostT = 0; this.nabbed = false; this.huntAt = 40; this.card = null; this.cue = -2;
    this.hello = 'Quá giang xe dưa, tới Sài Gòn rồi'; this.tough = 'Da nó dày quá! Né đã.'; this.gate = { x: -11.4, z: 4, label: 'Ngay quán cơm!', who: SAU, cry: 'Trời ơi, chỗ người ta ăn uống!' };
    this.vangWay = [{ x: 23.5, z: 18 }, { x: 23.5, z: 2 }, { x: 23.5, z: -14 }, { x: 23.5, z: -28 }];
    this.dog = new Dog('Mực', myLook(), mat, 0, 30.2, Math.PI);
    this.ven = new Dog('Mì Gói', { fur: (x, _y, z) => (Math.sin(z * 13 + Math.sin(x * 9) * 2) > 0 ? '#e6b45c' : '#f0cf8a'), belly: '#fff3d6', accent: '#e8c07a', collar: '#e0487f', floppy: true, scale: 0.9, thin: 0.92 }, mat, 0.9, 21.6, 0);
    this.vang = new Dog('Ki', { fur: (x, y) => (y > 0.02 ? '#8d5a3c' : '#c99a70'), belly: '#e6cba6', accent: '#5a3626', collar: '#2f7d4f', scale: 1.08, thin: 1.1 }, mat, 23.5, 2);
    this.lu = new Dog('Bác Mập', { fur: '#c9b79a', belly: '#efe6d4', accent: '#a98f70', collar: '#2f6fae', floppy: true, scale: 1.05, thin: 1.4 }, mat, -8.6, -0.2, 0.6);
    this.goose = new Dog('Sẹo', { fur: (_x, y) => (y > -0.03 ? '#4b4a52' : '#77737a'), belly: '#a39c98', accent: '#8d6a50', collar: '#c9ced4', scale: 1.36, thin: 1.3 }, mat, MARKET.x, MARKET.z, 0);
    this.bong = new Dog('', { fur: '#fff', belly: '#fff', accent: '#fff', collar: '#fff' }, mat, 500, 500); this.bong.hidden = true; // nobody to court in this map
    this.dogs = [this.dog, this.ven, this.vang, this.lu, this.goose]; for (const d of this.dogs) this.scene.add(d.rig.group); this.lu.pose.mode = 'sleep'; this.ven.pose.mode = 'sit';

    const men: ManDef[] = [
      { name: 'Bà Sáu cơm tấm', look: { shirt: '#b5486a', pants: '#2a2523', hair: '#8d8580', hat: 'bun', hold: 'fan' }, x: -13.2, z: 3.7, yaw: -H, rest: 'idle', gives: 3, angry: true, lick: 'Trời, tay bà toàn mỡ hành không!', lines: ['Sườn bì chả, ăn dĩa nào con?', 'Nướng khói vầy mới thơm.', 'Con này ở đâu tới, ốm nhách.'] },
      { name: 'Chú Tám hủ tiếu', look: { shirt: '#e9e4d8', pants: '#39424f', hat: 'cap', cap: '#2f6fae', belly: 1.3 }, x: 10.2, z: -18.2, yaw: -H, rest: 'idle', gives: 0, lick: 'Ờ, rồi, coi như quen.', lines: ['Hủ tiếu gõ, cốc cốc!', 'Người lạ thì trả tiền trước.', 'Nước lèo hầm từ hồi trưa đó.'] },
      { name: 'Cô Hai bánh mì', look: { shirt: '#f2b92c', pants: '#3b2b52', hat: 'non' }, x: 4.6, z: 28.8, yaw: 0.4, rest: 'idle', gives: 1, lick: 'Ê ê, để cô rửa tay lại!', lines: ['Bánh mì đi em ơi!', 'Bữa nay ế quá trời.', 'Phải chi có ai rao giùm.'] },
      { name: 'Anh Năm xe ôm', look: { shirt: '#2f7d4f', pants: '#2d333d', hat: 'cap', cap: '#2f7d4f', hold: 'phone' }, x: -7, z: 29.4, yaw: 0, rest: 'idle', gives: 1, lick: 'Khách đâu hông thấy, thấy chó.', lines: ['Đi đâu hông em?', 'Chạy cuốc này nữa rồi nghỉ.', 'Nắng muốn xỉu.'] },
      { name: 'Bà Tư vé số', look: { shirt: '#7a6bb0', pants: '#22201f', hat: 'non', hold: 'tickets' }, x: -0.8, z: 25, rest: 'idle', gives: 2, route: [[-0.8, 28.4], [-0.8, 8], [12, 8.4], [-0.8, 8], [-0.8, -14], [12, -14], [-0.8, -14], [-0.8, 8]], lick: 'Hên nha, chó liếm là hên!', lines: ['Chiều xổ, chiều xổ đây!', 'Mua giùm ngoại một tờ.', 'Số đuôi chó nè: mười một!'] },
      { name: 'Bé Na', look: { shirt: '#ff8fb0', pants: '#2f6fae', scale: 0.7, hat: 'bun' }, x: -8, z: 8, rest: 'idle', gives: 1, route: [[-6, 8], [-18, 8], [-12, 7], [-16, 9]], lick: 'Há há, nhột quá!', lines: ['Chó ơi, chơi trốn tìm hông?', 'Con chó đen thui dễ thương!', 'Mẹ ơi, nó nhìn con nè!'] },
      { name: 'Ông Ba đánh cờ', look: { shirt: '#6d8fb3', pants: '#4b4540', hair: '#e9e6e0' }, x: -4.6, z: 4.1, yaw: Math.PI, rest: 'sit', gives: 1, lick: 'Đừng phá, ông đang bí!', lines: ['Chiếu tướng!', 'Khoan, cho đi lại.', 'Xe này ăn được hông ta?'] },
      { name: 'Ông Chín đánh cờ', look: { shirt: '#f1ece0', pants: '#39424f', hair: '#cfcac2', belly: 1.2 }, x: -4.6, z: 1.9, yaw: 0, rest: 'sit', lick: 'Nó mách nước cho tui đó!', lines: ['Đi lẹ đi cha nội.', 'Nghĩ gì lâu dữ?', 'Ván này tô hủ tiếu nha.'] },
      { name: 'Chú Lưới bắt chó', look: { shirt: '#c9b26a', pants: '#4f5a3a', hat: 'cap', cap: '#4f5a3a', hold: 'net', belly: 1.15 }, x: 0.5, z: -8, rest: 'idle', route: [[-0.6, -13.6], [-0.6, 8], [-14, 8], [-0.6, 8]], lick: 'Ê, đang làm nhiệm vụ nha!', lines: ['Chó thả rông là vô vợt nha.', 'Dây dắt đâu? Rọ mõm đâu?'] },
      { name: 'Dì Bảy bán gà', look: { shirt: '#3f9a5a', pants: '#2a2523', hat: 'non' }, x: 7.1, z: -32.6, yaw: 0, rest: 'idle', gives: 1, angry: true, lick: 'Thôi nha, dì biết mày muốn gì rồi.', lines: ['Gà ta thả vườn đây!', 'Mua mở hàng giùm dì.', 'Canh chừng con chó giùm cái!'] },
      { name: 'Anh Tí thợ ảnh', look: { shirt: '#2a2a30', pants: '#6b5a48', hat: 'cap', cap: '#d5402b', hold: 'phone' }, x: CHURCH.x, z: 49.6, yaw: 0, rest: 'idle', lick: 'Ê, coi chừng ống kính!', lines: ['Cười lên nào!', 'Cô dâu nhích qua xíu.', 'Phải chi có bồ câu bay ngang.'] },
      { name: 'Cô dâu', look: { shirt: '#ffffff', pants: '#ffffff', hat: 'bun', hold: 'gift', skirt: '#ffffff' }, x: CHURCH.x + 0.42, z: 57, yaw: Math.PI, rest: 'idle', lick: 'Á, son của em!', lines: ['Nắng quá anh ơi.', 'Chụp nữa hả?'] },
      { name: 'Chú rể', look: { shirt: '#26324a', pants: '#26324a' }, x: CHURCH.x - 0.42, z: 57, yaw: Math.PI, rest: 'idle', lick: 'Vest đi thuê đó nha!', lines: ['Em đẹp nhất Sài Gòn.', 'Cười mỏi hàm rồi.'] },
      { name: 'Chị Thu cà phê', look: { shirt: '#c9785a', pants: '#2a2523', hat: 'non' }, x: -20.4, z: 47.5, yaw: 0, rest: 'idle', gives: 2, lick: 'Nhột! Đổ cà phê chị giờ.', lines: ['Cà phê sữa đá hông em?', 'Ngồi bệt mới đúng điệu.', 'Lấy tờ báo lót nè.'] },
      // The tower district (added last: saved friendships are kept by position in this list)
      { name: 'Chị Vy nhân viên', look: { shirt: '#f1ece0', pants: '#2a2a30', hair: '#2a2420', hold: 'phone' }, x: 64, z: 46, rest: 'idle', yaw: 0, route: [[64, 46], [76, 47], [76, 52], [64, 51]], lick: 'Ê, đang họp online mà!', lines: ['Sếp ơi em ra ngoài tí.', 'Meeting lúc hai giờ nha.', 'Chó ở đâu ra vậy trời?'] },
      { name: 'Anh Tùng IT', look: { shirt: '#3c78c2', pants: '#2d333d', hair: '#2a2420', hold: 'phone' }, x: 52, z: 29, rest: 'idle', gives: 1, route: [[52, 29], [118, 29]], lick: 'Đừng liếm, laptop anh đó!', lines: ['Server sập lần nữa rồi.', 'Lỗi này anh fix hoài hổng xong.', 'Chó không bug, chó ngoan.'] },
      { name: 'Cô Diệp thư ký', look: { shirt: '#c04a78', pants: '#2a2a30', hair: '#2a2420', hat: 'bun', hold: 'tray' }, x: 120, z: 43, rest: 'idle', gives: 1, route: [[120, 43], [58, 43]], lick: 'Ối, đổ cà phê sếp bây giờ!', lines: ['Cà phê của sếp, nóng lắm.', 'Trễ giờ rồi, trễ giờ rồi.', 'Mực xinh ghê.'] },
      { name: 'Bác bảo vệ Hùng', look: { shirt: '#3a4a5e', pants: '#2d333d', hat: 'cap', cap: '#2a3a4e', belly: 1.2 }, x: 60, z: 28.6, rest: 'idle', route: [[58, 28.6], [68, 28.6]], lick: 'Ê, chó không được vào sảnh nha!', lines: ['Khách ghi sổ giúp bác.', 'Tháp này bảo vệ nghiêm lắm.', 'Mực, đứng ngoài sảnh nghe chưa.'] },
      { name: 'Em Mít', look: { shirt: '#f2c23c', pants: '#2f6fae', hair: '#2a2420', scale: 0.7 }, x: 84, z: 58, rest: 'idle', gives: 1, route: [[84, 58], [92, 66], [100, 58], [92, 50]], lick: 'Hí hí, nhột quá!', lines: ['Chó vàng kìa mẹ ơi!', 'Mực đuổi em đi!', 'Em cũng muốn nuôi chó.'] },
      { name: 'Bà Nga cho bồ câu ăn', look: { shirt: '#9a6a8a', pants: '#2a2523', hat: 'non' }, x: 84, z: 52.6, yaw: Math.PI, rest: 'sit', gives: 1, lick: 'Ối, bồ câu bay hết rồi!', lines: ['Cục cục, ăn đi con.', 'Bồ câu cũng như người, có đứa hiền có đứa dữ.', 'Mực, lại đây ngồi chơi.'] },
      { name: 'Cô Hồng bánh tráng trộn', look: { shirt: '#e0487f', pants: '#2a2523', hat: 'non' }, x: 76.5, z: 63.3, yaw: Math.PI, rest: 'idle', gives: 2, route: [[75.4, 63.3], [77.6, 63.3]], lick: 'Trời, nước dãi vào bánh tráng!', lines: ['Bánh tráng trộn, cay không em?', 'Thêm trứng cút nha!', 'Mực ăn cay được hông?'] },
      { name: 'Chú Phát bắp xào', look: { shirt: '#f2c23c', pants: '#3a3a42', hat: 'cap', cap: '#d5402b', belly: 1.2 }, x: 108, z: 47.8, yaw: 0, rest: 'idle', gives: 2, route: [[106.8, 47.8], [109.2, 47.8]], lick: 'Ê, đừng liếm nồi bắp!', lines: ['Bắp xào bơ nóng hổi!', 'Mua một bịch đi cô ơi.', 'Mực thích bắp không?'] },
      { name: 'Anh Khoa trà sữa', look: { shirt: '#2f7fb0', pants: '#2d333d', hair: '#2a2420', hat: 'cap', cap: '#f2b92c' }, x: 110.6, z: 62, yaw: H, rest: 'idle', gives: 1, route: [[110.6, 61], [110.6, 63]], lick: 'Nhột! Trà sữa đổ bây giờ!', lines: ['Trà sữa trân châu đây!', 'Ít đá, ít đường nha?', 'Chó uống được trà sữa hông ta?'] },
      { name: 'Chú Tư đánh giày', look: { shirt: '#7a6a4f', pants: '#4b4540', hair: '#cfcac0', hat: 'cap', cap: '#5a4a3a' }, x: 60.4, z: 43.2, yaw: 0, rest: 'sit', gives: 1, lick: 'Hà, chó liếm giày khách tốt lắm!', lines: ['Đánh giày không anh ơi?', 'Giày bóng như gương.', 'Chó cũng đánh được nha.'] },
      { name: 'Anh Long chụp ảnh', look: { shirt: '#2a2a30', pants: '#6b5a48', hair: '#2a2420', hat: 'cap', cap: '#2f6fae', hold: 'phone' }, x: 88, z: 64, rest: 'idle', route: [[88, 64], [97, 64], [97, 70], [88, 70]], lick: 'Ê, coi chừng ống kính!', lines: ['Tượng chó vàng này ăn ảnh ghê.', 'Mực, đứng yên chút!', 'Nghiêng đầu nào.'] },
      { name: 'Chị Lan chạy bộ', look: { shirt: '#3f9a5a', pants: '#2a2a30', hair: '#2a2420', hat: 'bun' }, x: 120, z: 72, rest: 'idle', route: [[120, 72], [62, 72], [62, 60], [120, 60]], lick: 'Khoan, đang đo nhịp tim!', lines: ['Chạy bộ giờ nghỉ trưa.', 'Mực đua với chị không?', 'Vòng quanh quảng trường năm lần.'] },
    ];
    this.men = men.map((d) => new Man(d, mat)); for (const m of this.men) this.scene.add(m.rig.group);
    const F = (kind: string, x: number, z: number, val: number, y = 0, by?: number) => this.foods.push({ kind, x, z, y, val, back: 0, steal: by !== undefined, by });
    for (const [x, z] of [[-9, 8.4], [-24, 20], [22.9, 13], [-32, -14.4], [0.6, -28], [14, -36.4], [-14, -35.6], [21, 28], [-38, 7.4], [-18, 43.4]]) F('bone', x, z, 16);
    for (const [x, z] of [[-23.6, -22], [36, -13.6], [1, 2.5]]) F('banhmi', x, z, 20);
    for (const [x, z] of [[70, 60], [100, 55], [62, 50], [116, 66], [86, 72], [112, 44]]) F('banhmi', x, z, 20); for (const [x, z] of [[74, 46], [104, 70], [58, 44.4]]) F('bone', x, z, 16);
    for (const [x, z] of [[8.3, -33.2], [9.7, -33.2]]) F('ga', x, z, 28, 0.62, BAY);
    F('ga', -14.9, 3.6, 28, 0.8, SAU);
    // Pigeons: one flock at the church, two smaller ones along the square
    this.birds = []; for (const [x, z, n, r] of [[CHURCH.x, CHURCH.z, 18, 2.4], [5, 55.6, 10, 2.6], [26, 50, 10, 2.4]]) for (let i = 0; i < n; i++) { const a = i * 2.4, q = r * Math.sqrt((i + 0.5) / n); this.birds.push({ x: x + Math.cos(a) * q, z: z + Math.sin(a) * q, y: 0, yaw: rand(0, 6), home: { x, z }, r, t: rand(0, 2), fly: 0, from: { x, z }, to: { x, z }, v: 0 }); }
    const bird = (up: boolean) => new THREE.InstancedMesh(shape((b) => { b.ball(0, 0.13, 0, 0.085, 0.08, 0.15, '#8e9bab', { det: 0 }).ball(0, 0.23, 0.12, 0.05, 0.055, 0.055, '#5d6b80', { det: 0 }).box(0, 0.12, -0.2, 0.09, 0.02, 0.14, '#6f7c8e').box(0, 0.215, 0.18, 0.02, 0.02, 0.05, '#e8a62c'); if (up) for (const s of [-1, 1]) b.quad(V(s * 0.05, 0.16, 0.1), V(s * 0.05, 0.16, -0.1), V(s * 0.42, 0.34, -0.12), V(s * 0.4, 0.34, 0.02), '#dfe5ec'); else for (const s of [-1, 1]) b.box(s * 0.075, 0.12, -0.03, 0.03, 0.07, 0.2, '#b9c3cf'); }), this.mats.plain, this.birds.length);
    this.flock = bird(false); this.wings = bird(true); for (const m of [this.flock, this.wings]) { m.frustumCulled = false; this.scene.add(m); }
    this.lorry = new THREE.Mesh(shape((b) => { lorry(b, '#2f7fb0', ''); for (let i = 0; i < 3; i++) b.box(-0.45 + i * 0.45, 0.88, 0.6, 0.42, 0.34, 0.7, '#e9f1ee').box(-0.45 + i * 0.45, 1.2, 0.6, 0.36, 0.05, 0.62, '#9fb8c4'); }), this.mats.plain); this.lorry.visible = false; this.scene.add(this.lorry);
  }
  /** Drive on the right: westbound on the near side, eastbound on the far side. */
  /** The city is long: people more than 28 m away are too small to matter, and a character costs as much as half a street of houses. */
  protected override thin() { const d = this.dog; for (const b of this.bikes) if (b.mesh.visible && dist(b, d) > 46) b.mesh.visible = false; for (const m of this.men) if (m.rig.group.visible && dist(m, d) > 28 && m.chase <= 0) m.rig.group.visible = false; }
  protected override onGreet(m: Man) { if (m.x > DISTRICT.x0) this.x.greetE++; }
  protected override traffic() {
    const geo = ([['#2f6fae', '#e8b23a', '#d5402b'], ['#c8321f', '#4d6b3a', '#f1ece0'], ['#e9e4d8', '#2f7d4f', '#2f7d4f'], ['#1d1d22', '#e0487f', '#f2b92c']] as const).map(([c, shirt, hat]) => shape((b) => motorbike(b, c, { shirt, hat }))); this.lanes = [];
    for (let i = 0; i < 12; i++) {
      const west = i % 2 === 0, m = new THREE.Mesh(geo[i % 4], this.mats.plain); m.scale.setScalar(1.12); this.scene.add(m);
      this.lanes.push({ dir: west ? -1 : 1, z: west ? (i % 4 ? 35.1 : 33.9) : i % 4 === 1 ? 37.2 : 39, v: 6 + (i % 3) * 0.8 });
      this.bikes.push({ mesh: m, s: -60 + ((i * 47) % 190), v: 6, wait: 0, off: 0, offT: 0, delay: 0, asleep: false, honked: -9, x: 0, z: 99, yaw: 0 });
    }
  }
  protected override jobs(): Mission[] {
    const near = this.nearest.bind(this), towerMarks = () => marks.filter((m) => TOWER_MARKS.includes(m.name)), x = () => this.x, x0 = () => this.x0, stalls = [SAU, TAM, HAI], foe = () => (this.foe ? (this.foe.st === 'daze' ? 'Nó choáng rồi, cắn!' : this.foe.st === 'wind' ? 'Né ngay!' : '') : ''), theirs = () => marks.filter((m) => this.vangReach(m));
    return [
      { id: 'den', sky: 0, title: 'Lạ nước lạ cái', text: () => 'Đầu hẻm có con chó vàng sọc đang ngó mình. Lại hỏi thăm tin của Vện.', prog: () => '', done: () => x().hi > 0, at: () => this.ven },
      { id: 'gam', sky: 0, title: 'Chui gầm xe', text: () => 'Cứ đi thẳng vào gầm xe đậu, Mực tự nằm rạp xuống. Chui qua ba xe khác nhau.', prog: () => `${Math.min(3, this.tried.size)}/3 xe`, done: () => this.tried.size >= 3, at: near(() => hides.filter((h) => !this.tried.has(h)).map((h) => ({ x: (h.x0 + h.x1) / 2, z: (h.z0 + h.z1) / 2 }))), start: () => this.tried.clear() },
      { id: 'quan', sky: 0, title: 'Ăn ké ba quán', text: () => { const m = stalls.filter((i) => !(x().dish & (1 << i))).sort((a, b) => dist(this.men[a], this.dog) - dist(this.men[b], this.dog))[0]; return m === TAM ? 'Chú Tám hủ tiếu không cho người lạ. Liếm làm quen trước, rồi mới Xin.' : m === HAI ? 'Cô Hai bánh mì đang ế. Đứng cạnh xe, sủa đúng nhịp ba tiếng để rao giùm cô.' : 'Bà Sáu cơm tấm thương chó ngoan. Lại gần rồi bấm Xin.'; }, prog: () => `${stalls.filter((i) => x().dish & (1 << i)).length}/3 quán`, done: () => (x().dish & 7) === 7, at: near(() => stalls.filter((i) => !(x().dish & (1 << i))).map((i) => this.men[i])), start: () => { for (const i of [SAU, HAI]) this.men[i].gives = Math.max(1, this.men[i].gives); } },
      { id: 'qua', note: 'Buổi trưa', sky: 1, title: 'Qua đường kiểu Sài Gòn', text: () => 'Bên kia đường là chợ Bến Thành. Đi đều chân, xe tự né. Đừng bấm Phi giữa đường.', prog: () => '', done: () => x().cross - x0().cross >= 1, at: () => ({ x: 0, z: this.kerb === 'n' ? 43 : 28.6 }) },
      { id: 'checkin', sky: 1, title: 'Lên Sài Gòn phải có hình', text: () => 'Đứng vào vòng tròn vàng rồi bấm Chụp. Đủ bốn tấm: chợ Bến Thành, Nhà thờ Đức Bà, Bitexco, Landmark 81.', prog: () => `${SPOTS4.filter((_, i) => x().pic & (1 << i)).length}/${SPOTS4.length} tấm`, done: () => !this.card && SPOTS4.every((_, i) => x().pic & (1 << i)), at: near(() => SPOTS4.filter((_, i) => !(x().pic & (1 << i)))) },
      { id: 'cuoi', sky: 1, title: 'Phá đám cưới', text: () => 'Anh thợ ảnh muốn có bồ câu bay. Đợi anh đếm "Một, hai, BA!" rồi Phi thẳng vào bầy chim. Sớm quá là hỏng hình.', prog: () => `${Math.min(3, x().wed - x0().wed)}/3 tấm đẹp`, done: () => !this.card && x().wed - x0().wed >= 3, at: () => CHURCH, start: () => { this.cue = -2; } },
      { id: 'bat', sky: 1, title: 'Né chú Lưới', text: () => 'Chú Lưới đi bắt chó thả rông. Để chú thấy, rồi chạy: chui gầm xe nằm im một chút là chú mất dấu.', prog: () => (this.men[LUOI].chase > 0 ? (this.safe() ? 'Nằm im...' : 'Chui gầm xe!') : `${Math.min(3, x().bat - x0().bat)}/3 lần thoát`), done: () => x().bat - x0().bat >= 3, at: () => (this.men[LUOI].chase > 0 ? near(() => hides.map((h) => ({ x: (h.x0 + h.x1) / 2, z: (h.z0 + h.z1) / 2 })))() : this.men[LUOI]) },
      { id: 'cot', note: 'Buổi chiều', sky: 2, title: 'Giành cột hẻm 47', text: () => 'Hẻm bên là đất của thằng Ki. Tè lên bốn cột điện bên đó. Nó tới tè đè thì sủa hai nhịp đuổi đi.', prog: () => `${Math.min(4, theirs().filter((m) => m.mine).length)}/4 cột`, done: () => theirs().filter((m) => m.mine).length >= 4, at: near(() => theirs().filter((m) => !m.mine)) },
      { id: 'ki', sky: 2, title: 'Phân xử với Ki', text: () => 'Ki đòi lại cột. Lại gần rồi bấm Cắn. Nó gừ là sắp lao: né ra, đợi nó hụt rồi cắn tiếp.', prog: foe, done: () => this.n.win > this.b0.win, at: () => this.vang, start: () => { this.vangPal = this.vangRun = 0; } },
      { id: 'trum', note: 'Trời tối', sky: 3, title: 'Đại ca chợ đêm', text: () => 'Sẹo to xác, cắn thẳng không ăn thua. Chui gầm xe tải trong chợ cho nó húc đầu vào xe, rồi ra mà Cắn.', prog: () => (this.foe ? foe() : 'Vào chợ Bàn Cờ'), done: () => this.n.goose > this.b0.goose, at: () => this.goose },
      { id: 'vet', sky: 3, title: 'Hỏi tin của Vện', text: () => 'Sẹo chịu thua rồi. Lại gần rồi bấm nút vàng để hỏi chuyện.', prog: () => '', done: () => false, at: () => this.goose },
      // After the story the city opens east: the tower district. Side jobs, in this order.
      { id: 'van', note: 'Giờ nghỉ trưa', sky: 1, title: 'Chào dân văn phòng', text: () => 'Đi dọc phố về phía đông: dân văn phòng đang nghỉ trưa. Lại gần ai đó rồi bấm Chào, đủ năm người.', prog: () => `${Math.min(5, x().greetE - x0().greetE)}/5 người`, done: () => x().greetE - x0().greetE >= 5, at: () => ({ x: 90, z: 44 }) },
      { id: 'trua', sky: 1, title: 'Bữa trưa khu tháp', text: () => 'Quanh quảng trường toàn xe đẩy thơm phức. Xin ăn, hoặc nhặt đồ rơi, đủ bốn lần.', prog: () => `${Math.min(4, this.n.eat - this.b0.eat)}/4 lần`, done: () => this.n.eat - this.b0.eat >= 4, at: () => ({ x: 92, z: 62 }) },
      { id: 'cotthap', note: 'Buổi chiều', sky: 2, title: 'Cắm cờ phố tháp', text: () => 'Đất ở đây đắt lắm. Tè lên năm chỗ trong khu tháp: chân tháp, cột đèn, tượng chó vàng, thùng rác, trạm xe buýt.', prog: () => `${Math.min(5, towerMarks().filter((m) => m.mine).length)}/5 chỗ`, done: () => towerMarks().filter((m) => m.mine).length >= 5, at: near(() => towerMarks().filter((m) => !m.mine)) },
      { id: 'anh', sky: 2, title: 'Ảnh lưu niệm phố tháp', text: () => 'Ba vòng tròn vàng mới ở phố tháp. Đứng vào rồi bấm Chụp: hai toà tháp và tượng chó vàng.', prog: () => `${[4, 5, 6].filter((i) => x().pic & (1 << i)).length}/3 tấm`, done: () => !this.card && [4, 5, 6].every((i) => x().pic & (1 << i)), at: near(() => SPOTS.filter((_, i) => i > 3 && !(x().pic & (1 << i)))) },
      { id: 'tudo', sky: 0, title: 'Tự do quậy', text: () => 'Cắm cờ hết khu Bàn Cờ để thành đại ca hẻm.', prog: () => `${marks.filter((m) => m.mine).length}/${marks.length} chỗ`, done: () => false, at: near(() => marks.filter((m) => !m.mine)) },
    ];
  }
  protected override enter() {
    const m = super.enter(), c = this.men[LUOI], out = m.id === 'bat' || m.id === 'tudo'; this.kerb = this.dog.z > ROAD.z1 ? 's' : 'n'; this.clean = true; this.huntAt = this.time + 40;
    if (!out) { c.hidden = true; c.x = c.z = 500; c.chase = 0; } // he only works some of the day
    const w = ({ quan: [-8.4, 6.9], qua: [-2.4, 29], checkin: [3, 46], cuoi: [-25.4, 51.4], bat: [1.2, 9], cot: [21, 7.2], ki: [21, 7.2], trum: [1.4, -14.8], vet: [1.4, -14.8] } as Record<string, number[]>)[m.id]; if (w && dist(this.ven, this.dog) > 9) { this.ven.x = w[0]; this.ven.z = w[1]; }
    return m;
  }
  /** He poses for the title, then turns to face the alley. */
  override start() {
    const d = this.dog; d.z = 28.6; d.yaw = Math.PI; super.start(); if (this.mi || this.score) return;
    // First time in town: fly in over the market, turn around to Landmark 81 and land behind Mực. Any button skips it.
    el.hud.hidden = true; this.card = { t: 0, dur: 6.4, cam: V(-7, 4.6, 35), aim: V(5, 8.5, 62), fov: 60, title: '', fly: true, done: () => { this.camYaw = this.vyaw = this.mdir = d.yaw; } };
  }
  /** Mực waits at the crossing with Bến Thành market behind him. */
  protected override titleCam() {
    const d = this.dog, port = this.camera.aspect < 1, a = Math.sin(this.time * 0.18), x = port ? -0.5 : -1.1; d.pose.mode = 'sit'; d.pose.look = a * 0.28;
    this.camPos.set(d.x + x + a * 0.35, 0.72, d.z - (port ? 3.5 : 3.1)); this.aim.set(d.x + (port ? 0.1 : -0.9), port ? 0 : 1.1, d.z + 1); this.camera.position.copy(this.camPos); this.camera.lookAt(this.aim);
  }
  override setSky(i: number, now = false) { super.setSky(i, now); for (const m of this.night) m.visible = i === 3; }
  protected override vangReach(m: Mark) { return Math.abs(m.x - RIVAL.x) < 2 && m.z > RIVAL.z0 && m.z < RIVAL.z1; }
  protected override stepBong() { /* no Bông here */ }

  // ------------------------------------------------------------------ postcards and pigeons
  override step(dt: number) {
    const c = this.card; if (!c) { super.step(dt); return; }
    const p = input.press, d = this.dog, t0 = c.t, port = this.camera.aspect < 1; if (c.fly && (input.mag > 0.3 || p.act || p.jump || p.bark || p.bite)) c.t = c.dur; c.t += dt; this.time += dt; this.clearPress(); input.look = input.lookY = 0;
    d.v = 0; d.inside = false; if (!c.fly && t0 < 0.45 && c.t >= 0.45) { sfx.snap(); postcard(c.title); }
    this.stepNpc(dt); this.syncAll(dt); if (!c.fly) clearFloats(); this.arrow.visible = false; el.edge.style.display = 'none'; let cam = c.cam, aim = c.aim, fov: number = port ? 74 : c.fov;
    if (c.fly) { // three key views; the last one is exactly the chase camera
      const S: [THREE.Vector3, THREE.Vector3][] = [[c.cam, c.aim], [V(-2, 4.4, 38), V(2, 8, 62)], [V(3.4, 6.4, 40), V(-12, 7, 24)], [V(1.6, 5, 38), V(0, 9.5, 14)], [V(0, 2.55, 32.3), V(0, 0.72, 27.7)]], u = Math.min(3.999, Math.max(0, (Math.min(c.t, c.dur) / c.dur) * 4)), i = Math.floor(u), k = (u - i) * (u - i) * (3 - 2 * (u - i));
      cam = S[i][0].clone().lerp(S[i + 1][0], k); const u0 = S[i][1].clone().sub(S[i][0]).normalize(), u1 = S[i + 1][1].clone().sub(S[i + 1][0]).normalize(); aim = cam.clone().add(u0.lerp(u1, k).multiplyScalar(10)); fov = port ? 72 : 52;
    }
    this.camera.position.copy(cam); this.camera.lookAt(aim); this.setFov(fov); this.camPos.copy(cam); cutaway.uIn.value = 0; cutaway.uCam.value.copy(cam); cutaway.uDog.value.copy(cam).add(V(0, 0.01, 0)); // nothing is cut open in a photo
    if (c.t >= c.dur) { this.card = null; postcard(null); el.hud.hidden = false; d.inside = this.fps; this.men[CHUP].hidden = false; c.done?.(); }
  }
  protected snapAt(i: number) {
    const s = SPOTS[i], d = this.dog, isNew = !(this.x.pic & (1 << i)), port = this.camera.aspect < 1, a = Math.atan2(s.to[0] - s.cam[0], s.to[1] - s.cam[1]), cam = V(s.cam[0], 0.75, s.cam[1]), q = a + s.side * (port ? 0.13 : 0.33), e = port ? 4.4 : 5;
    d.x = cam.x + Math.sin(q) * e; d.z = cam.z + Math.cos(q) * e; d.yaw = q + Math.PI; // off to one side of the frame, on any screen
    this.photo(cam, cam.clone().add(V(Math.sin(a), Math.tan((s.pitch * Math.PI) / 180), Math.cos(a))), s.fov, s.name, 3.4, () => { d.x = s.x; d.z = s.z; this.camYaw = this.mdir = d.yaw; if (isNew) { this.x.pic |= 1 << i; this.add(100, 'Hình đẹp quá!', d.pos(), 'big'); } this.save(); }); d.pose.mode = 'sit'; d.pose.happy = 1;
  }
  protected photo(cam: THREE.Vector3, aim: THREE.Vector3, fov: number, title: string, dur: number, done: () => void) { clearFloats(); el.hud.hidden = true; this.act = null; this.dash = false; this.card = { t: 0, dur, cam, aim, fov, title, done }; }
  /** Every pigeon within r of (x, z) takes off. Returns how many. */
  protected shoo(x: number, z: number, r: number) {
    let n = 0; for (const b of this.birds) if (!b.fly && Math.hypot(b.x - x, b.z - z) < r) { n++; b.fly = 0.001; b.t = rand(3.6, 5); b.from = { x: b.x, z: b.z }; const a = rand(0, 7), q = b.r * Math.sqrt(Math.random()); b.to = { x: b.home.x + Math.cos(a) * q, z: b.home.z + Math.sin(a) * q }; b.v = rand(4, 6.5); b.yaw = Math.atan2(b.x - x, b.z - z); }
    if (n) sfx.flap(); return n;
  }
  protected override stepNpc(dt: number) {
    super.stepNpc(dt); const d = this.dog, o = this.started && !this.card && !this.cut, boss = this.men[CHUP];
    for (const b of this.birds) {
      if (b.fly) { b.fly += dt / b.t; if (b.fly >= 1) { b.fly = 0; b.y = 0; b.x = b.to.x; b.z = b.to.z; b.t = rand(0.3, 2); continue; } // up, once around, and down again
        const u = b.fly, a = u * 6.28, px = b.x, pz = b.z; b.y = Math.sin(Math.PI * Math.pow(u, 0.6)) * b.v; b.x = b.from.x + (b.to.x - b.from.x) * u + Math.sin(a) * b.v * 0.6; b.z = b.from.z + (b.to.z - b.from.z) * u + (1 - Math.cos(a)) * b.v * 0.25; if (dt > 0) b.yaw = Math.atan2(b.x - px, b.z - pz); continue; }
      const e = dist(b, d); if (e < 1.1 && e > 0.01) { b.x += ((b.x - d.x) / e) * 1.8 * dt; b.z += ((b.z - d.z) / e) * 1.8 * dt; b.yaw = Math.atan2(b.x - d.x, b.z - d.z); } // a walking dog is only a nuisance
      else if ((b.t -= dt) < 0) { b.t = rand(0.5, 2.5); b.yaw = dist(b, b.home) > b.r ? Math.atan2(b.home.x - b.x, b.home.z - b.z) : b.yaw + rand(-1.4, 1.4); } else if (b.t < 0.5) { b.x += Math.sin(b.yaw) * 0.5 * dt; b.z += Math.cos(b.yaw) * 0.5 * dt; }
    }
    if (!o) return; let n = 0; if (Math.abs(d.v) > 6.7 && d.y < 1) { n = this.birds.some((b) => !b.fly && dist(b, d) < 1.3) ? this.shoo(d.x, d.z, 4.2) : 0; if (n > 2) { this.add(5 * n, 'Bồ câu bay!', d.pos()); this.burst(V(d.x, 0.5, d.z), '#dfe5ec', 10, 2, 0.05, 2, 1.1); } }
    if (this.mid !== 'cuoi' || this.jobDone > 0 || boss.mode === 'slip') return;
    if (n > 3 && dist(d, CHURCH) < 7) {
      if (this.cue > 2.5 && this.cue < 4.3) { this.wedding(); return; }
      if (this.cue > -1) say(boss, this.cue > 0 ? 'Khoan! Đã đếm tới ba đâu!' : 'Từ từ, chưa đếm mà!', 2.4); this.cue = -2.2; return;
    }
    if (dist(d, CHURCH) > 16 || (this.cue < 0 && this.birds.filter((b) => !b.fly && dist(b, CHURCH) < 4).length < 14)) { this.cue = Math.min(this.cue, -0.8); return; }
    const c0 = this.cue; this.cue += dt; const hit = (t: number) => c0 < t && this.cue >= t; if (hit(0.1)) say(boss, 'Một...', 1); if (hit(1.3)) say(boss, 'Hai...', 1); if (hit(2.5)) { say(boss, 'BA!!!', 1.7); sfx.coin(7); }
    if (hit(4.3)) { this.cue = -2.4; say(boss, 'Chim đứng im re, hình xấu quắc.', 2.4); }
  }
  protected wedding() {
    const d = this.dog, k = this.x.wed - this.x0.wed; this.cue = -3; Object.assign(d, { x: CHURCH.x - 1.5, z: CHURCH.z - 0.3, y: 0.6, yaw: H }); d.pose.mode = 'jump'; d.pose.vy = 1; this.air = false; this.men[CHUP].hidden = true;
    this.photo(V(CHURCH.x + 0.3, 1.1, 49.4), V(CHURCH.x, 4.3, SQUARE.z), 58, ['Ảnh cưới: chó bay cùng chim', 'Ảnh cưới: ai mời con chó?', 'Ảnh cưới: treo phòng khách'][k % 3], 2.9, () => { d.y = 0; d.pose.mode = 'idle'; this.camYaw = this.mdir = d.yaw; this.x.wed++; this.add(100, 'Đúng lúc!', d.pos(), 'big'); this.save(); });
  }
  protected override syncAll(dt: number) {
    super.syncAll(dt); for (const m of [...this.men, ...this.dogs]) if (dist(m, this.dog) > 42) m.rig.group.visible = false; // about 15 pixels tall from there, 3.000 to 4.000 triangles each
    let g = 0, f = 0; for (const b of this.birds) { this.E.set(0, b.yaw, 0); const s = 1.1, flap = b.fly ? Math.sin(this.time * 30 + b.v * 9) : 1; this.M.compose(V(b.x, b.y, b.z), this.Q.setFromEuler(this.E), V(s, s * (Math.abs(flap) < 0.15 ? 0.15 : flap), s)); if (b.fly) this.wings.setMatrixAt(f++, this.M); else this.flock.setMatrixAt(g++, this.M); }
    this.flock.count = g; this.wings.count = f; this.flock.instanceMatrix.needsUpdate = this.wings.instanceMatrix.needsUpdate = true;
  }

  // ------------------------------------------------------------------ crawling
  protected override safe() { return !!this.under && this.underT > 0.2; }
  protected override stepDog(dt: number) {
    const d = this.dog, p = input.press, was = this.under; d.crawl = !this.air && d.y < 0.3;
    this.under = d.crawl ? boxes.find((b) => b.low && d.x > b.x0 - 0.3 && d.x < b.x1 + 0.3 && d.z > b.z0 - 0.3 && d.z < b.z1 + 0.3) ?? null : null; this.underT = this.under && this.under === was ? this.underT + dt : 0;
    if (this.under) {
      if (p.pee || p.poop || p.lick) { p.pee = p.poop = p.lick = false; pop('Chật quá!', d.pos(), 'bad'); }
      p.jump = p.bite = this.dash = false; d.v = Math.max(-2, Math.min(4, d.v));
      if (this.underT > 0.35 && hides.includes(this.under as (typeof hides)[number]) && !this.tried.has(this.under)) { this.tried.add(this.under); this.x.hide++; this.add(25, 'Lọt gầm!', d.pos()); sfx.whoosh(); }
    }
    super.stepDog(dt); if (this.under && !this.act) d.pose.mode = 'crawl';
    // Crossing the street counts from kerb to kerb
    this.bumpT -= dt; const k = d.z < ROAD.z0 - 0.2 ? 'n' : d.z > ROAD.z1 + 0.2 ? 's' : null;
    if (k && k !== this.kerb) { this.kerb = k; if (this.clean) { this.x.cross++; this.add(80, 'Qua đường êm ru!', d.pos(), 'big'); } else pop('Bị quẹt rồi, không tính!', d.pos(), 'bad'); } if (k) this.clean = true;
  }

  // ------------------------------------------------------------------ traffic
  protected override stepBike(b: (typeof this.bikes)[number], dt: number) {
    const i = this.bikes.indexOf(b), l = this.lanes[i], d = this.dog; if (this.lorry.visible) { b.mesh.visible = false; b.z = 99; return; }
    const ahead = (d.x - b.s) * l.dir, side = d.z - (l.z + b.off), on = this.started && d.z > ROAD.z0 - 0.3 && d.z < ROAD.z1 + 0.3 && d.y < 0.8 && !this.under, fast = Math.abs(d.v) > 6.7; let want = l.v; this.honkT -= dt / this.bikes.length;
    const vz = Math.cos(this.mdir) * d.v, soon = d.z + vz * Math.max(0, Math.min(1.3, ahead / 5)), lane = l.z + b.off, cuts = Math.min(d.z, soon) - 1.1 < lane && Math.max(d.z, soon) + 1.1 > lane; // will he be in this lane when the bike gets there?
    if (on && !fast && ahead > -0.8 && ahead < 10 && (cuts || Math.abs(side) < 1.7)) {
      if (!b.offT) { // pass behind him, whichever way he is walking
        const s = vz > 0.3 ? -1 : vz < -0.3 ? 1 : side > 0 ? -1 : 1; b.offT = Math.max(ROAD.z0 + 0.8, Math.min(ROAD.z1 - 0.8, Math.abs(side) < 1.7 ? d.z + s * 1.8 : l.z + s * 0.6)) - l.z || 0.01;
        this.n.dodge++; if (this.honkT < 0) { this.honkT = 1.6; sfx.honk(0.5); say({ pos: () => V(b.x, 2.25, b.z) }, pick(Math.abs(d.v) > 0.5 ? [...L.driver, ...L.driverPass] : L.driver), 1.6); }
      }
      want = cuts ? (ahead < 4 ? 0 : 2.6) : 3.8;
    } else if (b.offT && (ahead < -1.5 || ahead > 12)) b.offT = 0;
    this.bikes.forEach((o, j) => { if (j !== i && this.lanes[j].dir === l.dir && Math.abs(o.z - b.z) < 0.9) { const gap = (o.s - b.s) * l.dir; if (gap > 0 && gap < 4) want = Math.min(want, gap < 2.4 ? 0 : o.v); } });
    b.v += (want - b.v) * ease(want < b.v ? 10 : 1.8, dt); b.s += b.v * l.dir * dt; b.off += (b.offT - b.off) * ease(0.6 + b.v * 0.5, dt); if (l.dir > 0 ? b.s > 128 : b.s < -66) { b.s = l.dir > 0 ? -66 : 128; b.off = b.offT = 0; }
    b.x = b.s; b.z = l.z + b.off; b.mesh.visible = true; b.mesh.position.set(b.x, Math.abs(Math.sin(this.time * 17 + i)) * 0.01, b.z); b.mesh.rotation.y = b.yaw = l.dir * (H - Math.max(-0.5, Math.min(0.5, (b.offT - b.off) * 0.25)));
    if (on && !fast) this.aside(b); // never through each other
    if (on && fast && this.bumpT <= 0 && dist(b, d) < 1.05) { this.bumpT = 2; this.clean = false; b.v = 1; sfx.slap(); sfx.yelp(); sfx.honk(); this.hurt(undefined, 4); d.v = -5; say({ pos: () => V(b.x, 2.25, b.z) }, pick(['Chạy gì như bay vậy?!', 'Hú hồn! Có sao hông cưng?']), 2.2); }
  }

  /** A slow Mực is nudged around a bike instead of into it. */
  protected aside(b: { x: number; z: number }) { const d = this.dog, e = dist(b, d); if (e < 0.95 && e > 1e-3) { d.x = b.x + ((d.x - b.x) / e) * 0.95; d.z = b.z + ((d.z - b.z) / e) * 0.95; } }

  // ------------------------------------------------------------------ people
  protected override stepMan(m: Man, dt: number) {
    const c = m === this.men[LUOI], d = this.dog, was = m.chase > 0;
    if (was && this.safe()) { // under a car: he looks around, scratches his head and goes home
      this.lostT += dt; m.yaw += dt * 2.5; if (m.mode === 'chase') m.go('idle');
      if (this.lostT > 1.1) { this.lostT = 0; say(m, pick(['Ủa, nó đâu rồi?', 'Mới thấy đây mà ta...', 'Bốc hơi rồi hả?'])); this.add(80, 'Mất dấu!', d.pos(), 'big'); this.quit(m); if (c) this.escaped(m); return; }
      if (m.mode === 'idle') return;
    } else if (was) { if (m.mode === 'idle') m.go('chase'); if (this.lostT > 0) this.lostT = Math.max(0, this.lostT - dt); }
    if (c) {
      m.toss = 9; const hunt = this.mid === 'bat' || (this.mid === 'tudo' && this.time > this.huntAt);
      if (!was && hunt && this.started && this.jobDone <= 0 && !this.foe && m.wait <= 0 && (m.mode === 'walk' || m.mode === 'idle') && dist(m, d) < 11 && !this.under && this.see(m, d)) { this.huntAt = this.time + 60; this.nabbed = false; this.anger(m, pick(['Ê, chó không dây dắt!', 'Vô vợt đi cưng!', 'Đứng yên, chụp hình cái!'])); }
    }
    super.stepMan(m, dt); if (c && was && m.chase <= 0) { if (this.nabbed) { this.nabbed = false; m.back = false; m.wait = 5; } else this.escaped(m); }
  }
  protected escaped(m: Man) { this.x.bat++; m.back = false; m.wait = 3.5; }
  protected override hurt(m: Man | undefined, n: number) {
    super.hurt(m, n); if (m && m === this.men[LUOI]) { this.nabbed = true; this.later(1.2, () => say(m, pick(['Ốm nhách, thôi thả.', 'Có vòng cổ hả? Lần này tha.', 'Nhìn cái mặt, ai nỡ bắt.']), 2.6)); }
  }
  /** The three stalls. */
  protected dish(i: number, label: string) { if (this.x.dish & (1 << i)) return; this.x.dish |= 1 << i; this.add(100, label, this.dog.pos().add(V(0, 0.4, 0)), 'big'); this.ammo = Math.min(3, this.ammo + 1); this.save(); }
  protected override bark() {
    const c0 = this.barkAt; super.bark(); const m = this.men[HAI];
    if (this.barkAt !== c0 && this.shoo(this.dog.x, this.dog.z, 5) > 3 && this.mid === 'cuoi' && dist(this.dog, CHURCH) < 9) { this.cue = -2.4; this.later(0.5, () => say(this.men[CHUP], 'Đừng sủa! Cô dâu nhắm mắt rồi!', 2.4)); }
    if (this.barkAt !== c0 && this.chain >= 3 && this.mid === 'quan' && dist(m, this.dog) < 6 && !(this.x.dish & (1 << HAI))) { this.dish(HAI, 'Rao đắt như tôm tươi!'); this.foods.push({ kind: 'banhmi', x: 4.4, z: 30.2, y: 0, val: 20, back: 0 }); this.later(0.9, () => say(m, 'Khách tới kìa! Thưởng con ổ bánh nè.', 3)); }
  }
  protected override stepAct(dt: number, awake: boolean) {
    const a = this.act!, was = a.fired, k = a.mark, mine = k?.mine; super.stepAct(dt, awake); if (was || !a.fired) return;
    if (a.type === 'beg' && this.mid === 'quan') { const i = this.men.indexOf(a.to as Man); if (i === SAU) { this.dish(i, 'Cơm sườn bà Sáu!'); say(a.to as Man, 'Nè, miếng sườn cháy cạnh.', 2.6); } else if (i === TAM) { if (this.men[i].friend) { this.dish(i, 'Xí quách chú Tám!'); say(a.to as Man, 'Quen rồi thì có xí quách.', 2.6); } else say(a.to as Man, 'Quen biết gì đâu mà xin?', 2.6); } }
    if (a.type === 'pee' && k && !mine && k.mine && k.name.includes('anh Năm')) this.anger(this.men[NAM], 'Xe tui mới rửa!');
  }
  protected override thanks(to: Dog) { return to === this.goose ? 'Ê, đang giữ hình tượng nha!' : to === this.lu ? 'Ờ, chỗ đó, gãi thêm chút.' : pick(['Thôi sến quá!', 'Người ta nhìn kìa.', 'Mày ăn gì mà thơm mùi sườn vậy?']); }

  protected override context() {
    const d = this.dog;
    if (this.mid === 'den' && this.jobDone <= 0 && dist(d, this.ven) < 2.6) return { label: 'Chào', icon: 'talk', hot: true, run: () => {
      if (this.soon.length) return; const v = this.ven; d.yaw = Math.atan2(v.x - d.x, v.z - d.z); this.venTalk = 20;
      say(v, 'Chó quê mới lên hả? Tao là Mì Gói.', 2.6); this.later(2.6, () => say(d, 'Tao tìm thằng Vện, bị bắt lên đây.', 2.6)); this.later(5.2, () => say(v, 'Chuyện đó phải hỏi Sẹo, đại ca chợ đêm.', 2.8)); this.later(8, () => { say(v, 'Mà Sẹo không tiếp chó vô danh đâu.', 2.8); this.x.hi++; });
    } };
    const spot = !this.foe && !this.carry && !this.air && !this.men.some((m) => m.chase > 0) ? SPOTS.findIndex((s) => dist(s, d) < 1.4) : -1; if (spot >= 0) return { label: 'Chụp', icon: 'photo', hot: !(this.x.pic & (1 << spot)), run: () => this.snapAt(spot) };
    if (this.mid === 'vet' && dist(d, this.goose) < 3.2) return { label: 'Hỏi', icon: 'talk', hot: true, run: () => this.beginCut() };
    return super.context();
  }

  // ------------------------------------------------------------------ Ki and Sẹo
  protected override beaten(q: Dog) {
    if (q === this.goose) { this.n.goose++; q.pose.mode = 'sit'; say(q, L.gooseLost[0], 3); return; }
    this.vangRun = 6; this.vangPal = 0; say(q, 'Rồi rồi, cột đó của mày!', 3); this.later(1.8, () => say(q, 'Tối nay ra chợ đi, Sẹo đang kiếm mày đó.', 3));
  }
  /** Sẹo is strong, not clever: a parked truck hurts him more than Mực does. */
  protected override bonk() {
    const q = this.foe!.q, car = q === this.goose && hides.some((b) => q.x > b.x0 - 0.7 && q.x < b.x1 + 0.7 && q.z > b.z0 - 0.7 && q.z < b.z1 + 0.7);
    if (car) { sfx.honk(0.6); this.shake = 0.15; this.maul(2, 'Húc trúng xe!'); } else this.maul(1, 'Cốp!');
  }
  protected override stepGoose(dt: number) {
    const q = this.goose, d = this.dog, e = dist(q, d); if (this.foe?.q === q) return; this.gooseT -= dt;
    if (this.mid === 'trum' && this.jobDone <= 0 && this.foeCd <= 0 && e < 7 && d.z < -16 && this.started) { this.startFoe(q, this.bossHp); return; }
    if (this.cut) return;
    if (dist(q, MARKET) > 1) { q.turn(Math.atan2(MARKET.x - q.x, MARKET.z - q.z), dt, 5); q.x += Math.sin(q.yaw) * 2 * dt; q.z += Math.cos(q.yaw) * 2 * dt; this.steer(q); this.unmix(q, dt * 6); q.pose.mode = 'move'; q.pose.speed = 2; }
    else { q.pose.mode = this.n.goose ? 'sit' : 'idle'; if (e < 8) q.turn(Math.atan2(d.x - q.x, d.z - q.z), dt, 3); }
    if (e < 6 && this.gooseT < 0 && this.started) { this.gooseT = rand(6, 10); q.pose.bark = 0.3; sfx.bark(0.6, 0.5); say(q, pick(this.n.goose ? L.gooseLost.slice(1) : L.goose)); }
  }
  protected steer(q: Dog) { for (const b of hides) if (q.x > b.x0 - 0.4 && q.x < b.x1 + 0.4 && q.z > b.z0 - 0.4 && q.z < b.z1 + 0.4) { const x = (b.x0 + b.x1) / 2, z = (b.z0 + b.z1) / 2; if (b.x1 - b.x0 > b.z1 - b.z0) q.z += Math.sign(q.z - z || 1) * 0.06; else q.x += Math.sign(q.x - x || 1) * 0.06; } }

  // ------------------------------------------------------------------ the ending
  protected override stepCut(dt: number) {
    const c = this.cut!, d = this.dog, v = this.goose, t0 = c.t; c.t += dt; const hit = (t: number) => t0 < t && c.t >= t, T = 17.4;
    const S: [number, string, string][] = [[0.1, 'Mực', 'Bạn tao tên Vện, bị bắt lên đây. Mày thấy không?'], [3.4, 'Sẹo', 'Thằng vện vện, sủa giọng quê hả? Có!'], [6.4, 'Sẹo', 'Nó cạy cửa lồng, thả hết chó trong xe ra. Gan dữ!'], [9.8, 'Mực', 'Thế giờ nó ở đâu?'], [11.8, 'Sẹo', 'Nhảy trốn lên xe cá. Xe đó về làng chài miền Trung.'], [15, 'Sẹo', 'Bốn giờ sáng có chuyến nữa. Leo lên lẹ đi!'], [T, '', '']];
    for (const [t, who, tx] of S) if (hit(t)) talk(who, tx); this.arrow.visible = false; el.edge.style.display = 'none';
    if (hit(T)) el.fade.style.opacity = '1';
    if (c.t < T + 0.6) {
      const a = Math.atan2(v.x - d.x, v.z - d.z); d.turn(a, dt, 5); v.turn(a + Math.PI, dt, 5); this.unmix(d, dt * 4); d.v = 0; d.pose.mode = 'idle'; v.pose.mode = 'sit';
      if (!this.fps) this.film(v);
    } else {
      const s = c.t - T - 0.6, l = this.lorry, x = -16 + s * 5.2; if (hit(T + 0.6)) { el.fade.style.opacity = '0'; l.visible = true; sfx.honk(0.7); this.camPos.set(x - 6, 2, 41.6); }
      l.position.set(x, Math.abs(Math.sin(s * 15)) * 0.015, 37.4); l.rotation.y = H; d.x = x - 1.6; d.z = 37.4; d.y = 0.88; d.yaw = -H; d.pose.mode = s > 4.4 && s < 7 && !this.fps ? 'howl' : 'sit'; // howling with the camera in his head shows only his own nose
      if (hit(T + 5)) sfx.howl(); if (hit(T + 1.6)) say(d, 'Cảm ơn nhé, Sài Gòn!', 2.6); if (hit(T + 5.6)) talk('Mực', 'Chờ tao, Vện. Lần này tao đi xe cá.');
      if (!this.fps) { this.camPos.lerp(V(x - 6.4, 2.1, 40.6), ease(3, dt)); this.aim.lerp(V(x - 0.8, 1.35, 37.4), ease(9, dt)); }
      if (hit(T + 9.4)) { talk('', ''); this.finish(); return; }
    }
    if (!this.fps) { this.camera.position.copy(this.camPos); this.camera.lookAt(this.aim); return; }
    if (c.t < T + 0.6) { const g = this.toward(v.x, 0.95, v.z); this.look(g[0], g[1], 5, dt); } else { if (hit(T + 0.7)) this.vyaw = -H; this.look(-H + Math.sin(c.t * 0.5) * 0.25, 0.05, 6, dt); }
  }
  protected override finish() {
    this.cut = null; this.over = true; for (const m of this.men) m.rig.group.visible = true; this.score += 1500; this.best = Math.max(this.best, this.score); sfx.gong(); this.did.add('vet'); this.mi = this.next(); this.save();
    sheet({ title: 'Tạm biệt hẻm', lead: 'Vện theo xe cá về làng chài miền Trung.', rows: this.summary(), buttons: [['Xuống biển tìm Vện', () => goTo('langchai')], ['Quậy tiếp trong hẻm', () => {
      sheet(null); this.over = false; el.hud.hidden = false; this.lorry.visible = false; Object.assign(this.dog, { x: 0, z: 28.6, y: 0, v: 0, yaw: Math.PI }); this.trail = []; const m = this.enter(); this.camYaw = this.mdir = this.dog.yaw; this.setView(this.fps); clearFloats(); banner(m.title, 'Cắm cờ hết khu Bàn Cờ');
    }], ['Chơi lại từ đầu', () => this.reset()]] });
  }

  override mapArt(): MapArt {
    return { area: { x0: -56, z0: -56, w: 190, h: 140 }, places: [['Phố tháp', 88, 40], ['Tượng chó vàng', 92, 66], ['Quán bà Sáu', COM.x + 2, COM.z], ['Chợ Bàn Cờ', MARKET.x, MARKET.z], ['Hẻm 51', 0, 18], ['Hẻm 47', 24, 18], ['Cô Hai', 7, 28.8], ['Chung cư', -46, 52], ['Chợ Bến Thành', 0, 65], ['Nhà thờ Đức Bà', -29, 71], ['Bưu điện', 31, 71]], paint: (box, dot) => {
      box(-46, -46, 46, 27, '#f3e6cb'); box(-56, 26.5, 56, 31, '#e8c9a0'); box(-56, 41, 56, 64, '#f0dcb4'); box(-56, ROAD.z0, 56, ROAD.z1, '#70757b'); for (let x = -54; x < 54; x += 4) box(x, 35.8, x + 2, 36.2, '#f2e9c8');
      blocks.forEach(([a, b, c, d], i) => box(a, b, c, d, ['#c97b5c', '#d99a5f', '#b98a78', '#cfa05a'][i % 4])); box(-56, 46, -46, 74, '#b98a78'); box(46, 46, 56, 74, '#b98a78'); box(-56, 62, 56, 74, '#a9a08e'); box(-16, 62, 16, 71, '#e8b84e'); box(-36.5, 62, -23.5, 74, '#b4573c'); box(18.8, 62, 44, 72, '#efc14f'); for (const s of SPOTS) dot(s.x, s.z, 1.3, '#f2c23c'); box(2.3, -34.2, 22.2, -15.8, '#ffd98a'); box(-22.2, -3.4, -2.3, 6.2, '#ffe9b8');
      box(46, 26.5, 127, 31, '#e8c9a0'); box(46, ROAD.z0, 127, ROAD.z1, '#70757b'); for (let x = 46; x < 126; x += 4) box(x, 35.8, x + 2, 36.2, '#f2e9c8'); box(54, 41, 127, 77, '#f0dcb4'); box(46, -20, 127, 26.5, '#8fa9bb'); box(60, 76, 127, 92, '#a9bccb'); box(82, 48, 102, 68, '#e7d9bd'); box(87.5, 53.5, 96.5, 62.5, '#7fc8de'); for (const h of hides) box(h.x0, h.z0, h.x1, h.z1, '#2f6fae'); for (const x of [-40, -26, -12, 18, 38]) dot(x, 29.8, 1.4, '#4f8a35');
    } };
  }
}
