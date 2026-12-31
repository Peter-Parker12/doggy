import * as THREE from 'three';
import type { DogMode } from './anim';
import { brindle, dist, Dog, ease, wrap, type Game } from './game';
import { ROOM, type MapId } from './maps';
import { connect, type Net } from './net';
import type { DogLook } from './rig';
import { COLLARS, lookOf, unpack } from './look';

const MODES: DogMode[] = ['idle', 'move', 'eat', 'pee', 'poop', 'sleep', 'beg', 'sit', 'hit', 'howl', 'drink', 'jump', 'lick', 'nuzzle', 'groom', 'growl', 'lunge', 'dazed', 'crawl', 'dig'];
const LOOKS: DogLook[] = [
  { fur: '#dca445', belly: '#f7e6bf', accent: '#f1d79c', collar: '#2f6fae' }, { fur: '#f6efe2', belly: '#ffffff', accent: '#f0c9ae', collar: '#2f9e57' },
  { fur: brindle, belly: '#e8d2ae', accent: '#d6a566', collar: '#e8772e' }, { fur: '#8a4b2a', belly: '#e9c9a0', accent: '#d9a273', collar: '#8a4fc0', floppy: true },
  { fur: '#a9a39a', belly: '#e6e2da', accent: '#d6d1c7', collar: '#e0487f', floppy: true }, { fur: (x, _y, z) => (Math.sin(z * 8 + x * 5) > 0.1 ? '#38333c' : '#f6efe2'), belly: '#ffffff', accent: '#e8c8b0', collar: '#1fa7b0' },
];
export type Deed = 'bark' | 'lick' | 'bite' | 'mark';

/** Everything below comes from strangers' machines: numbers are clamped, words are cut short and only ever shown as text. */
const num = (v: unknown, lo: number, hi: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : 0);
export const cleanName = (v: unknown) => (typeof v === 'string' ? v.normalize('NFC').replace(/[^\p{L}\p{N} ]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 12) : '') || 'Chó lạ';

/** Another player's dog. */
export class Pal extends Dog {
  color: string; flagC: THREE.Color; score = 0; flags = new Set<number>(); seq = -1; raw: unknown = null; private to = { x: 0, z: 0, y: 0, yaw: 0, v: 0, age: 0 }; private asleep = false; private tag: THREE.Sprite; private code = -1;
  constructor(id: string, name: string, mat: THREE.Material) {
    let h = 0; for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0; const look = LOOKS[h % LOOKS.length]; super(name, look, mat, 0, 0); this.id = id; this.color = look.collar; this.flagC = new THREE.Color(look.collar);
    const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d')!; g.font = "400 40px 'Lalezar'"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 10; g.strokeStyle = '#2a1510'; g.strokeText(name, 128, 34, 240); g.fillStyle = '#fff6de'; g.fillText(name, 128, 34, 240);
    this.tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), fog: false, depthWrite: false })); this.tag.material.map!.colorSpace = THREE.SRGBColorSpace; this.tag.scale.set(1.4, 0.35, 1); this.tag.position.y = 1.25; this.rig.group.add(this.tag);
  }
  /** Takes in a new state; returns what this dog did since the last one. */
  hear(s: Record<string, unknown>): [Deed, unknown][] {
    if (Number.isInteger(s.c) && s.c !== this.code) { // dressed by its player: clamped field by field in unpack
      this.code = s.c as number; const d = unpack(this.code), look = lookOf(d); this.reskin(look); this.color = look.collar || '#d5402b'; this.flagC = new THREE.Color(this.color);
    }
    const t = this.to, first = this.seq < 0; t.x = num(s.x, -500, 500); t.z = num(s.z, -500, 500); t.y = num(s.y, -20, 60); t.yaw = num(s.r, -7, 7); t.v = num(s.v, -10, 10); t.age = 0; this.asleep = false;
    const mode = MODES.includes(s.k as DogMode) ? (s.k as DogMode) : 'idle'; if (mode !== this.pose.mode) this.pose.t = 0; this.pose.mode = mode; this.pose.vy = num(s.j, -30, 30); this.hidden = s.h === 1; this.score = Math.round(num(s.p, 0, 1e9));
    this.flags = new Set(Array.isArray(s.f) ? s.f.slice(0, 200).filter((i) => Number.isInteger(i)) : []);
    if (first || dist(t, this) > 7) { this.x = t.x; this.z = t.z; this.y = t.y; this.yaw = t.yaw; }
    const did = (Array.isArray(s.e) ? s.e.slice(0, 8) : []).filter((e): e is [number, Deed, unknown] => Array.isArray(e) && Number.isInteger(e[0]) && e[0] > this.seq); this.seq = did.reduce((a, e) => Math.max(a, e[0]), Math.max(0, this.seq));
    return first ? [] : did.map((e) => [e[1], e[2]]); // nothing from before we met
  }
  override sync(dt: number) {
    const t = this.to, k = ease(12, dt), lead = Math.min(0.2, t.age) * t.v; t.age += dt; if (t.age > 4) this.asleep = true; // phone locked or tab in the background: he naps
    if (this.asleep) { this.pose.mode = 'sleep'; t.v = 0; }
    this.x += (t.x + Math.sin(t.yaw) * lead - this.x) * k; this.z += (t.z + Math.cos(t.yaw) * lead - this.z) * k; this.y += (t.y - this.y) * ease(18, dt); this.yaw += wrap(t.yaw - this.yaw) * k; this.v = t.v; this.pose.speed = Math.abs(t.v);
    super.sync(dt);
  }
  dispose() { this.rig.group.removeFromParent(); this.rig.mesh.geometry.dispose(); this.rig.mesh.skeleton.dispose(); this.tag.material.map!.dispose(); this.tag.material.dispose(); }
}

