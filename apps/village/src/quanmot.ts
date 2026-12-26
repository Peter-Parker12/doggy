import * as THREE from 'three';
import { sfx } from './audio';
import { V, Dog, Game, Man, dist, ease, rand, shape, type ManDef, type Mission, type P2 } from './game';
import { HEM_L, L, RANKS, VEN, pick } from './lines';
import type { MapArt } from './minimap';
import { ACROSS, DOWN, EDGE, FOUNTAIN, MARKET, PARK, PIER, SIGHTS, blocks, buildQuanMot, pads, type Street } from './quanmotworld';
import { banner, say } from './ui';
import { marks, motorbike, type Mark } from './world';

const H = Math.PI / 2, QUAY = { x: 2, z: 239.5 }, KI = { x: -128, z: 38 };
/** How far town is drawn (the haze is solid just before that), how far people are, and how many of them at once. */
const FAR = 115, NEAR = 42, CAST = 12;
/** Who gets angry about what: index in `men`. */
const UT = 1, WALKERS = 11;
interface Extra { see: number }
/** One line of traffic: along z (v) or along x, at c, driving on the right. */
interface Lane { v: boolean; c: number; dir: 1 | -1; from: number; to: number }

/** Map 7, Quận 1: the wide map for playing together. No story ending: a few jobs, then a whole town to fight over. */
export class QuanMot extends Game {
  declare town: THREE.Mesh[]; declare lamps: THREE.Mesh[]; declare away: THREE.Mesh; declare wall: THREE.MeshLambertMaterial;
  declare lanes: Lane[]; declare on: (Lane | null)[]; declare bumpT: number; declare honkT: number;
  /** Where the sun's shadows are centred: they cover 136 m and follow Mực. */
  declare shade: P2; declare cullT: number;
  get x() { return this.n as typeof this.n & Extra; }
  protected override get key() { return 'doggy.quanmot.v1'; }

