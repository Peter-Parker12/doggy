import * as THREE from 'three';
import { sfx } from './audio';
import { Batch } from './build';
import type { Dog, Man, ManDef, P2 } from './game';
import { input } from './input';
import { runChase } from './runner';
import { banner, pop, say, sheet } from './ui';
import { LIMIT, WATER, blocked, collide, groundY, land, standY } from './world';

/**
 * Two dog catchers per map. They wander, lay at most three poisoned baits at a time, and when Mực eats one he goes weak, they rush him,
 * and a short timing game decides whether he gets away: press Space (or tap) when the moving bar is inside the green zone.
 * Nothing graphic: a miss means a stumble, three misses mean Mực is caught, loses points, and can try again or go home.
 */
export interface Host {
  scene: THREE.Scene; dog: Dog; mat: THREE.Material;
  newMan(d: ManDef): Man;
  /** Mực is in the middle of something we may interrupt (a normal activity, a fight). */
  calm(): void;
  score(): number; addScore(n: number): void;
  /** Point the camera and the run direction. */
  steer(yaw: number): void;
  lift(): number; fps(): boolean; view(fps: boolean): void; pause(on: boolean): void; breath(): void;
  burst(p: THREE.Vector3, color: string, n: number, sp?: number, size?: number, g?: number, life?: number): void;
  home(): void;
  map(): string;
  /** How many pieces of food there are to eat. */
  edible(): number;
}

/** Bar position (0..1) after `ph` sweeps: out and back along a sine. */
export const barAt = (ph: number) => 0.5 - 0.5 * Math.cos(Math.PI * ph);
/** Is the bar inside the zone? */
export const inZone = (u: number, c: number, w: number) => Math.abs(u - c) <= w;
/** Points lost when caught: a fifth, at least 200, never more than there is. */
export const penalty = (score: number) => Math.min(score, Math.max(50, Math.round(score * 0.1)));

const WINS = 5, LIVES = 3, MAX_BAITS = 3, BAIT_LIFE = 900, START_GAP = 7;
/** For every 10 pieces of food Mực can eat on the map there are 3 poisoned baits lying about (never fewer than MAX_BAITS, never more than 40). */
export const baitsFor = (edible: number) => Math.min(40, Math.max(MAX_BAITS, Math.round((edible * 3) / 10)));
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const d2 = (a: P2, b: P2) => Math.hypot(a.x - b.x, a.z - b.z);
const gy = (x: number, z: number) => (land.y ? groundY(x, z) : 0);
const inside = (x: number, z: number, m = 3) => x > LIMIT.x0 + m && x < LIMIT.x1 - m && z > LIMIT.z0 + m && z < LIMIT.z1 - m;
const dry = (x: number, z: number) => !WATER.some((w) => Math.hypot(x - w.x, z - w.z) < w.r + 1.2);
/** Open ground to stand on (walls and water out, gentle slope only). */
const open = (x: number, z: number) => inside(x, z) && dry(x, z) && !blocked(x, z, 0.3) && (!land.y || Math.abs(groundY(x + 1, z) - groundY(x - 1, z)) < 1.1) && !collide({ x, z }, 0.5, 0);

type Phase = 'calm' | 'weak' | 'run' | 'lost' | 'won';
interface Bait { x: number; z: number; t: number; mesh: THREE.Mesh; ring: THREE.Object3D; smoke: number; /** Seconds until a new bait turns up somewhere else. */ rest: number }
interface Cop { m: Man; st: 'hide' | 'roam' | 'lay' | 'chase' | 'flee'; to: P2; wait: number; stuck: number; lay: number; talk: number; since: number }
interface Trace { s: number; x: number; z: number; y: number }

const LINES_LAY = ['Ăn đi cưng, ăn đi...', 'Thịt ngon đây, lại đây nào!', 'Hí hí, bữa tiệc cho chó này.'];
const LINES_SEE = ['Ê! Con chó kia!', 'Ơ, chó nhà ai thế?'];
const LINES_RUSH = ['Dính rồi! Bắt nó!', 'Chạy đằng nào! Úp rọ!'];
const LINES_FLEE = ['Chó gì mà lanh thế...', 'Hôm nay xui thật.'];