/** Everybody else in this map. */
export class Pals {
  all = new Map<string, Pal>(); private net: Net | null = null; private wait = 0; private n = 0; private deeds: [number, Deed, unknown][] = []; private warned = false; private hush = 1.5;
  constructor(private game: Game, private map: MapId, private name: string) {
    void connect(map, () => { if (!this.warned) { this.warned = true; game.note('Chưa nối được với ai. Cứ chơi, có mạng em nối lại.'); } }).then((n) => { this.net = n; });
  }
  tell(what: Deed, arg: unknown) { this.deeds.push([++this.n, what, arg]); if (this.deeds.length > 6) this.deeds.shift(); }
  /** Runs on the real clock, also while this player's own game is paused. */
  tick(dt: number) {
    const n = this.net; if (!n) return; this.hush -= dt;
    if ((this.wait -= dt) <= 0) { this.wait = 0.1; n.send({ m: this.map, n: this.name, t: Date.now() % 1e6, ...this.game.myState(), e: this.deeds }); }
    const now = n.others(), me = n.me();
    for (const [id, p] of this.all) if (!now.has(id) || (now.get(id) as { m?: unknown } | null)?.m !== this.map) { this.all.delete(id); this.game.palLeft(p); p.dispose(); }
    for (const [id, raw] of now) {
      const s = raw as Record<string, unknown> | null; if (!s || typeof s !== 'object' || s.m !== this.map) continue;
      let p = this.all.get(id); if (!p) { if (this.all.size >= ROOM(this.map) - 1) continue; p = new Pal(id, cleanName(s.n), this.game.dog.rig.mesh.material as THREE.Material); this.all.set(id, p); this.game.palCame(p, this.hush > 0); }
      if (p.raw === raw) continue; p.raw = raw; for (const [what, arg] of p.hear(s)) this.game.palDid(p, what, arg, arg === me);
    }
  }
  /** Everyone in the room, best first, this player included. */
  list(): [string, string][] {
    const all = [{ name: this.name || 'Mực', score: this.game.score, me: true }, ...[...this.all.values()].map((p) => ({ name: p.name, score: p.score, me: false }))].sort((a, b) => b.score - a.score);
    return all.map((p, i) => [`${i + 1}. ${p.name}${p.me ? ' (bạn)' : ''}`, `${p.score.toLocaleString('vi-VN')} điểm`]);
  }
}