  protected override place() { const { mats, ...w } = buildQuanMot(this.scene); Object.assign(this, w); return mats; }
  protected override cast(mat: THREE.Material) {
    Object.assign(L, HEM_L, { vangStart: ['Quận 1 này tao coi hết!', 'Dân quê mà đòi cắm cờ trung tâm hả?', 'Biết tao là ai không?'], gooseStart: ['Bến này của tao, đi chỗ khác!', 'Muốn hóng gió sông thì thắng tao đã!', 'Nhỏ xíu mà gan dữ!'], goose: ['Bến này tao coi.', 'Nhìn gì? Đợi tàu hả?', 'Gió mát, đừng làm phiền.'], gooseLost: ['Thôi thôi, tao thua! Bến này của mày.', 'Đại ca ra hóng gió hả?', 'Ai ăn hiếp đại ca thì nói em.'], rival: ['Trung tâm là của tao.', 'Đè lên nè!', 'Hôi quá, để tao sửa.'] } satisfies Partial<typeof L>);
    Object.assign(VEN, { tham: 'Đi theo mũi tên vàng. Mỏi chân thì ngủ một giấc.', bua: 'Đồ ăn rớt đầy đường, chịu khó ngó.', xe: 'Đi đều chân. Xe tự né mày, đừng né xe!', co: 'Cột đèn nào cũng tè được. Cột có cờ người khác cũng được luôn!', ki: 'Ki nó gừ là sắp lao. Né ra rồi hẵng cắn.', seo: 'Sẹo da dày lắm. Đợi nó lao hụt đã.', tudo: 'Rủ thêm chó vô đây quậy cho vui!' });
    RANKS.splice(0, 9, [0, 'Chó dạo phố'], [18, 'Chó quen mặt'], [38, 'Chó trung tâm'], [60, 'Chó gộc'], [82, 'Đại ca Quận 1']);
    Object.assign(this.n, { see: 0 } satisfies Extra); this.shade = { x: 999, z: 999 }; this.cullT = this.bumpT = this.honkT = 0;
    this.hello = 'Rủ bạn vào chung cho đông'; this.tough = 'Da nó dày quá! Né đã.'; this.gate = { x: -146, z: 28, label: 'Ngay sạp trái cây!', who: UT, cry: 'Trời ơi, sạp của tui!' };
    this.vangWay = [{ x: KI.x, z: KI.z - 5 }, { x: KI.x - 14, z: 30 }, { x: -132, z: 30 }, { x: KI.x, z: 34 }];
    this.dog = new Dog('Mực', { fur: '#38333c', belly: '#efe0c4', accent: '#c98a4b', collar: '#d5402b' }, mat, 0, -13, 0);
    this.ven = new Dog('Mì Gói', { fur: (x, _y, z) => (Math.sin(z * 13 + Math.sin(x * 9) * 2) > 0 ? '#e6b45c' : '#f0cf8a'), belly: '#fff3d6', accent: '#e8c07a', collar: '#e0487f', floppy: true, scale: 0.9, thin: 0.92 }, mat, 3.6, -9, 0);
    this.vang = new Dog('Ki', { fur: (x, y) => (y > 0.02 ? '#8d5a3c' : '#c99a70'), belly: '#e6cba6', accent: '#5a3626', collar: '#2f7d4f', scale: 1.08, thin: 1.1 }, mat, KI.x, KI.z - 5);
    this.lu = new Dog('Bác Mập', { fur: '#c9b79a', belly: '#efe6d4', accent: '#a98f70', collar: '#2f6fae', floppy: true, scale: 1.05, thin: 1.4 }, mat, 3.4, 23, 0.6);
    this.goose = new Dog('Sẹo', { fur: (_x, y) => (y > -0.03 ? '#4b4a52' : '#77737a'), belly: '#a39c98', accent: '#8d6a50', collar: '#c9ced4', scale: 1.36, thin: 1.3 }, mat, QUAY.x, QUAY.z, Math.PI);
    this.bong = new Dog('', { fur: '#fff', belly: '#fff', accent: '#fff', collar: '#fff' }, mat, 500, 500); this.bong.hidden = true; // nobody to court in this map
    this.dogs = [this.dog, this.ven, this.vang, this.lu, this.goose]; for (const d of this.dogs) this.scene.add(d.rig.group); this.lu.pose.mode = 'sleep'; this.ven.pose.mode = 'sit';

    const men: ManDef[] = [
      { name: 'Cô Tám trà đá', look: { shirt: '#b5486a', pants: '#2a2523', hat: 'non', hold: 'fan' }, x: 5.6, z: -5.4, yaw: Math.PI, rest: 'idle', gives: 3, lick: 'Trời, đổ hết trà đá của cô!', lines: ['Trà đá đây, mát lạnh!', 'Khát hông con?', 'Phố đi bộ mà chó chạy không hà.'] },
      { name: 'Dì Út trái cây', look: { shirt: '#3f9a5a', pants: '#2a2523', hat: 'non' }, x: -144, z: 26, yaw: 0, rest: 'idle', gives: 1, angry: true, lick: 'Thôi nha, dì biết mày muốn gì rồi.', lines: ['Xoài cát đây, ngọt lắm!', 'Mua mở hàng giùm dì.', 'Canh chừng con chó giùm cái!'] },
      { name: 'Chú Tư bong bóng', look: { shirt: '#f2b92c', pants: '#39424f', hat: 'cap', cap: '#d5402b', hold: 'tickets' }, x: 2.6, z: 12, rest: 'idle', gives: 1, route: [[2.6, -14], [2.6, 32], [2.6, 12]], lick: 'Nhột! Bay hết bong bóng giờ.', lines: ['Bong bóng đây!', 'Con chó này cột bong bóng chắc bay.'] },
      { name: 'Anh Tí thợ ảnh', look: { shirt: '#2a2a30', pants: '#6b5a48', hat: 'cap', cap: '#d5402b', hold: 'phone' }, x: 45, z: -147.5, yaw: Math.PI, rest: 'idle', lick: 'Ê, coi chừng ống kính!', lines: ['Cười lên nào!', 'Nhích qua xíu, dính con chó.', 'Hai tháp vô đủ khung hình rồi.'] },
      { name: 'Chị Mai bánh tráng', look: { shirt: '#c9785a', pants: '#2a2523', hat: 'non' }, x: 59.4, z: -149, yaw: -H, rest: 'idle', gives: 2, lick: 'Khoan, để chị cuốn xong đã.', lines: ['Bánh tráng trộn đây em!', 'Nhiều xoài hay nhiều khô bò?', 'Ăn cay được hông?'] },
      { name: 'Cô Ba bưu điện', look: { shirt: '#f0c050', pants: '#2d333d', hat: 'bun', hold: 'gift' }, x: 83.4, z: -160, yaw: -H, rest: 'idle', gives: 1, lick: 'Ướt hết con tem của cô!', lines: ['Gửi thư về quê hả con?', 'Dán tem bằng lưỡi chó cũng dính.'] },
      { name: 'Chú bảo vệ nhà hát', look: { shirt: '#5f7fa8', pants: '#26324a', hat: 'cap', cap: '#26324a', belly: 1.25 }, x: 61.6, z: 11, yaw: -H, rest: 'idle', angry: true, gives: 0, lick: 'Đang gác mà... thôi, gãi thêm chút.', lines: ['Không có vé, không vô.', 'Chó hát được thì vô.', 'Đừng tè lên bậc thềm nha!'] },
      { name: 'Ông Bảy xích lô', look: { shirt: '#6d8fb3', pants: '#4b4540', hat: 'non' }, x: -167, z: 33.6, yaw: 0, rest: 'idle', gives: 1, lick: 'Lên xe hông, ông chở?', lines: ['Một vòng Quận 1, rẻ thôi!', 'Hồi đó chỗ này toàn xích lô.'] },
      { name: 'Ông Sáu câu cá', look: { shirt: '#f1ece0', pants: '#39424f', hat: 'cap', cap: '#4f5a3a' }, x: -30, z: 245, yaw: 0, rest: 'sit', gives: 2, lick: 'Suỵt, cá nó nghe.', lines: ['Ngồi từ sáng, được con cá lòng tong.', 'Sông này đi hoài cũng ra biển.', 'Đừng sủa, cá chạy.'] },
      { name: 'Bé Bi', look: { shirt: '#ff8fb0', pants: '#2f6fae', scale: 0.7, hat: 'cap', cap: '#f2b92c' }, x: -2.6, z: 60, rest: 'idle', gives: 1, route: [[-2.6, 54], [-2.6, 74], [2.6, 74], [2.6, 54]], lick: 'Há há, nhột quá!', lines: ['Chó ơi, đua hông?', 'Mẹ ơi, cho con con chó này!'] },
      { name: 'Chị Lan nhảy dây', look: { shirt: '#8a4fc0', pants: '#2d333d', hat: 'bun' }, x: 2.8, z: 132, yaw: Math.PI, rest: 'idle', gives: 1, lick: 'Hết nhịp rồi nè!', lines: ['Một hai ba bốn, đổi chân!', 'Chó cũng tập thể dục hả?'] },
      // From here on: passers-by. They never run out, they turn up again on the next street Mực takes.
      { name: 'Anh giao hàng', look: { shirt: '#2f9a5f', pants: '#2d333d', hat: 'cap', cap: '#2f9a5f', hold: 'gift' }, x: 0, z: -400, rest: 'idle', gives: 1, route: [[0, 0]], lick: 'Đang trễ đơn mà!', lines: ['Alo, em tới dưới nhà rồi.', 'Số 47 là chỗ nào ta?'] },
      { name: 'Khách du lịch', look: { shirt: '#6fb7c9', pants: '#c9b26a', hair: '#e0b25a', skin: '#f0c4a4', hat: 'non', hold: 'phone' }, x: 0, z: -400, rest: 'idle', gives: 2, route: [[0, 0]], lick: 'Ô! Chó Việt Nam thân thiện!', lines: ['Xin chào! Cảm ơn!', 'Chợ Bến Thành đi hướng nào?', 'Qua đường kiểu gì đây...'] },
      { name: 'Chị văn phòng', look: { shirt: '#ffffff', pants: '#26324a', hat: 'bun', hold: 'phone' }, x: 0, z: -400, rest: 'idle', gives: 1, route: [[0, 0]], lick: 'Chết, dính lông áo đi họp!', lines: ['Dạ em đang trên đường.', 'Trưa nay ăn gì ta?'] },
      { name: 'Cậu sinh viên', look: { shirt: '#d5402b', pants: '#4f6f96' }, x: 0, z: -400, rest: 'idle', gives: 1, route: [[0, 0]], lick: 'Mai thi rồi, liếm lấy hên nha!', lines: ['Còn hai chục ngàn tới cuối tháng.', 'Trà sữa hay cơm đây?'] },
      { name: 'Bà Tư vé số', look: { shirt: '#7a6bb0', pants: '#22201f', hat: 'non', hold: 'tickets' }, x: 0, z: -400, rest: 'idle', gives: 2, route: [[0, 0]], lick: 'Hên nha, chó liếm là hên!', lines: ['Chiều xổ, chiều xổ đây!', 'Số đuôi chó nè: mười một!'] },
      { name: 'Chú xe ôm', look: { shirt: '#2f7d4f', pants: '#2d333d', hat: 'cap', cap: '#2f7d4f' }, x: 0, z: -400, rest: 'idle', gives: 1, route: [[0, 0]], lick: 'Khách đâu hông thấy, thấy chó.', lines: ['Đi đâu hông em?', 'Nắng muốn xỉu.'] },
      { name: 'Cô bán hoa', look: { shirt: '#e0487f', pants: '#3b2b52', hat: 'non', hold: 'tray' }, x: 0, z: -400, rest: 'idle', gives: 1, route: [[0, 0]], lick: 'Đừng ăn hoa của cô nha!', lines: ['Hoa tươi đây!', 'Mua bông tặng ai hông?'] },
      { name: 'Ông đi bộ', look: { shirt: '#f1ece0', pants: '#8d9296', hair: '#e9e6e0' }, x: 0, z: -400, rest: 'idle', gives: 1, route: [[0, 0]], lick: 'Ông cũng dắt mày đi bộ luôn.', lines: ['Mười ngàn bước mỗi ngày.', 'Hít sâu, thở đều.'] },
    ];
    this.men = men.map((d) => new Man(d, mat)); for (const m of this.men) this.scene.add(m.rig.group);
    const F = (kind: string, x: number, z: number, val: number, y = 0, by?: number) => this.foods.push({ kind, x, z, y, val, back: 0, steal: by !== undefined, by });
    for (const [x, z] of [[3.2, 20], [-3, 78], [58, -12], [44, -140], [-62, -172], [-120, 100], [-60, 50], [82, 60], [-172, 34], [-40, 240]]) F('bone', x, z, 16);
    for (const [x, z] of [[-3.4, 2], [2.4, 98], [62, -139], [-100, -76], [-80, 232], [108, 160]]) F('banhmi', x, z, 20);
    for (const [x, z] of [[2, 126], [-28, 108], [30, 41]]) F('ga', x, z, 28);
    F('ran', -146.2, 25.8, 22, 0.48, UT); F('ran', -144.9, 25.8, 22, 0.48, UT); F('ran', -20, 238, 18);
    for (let i = 0; i < 6; i++) { const x = MARKET.x - 12 + i * 4.4, z = 26 + (i % 2) * 2; this.hens.push({ x, z, yaw: i, v: 0, t: 1, y: 0, vy: 0, home: { x, z } }); }
  }
  /** Everybody drives on the right. Bikes, like passers-by, come round again wherever Mực is. */
  protected override traffic() {
    this.lanes = []; const add = (s: Street, v: boolean) => { for (const dir of [1, -1] as const) this.lanes.push({ v, c: s.c + (v ? -dir : dir) * (s.h > 10 ? 11.6 : s.h * 0.48), dir, from: s.from, to: s.to }); }; DOWN.forEach((s) => add(s, true)); ACROSS.forEach((s) => add(s, false));
    const geo = ([['#2f6fae', '#e8b23a', '#d5402b'], ['#c8321f', '#4d6b3a', '#f1ece0'], ['#e9e4d8', '#2f7d4f', '#2f7d4f'], ['#1d1d22', '#e0487f', '#f2b92c']] as const).map(([c, shirt, hat]) => shape((b) => motorbike(b, c, { shirt, hat }))); this.on = [];
    for (let i = 0; i < 14; i++) { const m = new THREE.Mesh(geo[i % 4], this.mats.plain); m.scale.setScalar(1.12); m.visible = false; this.scene.add(m); this.on.push(null); this.bikes.push({ mesh: m, s: 0, v: 6, wait: 0, off: 0, offT: 0, delay: 0, asleep: false, honked: -9, x: 0, z: 999, yaw: 0 }); }
  }
  protected override jobs(): Mission[] {
    const near = this.nearest.bind(this), x = () => this.x, foe = () => (this.foe ? (this.foe.st === 'daze' ? 'Nó choáng rồi, cắn!' : this.foe.st === 'wind' ? 'Né ngay!' : '') : ''), left = () => SIGHTS.filter((_, i) => !(x().see & (1 << i)));
    return [
      { id: 'tham', sky: 0, title: 'Dạo một vòng Quận 1', text: () => 'Chạy tới đủ sáu vòng tròn vàng. Bấm Phi cho lẹ, bấm bản đồ để coi đường.', prog: () => `${SIGHTS.length - left().length}/${SIGHTS.length} chỗ`, done: () => !left().length, at: near(left) },
      { id: 'bua', note: 'Buổi trưa', sky: 1, title: 'Ăn vặt vỉa hè', text: () => 'Kiếm bốn món rơi vãi ngoài đường, hoặc đứng cạnh người ta rồi bấm Xin.', prog: () => `${Math.min(4, this.n.eat - this.b0.eat)}/4 món`, done: () => this.n.eat - this.b0.eat >= 4, at: near(() => this.foods.filter((f) => f.back <= 0 && !f.steal)) },
      { id: 'xe', sky: 1, title: 'Qua đường kiểu Sài Gòn', text: () => 'Đi thong thả giữa đường cho xe tự né. Đừng bấm Phi, đụng xe là đau.', prog: () => `${Math.min(6, this.n.dodge - this.b0.dodge)}/6 xe né`, done: () => this.n.dodge - this.b0.dodge >= 6 },
      { id: 'co', note: 'Buổi chiều', sky: 2, title: 'Cắm cờ trung tâm', text: () => 'Tè lên tám chỗ. Cột đã có cờ của bạn khác thì tè đè lên là thành của mình.', prog: () => `${Math.min(8, marks.filter((m) => m.mine).length)}/8 chỗ`, done: () => marks.filter((m) => m.mine).length >= 8, at: near(() => marks.filter((m) => !m.mine)) },
      { id: 'ki', sky: 2, title: 'Phân xử với Ki', text: () => 'Ki canh trước chợ Bến Thành. Lại gần rồi bấm Cắn. Nó gừ là sắp lao: né ra, đợi nó hụt rồi cắn tiếp.', prog: foe, done: () => this.n.win > this.b0.win, at: () => this.vang, start: () => { this.vangPal = this.vangRun = 0; } },
      { id: 'seo', note: 'Trời tối', sky: 3, title: 'Trùm bến Bạch Đằng', text: () => 'Sẹo giữ bến sông, cắn thẳng không ăn thua. Nó lao hụt hoặc đâm đầu vào đâu là choáng: lúc đó hẵng Cắn.', prog: () => (this.foe ? foe() : 'Ra bờ sông'), done: () => this.n.goose > this.b0.goose, at: () => this.goose },
      { id: 'tudo', sky: 0, title: 'Tự do quậy', text: () => 'Cả Quận 1 là của ai cắm nhiều cờ nhất. Bạn bè hiện trên viền bản đồ.', prog: () => `${marks.filter((m) => m.mine).length}/${marks.length} chỗ`, done: () => false, at: near(() => marks.filter((m) => !m.mine)) },
    ];
  }
  protected override enter() {
    const m = super.enter(), w = ({ ki: [-120, 32], seo: [-8, 236] } as Record<string, number[]>)[m.id] ?? [3.6, -9]; if (dist(this.ven, this.dog) > 9) { this.ven.x = w[0]; this.ven.z = w[1]; } return m;
  }
  /** Everybody starts at the head of Nguyễn Huệ, so friends meet at once; not all on the same tile. */
  override start() { this.dog.x = rand(-3, 2.4); this.dog.z = rand(-17, -12); super.start(); }
  /** Mực poses in front of the town hall. */
  protected override titleCam() {
    const d = this.dog, port = this.camera.aspect < 1, a = Math.sin(this.time * 0.18), x = port ? 0.3 : 1.1; d.pose.mode = 'sit'; d.pose.look = a * 0.28;
    this.camPos.set(d.x + x + a * 0.35, 0.72, d.z + (port ? 3.5 : 3.1)); this.aim.set(d.x - (port ? 0.1 : -0.9), port ? 0 : 1.1, d.z - 1); this.camera.position.copy(this.camPos); this.camera.lookAt(this.aim);
  }
  protected override stepBong() { /* no Bông here */ }
  protected override vangReach(m: Mark) { return m.x < -100 && Math.abs(m.z - 20) < 62; }