export class Catchers {
  men: Man[] = [];
  phase: Phase = 'calm';
  /** Off for the automated play-throughs (a browser driven by a script), or with ?nocatch. */
  private off = (typeof navigator !== 'undefined' && navigator.webdriver) || (typeof location !== 'undefined' && /[?&]nocatch/.test(location.search));
  private cops: Cop[] = [];
  private baits: Bait[] = [];
  /** A mission about them is on: they keep coming back. */
  hunt = false;
  private safe = 0; private weak = 0; private cool = 14; private active = 0; private alert = 0; private star = 0; private told = false;
  // the timing game
  private lives = LIVES; private wins = 0; private gap = START_GAP; private heading = 0; private bias = 1; private jam = 0;
  private beat: 'wait' | 'go' = 'wait'; private bt = 0; private ph = 0; private sp = 0.8; private zc = 0.6; private zw = 0.14; private round = 0;
  /** Phones: wider green zone, slower bar, a little forgiveness for a thumb that is late. */
  private easy = typeof matchMedia !== 'undefined' && matchMedia('(hover: none), (pointer: coarse)').matches;
  private trace: Trace[] = []; private way = 0; private tap = false; private wasFps = false;
  private ui: { root: HTMLElement; hearts: HTMLElement[]; zone: HTMLElement; mark: HTMLElement; say: HTMLElement; sub: HTMLElement; gap: HTMLElement; track: HTMLElement };

  constructor(private h: Host) {
    const bait = new Batch(); bait.ball(0, 0.1, 0, 0.2, 0.09, 0.12, '#e0707a', { det: 1 }); bait.ball(-0.12, 0.13, 0.02, 0.08, 0.06, 0.07, '#c9505c'); bait.bar([0.1, 0.1, -0.02], [0.28, 0.14, 0.02], 0.03, '#fff6de', 5); bait.ball(0.02, 0.19, 0, 0.04, 0.02, 0.04, '#7fd13b', { det: 0 }); bait.ball(0, 0.02, 0, 0.44, 0.015, 0.44, '#79e03a', { det: 0 }); // the green disk under it says what it is
    const geo = bait.single();
    for (let i = 0, n = baitsFor(h.edible()); i < n; i++) {
      const mesh = new THREE.Mesh(geo, h.mat), r = new THREE.Object3D(); mesh.visible = false; h.scene.add(mesh);
      this.baits.push({ x: 0, z: 0, t: -1, mesh, ring: r, smoke: 0, rest: 0.4 + i * 0.35 }); // they turn up one after another at the start
    }
    const looks: ManDef[] = [
      { name: 'Gã bắt chó', look: { shirt: '#4a5a3a', pants: '#2b2d31', hat: 'cap', cap: '#4a5a3a', hold: 'net', skin: '#c99468' }, x: 500, z: 500, rest: 'idle', lick: '' },
      { name: 'Gã bắt chó', look: { shirt: '#7a5a38', pants: '#34363d', hat: 'non', hold: 'net', belly: 1.2, skin: '#d2a070' }, x: 520, z: 500, rest: 'idle', lick: '' },
    ];
    for (const d of looks) { const m = h.newMan(d); m.hidden = true; h.scene.add(m.rig.group); this.men.push(m); this.cops.push({ m, st: 'hide', to: { x: 0, z: 0 }, wait: 0, stuck: 0, lay: 0, talk: 0, since: 0 }); }
    this.ui = this.dom();
  }

