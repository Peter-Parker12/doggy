import * as THREE from 'three';
import { sfx } from './audio';
import { Dog, Game, Man, V, cry, dist, ease, goTo, rand, type ManDef, type P2 } from './game';
import { L, RANKS, VEN, pick } from './lines';
import type { MapId } from './maps';
import { banner, clearFloats, el, pop, say, sheet, talk } from './ui';
import { LIMIT, collide, cutaway, groundY, land, standY, type Mark } from './world';

/** Something the yellow button does here and now. */
export interface Spot { x: number; z: number; r: number; label: string; icon: string; hot?: boolean; run: () => void }
/** How a map ends: the talk (second, who, text; the last line is empty and ends it), then the ride out of the picture. */
export interface Tale {
  id: string; says: [number, string, string][];
  ride: { mesh: THREE.Object3D; x: number; z: number; yaw: number; v: number; /** Where Mực sits on it. */ up: number; back: number; /** Which side the camera is on. */ side?: number; bye: string; last: string };
  title: string; lead: string; next?: [MapId, string]; stay: string;
}

/**
 * What maps 3 to 6 share: talking to a guide, a boss with a den, things carried in the mouth, a smell trail that finds its own way,
 * animals on uneven ground and a farewell ride. The dog, the skill and the missions of each map are its own.
 * As in Hem, the base constructor calls cast(), so fields are `declare`d and filled in there.
 */
export abstract class Tour extends Game {
  declare night: THREE.Mesh[]; declare water: THREE.Mesh | null; declare mouth: Record<string, THREE.Mesh>; declare home: { x: number; z: number; yaw: number };
  /** The boss waits here, and fights in this mission. */
  declare den: { id: string; x: number; z: number; r: number };
  declare smell: { path: P2[]; t: number; color: THREE.Color };
  protected abstract tale(): Tale;
  /** What the yellow button offers near something, best first. */
  protected spots(): Spot[] { return []; }
  /** Offered instead of a nap: the skill of this map. */
  protected skill(): Omit<Spot, 'x' | 'z' | 'r'> | null { return null; }
  get x() { return this.n as typeof this.n & Record<string, number>; }
  /** How often it was done in this mission. */
  protected got(k: string) { return this.x[k] - ((this.b0 as Record<string, number>)[k] ?? 0); }