  // ------------------------------------------------------------------ a town too big to draw at once
  override setSky(i: number, now = false) { super.setSky(i, now); this.away.visible = i === 3; this.wall.emissiveIntensity = i === 3 ? 0.9 : 0; for (const m of this.lamps) m.userData.on = i === 3; this.shade.x = 999; this.cullT = 0; }
  protected override paintSky() { super.paintSky(); const f = this.scene.fog as THREE.Fog; f.near = 35; f.far = FAR - 3; }
  override step(dt: number) {
    super.step(dt); const c = this.camera.position; this.dome.position.set(c.x, 0, c.z); this.moon.position.set(c.x + 14, 92, c.z + 150);
    if (dist(this.shade, this.dog) > 24) { const d = this.dog, s = this.sun, t = s.target; s.position.x += d.x - t.position.x; s.position.z += d.z - t.position.z; t.position.set(d.x, 0, d.z); t.updateMatrixWorld(); this.shade = { x: d.x, z: d.z }; this.renderer.shadowMap.needsUpdate = true; }
    if ((this.cullT -= dt) < 0) { this.cullT = 0.25; for (const m of this.town) m.visible = this.inSight(m); for (const m of this.lamps) m.visible = m.userData.on && this.inSight(m); }
  }
  private inSight(m: THREE.Mesh) { const s = m.geometry.boundingSphere!, c = this.camera.position; return Math.hypot(s.center.x - c.x, s.center.z - c.z) - s.radius < FAR; }
  /** Only the nearest few are drawn, but every other player and whoever is close enough to talk to: a character costs as much as half a street of houses. */
  protected override thin() {
    const d = this.dog, all = [...this.men.map((m) => ({ g: m.rig.group, e: dist(m, d), id: '' })), ...this.dogs.filter((q) => q !== d).map((q) => ({ g: q.rig.group, e: dist(q, d) - (q.id ? 20 : 0), id: q.id }))].filter((q) => q.g.visible).sort((p, q) => p.e - q.e);
    all.forEach((q, i) => { if ((i >= CAST && !q.id && q.e > 6) || q.e > NEAR) q.g.visible = false; });
  }
  override mapData() { const m = super.mapData(); return { ...m, bikes: this.bikes.filter((b) => b.mesh.visible) }; }