  /** Seconds since Mực last ate bait (or since the mission began). */
  get safeSec() { return this.safe; }
  /** Bring them on right away, with baits down soon. */
  summon() { this.safe = 0; this.cool = 0; this.active = Math.max(this.active, 13); }
  /** Where they are, for the goal arrow. */
  where(): P2[] { return this.cops.filter((c) => !c.m.hidden).map((c) => c.m); }
  /** Where the baits lie. */
  lures(): P2[] { return this.baits.filter((b) => b.t >= 0); }
  /** Mực peed at (x, z): any bait within two metres is ruined. */
  spoil(x: number, z: number) {
    let hit = false; for (const b of this.baits) if (b.t >= 0 && d2(b, { x, z }) < 2) { this.free(b); hit = true; this.h.burst(new THREE.Vector3(b.x, 0.3, b.z), '#8fe04a', 10, 1.4, 0.07, 3, 0.8); pop('Phá bả!', new THREE.Vector3(b.x, 1, b.z), 'big'); }
    if (hit) { sfx.coin(6); this.h.addScore(60); }
    return hit;
  }
  /** Mực barked: a catcher within nine metres runs off for a while. */
  scare(d: P2) {
    if (this.phase !== 'calm' || this.off) return false; let hit = false;
    for (const c of this.cops) if (!c.m.hidden && (c.st === 'roam' || c.st === 'lay') && d2(c.m, d) < 9) { c.st = 'flee'; c.since = 0; c.m.go('startle'); c.m.after = 0.9; say(c.m, 'Á! Chó dữ quá!', 2); hit = true; }
    if (hit) { this.cool = Math.max(this.cool, this.hunt ? 4 : 25); sfx.coin(8); this.h.addScore(40); }
    return hit;
  }
  /** The timing game is on: Mực runs by himself. */
  get run() { return this.phase === 'run'; }
  /** Mực is weak and slow (before and a while after the chase). */
  get slow() { return this.weak > 0 && this.phase !== 'run'; }

  // ------------------------------------------------------------------ the timing game's screen
  private dom() {
    const root = document.createElement('div'); root.id = 'chase'; root.hidden = true; root.setAttribute('aria-live', 'polite');
    root.innerHTML = '<div class="hearts"><i>♥</i><i>♥</i><i>♥</i></div><p class="say">CHẠY!</p><p class="gap"></p><div class="track"><u class="zone"></u><u class="mark"></u></div><p class="sub"></p><button class="tap" type="button"><b>NHẢY!</b><span></span></button>';
    document.body.append(root);
    const q = <T extends HTMLElement>(s: string) => root.querySelector(s) as T;
    const tap = q<HTMLButtonElement>('.tap'); tap.addEventListener('pointerdown', (e) => { e.preventDefault(); this.tap = true; tap.classList.add('on'); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) tap.addEventListener(n, () => tap.classList.remove('on'));
    const touch = matchMedia('(hover: none), (pointer: coarse)').matches; q('.tap span').textContent = touch ? 'chạm khi vạch vào vùng xanh' : 'Phím Cách khi vạch vào vùng xanh';
    return { root, hearts: [...root.querySelectorAll<HTMLElement>('.hearts i')], zone: q('.zone'), mark: q('.mark'), say: q('.say'), sub: q('.sub'), gap: q('.gap'), track: q('.track') };
  }
  private paint() {
    const u = this.ui; u.hearts.forEach((e, i) => e.classList.toggle('off', i >= this.lives));
    u.zone.style.left = `${(this.zc - this.zw) * 100}%`; u.zone.style.width = `${this.zw * 200}%`;
    u.mark.style.left = `${barAt(this.ph) * 100}%`; u.mark.style.opacity = this.beat === 'go' ? '1' : '0.25';
    u.gap.textContent = `Né được ${this.wins}/${WINS} · gã gần nhất cách ${Math.max(0, this.gap).toFixed(0)} m`;
  }

  // ------------------------------------------------------------------ every frame, before Mực moves
  /** While the chase is on this plays Mực's controls for him: forward at a gallop, steered round walls. */
  pre(dt: number) {
    if (this.off) return; document.body.classList.toggle('sick', this.weak > 0);
    if (this.phase !== 'run') return;
    const d = this.h.dog; this.h.breath(); input.look = input.lookY = 0;
    // steer: straight on, or the nearest way that is open
    const offs = [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1, 1.6, -1.6, 2.3, -2.3, Math.PI].map((o) => (o === 0 || o === Math.PI ? o : o * this.bias));
    let to = this.heading + Math.PI, off = Math.PI;
    for (const o of offs) { const a = this.heading + o; if ([2.2, 4.4, 7].every((r) => inside(d.x + Math.sin(a) * r, d.z + Math.cos(a) * r, 2.2) && dry(d.x + Math.sin(a) * r, d.z + Math.cos(a) * r) && !blocked(d.x + Math.sin(a) * r, d.z + Math.cos(a) * r, 0.35 + gy(d.x, d.z)))) { to = a; off = o; break; } }
    if (off !== 0) this.bias = Math.sign(off) || this.bias;
    this.heading += wrap(to - this.heading) * Math.min(1, 6 * dt);
    this.jam = d.v > 3 && this.lastMoved < 0.25 * d.v * dt ? this.jam + dt : Math.max(0, this.jam - dt); if (this.jam > 0.35) { this.heading += this.bias * 1.3; this.jam = 0; }
    this.h.steer(this.heading); input.x = 0; input.y = 1; input.mag = 1; input.gallop = true;
    const p = input.press, hit = this.tap || p.jump || p.act; this.tap = false; p.act = p.bark = p.pee = p.poop = p.lick = p.jump = p.bite = false;
    this.runBeat(dt, hit);
    this.follow(dt);
    this.paint();
  }
  private lastMoved = 0; private px = 0; private pz = 0;

  /** Keep the catchers on Mực's own trail, `gap` metres behind. */
  private follow(dt: number) {
    const d = this.h.dog, last = this.trace[this.trace.length - 1], moved = last ? d2(last, d) : 99; this.lastMoved = Math.hypot(d.x - this.px, d.z - this.pz); this.px = d.x; this.pz = d.z; void dt;
    if (moved > 0.2) { this.way += last ? moved : 0; this.trace.push({ s: this.way, x: d.x, z: d.z, y: d.y }); if (this.trace.length > 400) this.trace.splice(0, 100); }
    const here = this.way + (last ? Math.min(moved, 0.2) : 0);
    this.cops.forEach((c, i) => {
      const s = here - Math.max(0.4, this.gap) - i * 1.1; let j = this.trace.length - 1; while (j > 0 && this.trace[j].s > s) j--;
      const a = this.trace[j], b = this.trace[Math.min(this.trace.length - 1, j + 1)] ?? a, k = b.s > a.s ? Math.max(0, Math.min(1, (s - a.s) / (b.s - a.s))) : 0;
      const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz) || 1, side = (i ? 1 : -1) * 0.85;
      c.m.x = a.x + (b.x - a.x) * k + (dz / L) * side; c.m.z = a.z + (b.z - a.z) * k - (dx / L) * side; c.m.y = a.y + (b.y - a.y) * k;
      c.m.yaw = Math.atan2(dx, dz); c.m.go('chase'); c.m.speed = 5.5; c.m.hidden = false;
    });
  }

