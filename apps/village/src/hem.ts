import * as THREE from 'three';
import { sfx } from './audio';
import { clearFloats, el, banner, pop, say, sheet, talk } from './ui';
import { Dog, Game, Man, V, dist, ease, goTo, rand, shape, wrap, type Food, type ManDef, type Mission } from './game';
import { COM, MARKET, RIVAL, ROAD, blocks, buildHem, hides, lorry } from './hemworld';
import { input } from './input';
import { HEM_L, L, MIGOI, RANKS, VEN, pick } from './lines';
import type { MapArt } from './minimap';
import { boxes, cutaway, marks, motorbike, type Box, type Mark } from './world';

const H = Math.PI / 2;
/** Who is who in `men`. */
const SAU = 0, TAM = 1, HAI = 2, NAM = 3, LUOI = 8, BAY = 9;
type Extra = { hi: number; hide: number; dish: number; cross: number; bat: number };

/**
 * Map 2, Hẻm Sài Gòn. Same dog, same buttons; what is new is the city: crawling under parked cars, traffic that flows
 * around a dog who walks steadily, a dogcatcher with a net, three food stalls with three tempers, and a boss who rams things.
 * The base constructor calls place(), cast(), traffic() and jobs(), so fields here are `declare`d and filled in there.
 */
export class Hem extends Game {
  declare night: THREE.Mesh; declare lorry: THREE.Mesh;
  /** The parked thing Mực is under now, for how long, and which ones he has done in this mission. */
  declare under: Box | null; declare underT: number; declare tried: Set<Box>;
  declare lanes: { z: number; dir: 1 | -1; v: number }[];
  declare kerb: 'n' | 's'; declare clean: boolean; declare bumpT: number; declare honkT: number;
  declare lostT: number; declare nabbed: boolean; declare huntAt: number;
  get x() { return this.n as typeof this.n & Extra; }
  get x0() { return this.b0 as typeof this.n & Extra; }
  protected override get key() { return 'doggy.saigon.v1'; }