  // ------------------------------------------------------------------ passers-by
  /** A new walk around some block, starting out of sight but not far. */
  private stroll(m: Man) {
    const d = this.dog, o = 1.15; for (let n = 0; n < 9; n++) { const r = pick(blocks), P = [[r[0] - o, r[1] - o], [r[2] + o, r[1] - o], [r[2] + o, r[3] + o], [r[0] - o, r[3] + o]], i = Math.floor(rand(0, 4)), k = Math.random(), A = P[i], B = P[(i + 1) % 4], x = A[0] + (B[0] - A[0]) * k, z = A[1] + (B[1] - A[1]) * k, e = Math.hypot(x - d.x, z - d.z);
    if (e < NEAR + 1 || e > 62) continue; const back = Math.random() < 0.5, way = back ? [i, i + 3, i + 2, i + 1] : [i + 1, i + 2, i + 3, i + 4]; Object.assign(m, { x, z, y: 0, home: { x, z }, wp: 0, wait: 0, stuck: 0, back: false, path: [] }); m.d.route = way.map((q) => P[q % 4]); return; }
  }
  protected override stepMan(m: Man, dt: number) { if (m.chase <= 0 && this.men.indexOf(m) >= WALKERS && dist(m, this.dog) > 66) this.stroll(m); super.stepMan(m, dt); }