  private runBeat(dt: number, hit: boolean) {
    this.bt += dt;
    if (this.beat === 'wait') { this.ph = 0; if (this.bt > 0.75) { this.beat = 'go'; this.bt = 0; this.ph = 0; this.zc = rnd(0.38, 0.86); this.zw = this.easy ? Math.max(0.12, 0.2 - this.round * 0.01) : Math.max(0.075, 0.14 - this.round * 0.012); this.sp = this.easy ? 0.55 + this.round * 0.06 : 0.78 + this.round * 0.1; this.ui.say.textContent = 'NHẢY!'; this.ui.root.classList.add('go'); sfx.snap(); } return; }
    this.ph += this.sp * dt;
    if (hit) { if (inZone(barAt(this.ph), this.zc, this.zw + (this.easy ? 0.04 : 0))) this.dodge(); else this.stumble('Lệch rồi!'); } else if (this.ph > (this.easy ? 3.2 : 2.6)) this.stumble('Chậm quá!');
  }
  private next() { this.beat = 'wait'; this.bt = 0; this.round++; this.ui.say.textContent = 'CHẠY!'; this.ui.root.classList.remove('go'); }
  private dodge() {
    const d = this.h.dog; this.wins++; this.gap += 2.3; input.press.jump = true; sfx.whoosh(); sfx.coin(this.wins * 2); pop(['Né được!', 'Lách khéo!', 'Nhanh như chớp!', 'Cắt đuôi!', 'Sắp thoát rồi!'][Math.min(4, this.wins - 1)], d.pos().add(new THREE.Vector3(0, 0.4, 0)));
    this.h.burst(new THREE.Vector3(d.x, d.y + 0.1, d.z), '#d9b98c', 8, 1.6, 0.08, 4, 0.5);
    if (this.wins >= WINS) this.win(); else this.next();
  }
  private stumble(why: string) {
    const d = this.h.dog; this.lives--; this.gap -= 3; sfx.yelp(); pop(`${why}\nẲng!`, d.pos(), 'bad'); this.ui.root.classList.add('hurt'); setTimeout(() => this.ui.root.classList.remove('hurt'), 350);
    if (this.lives <= 0 || this.gap < 0.7) this.lose(); else this.next();
  }