  protected override place() { const { mats, night } = buildHem(this.scene); this.night = night; return mats; }
  protected override cast(mat: THREE.Material) {
    Object.assign(L, HEM_L); Object.assign(VEN, MIGOI); RANKS.splice(0, 9, [0, 'Chó mới lên'], [18, 'Chó quen mặt'], [38, 'Chó đầu hẻm'], [60, 'Chó gộc'], [82, 'Đại ca hẻm']);
    Object.assign(this.n, { hi: 0, hide: 0, dish: 0, cross: 0, bat: 0 } satisfies Extra);
    this.under = null; this.underT = 0; this.tried = new Set(); this.kerb = 'n'; this.clean = true; this.bumpT = this.honkT = this.lostT = 0; this.nabbed = false; this.huntAt = 40;
    this.hello = 'Quá giang xe dưa, tới Sài Gòn rồi'; this.tough = 'Da nó dày quá! Né đã.'; this.gate = { x: -11.4, z: 4, label: 'Ngay quán cơm!', who: SAU, cry: 'Trời ơi, chỗ người ta ăn uống!' };
    this.vangWay = [{ x: 23.5, z: 18 }, { x: 23.5, z: 2 }, { x: 23.5, z: -14 }, { x: 23.5, z: -28 }];
    this.dog = new Dog('Mực', { fur: '#38333c', belly: '#efe0c4', accent: '#c98a4b', collar: '#d5402b' }, mat, 0, 28.6, 0.5);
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
    ];
    this.men = men.map((d) => new Man(d, mat)); for (const m of this.men) this.scene.add(m.rig.group);
    const F = (kind: string, x: number, z: number, val: number, y = 0, by?: number) => this.foods.push({ kind, x, z, y, val, back: 0, steal: by !== undefined, by });
    for (const [x, z] of [[-9, 8.4], [-24, 20], [22.9, 13], [-32, -14.4], [0.6, -28], [14, -36.4], [-14, -35.6], [21, 28], [-38, 7.4], [-18, 43.4]]) F('bone', x, z, 16);
    for (const [x, z] of [[-23.6, -22], [36, -13.6], [1, 2.5]]) F('banhmi', x, z, 20);
    for (const [x, z] of [[8.3, -33.2], [9.7, -33.2]]) F('ga', x, z, 28, 0.62, BAY);
    F('ga', -14.9, 3.6, 28, 0.8, SAU);
    this.lorry = new THREE.Mesh(shape((b) => { lorry(b, '#2f7fb0', ''); for (let i = 0; i < 3; i++) b.box(-0.45 + i * 0.45, 0.88, 0.6, 0.42, 0.34, 0.7, '#e9f1ee').box(-0.45 + i * 0.45, 1.2, 0.6, 0.36, 0.05, 0.62, '#9fb8c4'); }), this.mats.plain); this.lorry.visible = false; this.scene.add(this.lorry);
  }
  /** Drive on the right: westbound on the near side, eastbound on the far side. */
  protected override traffic() {
    const geo = ([['#2f6fae', '#e8b23a', '#d5402b'], ['#c8321f', '#4d6b3a', '#f1ece0'], ['#e9e4d8', '#2f7d4f', '#2f7d4f'], ['#1d1d22', '#e0487f', '#f2b92c']] as const).map(([c, shirt, hat]) => shape((b) => motorbike(b, c, { shirt, hat }))); this.lanes = [];
    for (let i = 0; i < 10; i++) {
      const west = i % 2 === 0, m = new THREE.Mesh(geo[i % 4], this.mats.plain); m.scale.setScalar(1.12); this.scene.add(m);
      this.lanes.push({ dir: west ? -1 : 1, z: west ? (i % 4 ? 35.1 : 33.9) : i % 4 === 1 ? 37.2 : 39, v: 6 + (i % 3) * 0.8 });
      this.bikes.push({ mesh: m, s: -60 + ((i * 47) % 120), v: 6, wait: 0, off: 0, offT: 0, delay: 0, asleep: false, honked: -9, x: 0, z: 99, yaw: 0 });
    }
  }
  protected override jobs(): Mission[] {
    const near = this.nearest.bind(this), x = () => this.x, x0 = () => this.x0, stalls = [SAU, TAM, HAI], foe = () => (this.foe ? (this.foe.st === 'daze' ? 'Nó choáng rồi, cắn!' : this.foe.st === 'wind' ? 'Né ngay!' : '') : ''), theirs = () => marks.filter((m) => this.vangReach(m));
    return [
      { id: 'den', sky: 0, title: 'Lạ nước lạ cái', text: () => 'Đầu hẻm có con chó vàng sọc đang ngó mình. Lại hỏi thăm tin của Vện.', prog: () => '', done: () => x().hi > 0, at: () => this.ven },
      { id: 'gam', sky: 0, title: 'Chui gầm xe', text: () => 'Cứ đi thẳng vào gầm xe đậu, Mực tự nằm rạp xuống. Chui qua ba xe khác nhau.', prog: () => `${Math.min(3, this.tried.size)}/3 xe`, done: () => this.tried.size >= 3, at: near(() => hides.filter((h) => !this.tried.has(h)).map((h) => ({ x: (h.x0 + h.x1) / 2, z: (h.z0 + h.z1) / 2 }))), start: () => this.tried.clear() },
      { id: 'quan', sky: 0, title: 'Ăn ké ba quán', text: () => { const m = stalls.filter((i) => !(x().dish & (1 << i))).sort((a, b) => dist(this.men[a], this.dog) - dist(this.men[b], this.dog))[0]; return m === TAM ? 'Chú Tám hủ tiếu không cho người lạ. Liếm làm quen trước, rồi mới Xin.' : m === HAI ? 'Cô Hai bánh mì đang ế. Đứng cạnh xe, sủa đúng nhịp ba tiếng để rao giùm cô.' : 'Bà Sáu cơm tấm thương chó ngoan. Lại gần rồi bấm Xin.'; }, prog: () => `${stalls.filter((i) => x().dish & (1 << i)).length}/3 quán`, done: () => (x().dish & 7) === 7, at: near(() => stalls.filter((i) => !(x().dish & (1 << i))).map((i) => this.men[i])), start: () => { for (const i of [SAU, HAI]) this.men[i].gives = Math.max(1, this.men[i].gives); } },
      { id: 'qua', note: 'Buổi trưa', sky: 1, title: 'Qua đường kiểu Sài Gòn', text: () => 'Đi đều chân, xe tự né. Đừng bấm Phi giữa đường. Qua bên kia rồi quay về.', prog: () => `${Math.min(2, x().cross - x0().cross)}/2 lượt`, done: () => x().cross - x0().cross >= 2, at: () => ({ x: 0, z: this.kerb === 'n' ? 43 : 28.6 }) },
      { id: 'bat', sky: 1, title: 'Né chú Lưới', text: () => 'Chú Lưới đi bắt chó thả rông. Để chú thấy, rồi chạy: chui gầm xe nằm im một chút là chú mất dấu.', prog: () => (this.men[LUOI].chase > 0 ? (this.safe() ? 'Nằm im...' : 'Chui gầm xe!') : `${Math.min(3, x().bat - x0().bat)}/3 lần thoát`), done: () => x().bat - x0().bat >= 3, at: () => (this.men[LUOI].chase > 0 ? near(() => hides.map((h) => ({ x: (h.x0 + h.x1) / 2, z: (h.z0 + h.z1) / 2 })))() : this.men[LUOI]) },
      { id: 'cot', note: 'Buổi chiều', sky: 2, title: 'Giành cột hẻm 47', text: () => 'Hẻm bên là đất của thằng Ki. Tè lên bốn cột điện bên đó. Nó tới tè đè thì sủa hai nhịp đuổi đi.', prog: () => `${Math.min(4, theirs().filter((m) => m.mine).length)}/4 cột`, done: () => theirs().filter((m) => m.mine).length >= 4, at: near(() => theirs().filter((m) => !m.mine)) },
      { id: 'ki', sky: 2, title: 'Phân xử với Ki', text: () => 'Ki đòi lại cột. Lại gần rồi bấm Cắn. Nó gừ là sắp lao: né ra, đợi nó hụt rồi cắn tiếp.', prog: foe, done: () => this.n.win > this.b0.win, at: () => this.vang, start: () => { this.vangPal = this.vangRun = 0; } },
      { id: 'trum', note: 'Trời tối', sky: 3, title: 'Đại ca chợ đêm', text: () => 'Sẹo to xác, cắn thẳng không ăn thua. Chui gầm xe tải trong chợ cho nó húc đầu vào xe, rồi ra mà Cắn.', prog: () => (this.foe ? foe() : 'Vào chợ Bàn Cờ'), done: () => this.n.goose > this.b0.goose, at: () => this.goose },
      { id: 'vet', sky: 3, title: 'Hỏi tin của Vện', text: () => 'Sẹo chịu thua rồi. Lại gần rồi bấm nút vàng để hỏi chuyện.', prog: () => '', done: () => false, at: () => this.goose },
      { id: 'tudo', sky: 0, title: 'Tự do quậy', text: () => 'Cắm cờ hết khu Bàn Cờ để thành đại ca hẻm.', prog: () => `${marks.filter((m) => m.mine).length}/${marks.length} chỗ`, done: () => false, at: near(() => marks.filter((m) => !m.mine)) },
    ];
  }
  protected override enter() {
    const m = super.enter(), c = this.men[LUOI], out = m.id === 'bat' || m.id === 'tudo'; this.kerb = this.dog.z > ROAD.z1 ? 's' : 'n'; this.clean = true; this.huntAt = this.time + 40;
    if (!out) { c.hidden = true; c.x = c.z = 500; c.chase = 0; } // he only works some of the day
    const w = ({ quan: [-8.4, 6.9], qua: [-2.4, 29], bat: [1.2, 9], cot: [21, 7.2], ki: [21, 7.2], trum: [1.4, -14.8], vet: [1.4, -14.8] } as Record<string, number[]>)[m.id]; if (w && dist(this.ven, this.dog) > 9) { this.ven.x = w[0]; this.ven.z = w[1]; }
    return m;
  }
  /** He poses for the title, then turns to face the alley. */
  override start() { this.dog.yaw = Math.PI; super.start(); }
  override setSky(i: number, now = false) { super.setSky(i, now); this.night.visible = i === 3; }
  protected override vangReach(m: Mark) { return Math.abs(m.x - RIVAL.x) < 2 && m.z > RIVAL.z0 && m.z < RIVAL.z1; }
  protected override stepBong() { /* no Bông here */ }

  // ------------------------------------------------------------------ crawling
  protected override safe() { return !!this.under && this.underT > 0.2; }
  protected override stepDog(dt: number) {
    const d = this.dog, p = input.press, was = this.under; d.crawl = !this.air && d.y < 0.3;
    this.under = d.crawl ? boxes.find((b) => b.low && d.x > b.x0 - 0.3 && d.x < b.x1 + 0.3 && d.z > b.z0 - 0.3 && d.z < b.z1 + 0.3) ?? null : null; this.underT = this.under && this.under === was ? this.underT + dt : 0;
    if (this.under) {
      if (p.pee || p.poop || p.lick) { p.pee = p.poop = p.lick = false; pop('Chật quá!', d.pos(), 'bad'); }
      p.jump = p.dash = this.dash = false; d.v = Math.max(-2, Math.min(4, d.v));
      if (this.underT > 0.35 && hides.includes(this.under as (typeof hides)[number]) && !this.tried.has(this.under)) { this.tried.add(this.under); this.x.hide++; this.add(25, 'Lọt gầm!', d.pos()); sfx.whoosh(); }
    }
    super.stepDog(dt); if (this.under && !this.act) d.pose.mode = 'crawl';
    // Crossing the street counts from kerb to kerb
    this.bumpT -= dt; const k = d.z < ROAD.z0 - 0.2 ? 'n' : d.z > ROAD.z1 + 0.2 ? 's' : null;
    if (k && k !== this.kerb) { this.kerb = k; if (this.clean) { this.x.cross++; this.add(80, 'Qua đường êm ru!', d.pos(), 'big'); this.gainOai(2); } else pop('Bị quẹt rồi, không tính!', d.pos(), 'bad'); } if (k) this.clean = true;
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
    b.v += (want - b.v) * ease(want < b.v ? 10 : 1.8, dt); b.s += b.v * l.dir * dt; b.off += (b.offT - b.off) * ease(0.6 + b.v * 0.5, dt); if (b.s * l.dir > 66) { b.s = -66 * l.dir; b.off = b.offT = 0; }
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
  protected escaped(m: Man) { this.x.bat++; m.back = false; m.wait = 3.5; this.gainOai(3); }
  protected override hurt(m: Man | undefined, n: number) {
    super.hurt(m, n); if (m && m === this.men[LUOI]) { this.nabbed = true; this.later(1.2, () => say(m, pick(['Ốm nhách, thôi thả.', 'Có vòng cổ hả? Lần này tha.', 'Nhìn cái mặt, ai nỡ bắt.']), 2.6)); }
  }
  /** The three stalls. */
  protected dish(i: number, label: string) { if (this.x.dish & (1 << i)) return; this.x.dish |= 1 << i; this.add(120, label, this.dog.pos().add(V(0, 0.4, 0)), 'big'); this.gainOai(4); this.ammo = Math.min(3, this.ammo + 1); this.save(); }
  protected override bark() {
    const c0 = this.barkAt; super.bark(); const m = this.men[HAI];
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
      const a = Math.atan2(v.x - d.x, v.z - d.z); d.turn(a, dt, 5); v.turn(a + Math.PI, dt, 5); this.unmix(d, dt * 4); d.v = 0; d.pose.mode = 'idle'; v.pose.mode = 'sit'; const mx = (d.x + v.x) / 2, mz = (d.z + v.z) / 2;
      if (!this.fps) { this.camPos.lerp(V(mx + Math.cos(a) * 3.8, 1.5, mz - Math.sin(a) * 3.8), ease(4, dt)); this.aim.lerp(V(mx, 0.7, mz), ease(6, dt)); }
    } else {
      const s = c.t - T - 0.6, l = this.lorry, x = -16 + s * 5.2; if (hit(T + 0.6)) { el.fade.style.opacity = '0'; l.visible = true; sfx.honk(0.7); this.camPos.set(x - 6, 2, 41.6); }
      l.position.set(x, Math.abs(Math.sin(s * 15)) * 0.015, 37.4); l.rotation.y = H; d.x = x - 1.6; d.z = 37.4; d.y = 0.88; d.yaw = -H; d.pose.mode = s > 4.4 && s < 7 ? 'howl' : 'sit';
      if (hit(T + 5)) sfx.howl(); if (hit(T + 1.6)) say(d, 'Cảm ơn nhé, Sài Gòn!', 2.6); if (hit(T + 5.6)) talk('Mực', 'Chờ tao, Vện. Lần này tao đi xe cá.');
      if (!this.fps) { this.camPos.lerp(V(x - 6.4, 2.1, 40.6), ease(3, dt)); this.aim.lerp(V(x - 0.8, 1.35, 37.4), ease(9, dt)); }
      if (hit(T + 9.4)) { talk('', ''); this.finish(); return; }
    }
    if (!this.fps) { this.camera.position.copy(this.camPos); this.camera.lookAt(this.aim); return; }
    if (c.t < T + 0.6) { const g = this.toward(v.x, 0.95, v.z); this.look(g[0], g[1], 5, dt); } else { if (hit(T + 0.7)) this.vyaw = -H; this.look(-H + Math.sin(c.t * 0.5) * 0.25, 0.05, 6, dt); }
  }
  protected override finish() {
    this.cut = null; this.over = true; for (const m of this.men) m.rig.group.visible = true; this.score += 1000; this.best = Math.max(this.best, this.score); sfx.gong(); this.did.add('vet'); this.mi = this.next(); this.save();
    sheet({ title: 'Tạm biệt hẻm', lead: 'Vện theo xe cá về làng chài miền Trung. Hẹn gặp ở map 3.', rows: this.summary(), buttons: [['Quậy tiếp trong hẻm', () => {
      sheet(null); this.over = false; el.hud.hidden = false; this.lorry.visible = false; Object.assign(this.dog, { x: 0, z: 28.6, y: 0, v: 0, yaw: Math.PI }); this.trail = []; const m = this.enter(); this.camYaw = this.mdir = this.dog.yaw; this.setView(this.fps); clearFloats(); banner(m.title, 'Cắm cờ hết khu Bàn Cờ');
    }], ['Về Xóm quê', () => goTo('xomque')], ['Chơi lại từ đầu', () => this.reset()]] });
  }

  override mapArt(): MapArt {
    return { places: [['Quán bà Sáu', COM.x + 2, COM.z], ['Chợ Bàn Cờ', MARKET.x, MARKET.z], ['Hẻm 51', 0, 18], ['Hẻm 47', 24, 18], ['Cô Hai', 7, 28.8], ['Chung cư cũ', -16, 45], ['Xe ôm', -12, 28.8]], paint: (box, dot) => {
      box(-46, -46, 46, 27, '#f3e6cb'); box(-56, 26.5, 56, 31, '#e8c9a0'); box(-56, 41, 56, 46, '#e8c9a0'); box(-56, ROAD.z0, 56, ROAD.z1, '#70757b'); for (let x = -54; x < 54; x += 4) box(x, 35.8, x + 2, 36.2, '#f2e9c8');
      blocks.forEach(([a, b, c, d], i) => box(a, b, c, d, ['#c97b5c', '#d99a5f', '#b98a78', '#cfa05a'][i % 4])); box(-56, 46, 56, 62, '#b98a78'); box(2.3, -34.2, 22.2, -15.8, '#ffd98a'); box(-22.2, -3.4, -2.3, 6.2, '#ffe9b8');
      for (const h of hides) box(h.x0, h.z0, h.x1, h.z1, '#2f6fae'); for (const x of [-40, -26, -12, 18, 38]) dot(x, 29.8, 1.4, '#4f8a35');
    } };
  }
}