  // ------------------------------------------------------------------ traffic
  private ride(i: number) {
    const d = this.dog, l = pick(this.lanes), across = l.v ? d.x : d.z, along = l.v ? d.z : d.x; if (Math.abs(across - l.c) > 70) return;
    const s = along - l.dir * rand(60, 85); if (s < l.from || s > l.to || this.on.some((o, j) => o === l && Math.abs(this.bikes[j].s - s) < 6)) return; this.on[i] = l; Object.assign(this.bikes[i], { s, v: rand(5.4, 7.4), off: 0, offT: 0 });
  }
  protected override stepBike(b: (typeof this.bikes)[number], dt: number) {
    const i = this.bikes.indexOf(b), d = this.dog; if (!this.on[i]) this.ride(i); const l = this.on[i]; if (!l) { b.mesh.visible = false; b.x = 0; b.z = 999; return; }
    const D = l.v ? { a: d.z, c: d.x } : { a: d.x, c: d.z }, lane = l.c + b.off, ahead = (D.a - b.s) * l.dir, side = D.c - lane, fast = Math.abs(d.v) > 6.7, on = this.started && Math.abs(D.c - l.c) < 3.4 && d.y < 0.8; let want = 6.4 + (i % 3) * 0.6; this.honkT -= dt / this.bikes.length;
    const vc = (l.v ? Math.sin(this.mdir) : Math.cos(this.mdir)) * d.v, soon = D.c + vc * Math.max(0, Math.min(1.3, ahead / 5)), cuts = Math.min(D.c, soon) - 1.1 < lane && Math.max(D.c, soon) + 1.1 > lane; // will he be in this lane when the bike gets there?
    if (on && !fast && ahead > -0.8 && ahead < 10 && (cuts || Math.abs(side) < 1.7)) {
      if (!b.offT) { const s = vc > 0.3 ? -1 : vc < -0.3 ? 1 : side > 0 ? -1 : 1; b.offT = Math.max(-1.7, Math.min(1.7, D.c + s * 1.8 - l.c)) || 0.01; this.n.dodge++; if (this.honkT < 0) { this.honkT = 1.6; sfx.honk(0.5); say({ pos: () => V(b.x, 2.25, b.z) }, pick([...L.driver, ...L.driverPass]), 1.6); } }
      want = cuts ? (ahead < 4 ? 0 : 2.6) : 3.8;
    } else if (b.offT && (ahead < -1.5 || ahead > 12)) b.offT = 0;
    const fx = l.v ? 0 : l.dir, fz = l.v ? l.dir : 0; // whoever comes first in the list goes first, so nobody waits for ever at a corner
    for (let j = 0; j < this.bikes.length; j++) { const o = this.bikes[j]; if (j === i || !this.on[j]) continue; const q = (o.x - b.x) * fx + (o.z - b.z) * fz, w = Math.abs((o.x - b.x) * fz - (o.z - b.z) * fx); if (q > 0 && q < 4 && w < 1.3 && (this.on[j] === l || j < i)) want = Math.min(want, q < 2.4 ? 0 : 3); }
    b.v += (want - b.v) * ease(want < b.v ? 10 : 1.8, dt); b.s += b.v * l.dir * dt; b.off += (b.offT - b.off) * ease(0.6 + b.v * 0.5, dt);
    b.x = l.v ? l.c + b.off : b.s; b.z = l.v ? b.s : l.c + b.off; b.yaw = Math.atan2(fx, fz) + (l.v ? 1 : -1) * l.dir * Math.max(-0.5, Math.min(0.5, (b.offT - b.off) * 0.25)); b.mesh.visible = true; b.mesh.position.set(b.x, Math.abs(Math.sin(this.time * 17 + i)) * 0.01 - 0.03, b.z); b.mesh.rotation.y = b.yaw;
    if (b.s < l.from - 4 || b.s > l.to + 4 || dist(b, d) > 95) { this.on[i] = null; return; }
    const e = dist(b, d); if (on && !fast && e < 0.95 && e > 1e-3) { d.x = b.x + ((d.x - b.x) / e) * 0.95; d.z = b.z + ((d.z - b.z) / e) * 0.95; } // a slow Mực is nudged around a bike instead of into it
    this.bumpT -= dt / this.bikes.length; if (on && fast && this.bumpT <= 0 && e < 1.05) { this.bumpT = 2; b.v = 1; sfx.slap(); sfx.yelp(); sfx.honk(); this.hurt(undefined, 4); d.v = -5; say({ pos: () => V(b.x, 2.25, b.z) }, pick(['Chạy gì như bay vậy?!', 'Hú hồn! Có sao hông cưng?']), 2.2); }
  }