  // ------------------------------------------------------------------ outcomes
  private win() {
    const d = this.h.dog; this.phase = 'won'; this.weak = 7; this.cool = 40; this.shut(); sfx.win(); this.h.addScore(250); banner('Thoát rồi!', 'Hai gã bắt chó bỏ cuộc  +250 điểm'); pop('+250', d.pos(), 'big');
    for (const c of this.cops) { c.st = 'flee'; c.since = 0; c.m.go('walk'); say(c.m, pick(LINES_FLEE), 2.6); }
    this.phase = 'calm'; this.clearBaits(); input.mag = 0; input.gallop = false;
  }
  private lose() {
    this.phase = 'lost'; this.shut(); this.h.pause(true); sfx.slap();
    for (const c of this.cops) { c.m.go('laugh'); c.m.after = 99; }
    this.ask(true);
  }
  private ask(first: boolean) {
    const lost = first ? penalty(this.h.score()) : 0; if (first && lost) this.h.addScore(-lost);
    this.lost = first ? lost : this.lost;
    this.h.pause(true);
    sheet({
      title: 'Bị úp rọ rồi!', lead: this.lost ? `Hai gã bắt chó tóm được Mực. Mất ${this.lost.toLocaleString('vi-VN')} điểm. Bà Nụ ra chuộc về, lần sau chạy nhanh hơn nhé.` : 'Hai gã bắt chó tóm được Mực. Chưa có điểm nào để trừ, nhưng cũng đừng ăn bậy nữa nhé.',
      buttons: [['Về nhà', () => this.goHome()]],
    });
  }
  private lost = 0;
  private goHome() {
    sheet(null); this.h.pause(false); this.h.home(); this.phase = 'calm'; this.weak = 0; this.cool = 45; this.clearBaits(); this.restoreView();
    for (const c of this.cops) { c.st = 'hide'; c.m.hidden = true; c.m.x = c.m.z = 500; c.m.go('idle'); }
  }
  private shut() { this.ui.root.hidden = true; this.ui.root.classList.remove('go', 'hurt'); input.mag = 0; input.gallop = false; this.restoreView(); }
  private restoreView() { if (this.wasFps) { this.h.view(true); this.wasFps = false; } }
  private clearBaits() { for (const b of this.baits) this.free(b); }
  private free(b: Bait) { b.t = -1; b.mesh.visible = false; b.rest = rnd(12, 35); }
  /** A new bait somewhere open, away from Mực and from the other baits. */
  private scatter(b: Bait) {
    const d = this.h.dog; for (let i = 0; i < 50; i++) {
      const x = rnd(LIMIT.x0 + 4, LIMIT.x1 - 4), z = rnd(LIMIT.z0 + 4, LIMIT.z1 - 4); if (!open(x, z) || d2({ x, z }, d) < 14 || this.baits.some((o) => o.t >= 0 && d2(o, { x, z }) < 7)) continue;
      b.x = x; b.z = z; b.t = 0; b.smoke = 0; return;
    }
    b.rest = 3; // no room just now: try again shortly
  }