  protected crew(mat: THREE.Material, o: { say: Partial<typeof L>; hints: Record<string, string>; ranks: string[]; count: string[]; home: { x: number; z: number; yaw: number }; guide: Dog; boss: Dog; den: { id: string; x: number; z: number; r: number }; men: ManDef[]; more?: Dog[] }) {
    Object.assign(L, o.say); Object.assign(VEN, o.hints); RANKS.splice(0, 9, ...o.ranks.map((r, i): [number, string] => [[0, 18, 38, 60, 82][i], r])); for (const k of o.count) this.x[k] = 0;
    this.home = o.home; this.den = o.den; this.mouth = {}; this.smell = { path: [], t: 0, color: new THREE.Color('#ffd86b') };
    this.dog = new Dog('Mực', { fur: '#38333c', belly: '#efe0c4', accent: '#c98a4b', collar: '#d5402b' }, mat, o.home.x, o.home.z, o.home.yaw);
    const none = () => { const d = new Dog('', { fur: '#fff', belly: '#fff', accent: '#fff', collar: '' }, mat, 500, 500); d.hidden = true; return d; }; this.vang = none(); this.lu = none(); this.bong = none(); // these three only live in map 1
    this.ven = o.guide; this.goose = o.boss; this.dogs = [this.dog, this.ven, this.goose, ...(o.more ?? [])]; for (const d of this.dogs) this.scene.add(d.rig.group); this.ven.pose.mode = 'sit';
    this.men = o.men.map((d) => new Man(d, mat)); for (const m of this.men) { this.scene.add(m.rig.group); m.y = groundY(m.x, m.z) + 1; } // from above, so that those on a pier land on it
    const puff = new THREE.IcosahedronGeometry(0.17, 0); this.many('scent', puff, 48, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.92, depthWrite: false })).count = 0;
  }
  protected food(kind: string, val: number, at: number[][], y = 0, by?: number) { for (const [x, z, h] of at) this.foods.push({ kind, x, z, y: h ?? (land.y ? groundY(x, z) + y : y), val, back: 0, steal: by !== undefined, by }); }
  /** Something small that can be picked up; the same shape shows in his mouth. */
  protected carries(kind: string, geo: THREE.BufferGeometry, y = -0.1, z = 0.27) { const m = new THREE.Mesh(geo, this.mats.plain); m.position.set(0, y, z); m.visible = false; this.dog.rig.bones.head.add(m); this.mouth[kind] = m; }
  protected prop(geo: THREE.BufferGeometry, x: number, z: number, y = groundY(x, z), ry = 0) { const m = new THREE.Mesh(geo, this.mats.plain); m.position.set(x, y, z); m.rotation.y = ry; this.scene.add(m); return m; }
  protected override hold(k: string) { super.hold(k); for (const n in this.mouth) this.mouth[n].visible = n === k; }
  /** One after another, as long as each takes to read. */
  protected chat(a: [{ pos: () => THREE.Vector3; dog?: boolean }, string][], then?: () => void) { a.forEach(([w, t], i) => this.later(i * 2.7, () => say(w, t, 2.7))); if (then) this.later(a.length * 2.7 - 0.4, then); }
  /** Say hello to the guide: the first mission everywhere. */
  protected greet(a: [boolean, string][], then: () => void): Spot { const v = this.ven, d = this.dog; return { x: v.x, z: v.z, r: 2.6, label: 'Chào', icon: 'talk', hot: true, run: () => { if (this.soon.length) return; d.yaw = Math.atan2(v.x - d.x, v.z - d.z); this.venTalk = 24; this.chat(a.map(([he, t]) => [he ? v : d, t]), then); } }; }

  protected override traffic() { /* no road here */ }
  protected override stepBong() { /* no Bông here */ }
  protected override stepVang() { /* no Vàng either */ }
  protected override vangReach(_m: Mark) { return false; }
  protected override thanks(_to: Dog) { return pick(['Lưỡi ấm ghê!', 'Thôi, nhột quá!', 'Rồi, anh em cả.']); }
  override setSky(i: number, now = false) { super.setSky(i, now); for (const m of this.night) m.visible = i === 3; }

  // ------------------------------------------------------------------ following a smell
  /** Water deeper than this is not a way. */
  protected ford = -0.3;
  /** Nor is a step higher than this. */
  protected rise = 1.3;
  /** Too steep to stand on. */
  protected sheer(_p: P2) { return false; }
  /** A walkable way from a to b on a 1 m grid, up steps and over decks, around water. */
  route(a: P2, b: P2): P2[] {
    const X = LIMIT.x0, Z = LIMIT.z0, W = Math.ceil(LIMIT.x1 - X) + 1, D = Math.ceil(LIMIT.z1 - Z) + 1, from = new Int32Array(W * D).fill(-1), ys = new Float32Array(W * D), cell = (p: P2) => Math.max(0, Math.min(W - 1, Math.round(p.x - X))) + W * Math.max(0, Math.min(D - 1, Math.round(p.z - Z)));
    const s = cell(a), e = cell(b), q = [s]; from[s] = s; ys[s] = standY(a.x, a.z, 'y' in a ? (a as Dog).y : 9);
    for (let i = 0; i < q.length && from[e] < 0; i++) { const c = q[i], cx = c % W, cz = (c / W) | 0; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const x = cx + dx, z = cz + dz, n = x + z * W; if (x < 0 || z < 0 || x >= W || z >= D || from[n] >= 0) continue; const p = { x: X + x, z: Z + z }, y = standY(p.x, p.z, ys[c]);
      if (n !== e && (y < this.ford || Math.abs(y - ys[c]) > this.rise || this.sheer(p) || collide(p, 0.34, y))) continue; from[n] = c; ys[n] = y; q.push(n); } }
    if (from[e] < 0) return [{ x: a.x, z: a.z }, { x: b.x, z: b.z }];
    const out: P2[] = [{ x: b.x, z: b.z }]; for (let c = from[e]; c !== s; c = from[c]) out.push({ x: X + (c % W), z: Z + ((c / W) | 0) }); out.push({ x: a.x, z: a.z }); return out.reverse();
  }
  /** Nose down for a moment, then the way to `to` shows as a trail of puffs. */
  protected sniffTo(to: () => P2 | null, then?: () => void) { this.act = { type: 'sniff', t: 0, dur: 1.1, then: () => { const p = to(); if (!p) { pop('Chẳng thấy mùi gì lạ', this.dog.pos()); return; } this.smell.path = this.route(this.dog, p); this.smell.t = 12; then?.(); } }; sfx.sniff(); }
  protected override stepAct(dt: number, awake: boolean) { const a = this.act!; super.stepAct(dt, awake); if (a.type === 'sniff') this.dog.pose.mode = this.act ? 'eat' : 'idle'; if (a.type === 'dig' && Math.random() < dt * 30) { const p = this.fwd(0.5); this.burst(V(p.x, this.dog.y + 0.1, p.z), '#b98a5a', 2, 2, 0.07, 9); if (Math.random() < 0.25) sfx.dig(); } if (a.type === 'howl') this.dog.pose.mode = this.act ? 'howl' : 'idle'; }
  /** Two seconds of howling, then whoever hears it answers. */
  protected howl(then?: () => void) { this.act = { type: 'howl', t: 0, dur: 2.1, then }; sfx.howl(); pop('Ú uuuuu!', this.dog.pos(), 'big'); }

  protected override context() {
    const d = this.dog; if (!this.foe && this.act?.type !== 'sleep' && this.jobDone <= 0) { const s = this.spots().filter((q) => dist(q, d) < q.r).sort((a, b) => dist(a, d) - dist(b, d))[0]; if (s) return { label: s.label, icon: s.icon, hot: s.hot ?? true, run: s.run }; }
    const f = this.foe, all = this.mates; if (f && !this.act && f.q === this.goose && f.st === 'daze' && this.callT <= 0 && all.length && dist(f.q, d) > 2.7) return { label: 'Hú', icon: 'howl', hot: true, run: () => { this.howl(() => { if (this.foe) this.charge(); }); this.act!.dur = 0.8; f.t = Math.max(f.t, 1.6); } };
    const c = super.context(), k = c.label === 'Ngủ' && this.jobDone <= 0 ? this.skill() : null; return k ? { label: k.label, icon: k.icon, hot: k.hot ?? false, run: k.run } : c;
  }

  // ------------------------------------------------------------------ friends who come when called
  /** Those who follow Mực and jump in when he howls at a dazed boss. */
  protected get mates(): Dog[] { return []; }
  protected callT = 0;
  /** Everybody piles on. Nobody is hurt: the boss is only made very dizzy. */
  protected charge() { this.callT = 14; const q = this.foe!.q; this.foe!.t = 2.6; this.mates.forEach((p, i) => { p.x = q.x + Math.cos(i * 1.57) * 2.2; p.z = q.z + Math.sin(i * 1.57) * 2.2; p.yaw = Math.atan2(q.x - p.x, q.z - p.z); p.pose.bark = 0.6; }); for (let i = 0; i < 6; i++) sfx.bark(rand(0.8, 1.5), 0.35, i * 0.12); this.shake = 0.12; this.maul(3, 'Cả bầy xông vào!'); }
  /** Where Mực has just been, so on open ground. */
  protected join(q: Dog, i: number) { const d = this.dog, t = this.trail[this.trail.length - 3 - i] ?? { x: d.x + (i % 2 ? 1 : -1) * 1.2, z: d.z + 1 + i * 0.5 }; q.x = t.x; q.z = t.z; q.y = groundY(t.x, t.z); }
  protected follow(q: Dog, i: number, dt: number) {
    const d = this.dog, T = this.trail; if (dist(q, d) > 24) this.join(q, i); const e = dist(q, d), to = T[Math.max(0, T.length - 3 - i * 2)] ?? d;
    if (e > 2 + i * 0.9 && !(this.foe && this.callT > 11)) this.roll(q, { x: to.x + (i % 2 ? 0.5 : -0.5), z: to.z }, Math.min(7.4, 2.4 + e * 0.8), dt); else { q.pose.mode = Math.abs(d.v) > 0.5 ? 'idle' : 'sit'; q.turn(Math.atan2(d.x - q.x, d.z - q.z), dt, 4); }
  }

  // ------------------------------------------------------------------ everyone else
  protected override stepNpc(dt: number) { super.stepNpc(dt); this.smell.t -= dt; this.callT -= dt; for (const o of this.dogs) if (o !== this.dog && !o.hidden && !this.cut) o.y += (standY(o.x, o.z, o.y + 0.3) - o.y) * ease(12, dt); if (this.water) { this.water.position.y = -0.15 + Math.sin(this.time * 0.9) * 0.025; } }
  protected override stepMan(m: Man, dt: number) { super.stepMan(m, dt); if (m.chase > 0 && land.floor(m.x, m.z) < -0.7 && m.y < 0) { say(m, 'Sâu quá, thôi!'); this.quit(m); } }
  protected roll(q: Dog, to: P2, sp: number, dt: number) { const e = dist(q, to); if (e < 0.35) { q.pose.mode = 'idle'; return true; } q.turn(Math.atan2(to.x - q.x, to.z - q.z), dt, 8); const s = Math.min(sp, e * 4); q.x += Math.sin(q.yaw) * s * dt; q.z += Math.cos(q.yaw) * s * dt; const hit = collide(q, 0.3, q.y); this.unmix(q, dt * (sp + 4)); q.pose.mode = 'move'; q.pose.speed = s; return hit && e < 0.8; }
  protected override stepGoose(dt: number) {
    const q = this.goose, d = this.dog, e = dist(q, d); if (this.foe?.q === q || q.hidden || this.cut) return; this.gooseT -= dt;
    if (this.mid === this.den.id && this.jobDone <= 0 && this.foeCd <= 0 && e < this.den.r && this.started) { this.startFoe(q, this.bossHp); return; }
    if (dist(q, this.den) > 1) this.roll(q, this.den, 2, dt); else { q.pose.mode = this.n.goose ? 'sit' : 'idle'; if (e < 8) q.turn(Math.atan2(d.x - q.x, d.z - q.z), dt, 3); }
    if (e < 6 && this.gooseT < 0 && this.started) { this.gooseT = rand(6, 10); q.pose.bark = 0.3; cry(q, 'start'); say(q, pick(this.n.goose ? L.gooseLost.slice(1) : L.goose)); }
  }
  protected override beaten(q: Dog) { if (q !== this.goose) return; this.n.goose++; q.pose.mode = 'sit'; say(q, L.gooseLost[0], 3); }
  protected override syncAll(dt: number) {
    super.syncAll(dt); for (const m of [...this.men, ...this.dogs]) if (dist(m, this.dog) > 42) m.rig.group.visible = false;
    const s = this.smell, q = this.inst.scent; let n = 0; if (s.t > 0 && s.path.length > 1) { let left = 0.6; const c = this.time * 0.8 % 1; for (let i = 1; i < s.path.length && n < 48; i++) { const a = s.path[i - 1], b = s.path[i], e = dist(a, b); for (; left < e && n < 48; left += 1) { const t = left / e, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t; this.put('scent', n, x, Math.max(-0.1, standY(x, z, 0.7)) + 0.3 + Math.sin(this.time * 3 + n) * 0.09, z, n, Math.min(1, s.t) * (0.7 + 0.8 * Math.max(0, 1 - Math.abs(((n * 0.12 - c + 9) % 1) - 0.5) * 4))); q.setColorAt(n++, s.color); } left -= e; } } q.count = n; q.instanceMatrix.needsUpdate = true; if (q.instanceColor) q.instanceColor.needsUpdate = true;
  }

  // ------------------------------------------------------------------ the farewell
  /** Who he talks to at the end. */
  protected get partner(): Dog { return this.goose; }
  protected override stepCut(dt: number) {
    const T = this.tale(), S = T.says, end = S[S.length - 1][0], c = this.cut!, d = this.dog, v = this.partner, t0 = c.t, r = T.ride; c.t += dt; const hit = (t: number) => t0 < t && c.t >= t;
    for (const [t, who, tx] of S) if (hit(t)) talk(who, tx); this.arrow.visible = false; el.edge.style.display = 'none'; if (hit(end)) el.fade.style.opacity = '1';
    if (c.t < end + 0.6) {
      const a = Math.atan2(v.x - d.x, v.z - d.z); d.turn(a, dt, 5); v.turn(a + Math.PI, dt, 5); this.unmix(d, dt * 4); d.v = 0; d.pose.mode = 'idle'; v.pose.mode = 'sit';
      if (!this.fps) this.film(v);
    } else {
      const s = c.t - end - 0.6, fx = Math.sin(r.yaw), fz = Math.cos(r.yaw), x = r.x + fx * s * r.v, z = r.z + fz * s * r.v, y = Math.max(-0.1, groundY(x, z)), k = r.side ?? 1, bow = r.back < 0, along = bow ? -r.back + 0.6 : -5.5, off = (bow ? 5 : 3.6) * k, cam = V(x + fx * along + fz * off, y + 2.4, z + fz * along - fx * off); // on a boat he sits in front of the cabin, so film from the bow
      if (hit(end + 0.6)) { el.fade.style.opacity = '0'; r.mesh.visible = true; sfx.honk(0.5); this.camPos.copy(cam); }
      r.mesh.position.set(x, y + Math.sin(s * 3) * 0.03, z); r.mesh.rotation.y = r.yaw; d.x = x - fx * r.back; d.z = z - fz * r.back; d.y = y + r.up; d.yaw = r.yaw + Math.PI; d.pose.mode = s > 4.4 && s < 7 && !this.fps ? 'howl' : 'sit'; // howling with the camera in his head shows only his own nose
      if (hit(end + 1.6)) say(d, r.bye, 2.6); if (hit(end + 5)) sfx.howl(); if (hit(end + 5.6)) talk('Mực', r.last);
      if (!this.fps) { this.camPos.lerp(cam, ease(3, dt)); this.aim.lerp(V(d.x, d.y + 0.5, d.z), ease(9, dt)); }
      if (hit(end + 9.4)) { talk('', ''); this.finish(); return; }
    }
    if (!this.fps) { this.camera.position.copy(this.camPos); this.camera.lookAt(this.aim); return; }
    if (c.t < end + 0.6) { const g = this.toward(v.x, v.y + 0.6, v.z); this.look(g[0], g[1], 5, dt); } else { if (hit(end + 0.7)) this.vyaw = r.yaw + Math.PI; this.look(r.yaw + Math.PI + 0.5 + Math.sin(c.t * 0.5) * 0.25, 0.05, 6, dt); }
  }
  protected override finish() {
    const T = this.tale(); this.cut = null; this.over = true; for (const m of this.men) m.rig.group.visible = true; this.score += 1000; this.best = Math.max(this.best, this.score); sfx.gong(); this.did.add(T.id); this.mi = this.next(); this.save();
    sheet({ title: T.title, lead: T.lead, rows: this.summary(), buttons: [...(T.next ? [[T.next[1], () => goTo(T.next![0])] as [string, () => void]] : []), ['Quậy tiếp ở đây', () => {
      sheet(null); this.over = false; el.hud.hidden = false; T.ride.mesh.visible = false; Object.assign(this.dog, { x: this.home.x, z: this.home.z, y: groundY(this.home.x, this.home.z), v: 0, yaw: this.home.yaw }); this.trail = []; const m = this.enter(); this.camYaw = this.mdir = this.dog.yaw; this.setView(this.fps); clearFloats(); banner(m.title, T.stay);
    }], ['Chơi lại từ đầu', () => this.reset()]] });
  }
  /** Nothing is cut open while the camera is not behind Mực. */
  /** On the title he looks at the player; the game starts facing the way in. */
  protected override titleCam(dt: number) { this.dog.yaw = 0.35; super.titleCam(dt); cutaway.uIn.value = 0; }
  override start() { this.dog.yaw = this.home.yaw; super.start(); }
}