  // ------------------------------------------------------------------ sights, Ki and Sẹo
  protected override stepDog(dt: number) {
    super.stepDog(dt); const d = this.dog, i = SIGHTS.findIndex((s, k) => !(this.x.see & (1 << k)) && dist(s, d) < 1.7); if (i < 0) return;
    this.x.see |= 1 << i; banner(SIGHTS[i].name, 'Mực đã tới đây', 1600); this.add(80, 'Tới nơi rồi!', d.pos(), 'big'); this.gainOai(2); this.burst(V(SIGHTS[i].x, 0.5, SIGHTS[i].z), '#ffc72e', 16, 2.4, 0.07, 4, 1); this.save();
  }
  protected override thanks(to: Dog) { return to === this.goose ? 'Ê, đang giữ hình tượng nha!' : to === this.lu ? 'Ờ, chỗ đó, gãi thêm chút.' : pick(['Thôi sến quá!', 'Người ta nhìn kìa.', 'Mày ăn gì mà thơm vậy?']); }
  protected override beaten(q: Dog) {
    if (q === this.goose) { this.n.goose++; q.pose.mode = 'sit'; say(q, L.gooseLost[0], 3); return; }
    this.vangRun = 6; this.vangPal = 0; say(q, 'Rồi rồi, trung tâm của mày!', 3); this.later(1.8, () => say(q, 'Mà ngoài bến sông có thằng Sẹo đó nghe.', 3));
  }
  protected override stepGoose(dt: number) {
    const q = this.goose, d = this.dog, e = dist(q, d); if (this.foe?.q === q) return; this.gooseT -= dt;
    if (this.mid === 'seo' && this.jobDone <= 0 && this.foeCd <= 0 && e < 7 && this.started) { this.startFoe(q, this.bossHp); return; }
    if (dist(q, QUAY) > 1) { q.turn(Math.atan2(QUAY.x - q.x, QUAY.z - q.z), dt, 5); q.x += Math.sin(q.yaw) * 2 * dt; q.z += Math.cos(q.yaw) * 2 * dt; this.unmix(q, dt * 6); q.pose.mode = 'move'; q.pose.speed = 2; }
    else { q.pose.mode = this.n.goose ? 'sit' : 'idle'; if (e < 8) q.turn(Math.atan2(d.x - q.x, d.z - q.z), dt, 3); }
    if (e < 6 && this.gooseT < 0 && this.started) { this.gooseT = rand(6, 10); q.pose.bark = 0.3; sfx.bark(0.6, 0.5); say(q, pick(this.n.goose ? L.gooseLost.slice(1) : L.goose)); }
  }