  // ------------------------------------------------------------------ eating the bait
  private weaken(b: Bait) {
    const d = this.h.dog; this.safe = 0; this.free(b); this.h.calm(); sfx.munch(); this.later(() => sfx.whine(), 400);
    this.phase = 'weak'; this.weak = 99; this.alert = 0; banner('Dính bả rồi!', 'Chân nhũn ra, hai gã đang lao tới!', 2600); pop('Chóng mặt...', d.pos(), 'bad');
    for (const c of this.cops) { c.st = 'chase'; c.since = 0; c.m.hidden = false; if (c.m.x > 400) this.place(c, d, 30, 45); say(c.m, pick(LINES_RUSH), 2.4); }
  }
  private later(f: () => void, ms: number) { setTimeout(f, ms); }
  /** Ends the walking-weak part and starts the timing game. */
  private begin() {
    const d = this.h.dog; this.phase = 'run'; this.weak = 0; this.lives = LIVES; this.wins = 0; this.gap = START_GAP; this.round = 0; this.beat = 'wait'; this.bt = -0.5; this.ph = 0; this.trace = []; this.way = 0; this.jam = 0; this.px = d.x; this.pz = d.z;
    this.h.calm(); this.wasFps = this.h.fps(); if (this.wasFps) this.h.view(false);
    // run away from the catchers
    const cx = (this.cops[0].m.x + this.cops[1].m.x) / 2, cz = (this.cops[0].m.z + this.cops[1].m.z) / 2; this.heading = d2(d, { x: cx, z: cz }) > 1 ? Math.atan2(d.x - cx, d.z - cz) : d.yaw; this.h.steer(this.heading);
    this.trace.push({ s: 0, x: d.x, z: d.z, y: d.y }); this.way = 0;
    // the chase is its own screen now: the village waits while it is on
    input.mag = 0; input.gallop = false; this.h.pause(true); document.body.classList.remove('sick');
    runChase({ map: this.h.map(), easy: this.easy, onEnd: (won) => { const p = input.press; p.act = p.bark = p.pee = p.poop = p.lick = p.jump = p.bite = false; this.h.pause(false); if (won) this.win(); else this.lose(); } });
  }

  // ------------------------------------------------------------------ every frame, after the village has moved
  step(dt: number) {
    if (this.off) return;
    if (this.phase === 'lost') { if (!document.querySelector('#sheet:not([hidden])')) this.ask(false); return; }
    if (this.weak > 0 && this.weak < 90) this.weak -= dt; if (this.phase === 'weak') this.alert += dt;
    this.active += dt; this.cool -= dt; if (this.hunt) this.cool = Math.min(this.cool, 0); if (this.phase === 'calm') this.safe += dt;
    // baits: age, show, smell
    for (const b of this.baits) {
      if (b.t < 0) { if ((b.rest -= dt) <= 0 && this.phase === 'calm' && this.active > 25) this.scatter(b); if (b.t < 0) continue; }
      b.t += dt; if (b.t > BAIT_LIFE) { this.free(b); continue; }
      const y = gy(b.x, b.z), near = d2(b, this.h.dog); b.mesh.visible = near < 48; b.mesh.position.set(b.x, y, b.z); b.mesh.rotation.y = b.x * 3; b.smoke -= dt; if (near < 18 && b.smoke < 0) { b.smoke = 0.5; this.h.burst(new THREE.Vector3(b.x, y + 0.25, b.z), '#8fe04a', 1, 0.3, 0.06, -0.5, 1.4); }
      if (!this.told && near < 15) { this.told = true; try { if (!localStorage.getItem('doggy.bait')) { localStorage.setItem('doggy.bait', '1'); banner('Coi chừng bả!', 'Thịt có khói xanh là bả của người bắt chó', 3400); } } catch { /* ignore */ } }
      if (this.phase === 'calm' && near < 0.95 && this.h.lift() < 1) this.weaken(b);
    }
    if (this.phase === 'weak') {
      const d = this.h.dog; this.star -= dt; if (this.star < 0) { this.star = 0.3; this.h.burst(new THREE.Vector3(d.x, d.y + 0.9, d.z), '#ffe14d', 2, 0.8, 0.06, -0.4, 0.8); this.h.burst(new THREE.Vector3(d.x, d.y + 0.7, d.z), '#8fe04a', 1, 0.6, 0.06, -0.3, 0.8); }
      if (Math.min(...this.cops.map((c) => d2(c.m, d))) < 9 || this.alert > 5.5) { for (const c of this.cops) if (d2(c.m, d) > 13) this.place(c, d, 9, 12); this.begin(); return; }
    } else if (this.phase === 'calm' && this.weak > 0) { const d = this.h.dog; this.star -= dt; if (this.star < 0) { this.star = 0.5; this.h.burst(new THREE.Vector3(d.x, d.y + 0.9, d.z), '#ffe14d', 1, 0.6, 0.05, -0.3, 0.7); } }
    for (const c of this.cops) this.stepCop(c, dt);
  }