  override mapArt(): MapArt {
    return { area: { x0: -196, z0: -225, w: 320, h: 490 }, places: [['Nhà thờ Đức Bà', 40, -200], ['Bưu điện', 84, -162], ['Công viên', -62, -152], ['Chợ Bến Thành', MARKET.x + 14, 2], ['Nhà hát', 82, 6], ['Uỷ ban', 0, -46], ['Phố đi bộ', 0, 98], ['Bitexco', -26, 139], ['Bến Bạch Đằng', PIER.x, 238]], paint: (box, dot) => {
      box(-196, -225, 124, 247, '#70757b'); box(-196, 247, 124, 265, '#6fb0c4'); for (const [a, b, c, d] of pads) box(a, b, c, d, '#f0dcb4');
      blocks.forEach(([a, b, c, d], i) => box(a, b, c, d, ['#c97b5c', '#d99a5f', '#b98a78', '#cfa05a'][i % 4])); box(EDGE.x0 - 3, EDGE.z0 - 3, EDGE.x1 + 4, EDGE.z0, '#b98a78'); box(EDGE.x0 - 3, EDGE.z0, EDGE.x0, 247, '#b98a78'); box(EDGE.x1, EDGE.z0, EDGE.x1 + 4, 247, '#b98a78');
      box(...PARK, '#8dbb5c'); box(MARKET.x - 16.6, -20.5, MARKET.x + 16.6, 22.8, '#e8b84e'); box(41, -180, 55, -157.4, '#b4573c'); box(87.4, -179, 99, -153, '#efc14f'); box(-18.5, -51, 18.5, -37, '#efd28a'); box(67, -2.8, 89, 14.8, '#d98f7a'); dot(-26, 139, 6, '#6fa3c0'); dot(FOUNTAIN.x, FOUNTAIN.z, 3, '#5aa3b8'); for (const s of SIGHTS) dot(s.x, s.z, 3, '#f2c23c');
    } };
  }
}