  /** Put a catcher on open ground between `a` and `b` metres from `at`. */
  private place(c: Cop, at: P2, a: number, b: number) {
    for (let i = 0; i < 60; i++) { const ang = rnd(0, 6.283), r = rnd(a, b), x = at.x + Math.sin(ang) * r, z = at.z + Math.cos(ang) * r; if (open(x, z)) { c.m.x = x; c.m.z = z; c.m.y = gy(x, z); c.m.hidden = false; c.stuck = 0; return true; } }
    return false;
  }
  private spot(c: Cop): P2 {
    const d = this.h.dog; for (let i = 0; i < 40; i++) {
      const near = Math.random() < 0.6, ang = rnd(0, 6.283), r = near ? rnd(14, 42) : rnd(10, 60), o = near ? d : c.m, x = o.x + Math.sin(ang) * r, z = o.z + Math.cos(ang) * r; if (open(x, z)) return { x, z };
    }
    return { x: c.m.x, z: c.m.z };
  }
  private go(c: Cop, to: P2, sp: number, dt: number) {
    const m = c.m, dx = to.x - m.x, dz = to.z - m.z, e = Math.hypot(dx, dz); if (e < 0.5) return true;
    m.yaw += wrap(Math.atan2(dx, dz) - m.yaw) * Math.min(1, 9 * dt); m.speed = sp; const ox = m.x, oz = m.z; m.x += (dx / e) * sp * dt; m.z += (dz / e) * sp * dt; collide(m, 0.3, land.y ? m.y : 0);
    m.x = Math.max(LIMIT.x0 + 1.5, Math.min(LIMIT.x1 - 1.5, m.x)); m.z = Math.max(LIMIT.z0 + 1.5, Math.min(LIMIT.z1 - 1.5, m.z)); if (land.y) m.y = Math.max(-0.9, standY(m.x, m.z, m.y + 0.02));
    c.stuck = Math.hypot(m.x - ox, m.z - oz) < sp * dt * 0.3 ? c.stuck + dt : Math.max(0, c.stuck - dt); return false;
  }
  private stepCop(c: Cop, dt: number) {
    const m = c.m, d = this.h.dog; c.talk -= dt; c.since += dt;
    if (this.phase === 'run' || this.phase === 'lost') return;
    if (c.st === 'hide') {
      if (this.cool <= 0 && this.active > 12 && this.phase === 'calm' && this.place(c, d, 28, 48)) { c.st = 'roam'; c.to = this.spot(c); c.wait = 0; m.go('walk'); }
      return;
    }
    if (c.st === 'chase') { m.go('chase'); this.go(c, d, 6.4, dt); return; }
    if (c.st === 'flee') {
      m.go('walk'); const away = Math.atan2(m.x - d.x, m.z - d.z); this.go(c, { x: m.x + Math.sin(away) * 20, z: m.z + Math.cos(away) * 20 }, 4.8, dt);
      if (c.since > 12 || d2(m, d) > 60) { c.st = 'hide'; m.hidden = true; m.x = m.z = 500; m.go('idle'); } return;
    }
    if (c.st === 'lay') { m.go('sneak'); m.speed = 0; c.lay -= dt; if (c.lay <= 0) { this.drop(c); c.st = 'roam'; c.to = this.spot(c); c.wait = rnd(5, 10); m.go('walk'); } return; }
    // roaming
    if (d2(m, d) < 9 && c.talk < 0 && this.phase === 'calm') { c.talk = 12; say(m, pick(LINES_SEE), 2.4); }
    if (c.wait > 0) { c.wait -= dt; m.go('idle'); return; }
    m.go('walk');
    if (this.go(c, c.to, 1.8, dt) || c.stuck > 1.6) {
      c.stuck = 0;
      if (this.baits.some((b) => b.t < 0) && this.cool <= 0 && this.phase === 'calm') { c.st = 'lay'; c.lay = 1.5; say(m, pick(LINES_LAY), 2.4); } else { c.to = this.spot(c); c.wait = rnd(0.5, 2.5); }
    }
  }
  private drop(c: Cop) {
    const b = this.baits.find((q) => q.t < 0); if (!b) return; const m = c.m, fx = m.x + Math.sin(m.yaw) * 0.9, fz = m.z + Math.cos(m.yaw) * 0.9, ok = open(fx, fz);
    b.x = ok ? fx : m.x; b.z = ok ? fz : m.z; b.t = 0; b.smoke = 0; b.mesh.visible = true; sfx.plop();
  }
}
