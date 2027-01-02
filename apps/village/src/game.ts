import * as THREE from 'three';
import { newPose, poseDog, poseGoose, poseMan, type DogMode, type ManMode } from './anim';
import { sfx } from './audio';
import { Batch, type Tex } from './build';
import { input } from './input';
import { MAPS, type MapId } from './maps';
import type { MapArt } from './minimap';
import { Catchers } from './catchers';
import { BONG, BONG_YES, L, NIGHT, RANKS, VEN, pick } from './lines';
import type { Deed, Pal, Pals } from './pals';
import { BREEDS, COATS, COLLARS, PATTERNS, loadDress, lookOf, myLook, pack, type Dress } from './look';
import { makeDog, makeGoose, makeMan, type DogLook, type ManLook, type Rig } from './rig';
import { reportScore } from './account';
import { record } from './scores';
import { furthestOpen, isOpen } from './story';
import { TEMPER_NAME, hostility, scaredFor, temper } from './housedogs';
import { STORY, XOMQUE_PLACES, friendlyDog, friendlyMan, sideQuests, type Quest } from './quests';
import { banner, bar, clearFloats, el, job, pop, say, setAct, setBite, sheet, talk } from './ui';
import { BED, BOWL, CIRCUITS, FEAST, HAY, LIMIT, NEST, RICE, SHADOW, STALLS, WATER, blocked, buildWorld, cutaway, collide, groundY, standY, wallAt, land, marks, motorbike, onLane, pond, type Mark, boxes } from './world';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export const ease = (k: number, dt: number) => 1 - Math.exp(-k * dt);
export const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
export const rand = (a: number, b: number) => a + Math.random() * (b - a);
const KEY = 'doggy.xomque.v1';
/** The four east-bank flags of the old map (mission 'co'); more marks were added after them. */
const EAST_MARKS = ['cây đa đầu làng', 'giếng đầu làng', 'bờ sông', 'cột điện bên sông'];
/** House dogs: yard, gate side, gate position. Each yard gets one to three dogs of at most two breeds. */
const HOUSES: [number, number, number, number, 'N' | 'S' | 'E' | 'W', number][] = [[-48, 9, -26.5, 32, 'N', -37], [25.5, 9, 48, 32, 'N', 37], [-48, -25, -26.5, -1, 'S', -37], [52, 9, 66, 28, 'N', 59], [52, -24, 66, -1, 'S', 59], [52, -48, 66, -27, 'W', -37], [85.3, -22, 93.6, -6, 'S', 89.5], [85.3, 10, 93.6, 30, 'N', 89.5], [-72, 9, -52, 32, 'N', -62], [-72, -24, -52, -1, 'S', -62], [-96, 9, -76, 32, 'N', -86], [-96, -24, -76, -1, 'S', -86], [97, -26, 113, -1, 'S', 105], [117, -26, 133, -1, 'S', 125], [97, 9, 113, 30, 'N', 105], [117, 9, 133, 30, 'N', 125], [137, -14, 151, 22, 'W', 4]];
const DOG_NAMES = ['Khoai', 'Bắp', 'Mít', 'Sóc', 'Tô Mì', 'Nâu', 'Lu Bu', 'Đốm', 'Bin', 'Xoài', 'Nhím', 'Mướp', 'Gấu', 'Bo', 'Sữa', 'Cà Phê', 'Ú', 'Tèo', 'Mốc', 'Vằn', 'Hổ', 'Bột', 'Cốm', 'Na', 'Sen', 'Tấm', 'Cám', 'Đậu', 'Mận', 'Ổi', 'Chuối', 'Sầu Riêng', 'Bánh Bao', 'Xíu Mại', 'Gừng', 'Tiêu'];
export interface HDog { dog: Dog; house: number; home: P2; rect: { x0: number; z0: number; x1: number; z1: number }; /** Seconds until it may be fought again. */ cd: number; st: 'yard' | 'roam' | 'charge' | 'fight' | 'home' | 'rest'; to: P2 | null; t: number; bark: number;
  /** Stable id for saving, and where this yard's gate lets out. */
  key: string; out: P2;
  /** 0 friendly .. 99 fierce (see housedogs.ts). */
  hostile: number; /** Seconds of play it stays afraid of you after losing. */ scared: number;
  /** Where to wander next, the way back home, seconds stuck, and whether its temper has been shown. */ legs: P2[]; trail: P2[]; stuck: number; met: boolean }
/** Which map the page opens with. Changing it reloads the page: only one map is ever built. */
/** `?map=<id>` (from the map picker on the main page) wins over the saved choice. */
export const savedMap = (): MapId => { try { const m = new URLSearchParams(location.search).get('map') ?? localStorage.getItem('doggy.map'); const id = MAPS.find((q) => q.id === m)?.id ?? 'xomque'; return isOpen(id) ? id : furthestOpen(); } catch { return 'xomque'; } };
export const goTo = (map: MapId) => { try { sessionStorage.setItem('doggy.from', savedMap()); localStorage.setItem('doggy.map', map); } catch { /* private mode */ } const u = new URL(location.href); u.searchParams.set('map', map); location.replace(u); }; // ?map= wins over the saved map, so it must change too
/** The chase camera's fixed offset from Mực, in metres. */
const CHASE = { back: 3.7, up: 2.55, ahead: 0.9, aim: 0.72 };
export type P2 = { x: number; z: number };
/** A dog seen from above, as circles [metres ahead of its middle, radius]: the muzzle reaches much further than the body. */
const smooth = (k: number[][]) => k.flatMap(([f, r], i) => (i ? [0.25, 0.5, 0.75, 1].map((t) => [k[i - 1][0] + (f - k[i - 1][0]) * t, k[i - 1][1] + (r - k[i - 1][1]) * t]) : [[f, r]])); // no dents to rattle in
const STAND = smooth([[-0.4, 0.14], [-0.2, 0.21], [0.12, 0.22], [0.4, 0.2], [0.5, 0.12], [0.61, 0.06]]);
const OUTLINE: Partial<Record<DogMode, number[][]>> = {
  sit: smooth([[-0.2, 0.26], [0.08, 0.24], [0.2, 0.2], [0.36, 0.12]]),
  sleep: smooth([[-0.4, 0.14], [-0.2, 0.25], [0.12, 0.25], [0.5, 0.22], [0.64, 0.14]]),
  nuzzle: smooth([[-0.4, 0.14], [-0.2, 0.21], [0.12, 0.22], [0.38, 0.19], [0.52, 0.1]]), // head lowered; the tongue covers the rest
};

/** Vện's stripes. */
export const brindle = (x: number, _y: number, z: number) => (Math.sin(z * 9 + x * 2) > 0.25 ? '#5a3a24' : '#b07b45');
export class Dog {
  pose = newPose(); /** Another player's dog: who (see Pal). */ id = ''; /** Fits under parked cars and carts. */ crawl = false; x = 0; z = 0; y = 0; yaw = 0; v = 0; dog = true; name: string; rig: Rig; hidden = false; /** What it sounds like in a fight. */ voice: 'dog' | 'goose' | 'cat' | 'pig' | 'man' = 'dog';
  constructor(name: string, look: DogLook, protected mat: THREE.Material, x: number, z: number, yaw = 0, rig = makeDog(mat, look)) { this.name = name; this.thick = look.thin ?? 1; this.rig = rig; this.x = x; this.z = z; this.yaw = yaw; }
  pos = () => V(this.x, this.y + 1.12 + this.tall, this.z);
  /** Extra height for speech bubbles: long necks. */
  tall = 0;
  /** Seen from inside: no eyeballs in front of the camera. */
  inside = false; thick: number;
  /** Radius against walls and props: small breeds slip through tighter gaps, big ones keep the standard 0.3 so no gap on any map is ever too narrow for them. */
  get body() { return Math.max(0.2, Math.min(0.3, 0.3 * this.rig.group.scale.x)); }
  sync(dt: number) { const g = this.rig.group; g.visible = !this.hidden; if (this.hidden) return; poseDog(this.rig, this.pose, dt); this.rig.bones.face.scale.setScalar(this.inside ? 0.01 : 1); for (const n of ['earL', 'earR']) this.rig.bones[n].scale.setScalar(this.inside ? 0.01 : 1); if (this.inside) this.rig.bones.lid.scale.setScalar(0.01); g.position.set(this.x, this.y, this.z); g.rotation.y = this.yaw; }
  /** New fur, shape and extras in place: the old skin is swapped for a new one and whatever hangs on the head or the group (a bone in the mouth, a name tag) moves over. */
  reskin(look: DogLook) {
    const old = this.rig, rig = makeDog(this.mat, look), parent = old.group.parent;
    for (const [from, to] of [[old.bones.head, rig.bones.head], [old.group, rig.group]] as const) for (const c of [...from.children]) if (!(c instanceof THREE.Bone) && !(c instanceof THREE.SkinnedMesh)) to.add(c);
    rig.group.position.copy(old.group.position); rig.group.rotation.copy(old.group.rotation); rig.group.visible = old.group.visible;
    old.group.removeFromParent(); old.mesh.geometry.dispose(); old.mesh.skeleton.dispose(); parent?.add(rig.group);
    this.rig = rig; this.thick = look.thin ?? 1;
  }
  turn(yaw: number, dt: number, k = 11) { this.yaw += wrap(yaw - this.yaw) * ease(k, dt); }
}
export class Goose extends Dog {
  constructor(mat: THREE.Material, x: number, z: number) { super('Ngỗng đầu làng', { fur: '', belly: '', accent: '', collar: '' }, mat, x, z, 0.4, makeGoose(mat, 1.35)); this.tall = 0.45; this.voice = 'goose'; }
  override sync(dt: number) { const g = this.rig.group; poseGoose(this.rig, this.pose, dt); g.position.set(this.x, this.y, this.z); g.rotation.y = this.yaw; }
}
/** A fight. eye = circling, wind = about to charge, rush = charging, daze = missed (bite now!), reel = just got bitten. gan = how many hits Mực can still take. */
export interface Foe { q: Dog; hp: number; max: number; gan: number; top: number; st: 'eye' | 'wind' | 'rush' | 'daze' | 'reel'; t: number; daze: number; dir: number; hit: boolean; again: boolean }
export interface ManDef { name: string; look: ManLook; x: number; z: number; yaw?: number; rest: ManMode; route?: number[][]; gives?: number; angry?: boolean; lick: string; lines?: string[] }
export class Man {
  mode: ManMode; t = 0; phase = 0; speed = 0; hold?: string; rig: Rig; x: number; z: number; yaw: number; home: P2; wp = 0; wait = 0; scare = 0; chase = 0; trail = 0; toss = 0; y = 0; stuck = 0; back = false; after = 0; gives: number; friend = false; greeted = -99; hiAt = -99; shopAt = -99; licked = -99; begged = -99; hidden = false; path: P2[] = [];
  constructor(public d: ManDef, mat: THREE.Material) { this.rig = makeMan(mat, d.look); this.x = d.x; this.z = d.z; this.home = { x: d.x, z: d.z }; this.yaw = d.yaw ?? 0; this.mode = d.rest; this.hold = d.look.hold; this.gives = d.gives ?? 0; }
  pos = () => V(this.x, this.y + (this.d.look.scale ?? 1) * (this.mode === 'sit' ? 1.5 : this.mode === 'slip' ? 1 : 1.88), this.z);
  go(mode: ManMode) { if (this.mode !== mode) { this.mode = mode; this.t = 0; } }
}
export interface Food { x: number; z: number; y: number; kind: string; val: number; back: number; steal?: boolean; drop?: boolean; /** Whose food it is (index in men). */ by?: number }
interface Poop { x: number; z: number; y: number; t: number }
/** A closed road loop sampled into points about half a metre apart, with rounded corners. */
interface Track { x: number[]; z: number[]; s: number[]; len: number }
function makeTrack(c: number[][], R = 3): Track {
  const P: number[][] = [], n = c.length;
  for (let i = 0; i < n; i++) {
    const a = c[(i + n - 1) % n], p = c[i], q = c[(i + 1) % n], u = [Math.sign(p[0] - a[0]), Math.sign(p[1] - a[1])], w = [Math.sign(q[0] - p[0]), Math.sign(q[1] - p[1])];
    const cx = p[0] - u[0] * R + w[0] * R, cz = p[1] - u[1] * R + w[1] * R, a0 = Math.atan2(-w[1], -w[0]), a1 = Math.atan2(u[1], u[0]);
    let da = a1 - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
    for (let k = 0; k <= 10; k++) { const t = a0 + (da * k) / 10; P.push([cx + Math.cos(t) * R, cz + Math.sin(t) * R]); }
  }
  const x: number[] = [], z: number[] = [], s: number[] = []; let len = 0;
  for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; const d = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.round(d / 0.5)); for (let j = 0; j < k; j++) { x.push(a[0] + ((b[0] - a[0]) * j) / k); z.push(a[1] + ((b[1] - a[1]) * j) / k); s.push(len + (d * j) / k); } len += d; }
  return { x, z, s, len };
}
/** Point and heading at distance d along the loop, on the right-hand lane. */
function onTrack(t: Track, d: number) {
  d = ((d % t.len) + t.len) % t.len; let lo = 0, hi = t.s.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (t.s[m] <= d) lo = m; else hi = m - 1; }
  const j = (lo + 1) % t.s.length, f = (d - t.s[lo]) / Math.max(1e-6, (j === 0 ? t.len : t.s[j]) - t.s[lo]), dx = t.x[j] - t.x[lo], dz = t.z[j] - t.z[lo], y = Math.atan2(dx, dz);
  return { x: t.x[lo] + dx * f - Math.cos(y) * 0.9, z: t.z[lo] + dz * f + Math.sin(y) * 0.9, y };
}
interface Bike { tr?: Track; s0?: number; mesh: THREE.Mesh; s: number; v: number; wait: number; off: number; offT: number; delay: number; asleep: boolean; honked: number; x: number; z: number; yaw: number }
export interface Mission { id: string; note?: string; title: string; text: () => string; prog: () => string; done: () => boolean; at?: () => P2 | null; start?: () => void; sky: number }

/** Noises of a fight: start, about to charge, charging, bitten, shrugging a bite off. */
export function cry(q: Dog, k: 'start' | 'wind' | 'rush' | 'hurt' | 'tough') {
  if (q.voice === 'goose') return k === 'wind' ? sfx.hissGoose() : sfx.honkGoose(k === 'hurt' ? 0.5 : k === 'tough' ? 0.6 : 1);
  if (q.voice === 'cat') return k === 'wind' ? sfx.hissGoose() : sfx.meow(k === 'hurt' ? 1.4 : 0.7);
  if (q.voice === 'pig') return sfx.oink(k === 'hurt' ? 1.6 : 0.8);
  if (q.voice === 'man') return k === 'hurt' ? sfx.slap() : k === 'rush' ? sfx.whoosh() : sfx.grr(0.4);
  if (k === 'rush') sfx.bark(0.8, 0.8); else if (k === 'hurt') sfx.yelp(); else sfx.grr();
}
export const shape = (f: (b: Batch) => void) => { const b = new Batch(); f(b); return b.single(); };
const SKY = [
  { top: '#4aa3dd', low: '#ffeec4', fog: '#e6e6cf', sun: '#ffe2ad', si: 2.9, hemi: '#f4f6ff', gnd: '#b59a70', hi: 2.15, dir: [38, 34, 26] }, // morning
  { top: '#3f97d3', low: '#d3ecf2', fog: '#cfe4e4', sun: '#fff2d6', si: 3.1, hemi: '#ffffff', gnd: '#b8a274', hi: 2.1, dir: [18, 52, 16] }, // noon
  { top: '#5a86c4', low: '#ffbb74', fog: '#f0c696', sun: '#ffab5c', si: 3.1, hemi: '#ffe6d2', gnd: '#a07c58', hi: 1.85, dir: [-46, 24, 18] }, // afternoon
  { top: '#101b3e', low: '#3c4a7c', fog: '#26325c', sun: '#a9bdff', si: 1.5, hemi: '#9fb0f0', gnd: '#3c3c5a', hi: 1.6, dir: [26, 40, 22] }, // night
  { top: '#54679f', low: '#ffb9a0', fog: '#dcb0a8', sun: '#ffc6a0', si: 2.2, hemi: '#cfd4f2', gnd: '#8a7a78', hi: 1.8, dir: [52, 16, 34] }, // first light
  { top: '#c3ccd0', low: '#dfe5e4', fog: '#d5dcdc', sun: '#f0f4f4', si: 1.2, hemi: '#ffffff', gnd: '#a8aca6', hi: 2.5, dir: [18, 52, 16], far: 34 }, // mountain mist
];

export class Game {
  scene = new THREE.Scene();
  started = false; paused = false; over = false;
  score = 0; best = 0; combo = 0; comboT = 0; time = 0;
  belly = 22; bladder = 45; power = 100; ammo = 0;
  /** Health 0 to 100. Saved; hits take it down, rest and food bring it back; at 0 the dog faints and wakes up at the bed. */
  hp = 100;
  n = { spoil: 0, shoo: 0, lick: 0, hop: 0, eat: 0, mark: 0, chorus: 0, gio: 0, slip: 0, dodge: 0, bark: 0, sleep: 0, scare: 0, met: 0, leg: 0, win: 0, goose: 0, ga: 0, kids: 0, guard: 0, house: 0 };
  /** Finished missions, by id. */
  did = new Set<string>();
  mi = 0; protected jobDone = 0; protected b0 = { ...this.n };
  protected vy = 0; protected air = false; protected jumpBuf = 0; protected dash = false; protected idleT = 0; protected overWall = false; protected hopCd = 0; protected feastT = 0; protected fov = 0; protected goal: P2 | null = null;
  /** First person (through Mực's eyes) is the normal view; the other one is a chase camera. */
  fps = false; protected tilt = -0.04; protected vyaw = 0; protected vtilt = 0; protected eyeOff = V(0, 0.85, 0.37); protected mdir = 0; protected lid = 0; protected camY = 0; protected moon!: THREE.Mesh; protected dirty = 0; protected groomAt = -99; protected vangPal = 0;
  /** Id of the current mission. */
  get mid() { return this.missions[this.mi].id; }
  dog!: Dog; ven!: Dog; vang!: Dog; lu!: Dog; bong!: Dog; goose!: Dog; protected dogs: Dog[] = []; protected pups: Dog[] = [];
  /** The two dog catchers, their baits and the escape game (see catchers.ts). */
  catchers!: Catchers;
  foe: Foe | null = null; protected foeCd = 0; protected soft = 0; protected hdogs: HDog[] = [];
  love = { step: 0, t: 0 }; protected nest!: THREE.Mesh;
  /** Night watch: visitor i, who is on the way in, back out, or into the house. */
  guard = { i: 0, m: null as Man | null, wait: 0, wp: 0, go: 'in' as 'in' | 'back' | 'home', talk: 0 }; protected guests: Man[] = [];
  /** Things that happen a moment later, on the game's own clock. */
  protected soon: { t: number; f: () => void }[] = [];
  protected act: { type: string; t: number; dur: number; to?: Food | Man | Dog; mark?: Mark; fired?: boolean; /** What happens when it is over (maps 3 to 6). */ then?: () => void; /** A friendly visit instead of begging. */ mood?: 'greet' | 'play' } | null = null;
  protected men: Man[] = []; protected foods: Food[] = []; protected poops: Poop[] = []; protected bikes: Bike[] = []; protected hens: { x: number; z: number; yaw: number; v: number; t: number; y: number; vy: number; home: P2; duck?: boolean }[] = [];
  protected shoes: { m: THREE.Mesh; v: THREE.Vector3; on: boolean; from?: Man }[] = [];
  protected carry = ''; protected gioMesh: THREE.Mesh; protected boneMesh: THREE.Mesh; protected winded = false;
  protected chain = 0; protected barkAt = -9; protected chorusAt = -99; protected trail: P2[] = [];
  protected inst: Record<string, THREE.InstancedMesh> = {}; protected bits: { p: THREE.Vector3; v: THREE.Vector3; t: number; life: number; s: number; g: number; c: THREE.Color }[] = []; protected bitI = 0;
  camYaw = 0; protected camPos = V(); protected aim = V(); protected shake = 0;
  protected sun = new THREE.DirectionalLight(); protected hemi = new THREE.HemisphereLight(); protected dome!: THREE.Mesh; protected skyI = -1; protected skyTo = 0; protected skyK = 1; protected skyFrom: Record<string, THREE.Color> = {};
  protected arrow!: THREE.Mesh; protected cut: { t: number; i: number; shot?: boolean } | null = null; protected thief!: THREE.Mesh; protected venTalk = 0; protected hintT = 0; protected snore = 0;
  protected missions: Mission[];
  /** Side quests (built when the game starts), the extra story steps, and what Mực has done toward them. */
  quests: Quest[] = []; storyQ: Quest[] = []; sq = { d: new Set<string>(), p: {} as Record<string, number>, k: new Set<string>() }; private qq: Quest[] = []; private qqT = 0; private qT = 0; private seenAct: unknown = null;
  /** The other players, when playing together. */
  gang: Pals | null = null; protected nipT = 0; protected mineC = new THREE.Color('#ffc72e');

  protected mats!: Record<Tex, THREE.Material>;
  /** Where this map keeps its save. */
  protected get key() { return KEY; }
  /** Said under the first mission title. */
  protected hello = 'Bà Nụ gọi dậy rồi kìa';
  /** Doorstep where a mine is worth more, and who gets angry. */
  protected gate = { x: 3, z: 20, label: 'Ngay cổng bà Lụa!', who: 2, cry: 'Lại ị cổng nhà bà!' };
  /** The rival's round when he has nothing to re-mark. */
  protected vangWay: P2[] = [{ x: 20, z: 3 }, { x: 3.2, z: 5 }, { x: 4, z: -6 }, { x: 8, z: -5 }];
  protected vangReach(m: Mark) { return onLaneish(m); }
  constructor(protected camera: THREE.PerspectiveCamera, protected renderer: THREE.WebGLRenderer) {
    this.mats = this.place(); const mats = this.mats, mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.scene.fog = new THREE.Fog('#ffffff', 45, 175); this.scene.add(this.sun, this.sun.target, this.hemi);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); const sc = this.sun.shadow.camera; sc.left = sc.bottom = -SHADOW.half; sc.right = sc.top = SHADOW.half; sc.near = 1; sc.far = 240; this.sun.shadow.bias = -0.0012; this.sun.shadow.normalBias = 0.05;
    this.buildDome(); this.cast(mat);

    const g = shape, inst = this.many.bind(this);
    inst('bowl', g((b) => { for (let i = 0; i < 9; i++) b.ball(Math.cos(i * 2.4) * 0.11 * (i % 3), 0, Math.sin(i * 2.4) * 0.11 * (i % 3) * 0.8, 0.09, 0.06, 0.09, i % 4 ? '#fff8e6' : '#d98a32', { det: 0 }); }), 1);
    inst('bone', g((b) => { b.bar([-0.16, 0.08, 0], [0.16, 0.08, 0], 0.035, '#fff6de', 6); for (const s of [-1, 1]) for (const q of [-1, 1]) b.ball(s * 0.18, 0.08, q * 0.04, 0.055, 0.05, 0.05, '#fff6de'); }), 24);
    inst('banhmi', g((b) => { b.ball(0, 0.09, 0, 0.24, 0.085, 0.09, '#dc9440'); for (let i = -1; i <= 1; i++) b.box(i * 0.1, 0.16, 0, 0.02, 0.02, 0.11, '#f8dca0', { ry: 0.5 }); b.box(0, 0.06, 0.085, 0.36, 0.03, 0.02, '#6fae3a'); }), 12);
    const gio = g((b) => { b.cyl(0, -0.17, 0, 0.09, 0.09, 0.34, 9, '#4f8a35').cyl(0, 0.17, 0, 0.082, 0.082, 0.015, 9, '#f2c3a6').cyl(0, -0.08, 0, 0.095, 0.095, 0.015, 9, '#e8d8a0').cyl(0, 0.06, 0, 0.095, 0.095, 0.015, 9, '#e8d8a0'); });
    inst('gio', gio, 1); inst('ga', g((b) => { b.ball(0, 0.07, 0, 0.12, 0.09, 0.09, '#c9762a').bar([0.08, 0.07, 0], [0.24, 0.09, 0], 0.025, '#fff1d6', 5).ball(0.25, 0.09, 0, 0.035, 0.035, 0.035, '#fff1d6', { det: 0 }); }), 6);
    inst('ran', g((b) => { b.ball(0, 0.08, 0, 0.1, 0.085, 0.1, '#cf8226'); }), 6);
    const ring = new THREE.RingGeometry(0.34, 0.44, 22); ring.rotateX(-Math.PI / 2); inst('ring', ring, 34, new THREE.MeshBasicMaterial({ color: '#ffe14d', transparent: true, opacity: 0.85, depthWrite: false }));
    const disc = new THREE.CircleGeometry(1, 16); disc.rotateX(-Math.PI / 2);
    inst('blob', disc, 90, new THREE.MeshBasicMaterial({ color: '#1a0e08', transparent: true, opacity: 0.32, depthWrite: false })).renderOrder = 1;
    inst('puddle', disc, marks.length + 8, new THREE.MeshBasicMaterial({ color: '#f5d21f', transparent: true, opacity: 0.72, depthWrite: false })).renderOrder = 1;
    inst('flag', g((b) => { b.bar([0, 0, 0], [0, 0.85, 0], 0.02, '#4a2a1c', 4).quad(V(0.02, 0.85, 0), V(0.02, 0.5, 0), V(0.46, 0.6, 0), V(0.46, 0.76, 0), '#ffffff'); b.ball(0.2, 0.665, 0, 0.055, 0.045, 0.02, '#2a1510', { det: 0 }); for (let i = -1; i <= 1; i++) b.ball(0.2 + i * 0.055, 0.735 - Math.abs(i) * 0.012, 0, 0.02, 0.025, 0.018, '#2a1510', { det: 0 }); }), marks.length);
    inst('poop', g((b) => { b.cyl(0, 0, 0, 0.13, 0.1, 0.07, 9, '#6b3f1f').cyl(0.01, 0.06, 0, 0.1, 0.065, 0.06, 9, '#7a4a26').cyl(0, 0.11, 0.01, 0.065, 0.01, 0.09, 8, '#895630'); }), 24);
    inst('hen', g((b) => { b.ball(0, 0.2, 0, 0.12, 0.12, 0.17, '#c9702c').ball(0, 0.27, -0.17, 0.05, 0.12, 0.07, '#3a2a30').ball(0, 0.35, 0.14, 0.065, 0.08, 0.065, '#d98a3c').cyl(0, 0.41, 0.14, 0.03, 0.03, 0.06, 5, '#d5281e').cyl(0, 0.32, 0.2, 0.025, 0.004, 0.07, 4, '#f0b92c', { rx: 1.57 }); for (const s of [1, -1]) b.bar([s * 0.05, 0, 0.02], [s * 0.05, 0.12, 0], 0.012, '#e0a52c', 4); }), 9);
    inst('duck', g((b) => { b.ball(0, 0.1, 0, 0.15, 0.12, 0.24, '#fbf7ea').ball(0, 0.32, 0.17, 0.075, 0.08, 0.08, '#fbf7ea').cyl(0, 0.12, 0.15, 0.05, 0.045, 0.18, 6, '#fbf7ea').box(0, 0.29, 0.26, 0.07, 0.025, 0.1, '#f0a52c'); }), 4);
    inst('bit', new THREE.IcosahedronGeometry(1, 0), 150, new THREE.MeshBasicMaterial());
    for (let i = 0; i < 150; i++) this.bits.push({ p: V(), v: V(), t: 1, life: 1, s: 0, g: 0, c: new THREE.Color('#fff') });
    const bikeMat = mats.plain;
    this.traffic();
    this.thief = new THREE.Mesh(g((b) => { motorbike(b, '#1d1d22', { shirt: '#26262c', hat: '#131316' }); b.box(0, 0.74, -0.95, 0.62, 0.05, 0.85, '#5a5f66'); for (let i = 0; i <= 5; i++) for (const s of [-1, 1]) b.bar([s * 0.31, 0.76, -1.36 + i * 0.165], [s * 0.31, 1.5, -1.36 + i * 0.165], 0.014, '#9aa1a8', 4); for (let i = 0; i <= 4; i++) b.bar([-0.31 + i * 0.155, 0.76, -1.37], [-0.31 + i * 0.155, 1.5, -1.37], 0.014, '#9aa1a8', 4); b.box(0, 1.5, -0.95, 0.66, 0.04, 0.88, '#5a5f66'); }), bikeMat);
    this.thief.scale.setScalar(1.12); this.thief.visible = false; this.scene.add(this.thief);
    const shoe = g((b) => { b.ball(0, 0, 0, 0.08, 0.025, 0.18, '#2f6fae').box(0, 0.02, 0.05, 0.14, 0.04, 0.04, '#f2b92c'); });
    for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(shoe, bikeMat); m.visible = false; this.scene.add(m); this.shoes.push({ m, v: V(), on: false }); }
    this.gioMesh = new THREE.Mesh(gio, bikeMat); this.gioMesh.rotation.z = Math.PI / 2; this.gioMesh.position.set(0, -0.055, 0.27); this.gioMesh.visible = false; this.dog.rig.bones.head.add(this.gioMesh);
    this.boneMesh = new THREE.Mesh(this.inst.bone.geometry, bikeMat); this.boneMesh.position.set(0, -0.13, 0.25); this.boneMesh.visible = false; this.dog.rig.bones.head.add(this.boneMesh);
    const ar = new THREE.ConeGeometry(0.34, 0.7, 4); ar.rotateX(Math.PI); this.arrow = new THREE.Mesh(ar, new THREE.MeshBasicMaterial({ color: '#ffc72e', fog: false })); this.arrow.visible = false; this.scene.add(this.arrow);

    this.missions = this.jobs(); this.injectStory();
    this.moon = new THREE.Mesh(new THREE.CircleGeometry(9, 28), new THREE.MeshBasicMaterial({ color: '#fff4cf', fog: false })); this.moon.position.set(14, 92, 150); this.moon.lookAt(0, 0, 0); this.moon.visible = false; this.scene.add(this.moon);
    this.catchers = new Catchers({
      scene: this.scene, dog: this.dog, mat,
      newMan: (d) => new Man(d, mat),
      calm: () => { this.endAct(); if (this.foe) this.endFoe(); this.dash = false; },
      score: () => this.score, addScore: (n) => { this.score = Math.max(0, this.score + n); this.best = Math.max(this.best, this.score); this.save(); },
      steer: (yaw) => { this.camYaw = this.vyaw = this.mdir = yaw; },
      lift: () => this.lift, fps: () => this.fps, view: (f) => this.setView(f), pause: (on) => { this.paused = on; }, map: () => this.mapId, edible: () => this.foods.filter((f) => !f.drop).length, breath: () => { this.power = 100; this.winded = false; },
      burst: (p, c, n, sp, size, g, life) => this.burst(p, c, n, sp, size, g, life),
      home: () => { const d = this.dog; d.x = BED.x; d.z = BED.z; d.y = standY(d.x, d.z, 2); d.v = 0; this.camYaw = this.vyaw = this.mdir = d.yaw; this.trail.length = 0; },
    });
    this.setSky(0, true); this.load(); this.fps = Game.savedView();
    this.camYaw = 2.5; this.titleCam(0);
  }

  // ------------------------------------------------------------------ what is special about this map (Hem overrides these)
  /** Builds the scenery. */
  protected place() { const { mats, nest } = buildWorld(this.scene); this.nest = nest; return mats; }
  /** Dogs, people, food and animals. */
  protected cast(mat: THREE.Material) {
    this.dog = new Dog('Mực', myLook(), mat, -8.2, 20.4, 0.5);
    this.ven = new Dog('Vện', { fur: brindle, belly: '#e8d2ae', accent: '#d6a566', collar: '#1f7fb0', floppy: true }, mat, -0.9, 14.6, -2.2);
    this.vang = new Dog('Vàng', { fur: '#dca445', belly: '#f7e6bf', accent: '#f1d79c', collar: '#3b3b3f', scale: 1.12, thin: 1.12 }, mat, 20, 3.2);
    this.lu = new Dog('Lu', { fur: '#a9a39a', belly: '#e6e2da', accent: '#d6d1c7', collar: '#7a5a3a', floppy: true, scale: 1.05, thin: 1.25 }, mat, 11.6, -14.6, 0.9);
    this.bong = new Dog('Bông', { fur: '#f6efe2', belly: '#ffffff', accent: '#f0c9ae', collar: '#e0487f', bow: '#e0487f', scale: 0.95 }, mat, 13.5, 20.6, -1.6);
    this.goose = new Goose(mat, -4.5, 47);
    this.dogs = [this.dog, this.ven, this.vang, this.lu, this.bong, this.goose]; for (const d of this.dogs) this.scene.add(d.rig.group);
    this.pups = [{ fur: '#38333c', belly: '#efe0c4' }, { fur: '#f6efe2', belly: '#ffffff' }, { fur: (x: number, _y: number, z: number) => (Math.sin(z * 8 + x * 5) > 0.1 ? '#38333c' : '#f6efe2'), belly: '#ffffff' }].map((c, i) => new Dog('Cún', { ...c, accent: '#d9a273', collar: ['#d5402b', '#e0487f', '#1f7fb0'][i], floppy: i !== 1, scale: 0.5 }, mat, 0, 0));
    for (const p of this.pups) { p.hidden = true; this.scene.add(p.rig.group); }
    this.lu.pose.mode = 'sleep'; this.ven.pose.mode = 'sit';
    // House dogs: 1 to 3 per yard, at most two breeds a yard
    HOUSES.forEach(([x0, z0, x1, z1, side, g], h) => {
      const home = side === 'N' ? { x: g, z: z0 + 4 } : side === 'S' ? { x: g, z: z1 - 4 } : side === 'W' ? { x: x0 + 4, z: g } : { x: x1 - 4, z: g }, n = 1 + Math.floor(Math.random() * 3), A = Math.floor(Math.random() * BREEDS.length), B = Math.random() < 0.5 ? A : Math.floor(Math.random() * BREEDS.length);
      for (let i = 0; i < n; i++) {
        const ix = (o: number) => Math.floor(Math.random() * o), dress: Dress = { breed: i % 2 ? B : A, fur: ix(COATS.length), fur2: ix(COATS.length), pattern: ix(PATTERNS.length), collar: ix(COLLARS.length), extra: ix(3) };
        const out = side === 'N' ? { x: g, z: z0 - 2.5 } : side === 'S' ? { x: g, z: z1 + 2.5 } : side === 'W' ? { x: x0 - 2.5, z: g } : { x: x1 + 2.5, z: g };
        const o = (i - (n - 1) / 2) * 1.3, dog = new Dog(DOG_NAMES[(h * 3 + i) % DOG_NAMES.length], lookOf(dress), mat, home.x + (side === 'N' || side === 'S' ? o : 0), home.z + (side === 'E' || side === 'W' ? o : 0), Math.random() * 6);
        this.dogs.push(dog); this.scene.add(dog.rig.group); this.hdogs.push({ dog, house: h, home, rect: { x0, z0, x1, z1 }, cd: 0, st: 'yard', to: null, t: Math.random() * 4, bark: 2 + Math.random() * 4, key: `${h}:${i}`, out, hostile: hostility(h, i), scared: 0, legs: [], trail: [], stuck: 0, met: false });
      }
    });

    // People
    const sv = (i: number) => ({ rest: 'idle' as const, x: STALLS[i].cx, z: STALLS[i].cz - STALLS[i].f * 0.85, yaw: STALLS[i].f > 0 ? 0 : Math.PI });
    const men: ManDef[] = [
      { name: 'Bà Nụ', look: { shirt: '#8a4f7d', pants: '#22201f', hair: '#8d8580', hat: 'bun', hold: 'broom' }, x: -12, z: 20.5, rest: 'sweep', yaw: 0.6, route: [[-12, 20.5], [-17, 23.5], [-10, 22.5]], gives: 2, lick: 'Gớm, nước dãi không à!', lines: ['Mực ơi, cơm ở bát kia kìa.', 'Quét mãi không hết lá.', 'Trông nhà cẩn thận nhé con.'] },
      { name: 'Ông trưởng thôn', look: { shirt: '#f1ece0', pants: '#39424f', hat: 'cap', belly: 1.35 }, x: -17.4, z: -6.2, rest: 'idle', yaw: 2.2, angry: true, lick: 'Ơ kìa... ừ thì ngoan.', lines: ['Hôm nay nhà có cỗ, vui quá!', 'Ai trông mâm giò hộ cái!', 'Đừng để chó vào sân nhé!'] },
      { name: 'Bà Lụa', look: { shirt: '#2f7d6a', pants: '#2a2523', hat: 'non', hold: 'broom' }, x: 7, z: 20, rest: 'idle', yaw: -1.5, angry: true, route: [[7, 20], [9.5, 24], [6, 15.5]], lick: 'Tránh ra! ...Mà cũng dễ thương.', lines: ['Đứa nào ị trước cổng nhà bà?', 'Vại cà của bà đấy, tránh ra!', 'Xóm này lắm chó quá.'] },
      { name: 'Cô Thắm bánh rán', look: { shirt: '#e58a2e', pants: '#3b2b52', hat: 'non', hold: 'tray' }, x: -1.3, z: 27, rest: 'idle', gives: 3, route: [[-1.3, 27], [-1.3, 8], [6, 2.9], [18, 2.9], [6, 2.9], [-1.3, 8], [-1.3, 33], [-1.2, 48], [-1.3, 33]], lick: 'Nhột! Đổ hết bánh bây giờ!', lines: ['Bánh rán nóng đây!', 'Ai bánh rán nào!'] },
      { name: 'Ông Tư', look: { shirt: '#6d8fb3', pants: '#4b4540', hair: '#e9e6e0', hold: 'fan' }, x: 6.9, z: 44.5, rest: 'sit', yaw: Math.PI, gives: 1, lick: 'Hà hà, nhột chân ông!', lines: ['Làm chén trà đã.', 'Hồi ông còn trẻ, chó khôn lắm.', 'Nóng thế không biết.'] },
      { name: 'Anh Tuấn', look: { shirt: '#3c78c2', pants: '#2d333d', hold: 'phone' }, x: -1.0, z: -20, rest: 'idle', route: [[-1.0, -26], [-1.0, 30]], lick: 'Khoan em, có con chó đang hôn anh.', lines: ['Alo? Sóng yếu quá.', 'Để anh chuyển khoản.', 'Ờ ờ, anh đang nhìn đường mà.'] },
      { name: 'Thằng Tí', look: { shirt: '#d5402b', pants: '#2f6fae', scale: 0.72 }, x: 8, z: -4.5, rest: 'idle', gives: 1, route: [[8, -4.5], [14, -7], [12, -12.5], [5.5, -15], [4.5, -7]], lick: 'Hí hí! Nữa đi, nữa đi!', lines: ['Mực ơi, ra đây!', 'Chó ơi là chó!', 'Đuổi bắt không?'] },
      { name: 'Cô Ba tạp hoá', look: { shirt: '#c04a78', pants: '#3a3040', hat: 'bun' }, x: 16, z: -17.45, rest: 'idle', yaw: 0, gives: 1, lick: 'Liếm thế là trừ nợ à?', lines: ['Mua gì em ơi?', 'Con Mực còn nợ cô cái bánh.', 'Có pate mới về nè!'] },
      // The east bank (added last: saved friendships are kept by position in this list)
      { name: 'Bác Sáu câu cá', look: { shirt: '#b9a574', pants: '#5a4a3a', hair: '#cfcac0', hat: 'non', hold: 'rod' }, x: 73.6, z: -14, rest: 'sit', yaw: Math.PI / 2, gives: 1, lick: 'Khẽ thôi, cá nó nghe thấy!', lines: ['Cả buổi chưa dính con nào.', 'Câu cá cũng như tán gái, phải kiên nhẫn.', 'Suỵt! Cá cắn câu kìa... à nhầm, lá rơi.'] },
      { name: 'Cô Hoa gánh nước', look: { shirt: '#4f8f76', pants: '#2c2a33', hat: 'non', hair: '#2a2420' }, x: 52, z: 4, rest: 'idle', route: [[52, 4], [73, 4], [73, 9], [73, 4]], lick: 'Ơ hay, đổ nước bây giờ!', lines: ['Giếng đầu làng nước ngọt nhất vùng.', 'Gánh hai thùng mà mỏi cả vai.', 'Chó nhà ai đây, ngoan thế.'] },
      { name: 'Chú Ba xe ôm', look: { shirt: '#c9902b', pants: '#2d333d', hat: 'cap', cap: '#b8321f', hold: 'phone' }, x: 68, z: 7.4, rest: 'idle', yaw: -1.6, lick: 'Chú đang gọi khách, đừng liếm!', lines: ['Alo, anh đi đâu? Qua sông là chú chở.', 'Cầu mới, xe chạy êm ru.', 'Hôm nay vắng khách quá.'] },
      { name: 'Bé Na', look: { shirt: '#e0487f', pants: '#2f6fae', hair: '#2a2420', scale: 0.72 }, x: 62, z: 5, rest: 'idle', gives: 1, route: [[62, 5], [73, 7], [73, 0], [64, 2]], lick: 'Hí hí, nhột quá!', lines: ['Cây đa có ma thật không hả chó?', 'Qua cầu cùng Na đi!', 'Mực ơi, bắt tay nào!'] },
      { name: 'Ông Năm đánh cờ', look: { shirt: '#8a6f4f', pants: '#3a3a42', hair: '#ece9e2', hold: 'fan' }, x: 72.4, z: 9.5, rest: 'sit', yaw: Math.PI, gives: 1, lick: 'Hà, đang đi nước quan trọng!', lines: ['Chiếu tướng! ...à không, chưa.', 'Dưới gốc đa mát nhất làng.', 'Cụ đa này già hơn cả ông.'] },
      { name: 'Bà Sáu chăn vịt', look: { shirt: '#9a6a8a', pants: '#2a2523', hat: 'non', hold: 'broom' }, x: -24, z: 31, rest: 'idle', route: [[-24, 31], [-9, 31]], lick: 'Ối giời, nước dãi đầy tay!', lines: ['Vịt đâu, vịt ơi, về ao nào!', 'Chó đừng có đuổi vịt của bà.', 'Hôm nay vịt đẻ sai lắm.'] },
      // The bigger village (added last: saved friendships are kept by position in this list)
      { name: 'Bác Tâm thợ mộc', look: { shirt: '#8a6f4f', pants: '#3a3a42', hair: '#cfcac0', hat: 'cap', cap: '#b8321f' }, x: -60, z: 22, rest: 'idle', yaw: 0.8, gives: 1, lick: 'Khẽ thôi, bụi gỗ dính đầy mũi!', lines: ['Tấm ván này làm cái ổ cho mày nhé.', 'Nghề mộc phải tỉ mỉ.', 'Đừng tè vào đống ván của bác!'] },
      { name: 'Bé Bin', look: { shirt: '#3c78c2', pants: '#d5402b', hair: '#2a2420', scale: 0.72 }, x: -63, z: 12.5, rest: 'idle', gives: 1, route: [[-63, 12.5], [-62, 21], [-56, 19]], lick: 'Hí hí, ướt hết mặt!', lines: ['Mực ơi, chơi trốn tìm không?', 'Chạy đi chạy đi!', 'Bin có cái bóng này!'] },
      { name: 'Cô Lan dạy học', look: { shirt: '#5a86c4', pants: '#2c2a33', hair: '#2a2420', hold: 'phone' }, x: -60, z: -10, rest: 'idle', route: [[-60, -10], [-66, -6], [-56, -5]], lick: 'Ấy, cô đang chấm bài mà!', lines: ['Đứa nào chưa làm bài tập?', 'Chó cũng phải biết chữ chứ.', 'Một cộng một bằng mấy nhỉ?'] },
      { name: 'Ông Cả đọc báo', look: { shirt: '#6d8fb3', pants: '#4b4540', hair: '#e9e6e0', hold: 'fan' }, x: -66.6, z: -12, rest: 'sit', yaw: Math.PI, gives: 1, lick: 'Hừm, nhột chân!', lines: ['Tin hôm nay: có chó quậy.', 'Ngồi đây mát thật.', 'Đọc báo cũng như nhai trầu.'] },
      { name: 'Chú Sơn sửa xe', look: { shirt: '#4d6b3a', pants: '#2d333d', hat: 'cap', cap: '#3a3a3a' }, x: -83, z: 19, rest: 'idle', yaw: 1.5, lick: 'Tay dính nhớt, đừng liếm!', lines: ['Xe này còn chạy được, tin chú.', 'Bu-gi hỏng rồi.', 'Đừng tè vào xe chú nhé!'] },
      { name: 'Bà Tư bún riêu', look: { shirt: '#c04a78', pants: '#3a3040', hat: 'non', hold: 'tray' }, x: -90, z: 14, rest: 'idle', gives: 2, route: [[-90, 14], [-84, 13], [-92, 20]], lick: 'Trời, đổ hết bún bây giờ!', lines: ['Bún riêu nóng đây!', 'Cua đồng đấy, ngon lắm.', 'Mực ăn bún không?'] },
      { name: 'Ông Đồ Nhân', look: { shirt: '#3b3f5a', pants: '#f1ece0', hair: '#e9e6e0', hold: 'fan' }, x: -86, z: -12, rest: 'sit', yaw: 0, lick: 'Mực xấu, mực đổ...', lines: ['Xuân đến, ông viết câu đối.', 'Chữ Nhẫn đáng ngàn vàng.', 'Đừng đạp lên giấy của ông!'] },
      { name: 'Cô Yến may áo', look: { shirt: '#e58a2e', pants: '#3b2b52', hair: '#2a2420', hat: 'bun' }, x: -82, z: -8, rest: 'idle', gives: 1, route: [[-82, -8], [-90, -6], [-84, -12]], lick: 'Kim đâm vào tay bây giờ!', lines: ['Áo dài Tết may chưa xong.', 'Đo người mà cứ đứng im không được.', 'Chó có mặc áo không nhỉ?'] },
      { name: 'Chú Bảy làm vườn', look: { shirt: '#4f8f76', pants: '#5a4a3a', hat: 'non', hold: 'broom' }, x: -76.5, z: -45, rest: 'idle', route: [[-76.5, -45], [-50, -45], [-50, -54], [-76.5, -54]], lick: 'Nhột chưa kìa!', lines: ['Ổi năm nay sai quả.', 'Cây nào cũng phải tưới.', 'Chó đừng đào gốc ổi!'] },
      { name: 'Bà Bảy bán cá', look: { shirt: '#4f8f76', pants: '#2c2a33', hat: 'non' }, ...sv(0), gives: 1, lick: 'Tanh tưởi, đừng liếm!', lines: ['Cá tươi đây, cá tươi đây!', 'Cá rô đồng mới về.', 'Mực ơi, đừng nhìn cá nhà bà!'] },
      { name: 'Chú Tám thịt heo', look: { shirt: '#f1ece0', pants: '#3a3a42', hat: 'cap', cap: '#f1ece0', belly: 1.3 }, ...sv(1), gives: 1, lick: 'Ê, đừng liếm dao!', lines: ['Thịt ba chỉ đây!', 'Nạc vai đây, ai mua nào?', 'Xương này để dành cho chó đấy.'] },
      { name: 'Cô Mai bán rau', look: { shirt: '#2f7d4f', pants: '#3a3040', hat: 'non' }, ...sv(2), lick: 'Hí, nhột quá!', lines: ['Rau muống mới hái đây!', 'Cà chua ngon ngọt lắm.', 'Chó ơi, rau không ăn được đâu.'] },
      { name: 'Anh Hải trái cây', look: { shirt: '#f28c2e', pants: '#2d333d', hat: 'cap', cap: '#d5402b' }, ...sv(3), gives: 1, lick: 'Ha ha, nhột quá!', lines: ['Cam sành ngọt lịm đây!', 'Ăn thử không chị ơi?', 'Dưa hấu bổ đôi nè!'] },
      { name: 'Bác Tín bán dép', look: { shirt: '#7a4aa0', pants: '#4b4540', hair: '#cfcac0' }, ...sv(4), lick: 'Đừng cắn dép bác!', lines: ['Dép lào, dép tổ ong đây!', 'Dép này bền lắm, ném không hỏng.', 'Chó mà cắn dép là bác tính tiền.'] },
      { name: 'Bà Tám xôi', look: { shirt: '#e0487f', pants: '#2a2523', hat: 'non' }, ...sv(5), gives: 2, lick: 'Ối, nước dãi vào xôi!', lines: ['Xôi nóng đây, xôi nóng!', 'Xôi xéo, xôi đậu.', 'Lại đây bà cho miếng.'] },
      { name: 'Chú Lộc gà vịt', look: { shirt: '#b9402c', pants: '#3a3a42', hat: 'cap', cap: '#8a6f4f' }, ...sv(6), lick: 'Suỵt, gà nó sợ!', lines: ['Gà ta thả vườn đây!', 'Vịt mới về, béo lắm.', 'Mực đừng nhìn gà kiểu đó!'] },
      { name: 'Bà Hai bán chuối', look: { shirt: '#9a6a8a', pants: '#2a2523', hat: 'non' }, x: 40, z: -13.2, rest: 'sit', yaw: 0, gives: 1, lick: 'Ối giời, chuối nhà bà!', lines: ['Chuối tiêu chín cây đây!', 'Ăn một quả không?', 'Chó ngồi xa chuối ra nhé.'] },
      { name: 'Chị Nhàn đi chợ', look: { shirt: '#4f8f76', pants: '#3b2b52', hat: 'non', hold: 'tray' }, x: 27, z: -9.5, rest: 'idle', route: [[27, -9.5], [47, -9.5], [47, -17.5], [27, -17.5]], lick: 'Ấy, đổ giỏ bây giờ!', lines: ['Cân cho chị hai lạng.', 'Rau hôm nay tươi quá.', 'Bớt chút đi chú ơi!'] },
      { name: 'Cu Tủn', look: { shirt: '#f2c23c', pants: '#2f6fae', hair: '#2a2420', scale: 0.72 }, x: 30, z: -13, rest: 'idle', gives: 1, route: [[30, -13], [44, -19], [44, -8], [30, -8]], lick: 'Hí hí, nhột!', lines: ['Mẹ ơi mua kẹo cho con!', 'Mực ơi, chạy thi không?', 'Chợ đông quá trời!'] },
      { name: 'Bác Hai vá lưới', look: { shirt: '#b9a574', pants: '#5a4a3a', hair: '#cfcac0', hat: 'non', hold: 'net' }, x: 103, z: -11, rest: 'idle', yaw: 0.5, gives: 1, lick: 'Vướng lưới bây giờ!', lines: ['Lưới rách lại phải vá.', 'Cá dạo này khôn lắm.', 'Mực đừng chui vào lưới!'] },
      { name: 'Bé Sen', look: { shirt: '#e0487f', pants: '#f1ece0', hair: '#2a2420', scale: 0.72 }, x: 101.5, z: -14, rest: 'idle', gives: 1, route: [[101.5, -14], [110, -14], [110, -4], [101.5, -4]], lick: 'Hì hì, nhột!', lines: ['Mực ơi, qua cầu chưa?', 'Bên này sông vui lắm.', 'Sen có con diều to!'] },
      { name: 'Cô Liên nước mía', look: { shirt: '#3d6fa5', pants: '#2c2a33', hat: 'non' }, x: 123, z: -10.6, rest: 'idle', yaw: 0, gives: 1, lick: 'Nhột quá, nước mía đổ!', lines: ['Nước mía lạnh đây!', 'Thêm tắc không em?', 'Nóng thế này uống một ly.'] },
      { name: 'Thầy lang Tám', look: { shirt: '#f1ece0', pants: '#3a3a42', hair: '#e9e6e0', hold: 'fan' }, x: 105, z: 19, rest: 'sit', yaw: Math.PI, gives: 1, lick: 'Khụ khụ, nhột!', lines: ['Lá này chữa ho, lá này chữa đau bụng.', 'Chó có bệnh thì thầy cũng chữa.', 'Thuốc nam mà, từ từ mới hiệu.'] },
      { name: 'Anh Đạt thợ điện', look: { shirt: '#3c78c2', pants: '#2d333d', hat: 'cap', cap: '#f2c23c', hold: 'phone' }, x: 121, z: 15, rest: 'idle', yaw: Math.PI, lick: 'Coi chừng giật điện!', lines: ['Dây này chập rồi.', 'Mất điện là anh tới ngay.', 'Đừng tè vào cột điện!'] },
      { name: 'Cụ Mười nhai trầu', look: { shirt: '#6b4a3a', pants: '#2a2523', hair: '#ece9e2', hat: 'scarf' }, x: 141, z: 6, rest: 'sit', yaw: -Math.PI / 2, gives: 1, lick: 'Hà hà, cụ nhột!', lines: ['Hồi xưa bên này chỉ có đồng.', 'Cầu mới, đi lại sướng.', 'Lại đây cụ cho miếng bánh.'] },
      { name: 'Anh Vũ đánh cá', look: { shirt: '#4f8f76', pants: '#5a4a3a', hat: 'non', hold: 'rod' }, x: 86.6, z: -2, rest: 'sit', yaw: -Math.PI / 2, gives: 1, lick: 'Suỵt, cá chạy mất!', lines: ['Bên này sông cá nhiều hơn.', 'Ngồi chiếu câu mới thoải mái.', 'Mực ngồi xuống đây nào.'] },
      { name: 'Bác Bảy cày ruộng', look: { shirt: '#8a6f4f', pants: '#5a4a3a', hair: '#cfcac0', hat: 'non', hold: 'broom' }, x: -72, z: 90, rest: 'idle', route: [[-72, 90], [-52, 90]], lick: 'Bùn dính đầy tay!', lines: ['Trâu ơi ta bảo trâu này!', 'Cày sâu cuốc bẫm.', 'Vụ này lúa tốt lắm.'] },
      { name: 'Cô Tư cấy lúa', look: { shirt: '#c9902b', pants: '#2c2a33', hat: 'non', hair: '#2a2420' }, x: -46, z: 64, rest: 'idle', gives: 1, route: [[-46, 64], [-34, 64], [-34, 72], [-46, 72]], lick: 'Ối, bùn bắn tung toé!', lines: ['Cấy lúa phải thẳng hàng.', 'Mỏi lưng quá đi thôi.', 'Chó đừng giẫm lên mạ!'] },
      { name: 'Chú Hai chăn trâu', look: { shirt: '#b9a574', pants: '#4b4540', hat: 'non', hold: 'fan' }, x: -10.5, z: 65, rest: 'sit', yaw: 0, gives: 1, lick: 'Hà, nhột chân chú!', lines: ['Trâu nhà chú hiền lắm.', 'Ngồi bờ ruộng mát nhất.', 'Mực đừng trêu trâu nhé.'] },
      { name: 'Bé Tèo bắt châu chấu', look: { shirt: '#d5402b', pants: '#3a3a42', hair: '#2a2420', scale: 0.72, hold: 'net' }, x: 6, z: 64, rest: 'idle', gives: 1, route: [[6, 64], [20, 64], [20, 74], [6, 74]], lick: 'Hí hí, đừng làm châu chấu chạy!', lines: ['Bắt được con to lắm!', 'Mực giúp Tèo đi!', 'Châu chấu nhảy cao hơn Mực.'] },
      { name: 'Bà Mười gánh lúa', look: { shirt: '#9a6a8a', pants: '#2a2523', hat: 'non', hold: 'tray' }, x: -1.6, z: 62, rest: 'idle', route: [[-1.6, 62], [-1.6, 106]], lick: 'Ối giời, đổ gánh bây giờ!', lines: ['Gánh lúa nặng quá.', 'Đi nhanh kẻo nắng.', 'Tránh đường cho bà!'] },
      { name: 'Anh Bảy bắt cua', look: { shirt: '#3c78c2', pants: '#5a4a3a', hat: 'non', hold: 'net' }, x: 30, z: 64, rest: 'idle', gives: 1, route: [[30, 64], [40, 66], [34, 72]], lick: 'Cua chạy mất rồi!', lines: ['Cua đồng béo lắm mùa này.', 'Suỵt, cua nghe thấy đó.', 'Mực bắt cua thử không?'] },
      { name: 'Ông Ba giữ chòi', look: { shirt: '#6d8fb3', pants: '#4b4540', hair: '#e9e6e0', hat: 'non', hold: 'fan' }, x: -36, z: 79.6, rest: 'sit', yaw: 0, gives: 1, lick: 'Ha ha, đang canh lúa mà!', lines: ['Chim sẻ nó ăn lúa tợn lắm.', 'Ông canh chòi từ bé.', 'Bù nhìn còn không doạ nổi chúng.'] },
      // The dike road and the ring road: people who walk a long way (added last, so saved friendships keep their numbers)
      { name: 'Bà Chín gánh rau', look: { shirt: '#4f8f76', pants: '#2c2a33', hat: 'non', hold: 'tray' }, x: -88, z: 58.2, rest: 'idle', gives: 1, route: [[-88, 58.2], [70, 58.2]], lick: 'Ối, đổ gánh rau bây giờ!', lines: ['Đường đê dài mà gánh nặng.', 'Ra chợ sớm mới bán được giá.', 'Chó ơi, rau không ăn được đâu.'] },
      { name: 'Chú Ba dắt trâu', look: { shirt: '#8a6f4f', pants: '#5a4a3a', hat: 'non', hold: 'fan' }, x: 72, z: 58.4, rest: 'idle', route: [[72, 58.4], [-20, 58.4]], lick: 'Hà, nhột chân chú!', lines: ['Đi chậm thôi, trâu nhà chú nó mệt.', 'Đê này chú đi từ hồi bé.', 'Mực đừng sủa, trâu sợ đấy.'] },
      { name: 'Bé Ti đi học', look: { shirt: '#f1ece0', pants: '#2f6fae', hair: '#2a2420', scale: 0.72, hold: 'fan' }, x: 30, z: 52.4, rest: 'idle', gives: 1, route: [[30, 52.4], [-60, 52.4], [-60, 58.3], [60, 58.3], [60, 52.4]], lick: 'Hí hí, nhột quá!', lines: ['Con chó đi học với em không?', 'Trễ học bây giờ!', 'Mực chạy nhanh thế!'] },
      { name: 'Cô Hạnh đi chợ sớm', look: { shirt: '#e58a2e', pants: '#3b2b52', hat: 'non', hold: 'tray' }, x: -73.4, z: 40, rest: 'idle', route: [[-73.4, 40], [-73.4, 6], [48, 6.2], [50.6, 40], [-72, 51]], lick: 'Ấy, đổ giỏ bây giờ!', lines: ['Vòng quanh làng cho khỏe.', 'Sáng nay chợ đông lắm.', 'Mực đi chợ không?'] },
      { name: 'Ông Tư xách lồng chim', look: { shirt: '#6d8fb3', pants: '#4b4540', hair: '#e9e6e0', hat: 'cap', cap: '#3a3a3a', hold: 'fan' }, x: 76.4, z: 62, rest: 'idle', gives: 1, route: [[76.4, 62], [76.4, 108], [76.4, 70]], lick: 'Khẽ thôi, chim nó sợ!', lines: ['Chim họa mi hót hay lắm.', 'Sáng nào ông cũng ra đê.', 'Gió đồng mát quá!'] },
      { name: 'Anh Lâm chạy bộ', look: { shirt: '#3c78c2', pants: '#2d333d', hair: '#2a2420', hold: 'phone' }, x: -70, z: 52.2, rest: 'idle', route: [[-70, 52.2], [48, 52.2], [50.5, 8], [-72, 6.2]], lick: 'Khoan, đang đo nhịp tim!', lines: ['Chạy bộ buổi sáng, khỏe người.', 'Mực đua với anh không?', 'Đường vòng này vừa đủ năm cây.'] },
      { name: 'Bác Sáu gánh rơm', look: { shirt: '#b9a574', pants: '#5a4a3a', hat: 'non', hold: 'broom' }, x: 2, z: 100, rest: 'idle', route: [[2, 100], [-70, 95], [-75, 62], [2, 64]], lick: 'Rơm bay tứ tung rồi!', lines: ['Rơm nặng hơn nhìn thấy.', 'Mai lúa chín, bận lắm.', 'Mực tránh ra cho bác đi.'] },
    ];
    // Vendors pace behind their counters and the quiet ones potter about, so nobody just stands there. (Routes only: list order and saved friendships stay the same.)
    for (const d of men.slice(men.findIndex((q) => q.name === 'Bác Tâm thợ mộc'))) {
      if (d.route || d.rest !== 'idle' || d.look.hold === 'phone') continue;
      const st = STALLS.find((t) => Math.abs(t.cx - d.x) < 0.01);
      d.route = st ? [[d.x - 1.0, d.z], [d.x + 1.0, d.z]] : [[d.x, d.z], [d.x + 1.6, d.z + 0.8], [d.x - 0.4, d.z + 1.8], [d.x - 1.5, d.z + 0.6]];
    }
    this.men = men.map((d) => new Man(d, mat)); for (const m of this.men) this.scene.add(m.rig.group);

    const guest = (name: string, look: ManLook) => { const m = new Man({ name, look, x: 500, z: 500, rest: 'idle', lick: '' }, mat); m.hidden = true; this.scene.add(m.rig.group); return m; };
    this.guests = [
      guest('Shipper', { shirt: '#e8772e', pants: '#2d333d', hat: 'cap', cap: '#e8772e', back: '#2f7d4f' }),
      guest('Tên trộm', { shirt: '#26262c', pants: '#1b1b20', hat: 'cap', cap: '#131316', mask: true }),
      guest('Ông thông gia', { shirt: '#5a4a9c', pants: '#f1ece0', hair: '#f1efe9', hold: 'gift', belly: 1.25 }),
      guest('Shipper rởm', { shirt: '#e8772e', pants: '#1b1b20', hat: 'cap', cap: '#e8772e', back: '#2f7d4f', mask: true }),
    ];

    // Food
    const F = (kind: string, x: number, z: number, val: number, y = 0, steal = false) => this.foods.push({ kind, x, z, y, val, back: 0, steal });
    F('bowl', BOWL.x, BOWL.z, 40, 0.13);
    for (const [x, z] of [[18.5, -12.6], [-36, 4.6], [4.4, 42.3], [33, 3.2], [-6.5, 35.8], [10, -28], [-16, 31.5], [21.5, 23.5], [-41, -12], [38, 18]]) F('bone', x, z, 16);
    for (const [x, z] of [[1.4, 25], [-1.7, -22], [13, -13.6], [-20, 3], [44, 4], [-33, 18]]) F('banhmi', x, z, 20);
    const mi = (n: string) => men.findIndex((m) => m.name === n);
    for (const [kind, x, z, who, val] of [['bone', 34.2, -21.9, 'Chú Tám thịt heo', 16], ['ga', 35.9, -21.9, 'Chú Tám thịt heo', 28], ['banhmi', 37.5, -4.9, 'Bà Tám xôi', 20]] as const) this.foods.push({ kind, x, z, y: 0.93, val, back: 0, steal: true, by: mi(who) });
    for (const [x, z] of [[-58, 4.3], [-84, 4.5], [108, 4.2], [130, 3.8], [-22, 70], [30, 80], [-60, 86], [-50, -45]]) F('bone', x, z, 16);
    F('gio', FEAST.x, FEAST.z, 0, 0.72, true);
    for (const [x, z] of [[-14.1, -8.6], [-11.9, -9.5], [-12.2, -8.4]]) F('ga', x, z, 28, 0.54, true);
    for (let i = 0; i < 6; i++) this.foods.push({ kind: 'ran', x: 0, z: 0, y: -9, val: 10, back: 1e9, drop: true });
    for (const [x, z] of [[-16, 22], [-9, 25], [-18, 18], [12, 22], [15, 18], [30, 18], [-32, 16], [-20, -15], [5, -20]]) this.hens.push({ x, z, yaw: rand(0, 6), v: 0, t: rand(0, 2), y: 0, vy: 0, home: { x, z } });
    for (let i = 0; i < 4; i++) this.hens.push({ x: pond.x + rand(-3, 3), z: pond.z + rand(-3, 3), yaw: rand(0, 6), v: 0.3, t: 0, y: 0, vy: 0, home: { x: pond.x, z: pond.z }, duck: true });
  }
  protected traffic() {
    // Eight riders who keep going round the village ring road and the dike road, never leaving the map
    const look: [string, string, string][] = [['#2f6fae', '#e8b23a', '#d5402b'], ['#c8321f', '#4d6b3a', '#f1ece0'], ['#3f8f5a', '#d5402b', '#f2c23c'], ['#e8b23a', '#3c78c2', '#3a3a3a'], ['#7a4aa0', '#e58a2e', '#f1ece0'], ['#1f7d8a', '#c04a78', '#d5402b'], ['#b9402c', '#2f6fae', '#f2c23c'], ['#5a5a5a', '#4f8f76', '#f1ece0']];
    const tracks = CIRCUITS.map((c) => makeTrack(c)); let k = 0;
    for (const [ci, n] of [[0, 4], [1, 2], [2, 2]] as const) for (let i = 0; i < n; i++, k++) {
      const [body, shirt, hat] = look[k], m = new THREE.Mesh(shape((b) => motorbike(b, body, { shirt, hat })), this.mats.plain); m.scale.setScalar(1.12); this.scene.add(m);
      const tr = tracks[ci], s0 = (tr.len * i) / n + ci * 7;
      this.bikes.push({ mesh: m, tr, s0, s: s0, v: 6, wait: 0, off: 0, offT: 0, delay: 0, asleep: false, honked: 0, x: 0, z: 99, yaw: Math.PI });
    }
  }
  protected jobs(): Mission[] {
    const near = this.nearest.bind(this), east = () => marks.filter((m) => EAST_MARKS.includes(m.name));
    return [
      { id: 'an', sky: 0, title: 'Dậy ăn sáng', text: () => 'Bát cơm bà Nụ để ngay sân. Lại gần là tự ăn.', prog: () => '', done: () => this.n.eat > 0, at: () => BOWL },
      { id: 'nhay', sky: 0, title: 'Bay qua tường', text: () => 'Bấm Phi để lao đi, sắp tới tường thì bấm Nhảy. Thử nhảy ra ngõ xem.', prog: () => '', done: () => this.n.hop > this.b0.hop, at: () => ({ x: -3, z: 21.8 }) },
      { id: 'dat', sky: 0, title: 'Sổ đỏ của chó', text: () => 'Tè vào cột điện, gốc cây hay bánh xe để nhận đất. Hết nước thì ra ao uống.', prog: () => `${Math.min(3, this.n.mark)}/3 chỗ`, done: () => this.n.mark >= 3, at: near(() => marks.filter((m) => !m.mine)) },
      { id: 'sua', sky: 0, title: 'Gọi cả xóm dậy', text: () => 'Sủa theo nhịp: vòng trắng chạm vòng vàng thì bấm tiếp. Bốn nhịp liền là cả xóm sủa theo.', prog: () => `Nhịp ${Math.min(4, this.chain)}/4`, done: () => this.n.chorus > this.b0.chorus },
      { id: 'liem', sky: 0, title: 'Rửa mặt cho cả xóm', text: () => 'Lại gần người ta rồi bấm Liếm để kết thân. Bị rượt mà liếm kịp thì được tha.', prog: () => `${Math.min(3, this.men.filter((m) => m.friend).length)}/3 người`, done: () => this.men.filter((m) => m.friend).length >= 3, at: near(() => this.men.filter((m) => !m.friend)) },
      { id: 'ban', sky: 0, title: 'Làm quen bờ đông', text: () => 'Làng mở rộng ra tới sông, có người lạ mặt. Lại gần rồi bấm Liếm để kết thân với ba người.', prog: () => `${Math.min(3, this.men.slice(8, 13).filter((m) => m.friend).length)}/3 người`, done: () => this.men.slice(8, 13).filter((m) => m.friend).length >= 3, at: near(() => this.men.slice(8, 13).filter((m) => !m.friend && !m.hidden)) },
      { id: 'cau', sky: 0, title: 'Qua cầu mới', text: () => (this.bridge ? 'Về lại làng nào, qua cầu lần nữa.' : 'Cầu gỗ mới bắc qua sông. Chạy sang bờ bên kia xem có gì.'), prog: () => (this.bridge ? 'Quay về' : 'Sang sông'), done: () => { const x = this.dog.x; if (this.bridge === 0 && x > 86) { this.bridge = 1; pop('Bờ bên kia!', this.dog.pos()); } else if (this.bridge === 1 && x < 60) this.bridge = 2; return this.bridge === 2; }, at: () => (this.bridge ? { x: 56, z: 4 } : { x: 90, z: 4 }), start: () => { this.bridge = 0; } },
      { id: 'can', sky: 0, title: 'Dạy cho Vàng một bài', text: () => 'Vàng tè đè lên đất của mình. Lại gần rồi bấm Cắn. Nó gừ là sắp lao tới: né ra, đợi nó hụt rồi cắn tiếp.', prog: () => (this.foe ? (this.foe.st === 'daze' ? 'Nó choáng rồi, cắn!' : this.foe.st === 'wind' ? 'Né ngay!' : '') : ''), done: () => this.n.win > this.b0.win, at: () => this.vang, start: () => { this.vangPal = 0; } },
      { id: 'gio', note: 'Buổi trưa', sky: 1, title: 'Trộm giò nhà trưởng thôn', text: () => (this.carry ? 'Chạy! Tha giò về đống rơm nhà mình.' : 'Nhà trưởng thôn đang có cỗ. Cây giò nằm giữa mâm.'), prog: () => (this.carry ? 'Né dép!' : ''), start: () => { for (const f of this.foods) if (f.kind === 'gio' && !this.carry) f.back = 0; }, done: () => this.n.gio > this.b0.gio, at: () => (this.carry ? HAY : FEAST) },
      { id: 'ga', sky: 1, title: 'Đuổi gà khỏi sân thóc', text: () => 'Bà Nụ đi đồng, dặn trông sân thóc. Phi thẳng vào lũ gà hoặc sủa cho chúng chạy.', prog: () => `${Math.min(15, this.n.ga - this.b0.ga)}/15 lượt gà`, done: () => this.n.ga - this.b0.ga >= 15, at: () => RICE, start: () => { for (const h of this.hens) if (!h.duck) { h.home = { x: RICE.x + rand(-1.6, 1.6), z: RICE.z + rand(-1, 1) }; h.x = RICE.x + rand(-5, 2); h.z = RICE.z + rand(-2.5, 5); collide(h, 0.15); } } },
      { id: 'bat', note: 'Coi chừng', sky: 1, title: 'Né người bắt chó', text: () => 'Hai gã bắt chó đang rải bả. Thịt có khói xanh là bả, đừng ăn! Sống sót 90 giây.', prog: () => `${Math.min(90, Math.floor(this.catchers.safeSec))}/90 giây`, done: () => this.catchers.safeSec >= 90, at: near(() => this.catchers.where()), start: () => { this.catchers.hunt = true; this.catchers.summon(); } },
      { id: 'pha', sky: 1, title: 'Phá bả của chúng', text: () => 'Lại gần miếng thịt có khói xanh rồi bấm Tè. Bả bị tè lên là hỏng. Phá hai miếng.', prog: () => `${Math.min(2, this.n.spoil - this.b0.spoil)}/2 miếng`, done: () => this.n.spoil - this.b0.spoil >= 2, at: near(() => this.catchers.lures()), start: () => { this.catchers.hunt = true; this.catchers.summon(); } },
      { id: 'doa', sky: 1, title: 'Đuổi người bắt chó', text: () => 'Lại gần một gã bắt chó (trong chừng 9 m) rồi Sủa to. Hai gã nhát lắm. Đuổi hai lần.', prog: () => `${Math.min(2, this.n.shoo - this.b0.shoo)}/2 lần`, done: () => this.n.shoo - this.b0.shoo >= 2, at: near(() => this.catchers.where()), start: () => { this.catchers.hunt = true; this.catchers.summon(); } },
      { id: 'min', note: 'Buổi chiều', sky: 2, title: 'Mìn giữa ngõ', text: () => 'Ị một bãi giữa đường làng rồi chờ người trượt chân. Chưa có đạn thì đi ăn đã.', prog: () => (this.ammo ? `Đạn: ${this.ammo}` : this.poops.length ? 'Chờ con mồi...' : 'Hết đạn, đi ăn!'), done: () => this.n.slip > this.b0.slip, at: () => (this.ammo ? { x: -1, z: Math.max(-22, Math.min(28, this.dog.z)) } : this.poops.length ? null : near(() => this.foods.filter((f) => f.back <= 0 && f.kind !== 'gio'))()) },
      { id: 'duong', sky: 2, title: 'Vua mặt đường', text: () => 'Nằm ngủ giữa đường làng cho xe phải né. Đại ca là phải thế.', prog: () => `${Math.min(2, this.n.dodge - this.b0.dodge)}/2 xe né`, done: () => this.n.dodge - this.b0.dodge >= 2, at: () => (onLane(this.dog.x, this.dog.z) ? null : { x: 0.8, z: 14 }) },
      { id: 'co', sky: 2, title: 'Cắm cờ bờ đông', text: () => 'Tè lên cây đa, giếng, bờ sông hay cột điện phía bên cầu. Chiếm ba chỗ.', prog: () => `${Math.min(3, east().filter((m) => m.mine).length)}/3 chỗ`, done: () => east().filter((m) => m.mine).length >= 3, at: near(() => east().filter((m) => !m.mine)) },
      { id: 'tan', sky: 2, title: 'Tán đổ Bông', text: () => ['Bông ở sân nhà bà Lụa. Chải chuốt gì chưa? Lại gần rồi bấm Tán.', 'Bông thích trai khoẻ. Đứng gần rồi bấm Nhảy.', 'Bông muốn nghe hát. Sủa đúng nhịp ba tiếng liền.', 'Bông chê hôi. Đứng riêng ra rồi bấm Liếm để tắm.', this.carry ? 'Tha xương về tặng Bông.' : 'Kiếm cục xương làm quà. Lại gần xương rồi bấm Tha.', 'Vàng cũng đến tán Bông. Cắn cho nó về!', 'Bông hẹn ở đống rơm. Lại gần đống rơm rồi bấm nút vàng.', ''][this.love.step], prog: () => `Tim: ${Math.min(6, this.love.step)}/6`, done: () => this.love.step >= 7, at: () => [this.bong, this.bong, this.bong, this.bong, this.carry ? this.bong : near(() => this.foods.filter((f) => f.back <= 0 && f.kind === 'bone'))(), this.vang, NEST, null][this.love.step], start: () => { this.love.step = 0; this.bong.x = 13.5; this.bong.z = 20.6; } },
      { id: 'ngong', sky: 2, title: 'Trùm ngỗng đầu làng', text: () => 'Cổ nó dài, cắn thẳng là bị mổ. Nó cúi cổ là sắp lao: né ra, đợi nó choáng rồi Cắn. Đặt mìn cho nó giẫm cũng được.', prog: () => (this.foe ? (this.foe.st === 'daze' ? 'Nó choáng rồi, cắn!' : this.foe.st === 'wind' ? 'Né ngay!' : '') : 'Ra ngoài cổng làng'), done: () => this.n.goose > this.b0.goose, at: () => this.goose, start: () => this.clearRoad() },
      { id: 'trong', note: 'Trời tối', sky: 3, title: 'Trông nhà cho bà Nụ', text: () => 'Khách quen: Liếm chào, đừng sủa. Shipper: sủa một tiếng gọi bà. Trộm: lại gần mà Cắn, hoặc sủa ba nhịp.', prog: () => `Khách ${Math.min(NIGHT.length, this.guard.i)}/${NIGHT.length}`, done: () => this.guard.i >= NIGHT.length && !this.guard.m, at: () => (this.guard.m && this.guard.go === 'in' ? this.guard.m : { x: -6.5, z: 18 }), start: () => { this.clearRoad(); this.guard = { i: 0, m: null, wait: 5, wp: 0, go: 'in', talk: 0 }; this.nu('Bà ngủ đây, trông nhà nhé con.'); } },
      { id: 'hen', note: 'Khuya rồi', sky: 3, title: 'Hẹn ở sân đình', text: () => 'Tối rồi. Vện hẹn ở sân đình, bảo có chuyện quan trọng.', prog: () => '', done: () => this.n.met > 0, at: () => ({ x: this.ven.x, z: this.ven.z }), start: () => { this.ven.x = 0; this.ven.z = -46.6; this.ven.yaw = 0; } },
      { id: 'tudo', sky: 0, title: 'Tự do quậy', text: () => 'Cắm cờ hết xóm để thành đại ca.', prog: () => `${marks.filter((m) => m.mine).length}/${marks.length} chỗ`, done: () => false, at: near(() => marks.filter((m) => !m.mine)) },
    ];
  }
  protected nearest(k: () => P2[]) { return () => { let b: P2 | null = null, d = 1e9; for (const q of k()) { const e = dist(q, this.dog); if (e < d) { d = e; b = q; } } return b; }; }
  /** Many copies of one small thing, one draw call. */
  protected many(k: string, geo: THREE.BufferGeometry, n: number, m: THREE.Material = this.mats.plain) { const q = new THREE.InstancedMesh(geo, m, n); q.frustumCulled = false; q.count = n; this.inst[k] = q; this.scene.add(q); return q; }

  // ------------------------------------------------------------------ sky
  protected buildDome() {
    const g = new THREE.SphereGeometry(200, 20, 12); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3));
    this.dome = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })); this.dome.renderOrder = -1; this.scene.add(this.dome);
    for (const k of ['top', 'low', 'fog', 'sun', 'hemi', 'gnd']) this.skyFrom[k] = new THREE.Color();
  }
  setSky(i: number, now = false) {
    if (i === this.skyI) return; for (const [k, c] of [['top', 0], ['low', 0], ['fog', 0], ['sun', 0], ['hemi', 0], ['gnd', 0]] as const) { void c; if (this.skyI >= 0) this.skyFrom[k].set(SKY[this.skyI][k]); }
    this.moon.visible = i === 3; this.skyTo = i; this.skyI = i; this.skyK = now ? 1 : 0; const s = SKY[i]; this.sun.position.set(s.dir[0], s.dir[1], s.dir[2]).multiplyScalar(1.6); this.renderer.shadowMap.needsUpdate = true; this.paintSky();
  }
  protected paintSky() {
    const s = SKY[this.skyTo], k = this.skyK, m = (n: 'top' | 'low' | 'fog' | 'sun' | 'hemi' | 'gnd') => new THREE.Color(s[n]).lerp(this.skyFrom[n], 1 - k);
    const top = m('top'), low = m('low'), pos = this.dome.geometry.attributes.position, col = this.dome.geometry.attributes.color, c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) { const h = Math.max(0, pos.getY(i) / 200); c.copy(low).lerp(top, Math.pow(h, 0.55)); col.setXYZ(i, c.r, c.g, c.b); } col.needsUpdate = true;
    const fog = this.scene.fog as THREE.Fog, far = (s as { far?: number }).far; fog.color.copy(m('fog')); fog.near = far ? 4 : 45; fog.far = far ?? 175; this.sun.color.copy(m('sun')); this.sun.intensity = s.si; this.hemi.color.copy(m('hemi')); this.hemi.groundColor.copy(m('gnd')); this.hemi.intensity = s.hi;
  }

  // ------------------------------------------------------------------ other players
  /** What the others need to draw Mực: see Pal.hear. */
  /** Dress Mực up again, live (title screen). */
  restyle(d: Dress) { this.dress = d; this.dog.reskin(lookOf(d)); }
  dress?: Dress;
  myState() {
    const d = this.dog, r = (v: number) => Math.round(v * 100) / 100, busy = !!this.cut || this.over;
    return { x: r(d.x), z: r(d.z), y: r(d.y), r: r(wrap(d.yaw)), v: this.paused || this.act ? 0 : r(d.v), j: r(this.vy), k: this.paused || busy ? 'sit' : d.pose.mode, h: d.hidden ? 1 : 0, c: pack(this.dress ?? loadDress()), p: this.score, f: marks.flatMap((m, i) => (m.mine ? [i] : [])) };
  }
  note(t: string) { pop(t, this.dog.pos()); }
  palCame(p: Pal, early: boolean) { this.dogs.push(p); this.scene.add(p.rig.group); if (!early) sfx.bark(1.2, 0.3); this.note(early ? `${p.name} đang ở đây!` : `${p.name} vừa tới!`); }
  palLeft(p: Pal) { this.dogs = this.dogs.filter((q) => q !== p); if (this.act?.to === p) this.endAct(); this.note(`${p.name} về rồi`); }
  /** Another player's dog did something; `me`: to Mực. Only what it did to a flag still counts while he is paused or in a film. */
  palDid(p: Pal, what: Deed, arg: unknown, me: boolean) {
    const d = this.dog, e = dist(p, d), m = what === 'mark' ? marks[arg as number] : undefined;
    if (m?.mine) { m.mine = false; pop(`${p.name} chiếm mất\n${m.name}!`, d.pos(), 'bad'); }
    if (this.paused || this.cut || this.over) return;
    if (what === 'bark' && e < 30) { const c = Math.max(1, Math.min(5, Number(arg) || 1)); p.pose.bark = 0.22; sfx.bark(1.25 - c * 0.05, (0.5 + c * 0.08) * (1 - e / 30)); pop(c > 2 ? 'GÂU GÂU!' : 'Gâu!', p.pos()); }
    if (!me || e > 3.5) return;
    if (what === 'lick') { sfx.aww(); this.burst(d.pos().setY(d.y + 0.9), '#ff6f91', 8, 1.3, 0.075, -1.6, 1.1); this.add(10, `${p.name} liếm mình!`, d.pos()); }
    if (what === 'bite' && this.time > this.nipT && !this.safe()) { this.nipT = this.time + 3; sfx.chomp(); sfx.yelp(); this.hurt(undefined, 3); d.v = -5; }
  }

  // ------------------------------------------------------------------ save
  /** The view chosen last time; the chase camera on a first visit. */
  static savedView() { try { return localStorage.getItem('doggy.view') === '1'; } catch { return false; } }
  hasSave() { return this.mi > 0; }
  /** Map id as the leaderboard knows it (the middle of the save key). */
  get mapId() { return this.key.split('.')[1]; }
  save() { record(this.mapId, Math.max(this.best, this.score)); reportScore(this.mapId, this.score, localStorage.getItem('doggy.ten') || 'Chó ẩn danh'); try { localStorage.setItem(this.key, JSON.stringify({ id: this.mid, did: [...this.did], score: this.score, best: Math.max(this.best, this.score), belly: this.belly, bladder: this.bladder, hp: Math.round(this.hp), ammo: this.ammo, n: this.n, marks: marks.map((m) => (m.mine ? 1 : 0)), pals: this.men.map((m) => (m.friend ? 1 : 0)), sq: { d: [...this.sq.d], p: this.sq.p, k: [...this.sq.k] }, fear: Object.fromEntries(this.hdogs.filter((h) => h.scared > 0).map((h) => [h.key, Math.round(h.scared)])) })); } catch { /* protected mode */ } }
  protected load() {
    try { const s = JSON.parse(localStorage.getItem(this.key) ?? 'null'); if (!s) return; const old = ['an', 'nhay', 'dat', 'sua', 'liem', 'gio', 'min', 'duong', 'hen', 'tudo'], id = String(s.id ?? ['an', 'dat', 'sua', 'gio', 'min', 'duong', 'hen', 'tudo'][s.mi | 0]), at = this.missions.findIndex((m) => m.id === id);
      this.did = new Set<string>(s.did ?? (old.includes(id) ? old.slice(0, old.indexOf(id)) : this.missions.slice(0, Math.max(0, at)).map((m) => m.id))); // saves from phase 1 have no list: whoever finished it gets the new missions next
      this.mi = at < 0 || id === 'tudo' || this.did.has(id) ? this.next() : at; this.score = s.score | 0; this.best = s.best | 0; this.belly = +s.belly || 30; this.bladder = +s.bladder || 40; this.hp = s.hp == null ? 100 : Math.max(10, Math.min(100, +s.hp || 100)); this.ammo = s.ammo | 0; Object.assign(this.n, s.n, { met: 0 }); (s.pals ?? []).forEach((v: number, i: number) => { if (this.men[i]) this.men[i].friend = !!v; }); this.sq.d = new Set<string>(s.sq?.d ?? []); this.sq.p = { ...(s.sq?.p ?? {}) }; this.sq.k = new Set<string>(s.sq?.k ?? []); const end = this.missions[this.missions.length - 2]?.id; if (end && this.did.has(end)) for (const e of this.storyQ) this.did.add(e.id); // whoever finished the story before the extra steps existed does not go back for them
       for (const h of this.hdogs) h.scared = +s.fear?.[h.key] || 0;
       (s.marks ?? []).forEach((v: number, i: number) => { if (marks[i]) marks[i].mine = !!v; }); } catch { /* damaged save: start fresh */ }
  }
  /** First mission not done yet; the last one (free play) never is. */
  protected next() { return this.missions.findIndex((m) => !this.did.has(m.id)); }
  reset() { try { const b = Math.max(this.best, this.score); localStorage.setItem(this.key, JSON.stringify({ id: 'an', best: b })); } catch { /* ignore */ } this.save = () => {}; location.reload(); } // leaving the page saves too: that must not bring the old game back
  rank() { let r = RANKS[0][1]; for (const [o, n] of RANKS) if (this.score >= o) r = n; return r; }
  summary(): [string, string][] { return [['Điểm', this.score.toLocaleString('vi-VN')], ['Danh hiệu', this.rank()], ['Đất đã chiếm', `${marks.filter((m) => m.mine).length}/${marks.length} chỗ`], ['Bạn thân', `${this.men.filter((m) => m.friend).length}/${this.men.length} người`], ['Trận thắng', `${this.n.win}`], ['Người trượt chân', `${this.n.slip}`], ['Xe phải né', `${this.n.dodge}`], ['Người giật mình', `${this.n.scare}`]]; }

  start() {
    this.started = true; this.buildSide(); const m = this.enter();
    this.camYaw = this.vyaw = this.mdir = this.dog.yaw; this.setView(this.fps);
    const own = this.dog.pos; this.dog.pos = () => { const d = this.dog; return this.fps && !this.over ? V(d.x + Math.sin(this.camYaw) * 2.6, d.y + 0.66, d.z + Math.cos(this.camYaw) * 2.6) : own(); }; // his own words float in front of his nose
    banner(m.title, this.mi ? 'Tiếp tục quậy' : this.hello);
  }

  /** Set the scene for the current mission. */
  protected enter() {
    const m = this.missions[this.mi]; this.b0 = { ...this.n }; this.endFoe(); if (this.guard.m) this.guard.m.hidden = true; this.guard.m = null; this.ven.hidden = this.did.has('hen');
    for (const q of this.men) { const away = m.id === 'trong'; if (away !== q.hidden) { q.hidden = away; q.chase = 0; q.back = false; q.x = away ? 500 : q.home.x; q.z = away ? 500 : q.home.z; } } // the village sleeps: far away, so nobody can be barked at or licked
    this.catchers.hunt = false; m.start?.(); this.setSky(m.sky); return m;
  }
  protected clearRoad() { for (const b of this.bikes) { b.delay = 6; b.mesh.visible = false; } }
  protected later(t: number, f: () => void) { this.soon.push({ t, f }); }
  /** Bà Nụ calling from inside the house. */
  protected nu(t: string) { say({ pos: () => V(-9.5, 2.3, 15.4) }, t, 3); }

  // ------------------------------------------------------------------ scoring
  /** Small actions (30 points or less) build the combo (x4 at most, kept 6 s). Wins, flags and mission rewards are never multiplied.
   *  The same action again within 15 s pays half, down to a quarter. */
  private seen = new Map<string, { t: number; k: number }>();
  add(n: number, label: string, at: THREE.Vector3, cls = '') {
    const small = n <= 30;
    if (small) { this.combo = this.comboT > 0 ? Math.min(4, this.combo + 1) : 1; this.comboT = 6; }
    const key = label.split('\n')[0], last = key ? this.seen.get(key) : undefined, k = last && this.time - last.t < 15 ? Math.max(0.25, last.k / 2) : 1;
    if (key) this.seen.set(key, { t: this.time, k });
    const v = Math.max(1, Math.round(n * (small ? this.combo : 1) * k)); this.gain(v); sfx.coin(small ? this.combo * 2 : 6);
    pop(label ? `${label}\n+${v}` : `+${v}`, at, cls); el.pts.animate([{ transform: 'scale(1.3)' }, { transform: 'none' }], 180);
  }
  /** Every score rise goes through here, so a new rank is announced wherever the points come from. */
  protected gain(v: number) { const a = this.rank(); this.score = Math.max(0, this.score + v); this.best = Math.max(this.best, this.score); const b = this.rank(); if (v > 0 && a !== b) { banner(b, 'Cả xóm bắt đầu nể'); sfx.win(); } }
  burst(p: THREE.Vector3, color: string, n: number, sp = 2, size = 0.06, g = 9, life = 0.7, up = 1) { for (let i = 0; i < n; i++) { const b = this.bits[this.bitI++ % this.bits.length]; b.p.copy(p); b.v.set(rand(-1, 1) * sp, rand(0.3, 1) * sp * up, rand(-1, 1) * sp); b.t = 0; b.life = life * rand(0.7, 1.2); b.s = size * rand(0.6, 1.3); b.g = g; b.c.set(color); } }
  /** How high Mực is above the ground, wherever the ground is. */
  get lift() { const d = this.dog; return d.y - (land.y ? groundY(d.x, d.z) : 0); }
  protected low(q: { x: number; z: number; y: number }) { return q.y - (land.y ? groundY(q.x, q.z) : 0) < 0.3; }
  protected fwd(d = 1) { return V(this.dog.x + Math.sin(this.dog.yaw) * d, 0, this.dog.z + Math.cos(this.dog.yaw) * d); }

  // ------------------------------------------------------------------ main step
  step(dt: number) {
    this.time += dt; for (const q of this.soon) q.t -= dt; const due = this.soon.filter((q) => q.t <= 0); if (due.length) { this.soon = this.soon.filter((q) => q.t > 0); for (const q of due) q.f(); }
    if (this.skyK < 1) { this.skyK = Math.min(1, this.skyK + dt / 2.5); this.paintSky(); }
    if (!this.started) { this.titleCam(dt); if (this.dressing) this.dressCam(); this.stepNpc(dt); this.syncAll(dt); return; }
    if (this.cut) { this.stepCut(dt); this.stepNpc(dt); this.syncAll(dt); this.clearPress(); return; }
    if (!this.over) { this.catchers.pre(dt); this.stepDog(dt); } this.stepNpc(dt); if (!this.over) this.catchers.step(dt); this.stepJob(dt); this.stepQuests(dt); this.syncAll(dt); this.stepCam(dt); this.stepHud(dt);
  }
  /** Another map's own minimap picture and place names. */
  mapArt(): MapArt | null { return null; }
  /** Everything the minimap needs. */
  mapData() {
    const d = this.dog, near = (p: P2) => dist(p, d) < 40;
    return { x: d.x, z: d.z, yaw: d.yaw, cam: this.camYaw, goal: this.goal, flags: marks.filter((m) => m.mine), food: this.foods.filter((f) => f.back <= 0 && near(f)), bikes: this.bikes.filter((b) => b.mesh.visible && b.z < 58),
      men: [...this.men, ...this.guests, ...this.catchers.men].filter((m) => !m.hidden).map((m) => ({ x: m.x, z: m.z, angry: m.chase > 0 || this.catchers.men.includes(m), friend: m.friend })), dogs: this.dogs.filter((o) => o !== d && !o.hidden).map((o) => ({ x: o.x, z: o.z, color: o.id ? (o as Pal).color : o === this.ven ? '#3f8fd0' : o === this.vang ? '#f0b02c' : o === this.bong ? '#ff8fc0' : o === this.goose ? '#ff7a1a' : '#b9b3aa', pal: !!o.id })) };
  }
  protected clearPress() { const p = input.press; p.act = p.bark = p.pee = p.poop = p.lick = p.jump = p.bite = false; }
  /** While the player dresses Mực the camera circles him up close, with him kept clear of the panel (below on a phone held upright, beside it when held sideways). */
  dressing = false;
  /** Where the player has dragged the view around the dog (angle) and how high (metres). The camera does not turn by itself. */
  dressA = 0; dressH = 0;
  protected dressCam() {
    const d = this.dog, s = d.rig.group.scale.x, port = this.camera.aspect < 1, a = this.dressA, r = 1.7 + s * 0.9, y = 0.3 + s * 0.35, h = this.dressH;
    this.camera.position.set(d.x + Math.sin(a) * r, y + 0.25 + h, d.z + Math.cos(a) * r);
    this.camera.lookAt(d.x + Math.cos(a) * (port ? 0 : 0.5 + s * 0.3), y - (port ? 0.55 + s * 0.1 : 0.05), d.z - Math.sin(a) * (port ? 0 : 0.5 + s * 0.3)); this.camPos.copy(this.camera.position);
  }
  protected titleCam(dt: number) {
    this.dog.pose.mode = 'sit'; const a = 0.5 + Math.sin(this.time * 0.18) * 0.28, r = 3.1, port = this.camera.aspect < 1; void dt;
    const c = V(this.dog.x + Math.sin(a) * r, 0.95, this.dog.z + Math.cos(a) * r); this.camera.position.copy(c); this.camera.lookAt(this.dog.x + (port ? 0 : -0.5), port ? 0.1 : 0.75, this.dog.z); this.camPos.copy(c); this.aim.set(this.dog.x, 0.7, this.dog.z);
    this.dog.pose.look = Math.sin(this.time * 0.18) * 0.28;
  }

  protected stepDog(dt: number) {
    const d = this.dog, p = d.pose, pr = input.press; this.comboT -= dt; this.dirty -= dt; p.look = 0; p.happy = this.score > RANKS[1][0] ? 1 : 0.7;
    // Needs
    const awake = this.act?.type !== 'sleep';
    if (!this.foe && this.hp > 0 && this.hp < 100) this.hp = Math.min(100, this.hp + dt * (this.act?.type === 'sleep' ? 4 : this.belly > 20 ? 0.3 : 0.1));
    if (this.belly > 5) { const q = Math.min(dt * 1.5, 100 - this.bladder); this.bladder += Math.max(0, q); this.belly -= dt * 0.42; } else this.belly = Math.max(0, this.belly - dt * 0.15);
    // Movement
    const from = { x: d.x, z: d.z }, wants = input.mag > 0; let speed = 0, sprint = false;
    if (this.act && wants && input.mag > 0.5 && (this.act.type === 'sleep' || this.act.type === 'groom' || (this.act.type === 'drink' && this.act.t > 0.4))) { this.endAct(); }
    if (!this.act && wants) {
      const run = input.mag > 0.72, gal = (sprint = run && !this.winded && (this.dash || input.gallop));
      speed = (gal ? 8.6 : run ? (this.winded ? 4.4 : 5.9) : 2.7) * (this.belly < 3 ? 0.85 : 1) * (this.carry ? 0.94 : 1) * (this.catchers.slow ? 0.55 : 1); if (d.y < -0.2) speed *= 0.6;
      if (gal && !this.air) this.power -= dt * (this.carry ? 13 : 17); if (this.power <= 0 && !this.winded) { this.power = 0; this.winded = true; this.dash = false; pop('Hụt hơi!', d.pos(), 'bad'); }
      // Both views steer the same way. The camera only ever turns because the player turned it.
      if (input.locked) this.mdir = this.camYaw - Math.atan2(input.x, input.y); // mouse turns the head, keys move
      else { // one thumb: sideways turns, up runs, down backs off
        const ax = Math.abs(input.x); this.camYaw -= Math.sign(input.x) * Math.pow(ax, 1.6) * 2.7 * dt; this.mdir = this.camYaw; const f = input.y / input.mag; speed = f < -0.4 ? -2.1 : speed * Math.max(0.3, Math.min(1, f * 1.25));
      }
    }
    if (!this.act) d.turn(this.fps || Math.abs(d.v) < 0.4 || !input.locked ? this.camYaw : this.mdir, dt, 18);
    if (!sprint) this.power = Math.min(100, this.power + dt * (this.act?.type === 'sleep' ? 26 : 9)); if (this.winded && this.power > 30) this.winded = false;
    // Phi stays on after one tap, until you let go of the stick, tap again or run out of breath.
    this.idleT = wants ? 0 : Math.min(1, this.idleT + dt); if (this.idleT > 0.6) this.dash = false; 
    d.v += (speed - d.v) * ease(this.air ? (speed ? 1.2 : 4.5) : speed ? 9 : 14, dt);
    if (this.fps) { const h = { x: d.x + Math.sin(d.yaw) * 0.36, z: d.z + Math.cos(d.yaw) * 0.36, crawl: d.crawl }, o = { ...h }; if (collide(h, 0.2, d.y)) { d.x += h.x - o.x; d.z += h.z - o.z; } } // keep the nose out of walls
    if (Math.abs(d.v) > 0.05) { d.x += Math.sin(this.mdir) * d.v * dt; d.z += Math.cos(this.mdir) * d.v * dt; collide(d, d.body, d.y); d.x = Math.max(LIMIT.x0, Math.min(LIMIT.x1, d.x)); d.z = Math.max(LIMIT.z0, Math.min(LIMIT.z1, d.z)); }
    this.unmix(d, dt * (Math.abs(d.v) + 4), from); this.stepJump(dt, pr.jump);
    const lt = this.trail[this.trail.length - 1]; if (!lt || dist(lt, d) > 0.6) { this.trail.push({ x: d.x, z: d.z }); if (this.trail.length > 400) { this.trail.splice(0, 200); for (const m of this.men) m.trail = Math.max(0, m.trail - 200); } }
    p.speed = Math.abs(d.v); p.vy = this.vy; p.tilt = this.fps ? this.tilt * 0.8 : 0; if (!this.act) p.mode = this.air ? 'jump' : Math.abs(d.v) > 0.35 ? 'move' : 'idle';
    if (d.v > 4.5 && !this.air && Math.random() < dt * (sprint ? 34 : 9)) this.burst(V(d.x, d.y + 0.05, d.z), '#d9b98c', 1, sprint ? 1.2 : 0.7, sprint ? 0.1 : 0.07, 1, 0.5);
    this.fov += ((sprint ? 9 : 0) - this.fov) * ease(5, dt);

    // Buttons
    // Food is eaten and water is drunk by walking up to them (no button). Things that are stolen or carried (the ham, the bone for Bông, other people's plates) still need the yellow button.
    if (!this.act && this.started && !this.over && !this.cut && !this.air && !this.carry && this.belly < 100 && !this.catchers.run) {
      const f = this.foods.find((q) => q.back <= 0 && !q.steal && q.kind !== 'gio' && !(q.kind === 'bone' && this.mid === 'tan' && this.love.step === 4) && dist(q, d) < 1.1 && Math.abs(q.y - d.y) < 1.2);
      if (f) { this.act = { type: 'eat', t: 0, dur: 0.95, to: f }; d.yaw = Math.atan2(f.x - d.x, f.z - d.z); }
    }
    // Water is drunk the same way: stand at the bowl or bucket while thirsty. Only when standing still and below 85, so crossing the river or running past does not stop you.
    if (!this.act && this.started && !this.over && !this.cut && !this.air && !this.carry && this.bladder < 85 && input.mag < 0.2 && !this.catchers.run && WATER.some((w) => dist(w, d) < w.r)) this.act = { type: 'drink', t: 0, dur: 1.6 };
    this.noBite = false; const bc = this.context(); const bite = bc.icon === 'bite' ? bc : null; this.noBite = true; const ctx = this.context(); this.noBite = false;
    if (!this.act || this.act.type === 'sleep') setAct(ctx.label, ctx.icon, ctx.hot); setBite(!!bite && !this.act, !!bite?.hot);
    // Standing still for 5 s lays the dog down to sleep. Any move wakes it (see the Movement block). Not during fights, with a rival in reach to bite, talks, night guard, chases or while carrying.
    const idle = !wants && !this.act && this.started && !this.over && !this.cut && !this.air && !this.carry && !this.foe && !this.guard.m && !this.catchers.run && !bite && !this.noNap && !Object.values(pr).some(Boolean);
    this.stillT = idle ? this.stillT + dt : 0;
    if (this.stillT >= 5) { this.stillT = 0; this.act = { type: 'sleep', t: 0, dur: 1e9 }; say(d, pick(L.sleep)); this.snore = 0.4; }
    if (pr.bark) this.bark(); if (pr.bite && bite && !this.air && !this.act) bite.run(); if (this.air) { /* paws off the ground: only barking */ } else if (pr.act && (!this.act || this.act.type === 'sleep')) ctx.run(); else if (pr.pee && !this.act) this.pee(); else if (pr.poop && !this.act) this.poopNow(); else if (pr.lick && !this.act) this.lick();
    this.clearPress(); if (this.act) this.stepAct(dt, awake);
    if (this.carry === 'gio' && dist(d, HAY) < 3.5) { this.hold(''); this.n.gio++; this.belly = Math.min(100, this.belly + 45); this.ammo = Math.min(3, this.ammo + 2); this.add(300, 'Giò về tổ!', d.pos(), 'big'); sfx.munch(); this.act = { type: 'eat', t: 0, dur: 1.4, fired: true }; for (const m of this.men) if (m.chase > 0) this.quit(m); }
    // Chickens under your feet
    if (d.v > 4) for (const h of this.hens) if (!h.duck && h.y < 0.05 && dist(h, d) < 1.6) { this.spook(h, d); this.add(8, 'Gà bay!', V(h.x, 0.8, h.z)); }
  }
  /** Gravity, landing, and what you get for clearing things. */
  protected stepJump(dt: number, press: boolean) {
    const d = this.dog, g = standY(d.x, d.z, d.y); this.hopCd -= dt; this.feastT -= dt; this.jumpBuf = press ? 0.15 : this.jumpBuf - dt;
    if (press && this.act?.type === 'sleep') this.endAct();
    if (this.jumpBuf > 0 && !this.air && !this.act) { // the faster you run, the higher you go: a gallop clears a wall
      this.jumpBuf = 0; this.air = true; this.overWall = false; this.vy = this.winded ? 4.2 : 5.2 + Math.max(0, d.v - 2.5) * 0.47; this.power = Math.max(0, this.power - 5); d.pose.t = 0.2; sfx.jump(); this.cheer('jump'); this.burst(V(d.x, d.y + 0.05, d.z), '#d9b98c', 5, 1.2, 0.07, 3);
    }
    if (!this.air) { if (g < d.y - 0.3) { this.air = true; this.vy = 0; } else d.y += (g - d.y) * ease(14, dt); return; }
    this.vy -= 14 * dt; d.y += this.vy * dt; if (wallAt(d.x, d.z)) this.overWall = true;
    if (this.hopCd <= 0) {
      const m = this.men.find((q) => dist(q, d) < 0.95 && this.lift > (q.mode === 'sit' ? 1.2 : 1.45) * (q.d.look.scale ?? 1)), b = this.bikes.find((q) => q.mesh.visible && dist(q, d) < 1.2 && this.lift > 0.9);
      if (m) { this.hopCd = 1.5; this.add(100, `Bay qua đầu\n${m.d.name}!`, d.pos(), 'big'); if (m.chase <= 0 && m.mode !== 'sit' && m.mode !== 'slip') { m.go('startle'); m.after = 0.9; } say(m, pick(L.startle)); }
      else if (b) { this.hopCd = 1.5; this.add(80, 'Nhảy qua xe!', d.pos(), 'big'); sfx.honk(0.6); }
    }
    if (this.vy > 0 || d.y > g) return;
    d.y = g; this.air = false; d.pose.land = 0.13; sfx.land(Math.min(1, -this.vy / 8)); this.vy = 0; this.burst(V(d.x, g + 0.05, d.z), '#d9b98c', 6, 1.5, 0.08, 4);
    if (g < -0.1 && land.floor(d.x, d.z) < 0.1) { sfx.splash(); this.burst(V(d.x, 0, d.z), '#cfe8ee', 22, 3); this.add(10, 'Tõm!', d.pos()); }
    if (this.overWall && !wallAt(d.x, d.z)) { this.n.hop++; this.event('hop', d.x, d.z); this.add(30, 'Vượt tường!', d.pos()); this.overWall = false; }
    if (g > 0.4 && g < 0.6 && dist(d, FEAST) < 2 && this.feastT <= 0) { this.feastT = 25; this.add(70, 'Nhảy lên mâm cỗ!', d.pos(), 'big'); this.anger(this.men[1], 'Xuống ngay! Cỗ của ông!'); }
  }
  protected hold(k: string) { this.carry = k; this.gioMesh.visible = k === 'gio'; this.boneMesh.visible = k === 'bone'; }
  protected endAct() { if (this.act?.type === 'hay') this.outOfHay(); this.act = null; this.dog.pose.mode = 'idle'; }

  /** True while asking what the yellow button would do without any biting: bites have their own button. */
  protected noBite = false;
  /** Seconds the dog has stood still with nothing to do. */
  protected stillT = 0;
  /** The automated play-through turns the nap off so long waits do not put the dog to sleep. */
  noNap = false;
  protected context(): { label: string; icon: string; hot: boolean; run: () => void } {
    const d = this.dog;
    if (this.act?.type === 'sleep') return { label: 'Dậy', icon: 'wake', hot: false, run: () => this.endAct() };
    if (this.mid === 'hen' && dist(d, this.ven) < 2.4) return { label: 'Chào', icon: 'talk', hot: true, run: () => this.beginCut() };
    if (this.foe && !this.noBite) { const q = this.foe.q, st = this.foe.st, e = dist(q, d); return { label: 'Cắn', icon: 'bite', hot: e < 2.6 && (st === 'daze' || (q === this.vang && st !== 'rush')), run: () => this.bite(q) }; }
    if (!this.noBite && this.guard.m && this.guard.go === 'in' && dist(this.guard.m, d) < 2.1) { const m = this.guard.m; return { label: 'Cắn', icon: 'bite', hot: false, run: () => this.bite(m) }; }
    if (this.mid === 'tan' && !this.carry) {
      if (this.love.step === 0 && dist(d, this.bong) < 3.2) return { label: 'Tán', icon: 'heart', hot: true, run: () => { this.love = { step: 1, t: 5 }; d.yaw = Math.atan2(this.bong.x - d.x, this.bong.z - d.z); say(d, 'Em ơi, nhà em có nuôi mèo không?'); this.later(1.5, () => say(this.bong, BONG[1], 3)); this.add(20, 'Bắt chuyện!', d.pos()); } };
      if (this.love.step === 6 && dist(d, NEST) < 4) return { label: 'Vào', icon: 'heart', hot: true, run: () => { this.act = { type: 'hay', t: 0, dur: 4.4 }; d.hidden = this.bong.hidden = true; clearFloats(); sfx.aww(); } };
    }
    if (this.mid === 'tan' && this.love.step === 4 && this.carry === 'bone' && dist(d, this.bong) < 2.4) return { label: 'Tặng', icon: 'heart', hot: true, run: () => this.gift() };
    const w = [this.vang, this.goose].find((q) => dist(q, d) < 2.2 && this.foeCd <= 0 && (q === this.vang ? this.vangPal <= 0 && this.vangRun <= 0 : this.mid === 'tudo')); if (w && !this.carry && !this.noBite) return { label: 'Cắn', icon: 'bite', hot: this.mid === 'can' || this.mid === 'tan', run: () => this.bite(w) };
    const hdg = this.hdogs.find((h) => h.cd <= 0 && h.scared <= 0 && this.foeCd <= 0 && dist(h.dog, d) < 2.2); if (hdg && !this.carry && !this.noBite) return { label: 'Cắn', icon: 'bite', hot: false, run: () => this.bite(hdg.dog) };
    let f: Food | null = null, fd = 1e9; for (const q of this.foods) { if (q.back > 0 || (q.kind === 'gio' && this.carry)) continue; const e = dist(q, d), r = q.kind === 'gio' ? 2.9 : q.steal ? 2.25 : 1.25; if (e < r && (q.kind === 'gio' ? -1 : e) < fd) { fd = q.kind === 'gio' ? -1 : e; f = q; } }
    if (f?.kind === 'bone' && !this.carry && this.mid === 'tan' && this.love.step === 4) { const q = f; return { label: 'Tha', icon: 'eat', hot: true, run: () => { q.back = 35; this.hold('bone'); sfx.munch(); pop('Quà cho Bông!', d.pos()); } }; }
    if (f && (f.steal || f.kind === 'gio') && !this.carry) { const q = f; return { label: q.steal ? 'Trộm' : 'Ăn', icon: 'eat', hot: true, run: () => { this.act = { type: 'eat', t: 0, dur: q.kind === 'gio' ? 0.45 : 0.95, to: q }; d.yaw = Math.atan2(q.x - d.x, q.z - d.z); } }; }
    const m = this.men.find((q) => q.d.gives !== undefined && q.chase <= 0 && q.mode !== 'slip' && dist(q, d) < 2.3);
    // Anyone nearby can be greeted (adults) or played with (children) once in a while, even if they have nothing to give
    const chat = !this.carry ? this.men.find((q) => !q.hidden && q.chase <= 0 && (q.mode === 'idle' || q.mode === 'walk' || q.mode === 'sit' || q.mode === 'sweep') && dist(q, d) < 2.3 && this.time - q.greeted > 40) : undefined;
    if (chat && !(m && m.gives > 0)) { const kid = (chat.d.look.scale ?? 1) < 0.9; return { label: kid ? 'Chơi' : 'Chào', icon: 'talk', hot: false, run: () => { this.act = { type: 'beg', t: 0, dur: 1.5, to: chat, mood: kid ? 'play' : 'greet' }; chat.wait = 3; chat.yaw = Math.atan2(d.x - chat.x, d.z - chat.z); d.yaw = Math.atan2(chat.x - d.x, chat.z - d.z); } }; }
    if (m && !this.carry) return { label: 'Xin', icon: 'beg', hot: true, run: () => { this.act = { type: 'beg', t: 0, dur: 1.7, to: m }; m.wait = 2.6; d.yaw = Math.atan2(m.x - d.x, m.z - d.z); sfx.whine(); } };
    const pal = this.foeCd <= 0 && !this.carry ? this.dogs.find((q) => q.id && !q.hidden && dist(q, d) < 1.8) : undefined; if (pal && !this.noBite) return { label: 'Cắn', icon: 'bite', hot: false, run: () => this.bite(pal) };
    return { label: 'Ngủ', icon: 'sleep', hot: this.mid === 'duong' && onLane(d.x, d.z), run: () => { if (this.carry) return; this.act = { type: 'sleep', t: 0, dur: 1e9 }; say(d, pick(L.sleep)); this.snore = 0.4; } };
  }

  protected bark() {
    const d = this.dog; if (this.act && !['sleep'].includes(this.act.type)) return; if (this.act) this.endAct();
    if (this.carry) { pop(this.carry === 'bone' ? 'Mồm đang ngậm xương!' : this.carry === 'gio' ? 'Mồm đang ngậm giò!' : 'Mồm đang ngậm đồ!', d.pos(), 'bad'); return; }
    const gap = this.time - this.barkAt; if (gap < 0.2) return; this.chain = gap > 0.4 && gap < 0.86 ? Math.min(5, this.chain + 1) : 1; this.barkAt = this.time; this.n.bark++; this.event('bark', d.x, d.z); if (this.catchers.scare(d)) this.n.shoo++;
    const c = this.chain, R = 3.5 + c * 2.3; d.pose.bark = 0.22; sfx.bark(1.05 - c * 0.05, 0.6 + c * 0.1); this.shake = 0.02 * c; pop(['Gâu!', 'Gâu gâu!', 'GÂU!', 'GÂU GÂU!', 'GẤUUU!'][c - 1], d.pos().add(this.fwd(0.4).sub(V(d.x, 0, d.z))), c > 2 ? 'big' : '');
    let hit = 0; for (const m of this.men) if (dist(m, d) < R && m.scare <= 0 && m.mode !== 'slip' && m.mode !== 'sit') { m.scare = 5; if (m.chase <= 0) { m.go('startle'); m.after = 0.9; say(m, pick(L.startle)); hit++; if (m.hold === 'tray') this.dropCakes(m); } }
    this.gang?.tell('bark', c); if (hit) { this.n.scare += hit; this.add(15 * hit, 'Giật mình!', d.pos().add(V(0, 0.5, 0))); }
    for (const h of this.hens) if (dist(h, d) < R) this.spook(h, d);
    if (c >= 3) this.cheer('bark'); if (this.guard.m && dist(this.guard.m, d) < R + 1) this.react('bark', c);
    if (this.n.kids && this.skyI !== 3) this.pups.forEach((q, i) => this.later(0.25 + i * 0.13, () => { q.pose.bark = 0.22; sfx.bark(1.9 + i * 0.2, 0.22); }));
    if (dist(this.vang, d) < R && c >= 2 && this.vangRun <= 0 && this.foe?.q !== this.vang && !(this.mid === 'tan' && this.love.step === 5)) { this.vangRun = 5; say(this.vang, pick(L.rivalRun)); sfx.yelp(); this.add(60, `${this.vang.name} chạy mất dép!`, this.vang.pos()); }
    if (c >= 4 && this.time - this.chorusAt > 9) {
      this.chorusAt = this.time; this.n.chorus++; this.add(100, 'Cả xóm sủa theo!', d.pos().add(V(0, 0.9, 0)), 'big');
      for (let i = 0; i < 9; i++) sfx.bark(rand(0.7, 1.6), rand(0.12, 0.35), 0.3 + i * 0.17 + rand(0, 0.1)); for (const o of [this.ven, this.vang, this.lu]) { o.pose.bark = 0.22; if (dist(o, d) < 26) say(o, 'Gâu gâu!'); }
      const m = pick(this.men.filter((q) => q.mode !== 'slip')); setTimeout(() => say(m, pick(L.chorus), 2.6), 900);
    }
  }
  protected dropCakes(m: Man) { let n = 0; for (const f of this.foods) if (f.drop && f.back > 1e6 && n < 3) { n++; const a = rand(0, 6.28); f.x = m.x + Math.cos(a) * rand(0.6, 1.3); f.z = m.z + Math.sin(a) * rand(0.6, 1.3); f.y = 0; f.back = 0; } if (n) setTimeout(() => say(m, 'Bánh của tôi!'), 700); }
  protected spook(h: { x: number; z: number; yaw: number; v: number; t: number; vy: number; y: number; duck?: boolean }, from: P2) { if (this.mid === 'ga' && !h.duck && h.v < 4 && Math.abs(h.x - RICE.x) < RICE.w / 2 + 1.4 && Math.abs(h.z - RICE.z) < RICE.d / 2 + 1.4) { this.n.ga++; if (Math.random() < 0.3) say({ pos: () => V(h.x, 0.75, h.z) }, pick(L.ga), 1.4); } h.yaw = Math.atan2(h.x - from.x, h.z - from.z) + rand(-0.5, 0.5); h.v = 4.2; h.vy = 3; h.t = rand(1, 1.8); sfx.cluck(0.6); this.burst(V(h.x, 0.4, h.z), '#e8a860', 4, 1.4, 0.05, 2, 1); }

  protected pee() {
    const d = this.dog; if (this.bladder < 9) { pop('Hết nước, đi uống đã!', d.pos(), 'bad'); return; }
    const m = this.men.find((q) => q.chase <= 0 && q.mode !== 'slip' && dist(q, d) < 1.15);
    let k: Mark | undefined, best = 1e9; for (const q of marks) { const e = dist(q, d) - q.r; if (e < 0.45 && e < best) { best = e; k = q; } }
    const to = m ?? k; if (to) { const l = Math.hypot(to.x - d.x, to.z - d.z) || 1; d.yaw = Math.atan2(-(to.z - d.z) / l, (to.x - d.x) / l); }
    this.act = { type: 'pee', t: 0, dur: 1.15, to: m, mark: m ? undefined : k };
  }
  protected poopNow() {
    const d = this.dog; if (this.ammo < 1) { pop('Bụng rỗng, ăn đã!', d.pos(), 'bad'); return; } if (this.carry) return;
    this.act = { type: 'poop', t: 0, dur: this.fps ? 2.1 : 1.5 }; say(d, pick(L.poop), 1.6);
  }

  /** One button: whoever is next to you, or yourself. */
  protected lick() {
    const d = this.dog; if (this.carry) { pop(this.carry === 'bone' ? 'Mồm đang ngậm xương!' : this.carry === 'gio' ? 'Mồm đang ngậm giò!' : 'Mồm đang ngậm đồ!', d.pos(), 'bad'); return; }
    const m = [...this.men, ...(this.guard.m && this.guard.go === 'in' ? [this.guard.m] : [])].filter((q) => dist(q, d) < (q.chase > 0 ? 1.9 : 1.75)).sort((a, b) => dist(a, d) - dist(b, d))[0], o = this.dogs.filter((q) => q !== d && !q.hidden && dist(q, d) < 1.6).sort((a, b) => dist(a, d) - dist(b, d))[0], wash = this.mid === 'tan' && this.love.step === 3, to: Man | Dog | undefined = wash ? undefined : m && o ? (dist(m, d) < dist(o, d) ? m : o) : m ?? o;
    if (!to) { this.act = { type: 'groom', t: 0, dur: 2.4 }; say(d, pick(L.groom)); return; }
    d.yaw = Math.atan2(to.x - d.x, to.z - d.z); const e = dist(to, d) || 1, w = to instanceof Man ? (to.mode === 'slip' ? 0.8 : 0.62) : 0.78; d.x = to.x + ((d.x - to.x) / e) * w; d.z = to.z + ((d.z - to.z) / e) * w;
    if (to instanceof Dog) { d.pose.mode = 'nuzzle'; for (let i = 0; i < 40 && this.overlap(d).deep; i++) { d.x -= Math.sin(d.yaw) * 0.03; d.z -= Math.cos(d.yaw) * 0.03; } } // back off until only the tongue reaches
    collide(d, d.body);
    this.act = { type: to instanceof Man && to.mode !== 'slip' ? 'lick' : 'nuzzle', t: 0, dur: 1.55, to };
    if (to instanceof Man && to.chase > 0) { // begging for mercy: works once in a while
      if (this.time - to.begged > 25) { to.begged = this.time; this.quit(to); to.wait = 3; say(to, pick(L.mercy)); this.add(90, 'Liếm xin tha!', this.fps ? d.pos().setY(0.2) : V(d.x, -0.75, d.z), 'big'); }
      else { this.act = null; say(to, pick(L.noMercy)); return; }
    }
    if (to instanceof Man && to.mode !== 'slip') { to.wait = Math.max(to.wait, 2.6); if (to.mode !== 'sit') { to.go('laugh'); to.after = 1.9; } }
  }
  protected licked(to: Man | Dog) {
    const d = this.dog, low = this.fps ? d.pos().setY(0.2) : V(d.x, -0.75, d.z); this.n.lick++; this.event('lick', to.x, to.z, to instanceof Man ? to.d.name : to.name); const heart = (n: number) => { sfx.aww(); this.burst(to.pos().setY(to instanceof Man ? 1.4 : 0.9), '#ff6f91', n, 1.3, 0.075, -1.6, 1.1); };
    if (to instanceof Dog) {
      if (to.id) this.gang?.tell('lick', to.id);
      if (to === this.vang) { this.vangPal = 60; this.vangTo = null; say(to, 'Ơ... thế hoà nhé?'); this.add(50, `Làm hoà với ${to.name}!`, low); } else say(to, this.thanks(to));
      heart(8); if (to !== this.vang) this.add(10, 'Tình bạn!', low); return;
    }
    if (to === this.guard.m) { this.react('lick'); heart(5); return; }
    if (this.dirty > 0) { this.dirty = 0; say(to, pick(L.dirty), 2.6); sfx.yelp(); this.add(100, 'Nụ hôn tử thần!', low, 'big'); if (to.mode !== 'sit' && to.mode !== 'slip') { to.go('startle'); to.after = 1; if (to.hold === 'tray') this.dropCakes(to); } return; }
    if (to.mode === 'slip') { say(to, 'Thôi... đừng liếm mặt...'); this.add(60, 'Cứu hộ bằng lưỡi!', low); heart(6); return; }
    if (this.time - to.licked < 9) { say(to, pick(L.wet)); return; }
    to.licked = this.time; say(to, to.d.lick, 2.6); heart(12);
    if (!to.friend) { to.friend = true; to.gives += 2; this.add(60, `Kết thân\n${to.d.name}!`, low, 'big'); } else this.add(10, 'Liếm láp!', low);
  }

  /** What a dog says when licked. */
  protected thanks(to: Dog): string { return to === this.lu ? 'Ấm quá, cảm ơn cháu.' : to === this.goose ? 'Quác! Mày vừa làm gì đấy?' : to === this.bong ? (this.n.kids ? 'Con nó nhìn kìa anh.' : 'Anh này, kỳ quá!') : pick(['Sến quá mày ơi!', 'Thôi, hàng xóm nhìn kìa.', 'Lưỡi mày dài thật.']); }

  protected stepAct(dt: number, _awake: boolean) {
    const a = this.act!, d = this.dog, p = d.pose; a.t += dt; const at = (t: number) => a.t >= t && !a.fired && (a.fired = true);
    p.mode = (a.type === 'bite' ? 'lunge' : a.type === 'hay' ? 'idle' : a.type) as typeof p.mode;
    if (a.type === 'bite' && at(0.16)) this.bitten(a.to as Dog | Man);
    if (a.type === 'hay') { const s = Math.sin(a.t * 26); this.nest.position.set(s * 0.07, 0, Math.cos(a.t * 21) * 0.05); this.nest.scale.y = 1 + s * 0.035; if (Math.random() < dt * 22) this.burst(V(NEST.x + rand(-1.4, 1.4), rand(0.8, 2.4), NEST.z + rand(-1.4, 1.4)), '#e6c25c', 2, 1.8, 0.06, 5); if (Math.floor(a.t / 0.45) !== Math.floor((a.t - dt) / 0.45)) { this.burst(V(NEST.x + rand(-1, 1), 2.6, NEST.z + rand(-1, 1)), '#ff6f91', 3, 0.8, 0.12, -2, 1.3); sfx.lick(); } }
    if (a.type === 'eat' && a.to) {
      const f = a.to as Food;
      if (at(a.dur * 0.6)) {
        if (f.kind === 'gio') { this.hold('gio'); f.back = 25; this.power = Math.max(this.power, 85); this.winded = false; // adrenaline
          this.add(80, 'Trộm được giò!', d.pos(), 'big'); this.anger(this.men[1], 'Bớ người ta, chó tha giò!'); }
        else { this.n.eat++; this.event('eat', d.x, d.z); this.belly = Math.min(100, this.belly + f.val); if (this.hp > 0) this.hp = Math.min(100, this.hp + f.val * 0.2); this.bladder = Math.min(100, this.bladder + 14); this.ammo = Math.min(3, this.ammo + 1); this.power = Math.min(100, this.power + 15); f.back = f.drop ? 1e9 : f.kind === 'bowl' ? 40 : 35; sfx.munch(); this.burst(V(f.x, f.y + 0.2, f.z), '#ffe9b8', 7, 1.2, 0.04); this.add(f.steal ? 45 : 10, f.steal ? 'Ăn vụng!' : 'Ngon!', d.pos()); if (f.steal) this.anger(this.men[f.by ?? 1]); }
      } else if (Math.random() < dt * 6) sfx.munch();
    }
    if (a.type === 'lick' || a.type === 'nuzzle' || a.type === 'groom') {
      if (Math.floor(a.t / 0.3) !== Math.floor((a.t - dt) / 0.3)) sfx.lick();
      if (a.type === 'groom') { this.power = Math.min(100, this.power + dt * 14); if (at(2)) { this.dirty = 15; const fresh = this.time - this.groomAt > 25; this.groomAt = this.time; this.cheer('groom'); this.add(fresh ? 20 : 3, 'Bóng bẩy!', d.pos());  this.burst(d.pos().setY(0.7), '#ffffff', 8, 1.2, 0.05, 0, 0.9); const m = this.men.find((q) => dist(q, d) < 5 && q.chase <= 0 && q.mode !== 'slip'); if (m) say(m, pick(['Nó tự tắm kìa.', 'Giữa đường mà không biết ngượng!', 'Chó gì dẻo thế.'])); } }
      else { const q = a.to as Man | Dog; if (q instanceof Man) q.yaw += wrap(Math.atan2(d.x - q.x, d.z - q.z) - q.yaw) * ease(8, dt); if (at(1.05)) this.licked(q); }
    }
    if (a.type === 'drink') { if (Math.floor(a.t / 0.4) !== Math.floor((a.t - dt) / 0.4)) sfx.plop(); this.bladder = Math.min(100, this.bladder + dt * 36); }
    if (a.type === 'beg') {
      const m = a.to as Man; m.yaw += wrap(Math.atan2(d.x - m.x, d.z - m.z) - m.yaw) * ease(8, dt);
      if (a.mood) { if (at(0.9)) { m.greeted = this.time; this.event(a.mood === 'play' ? 'play' : 'greet', m.x, m.z, m.d.name); m.go('laugh'); m.after = 1.8; say(m, pick(a.mood === 'play' ? L.play : m.d.lines && Math.random() < 0.5 ? m.d.lines : L.greet), 2.4); this.add(20, a.mood === 'play' ? 'Chơi với bé' : 'Chào hỏi', d.pos()); this.burst(d.pos(), '#ff8fa3', 8, 1.2, 0.07, -1.5, 1); sfx.coin(3); this.onGreet(m); } } else if (at(1.2)) {
      if (m.gives > 0) { m.gives--; say(m, pick(L.beg)); this.belly = Math.min(100, this.belly + 18); this.bladder = Math.min(100, this.bladder + 12); this.ammo = Math.min(3, this.ammo + 1); this.n.eat++; this.event('eat', d.x, d.z); this.event('beg', m.x, m.z, m.d.name); this.add(30, 'Mắt long lanh!', d.pos()); sfx.munch(); this.burst(d.pos(), '#ff8fa3', 8, 1.2, 0.07, -1.5, 1); } else { say(m, pick(L.begNo)); sfx.whine(); } }
    }
    if (a.type === 'pee') {
      if (a.t > 0.22 && a.t < 0.95) { this.bladder = Math.max(0, this.bladder - dt * 19); const s = V(d.x + Math.cos(d.yaw) * 0.16, 0.34, d.z - Math.sin(d.yaw) * 0.16); for (let i = 0; i < 2; i++) { const b = this.bits[this.bitI++ % this.bits.length]; b.p.copy(s); b.v.set(Math.cos(d.yaw) * rand(1.7, 2.3), rand(0.7, 1.1), -Math.sin(d.yaw) * rand(1.7, 2.3)); b.t = 0; b.life = 0.42; b.s = 0.035; b.g = 9; b.c.set('#ffe23d'); } if (Math.floor(a.t / 0.13) !== Math.floor((a.t - dt) / 0.13)) sfx.pee(); }
      if (at(0.95)) {
        this.rude(); if (this.catchers.spoil(d.x, d.z)) this.n.spoil++; const m = a.to as Man | undefined, k = a.mark;
        if (m) { this.n.leg++; this.add(100, `Trúng chân\n${m.d.name}!`, d.pos(), 'big'); say(m, pick(L.leg)); if (m.mode !== 'sit') this.anger(m); }
        else if (k && !k.mine) { k.mine = true; this.gang?.tell('mark', marks.indexOf(k)); this.n.mark++; this.event('mark', k.x, k.z, k.name); this.add(k.pts, `Chiếm ${k.name}!`, d.pos(), 'mark'); if (k.say) say(d, k.say, 2.4); this.burst(V(k.x, 1, k.z), '#ffc72e', 12, 2.2, 0.07, 5, 0.9); if (k.name.includes('bà Lụa')) this.anger(this.men[2], 'Vại cà của tôi!'); if (k.name.includes('SH')) this.anger(this.men[1], 'Xe con rể tôi!'); }
        else if (k) pop('Chỗ này của mình rồi', d.pos()); else this.add(3, 'Tưới cây', d.pos());
      }
    }
    if (a.type === 'poop') {
      const c = this.camPos; p.look = Math.max(-1.1, Math.min(1.1, wrap(Math.atan2(c.x - d.x, c.z - d.z) - d.yaw)));
      if (a.t > 0.3 && a.t - dt <= 0.3) sfx.poop();
      if (at(1.05)) { this.rude(); const q = this.fwd(-0.42); this.poops.push({ x: q.x, z: q.z, y: standY(q.x, q.z, d.y), t: 0 }); if (this.poops.length > 24) this.poops.shift(); this.ammo--; sfx.plop(); const D = this.gate, gate = dist(q, D) < 2.6; this.add(gate ? 90 : 20, gate ? D.label : 'Đặt mìn!', d.pos()); if (gate) this.anger(this.men[D.who], D.cry); }
    }
    if (a.type === 'sleep') { this.snore -= dt; if (this.snore < 0) { this.snore = 1.9; sfx.snore(); pop('Z', d.pos().add(V(rand(-0.2, 0.3), -0.3, 0))); } if (a.t > 2.2 && a.t - dt <= 2.2) { this.n.sleep++; this.event('sleep', d.x, d.z); this.save(); if (dist(d, BED) < 1.4) this.add(10, 'Ổ rơm êm quá', d.pos()); } }
    if (a.t >= a.dur) { this.endAct(); a.then?.(); }
  }

  // ------------------------------------------------------------------ people
  protected anger(m: Man, line?: string) { if (m.mode === 'slip' || m.chase > 0) return; m.chase = 16; m.toss = 1.8; m.go('startle'); m.after = 1.15; m.path = []; m.back = false; let b = this.trail.length - 1, bd = 1e9; this.trail.forEach((q, i) => { const e = dist(q, m); if (e < bd) { bd = e; b = i; } }); m.trail = b; say(m, line ?? pick(L.chase), 2.4); }
  protected quit(m: Man) { m.chase = 0; m.go('idle'); m.wait = 1.6; m.back = true; m.stuck = 0; m.path = this.trail.slice(Math.max(0, m.trail - 60), m.trail).filter((_, i) => i % 2 === 0).reverse(); }
  protected see(a: P2, b: P2) { const n = Math.ceil(dist(a, b) / 0.5); for (let i = 1; i < n; i++) if (blocked(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n, 1.2 + (land.y ? groundY(a.x, a.z) : 0))) return false; return true; }
  /** Nobody walks through the player. */
  protected apart(q: P2, r: number) { const d = this.dog, dx = q.x - d.x, dz = q.z - d.z, e = Math.hypot(dx, dz); if (e < r && e > 1e-4 && this.lift < 1) { q.x = d.x + (dx / e) * r; q.z = d.z + (dz / e) * r; collide(q, 0.28); } }
  protected outline(o: Dog) { const s = o.rig.group.scale.x, w = Math.max(1, o.thick); return (OUTLINE[o.pose.mode] ?? STAND).map(([f, r]) => ({ x: o.x + Math.sin(o.yaw) * f * s, z: o.z + Math.cos(o.yaw) * f * s, r: r * s * w })); }
  /** Deepest overlap of q with another dog, and the way out. */
  protected overlap(q: Dog) {
    let deep = 0, nx = 0, nz = 0; const mine = this.outline(q);
    for (const o of this.dogs) if (o !== q && !o.hidden && Math.abs(o.y - q.y) < 0.9 && dist(o, q) < 2.2) for (const b of this.outline(o)) for (const a of mine) { const dx = a.x - b.x, dz = a.z - b.z, e = Math.hypot(dx, dz), k = a.r + b.r - e; if (k > deep + 1e-4 && e > 1e-4) { deep = k; nx = dx / e; nz = dz / e; } }
    return { deep, nx, nz };
  }
  /** Dogs do not pass through each other: q slides out of the others, at most `max` metres now, and never into a wall. With `from` (where he stood before this step), running straight into a dog simply stops him. */
  protected unmix(q: Dog, max: number, from?: P2) {
    let o = this.overlap(q); if (!o.deep) return;
    const x0 = q.x, z0 = q.z; for (let i = 0; i < 8 && o.deep; i++) { q.x += o.nx * o.deep; q.z += o.nz * o.deep; o = this.overlap(q); }
    if (from) { const mx = x0 - from.x, mz = z0 - from.z, went = (q.x - from.x) * mx + (q.z - from.z) * mz; if (went < 0.4 * (mx * mx + mz * mz)) { const x = q.x, z = q.z; q.x = from.x; q.z = from.z; if (this.overlap(q).deep < 0.01) return; q.x = x; q.z = z; } }
    const e = Math.hypot(q.x - x0, q.z - z0); if (e > max) { q.x = x0 + ((q.x - x0) / e) * max; q.z = z0 + ((q.z - z0) / e) * max; }
    collide(q, 0.3, q.y);
  }
  protected walk(m: Man, to: P2, sp: number, dt: number) {
    const dx = to.x - m.x, dz = to.z - m.z, e = Math.hypot(dx, dz); if (e < 0.25) return true; m.yaw += wrap(Math.atan2(dx, dz) - m.yaw) * ease(9, dt); m.speed = sp; const ox = m.x, oz = m.z; m.x += (dx / e) * sp * dt; m.z += (dz / e) * sp * dt; collide(m, 0.28, land.y ? m.y : 0); if (m.chase <= 0) this.apart(m, 0.62);
    m.stuck = Math.hypot(m.x - ox, m.z - oz) < sp * dt * 0.3 ? m.stuck + dt : Math.max(0, m.stuck - dt); return false;
  }

  protected stepMan(m: Man, dt: number) {
    const d = this.dog, dd = dist(m, d); m.scare -= dt; m.wait -= dt;
    if (m.mode === 'startle' || m.mode === 'throw' || m.mode === 'laugh') { m.after -= dt; if (m.after <= 0) m.go(m.chase > 0 ? 'chase' : 'idle'); return; }
    if (m.mode === 'slip') { if (m.t > 2.5) { m.go('idle'); m.wait = 1.4; say(m, pick(L.giveUp)); m.back = true; m.path = []; } return; }
    if (m.mode === 'walk' || m.mode === 'chase') {
      const i = this.poops.findIndex((q) => q.t > 0.8 && this.low(q) && dist(q, m) < 0.46);
      if (i >= 0) { const q = this.poops.splice(i, 1)[0]; const was = m.chase > 0; m.chase = 0; m.go('slip'); sfx.slip(); say(m, pick(L.slip), 2.2); this.burst(V(q.x, 0.15, q.z), '#7a4a26', 14, 2.4, 0.06); this.n.slip++; this.event('slip', this.dog.x, this.dog.z); this.shake = 0.12; this.add(was ? 100 : 60, was ? 'Hạ gục truy binh!' : 'Vồ ếch!', m.pos(), 'big'); if (m.hold === 'tray') this.dropCakes(m); return; }
    }
    if (m.chase > 0) {
      m.chase -= dt; m.toss -= dt; const clear = this.see(m, d);
      if (clear) m.trail = this.trail.length - 1; else while (m.trail < this.trail.length - 1 && dist(this.trail[m.trail], m) < 0.8) m.trail++;
      this.walk(m, clear ? d : this.trail[m.trail] ?? d, m.d.look.scale ? 4.2 : 5.15, dt);
      if (dd < 0.75 && this.lift < 1 && !this.safe()) { sfx.slap(); sfx.yelp(); say(m, pick(L.caught)); this.hurt(m, 7); this.quit(m); return; }
      if (clear && dd < 12 && dd > 1.6 && m.toss <= 0) { const s = this.shoes.find((q) => !q.on); if (s) { m.toss = rand(2, 3); m.go('throw'); m.after = 0.5; const T = Math.max(0.45, dd / 9), lead = 0.75; s.on = true; s.from = m; s.m.visible = true; s.m.position.set(m.x, m.y + 1.5, m.z); const tx = d.x + Math.sin(d.yaw) * d.v * T * lead + rand(-0.4, 0.4), tz = d.z + Math.cos(d.yaw) * d.v * T * lead + rand(-0.4, 0.4); s.v.set((tx - m.x) / T, (d.y + 0.3 - (m.y + 1.5) + 4.9 * T * T) / T, (tz - m.z) / T); sfx.whoosh(); } }
      if (dd > 17 || m.chase <= 0 || m.stuck > 2.5) { say(m, pick(L.giveUp)); if (dd > 6) this.add(50, 'Cắt đuôi!', d.pos()); this.quit(m); }
      return;
    }
    if (m.back) { // walk home the way we came
      const to = m.path[0] ?? m.home; if (m.wait > 0) { m.go('idle'); return; } m.go('walk'); if (this.walk(m, to, 1.7, dt)) { if (m.path.length) m.path.shift(); else m.back = false; }
      if (m.stuck > 1.5) { m.stuck = 0; if (m.path.length) m.path = []; else if (dd > 12) { m.x = m.home.x; m.z = m.home.z; m.y = groundY(m.x, m.z) + 1; m.back = false; } else m.wait = 2; } return;
    }
    if (this.started && !this.cut && m.rig.group.visible) {
      // Say hi when the dog walks up, and greet a customer who stops in front of the counter
      const st = STALLS.find((t) => Math.abs(t.cx - m.home.x) < 0.01), front = st ? (d.z - st.cz) * st.f > 0 && Math.abs(d.x - st.cx) < 2.2 : false;
      if (st && front && dd < 3.8 && this.time - m.shopAt > 25) { m.shopAt = this.time; m.wait = Math.max(m.wait, 2); m.yaw = Math.atan2(d.x - m.x, d.z - m.z); say(m, pick(L.shop), 2.6); }
      else if (dd < 7 && this.time - m.hiAt > 45) { m.hiAt = this.time; m.wait = Math.max(m.wait, 1.2); say(m, pick(L.hi), 2.2); }
      else if (dd < 9 && Math.random() < dt * 0.13) say(m, pick(m.d.lines ?? ['...']));
    }
    if (m.d.rest === 'sit') { m.go('sit'); return; }
    if (!m.d.route || m.wait > 0) { m.go(m.d.rest); if (!m.d.route) m.yaw += wrap((dd < 4 ? Math.atan2(d.x - m.x, d.z - m.z) : m.d.yaw ?? 0) - m.yaw) * ease(4, dt); return; }
    // Curiosity: walkers drift towards a fresh "mine" on their way.
    const lure = this.mid === 'min' && onLane(m.x, m.z) ? this.poops.find((q) => q.t > 1.2 && onLane(q.x, q.z) && dist(q, m) < 9) : undefined;
    const r = m.d.route[m.wp % m.d.route.length]; m.go('walk'); if (this.walk(m, lure ?? { x: r[0], z: r[1] }, m.d.look.scale ? 2.2 : 1.45, dt)) { m.wp++; m.wait = Math.random() < 0.5 ? rand(1, 3) : 0; }
    if (m.stuck > 2) { m.stuck = 0; m.wp++; }
  }
  protected hurt(m: Man | undefined, n: number) {
    const d = this.dog; if (this.act?.type === 'hit' || this.act?.type === 'hay') return; const shoe = n < 5; this.act = { type: 'hit', t: 0, dur: shoe ? 0.35 : 0.7 }; this.combo = 0; this.comboT = 0; this.shake = 0.18; this.burst(d.pos(), '#ffe14d', 9, 2, 0.06, 4); pop('Ẳng!', d.pos(), 'bad');
    if (this.carry === 'gio' && !shoe) { this.hold(''); for (const f of this.foods) if (f.kind === 'gio') f.back = 3; if (m) say(m, 'Giò của ông!', 2); }
    this.wound(n * 3);
  }
  /** Takes health. At zero the dog faints, wakes at the bed and loses points: a tenth of the score, at least 50. */
  protected wound(v: number) {
    if (this.hp <= 0 || this.over || this.cut || !this.started) return;
    this.hp = Math.max(0, this.hp - v); if (this.hp > 0) return;
    const d = this.dog, pen = Math.min(this.score, Math.max(50, Math.round(this.score * 0.1)));
    if (this.foe) { this.soft = Math.min(3, this.soft + 1); say(this.foe.q, pick(L.foeWin), 2.6); } this.endFoe(); this.foeCd = 6; this.guard.talk = 0; if (this.carry === 'gio') for (const f of this.foods) if (f.kind === 'gio') f.back = 3; this.hold(''); el.fade.style.opacity = '1';
    this.act = { type: 'hit', t: 0, dur: 1.2, then: () => {
      Object.assign(d, { x: BED.x, z: BED.z, y: standY(BED.x, BED.z, 2), v: 0 }); this.camYaw = this.vyaw = this.mdir = d.yaw; this.trail.length = 0; this.hp = 50; this.act = null;
      el.fade.style.opacity = '0'; this.gain(-pen); pop(`Ngất! Tỉnh dậy ở ổ, -${pen}`, d.pos().add(V(0, 0.5, 0)), 'bad big'); say(d, pick(L.faint), 3); this.save();
    } };
  }

  /** Where the bridge walk has got to: 0 over, 1 back, 2 done. */
  protected bridge = 0;
  protected vangRun = 0; protected vangTo: Mark | null = null; protected vangT = 9;
  protected stepNpc(dt: number) {
    const d = this.dog; for (const m of this.men) if (!m.hidden) { this.stepMan(m, dt); if (land.y) m.y = Math.max(-0.9, standY(m.x, m.z, m.y + 0.02)); }
    this.foeCd -= dt; this.stepFoe(dt); this.stepHouse(dt); this.stepGoose(dt); this.stepBong(dt); this.stepPups(dt); this.stepGuard(dt); if (this.skyI === 3 && !this.cut && Math.random() < dt * 0.7) sfx.cricket();
    for (const f of this.foods) if (f.back > 0 && f.back < 1e6) f.back -= dt;
    for (const p of this.poops) p.t += dt;
    // Slippers in the air
    for (const s of this.shoes) if (s.on) { s.v.y -= 9.8 * dt; s.m.position.addScaledVector(s.v, dt); s.m.rotation.x += dt * 14; s.m.rotation.y += dt * 5; const q = s.m.position; if (Math.hypot(q.x - d.x, q.z - d.z) < 0.42 && !this.safe() && q.y < d.y + 0.95 && q.y > d.y - 0.12) { s.on = false; s.m.visible = false; sfx.slap(); sfx.yelp(); this.hurt(s.from, 3); } else if (q.y < 0.05 + (land.y ? groundY(q.x, q.z) : 0)) { s.on = false; s.m.visible = false; if (Math.hypot(q.x - d.x, q.z - d.z) < 3.5) this.add(25, 'Né dép!', d.pos()); this.burst(q.clone().setY(q.y + 0.1), '#d9b98c', 5, 1); } }
    // Chickens and ducks
    for (const h of this.hens) {
      h.t -= dt; if (h.duck) { if (h.t < 0) { h.t = rand(1, 3); h.yaw += rand(-1, 1); } if (Math.hypot(h.x - pond.x, h.z - pond.z) > pond.r - 1.3) h.yaw = Math.atan2(pond.x - h.x, pond.z - h.z); h.x += Math.sin(h.yaw) * 0.35 * dt; h.z += Math.cos(h.yaw) * 0.35 * dt; h.y = -0.17 + Math.sin(this.time * 2 + h.home.x + h.yaw) * 0.015; continue; }
      if (h.t < 0) { h.t = rand(0.6, 2.4); h.v = Math.random() < 0.5 ? 0 : 0.7; h.yaw = dist(h, h.home) > 4 ? Math.atan2(h.home.x - h.x, h.home.z - h.z) : h.yaw + rand(-1.5, 1.5); }
      if (this.mid === 'ga' && h.v < 4 && dist(h, h.home) > 1.2) { h.v = 2.4; if (h.t < 0.5) { h.t = 0.45; h.yaw = Math.atan2(h.home.x - h.x, h.home.z - h.z); } } // straight back to the rice
      h.vy -= 9 * dt; h.y = Math.max(0, h.y + h.vy * dt); if (h.v > 0) { h.x += Math.sin(h.yaw) * h.v * dt; h.z += Math.cos(h.yaw) * h.v * dt; if (collide(h, 0.15)) { h.yaw += 1.3; h.t = Math.max(h.t, 0.8); } }
    }
    if (this.mid !== 'trong' && this.mid !== 'ngong') for (const b of this.bikes) this.stepBike(b, dt);
    // Vện: company and hints
    const v = this.ven; v.pose.look = 0; if (!v.hidden && !this.cut) { v.pose.mode = 'sit'; const e = dist(v, d); if (e < 6) { v.turn(Math.atan2(d.x - v.x, d.z - v.z), dt, 3); this.venTalk -= dt; if (this.venTalk < 0 && this.started) { this.venTalk = 15; say(v, VEN[this.mid] ?? VEN.an, 3); } } }
    this.stepVang(dt);
    if (dist(this.lu, d) < 4 && this.started && Math.random() < dt * 0.12) say(this.lu, pick(L.lu));
    for (const b of this.bits) if (b.t < b.life) { b.t += dt; b.v.y -= b.g * dt; b.p.addScaledVector(b.v, dt); if (b.p.y < 0.03 && b.g > 0) { b.p.y = 0.03; b.v.multiplyScalar(0.3); } }
  }
  protected vangStuck = 0;
  /** Vàng re-marks your posts unless barked away. */
  protected stepVang(dt: number) {
    const d = this.dog, g = this.vang; if (this.foe?.q === g) return;
    if (this.mid === 'tan' && this.love.step === 5) { g.pose.mode = 'idle'; g.pose.happy = 1; g.turn(Math.atan2(d.x - g.x, d.z - g.z), dt, 5); this.unmix(g, dt * 4); return; }
    this.vangRun -= dt; this.vangT -= dt; this.vangPal -= dt; if (this.vangPal > 0) this.vangT = Math.max(this.vangT, 3); let to: P2 | null = null, sp = 1.9;
    if (this.vangRun > 0) { to = { x: g.x + (g.x - d.x) * 3, z: g.z + (g.z - d.z) * 0.6 }; sp = 5.2; g.pose.happy = 0; this.vangTo = null; this.vangT = 14; }
    else { g.pose.happy = 1; if (this.vangTo) { to = this.vangTo; if (dist(g, to) < this.vangTo.r + 0.35) { to = null; g.pose.mode = 'pee'; if (this.vangT < 0) { if (this.vangTo.mine) { this.vangTo.mine = false; say(g, pick(L.rival)); if (dist(g, d) < 20) pop(`Mất ${this.vangTo.name}!`, g.pos().add(V(0, 0.5, 0)), 'bad'); } this.vangTo = null; this.vangT = 16; } } else if (this.vangT < -14) { this.vangTo = null; this.vangT = 8; } else if (this.vangT < 0 && dist(g, to) >= this.vangTo.r + 0.4) this.vangT = Math.max(this.vangT, -13.9); } else if (this.vangT < 0 && this.mi >= 3) { const c = marks.filter((m) => m.mine && this.vangReach(m)); if (c.length) { this.vangTo = pick(c); this.vangT = 1.6; } else this.vangT = 5; } else to = this.vangWay[Math.floor(this.time / 9) % this.vangWay.length]; }
    if (this.act?.to === g) to = null; // stands still for a lick
    if (to && dist(g, to) > 0.5) { g.turn(Math.atan2(to.x - g.x, to.z - g.z), dt, 7); const ox = g.x, oz = g.z; g.x += Math.sin(g.yaw) * sp * dt; g.z += Math.cos(g.yaw) * sp * dt; collide(g, 0.32); this.unmix(g, dt * (sp + 4)); if (Math.hypot(g.x - ox, g.z - oz) < sp * dt * 0.3) { this.vangStuck += dt; if (this.vangStuck > 2) { this.vangStuck = 0; if (dist(g, d) > 14) { g.x = this.vangWay[0].x; g.z = this.vangWay[0].z; } this.vangTo = null; this.vangT = 6; } } else this.vangStuck = 0; g.pose.mode = 'move'; g.pose.speed = sp; } else if (g.pose.mode !== 'pee' || !this.vangTo) g.pose.mode = 'idle';
  }

  // ------------------------------------------------------------------ biting: no blood, only pride
  protected startFoe(q: Dog, hp: number) {
    const top = 4 + this.soft; this.foe = { q, hp, max: hp, gan: top, top, st: 'eye', t: 1.2, daze: 0, dir: Math.random() < 0.5 ? 1 : -1, hit: false, again: false };
    el.foe.hidden = false; el.foe.children[0].textContent = q instanceof Goose ? 'Ngỗng' : q.name; cry(q, 'start'); say(q, pick(q === this.goose ? L.gooseStart : this.hdogs.some((h) => h.dog === q) ? L.houseStart : L.vangStart), 1.3);
  }
  /** Out of everybody's reach (under a car). */
  protected safe() { return false; }
  protected bossHp = 10;
  /** Shown when the boss is bitten head on. */
  protected tough = 'Cổ dài quá! Né đã.';
  protected endFoe() {
    const q = this.foe?.q; this.foe = null; el.foe.hidden = true; if (q) this.save(); // health is kept after every fight
    const h = q && this.hdogs.find((k) => k.dog === q); if (h) { h.st = 'home'; h.cd = 45; h.to = null; this.later(0.8, () => say(q, pick(h.scared > 0 ? L.houseScared : L.houseHome), 2.2)); } // it runs back to its yard and needs a rest before it will fight again
  }
  private inYard(h: HDog, p: P2) { const r = h.rect; return p.x > r.x0 - 0.2 && p.x < r.x1 + 0.2 && p.z > r.z0 - 0.2 && p.z < r.z1 + 0.2; }
  /** No wall or house between the two. */
  private clearView(a: P2, b: P2) {
    const n = Math.ceil(dist(a, b) / 0.4);
    for (let i = 1; i < n; i++) { const x = a.x + ((b.x - a.x) * i) / n, z = a.z + ((b.z - a.z) * i) / n; if (boxes.some((o) => o.h >= 1.2 && x > o.x0 && x < o.x1 && z > o.z0 && z < o.z1)) return false; }
    return true;
  }
  /** A dog sees what is in front of it, or anything very close. */
  private sees(q: Dog, d: P2, far: number) {
    const e = dist(q, d); return e < far && (e < 4 || Math.abs(wrap(Math.atan2(d.x - q.x, d.z - q.z) - q.yaw)) < 1.8) && this.clearView(q, d);
  }
  /** Remembers the way out, so the dog can walk it backwards instead of running into walls. */
  private crumb(h: HDog) {
    const q = h.dog; if (this.inYard(h, q)) { h.trail.length = 0; return; }
    const j = h.trail.findIndex((c) => dist(c, q) < 1.2);
    if (j >= 0) h.trail.length = j + 1; else if (h.st !== 'home' && (!h.trail.length || dist(h.trail[h.trail.length - 1], q) > 1.8)) h.trail.push({ x: q.x, z: q.z });
  }
  /** A few stops out on the lanes, starting through the gate. */
  private roamLegs(h: HDog) {
    const legs: P2[] = [h.home, h.out]; let from = h.out;
    for (let i = 0; i < 2 + Math.floor(Math.random() * 4); i++) {
      for (let k = 0; k < 8; k++) {
        const a = Math.random() * Math.PI * 2, r = 6 + Math.random() * 9, to = { x: from.x + Math.sin(a) * r, z: from.z + Math.cos(a) * r };
        if (to.x > LIMIT.x0 + 2 && to.x < LIMIT.x1 - 2 && to.z > LIMIT.z0 + 2 && to.z < LIMIT.z1 - 2 && !WATER.some((w) => dist(w, to) < w.r) && this.clearView(from, to)) { legs.push(to); from = to; break; }
      }
    }
    return legs;
  }
  /** House dogs: wander the yard and the lanes, act by temper, run home after a fight, stay clear of whoever beat them. */
  protected stepHouse(dt: number) {
    const d = this.dog;
    for (const h of this.hdogs) {
      const q = h.dog; if (this.foe?.q === q) { h.st = 'fight'; this.crumb(h); continue; } if (h.st === 'fight') h.st = 'home';
      h.cd -= dt; h.bark -= dt; h.t -= dt; if (this.started) h.scared -= dt;
      const e = dist(q, d), p = q.pose, mine = this.inYard(h, q), inYard = this.inYard(h, d), kind = temper(h.hostile);
      const walk = (to: P2, sp: number) => { q.turn(Math.atan2(to.x - q.x, to.z - q.z), dt, 8); const ox = q.x, oz = q.z; q.x += Math.sin(q.yaw) * sp * dt; q.z += Math.cos(q.yaw) * sp * dt; collide(q, 0.32); this.unmix(q, dt * (sp + 4)); q.y = 0; p.mode = 'move'; p.speed = sp; this.crumb(h); return Math.hypot(q.x - ox, q.z - oz) < sp * dt * 0.25; };
      if (!h.met && this.started && e < 7 && this.clearView(q, d)) { h.met = true; pop(`${q.name} · ${TEMPER_NAME[kind]}`, q.pos().add(V(0, 0.6, 0)), kind === 'fierce' ? 'bad' : undefined); }

      // Walk back the way it came; if that jams, skip a step, and only jump home when you cannot see it
      const goHome = (sp: number) => {
        const back = h.trail[h.trail.length - 1];
        if (back && dist(q, back) < 0.8) { h.trail.pop(); h.stuck = 0; }
        else if (!back && dist(q, h.home) < 0.9 + (h.house % 3) * 0.4) return true;
        h.stuck += walk(h.trail[h.trail.length - 1] ?? h.home, sp) ? dt * 4 : dt; // time spent on this step; blocked counts extra
        if (h.stuck > 6) { h.stuck = 0; if (h.trail.length) h.trail.pop(); else if (mine) return true; else if (e > 20) { q.x = h.home.x; q.z = h.home.z; } }
        return false;
      };

      if (h.scared > 0) {
        if (h.st === 'charge' || h.st === 'roam' || h.st === 'yard') { if (!mine) h.st = 'home'; else if (h.st !== 'yard') h.st = 'yard'; }
        if (h.st === 'home') { if (goHome(5.4)) h.st = 'yard'; continue; }
        h.st = 'yard';
        if (e < 6 && this.clearView(q, d)) {
          const away = Math.atan2(q.x - d.x, q.z - d.z), to = { x: q.x + Math.sin(away) * 2, z: q.z + Math.cos(away) * 2 };
          if (this.inYard(h, to)) walk(to, 3.6); else { p.mode = 'sit'; q.turn(away + Math.PI, dt, 6); }
          if (h.bark <= 0) { h.bark = 6; say(q, pick(L.houseScared), 1.8); }
        } else if (!mine) h.st = 'home'; else p.mode = 'idle';
        continue;
      }

      const calm = this.started && !this.cut && !this.over && this.mid !== 'trong' && this.mid !== 'hen' && this.foeCd <= 0 && !this.foe && h.cd <= 0 && this.act?.type !== 'sleep' && !this.safe();
      if (h.st === 'charge') {
        // A guard gives up at the gate; a fierce dog keeps after you for a while
        const on = calm && (inYard || (kind === 'fierce' && h.t > 0 && e < 16));
        if (!on) { h.st = mine ? 'yard' : 'home'; h.cd = Math.max(h.cd, kind === 'fierce' ? 10 : 0); h.t = 1; continue; }
        walk(d, 4.8); if (e < 2.5) { this.startFoe(q, 7); h.st = 'fight'; } continue;
      }
      // Fierce dogs do not hunt a new player on the lanes during the first mission or the courting one
      const hunts = kind === 'fierce' && this.mid !== 'an' && this.mid !== 'tan' && this.sees(q, d, 10);
      const attack = calm && (kind !== 'kind' && ((inYard && mine && e < 16) || hunts));
      if (attack) { h.st = 'charge'; h.t = 7; h.legs = []; q.pose.bark = 0.3; say(q, pick(kind === 'fierce' ? L.houseFierce : L.houseBark), 1.6); continue; }

      if (h.st === 'home') { if (goHome(h.cd > 0 ? 5.4 : 1.8)) { h.st = 'rest'; p.mode = 'sleep'; } continue; }
      if (h.st === 'rest') { p.mode = 'sleep'; if (h.cd <= 0) { h.st = 'yard'; h.t = 0; p.mode = 'idle'; } continue; }

      if (kind === 'kind' && e < 3.5) { p.mode = 'idle'; p.happy = 1; q.turn(Math.atan2(d.x - q.x, d.z - q.z), dt, 5); if (h.bark <= 0) { h.bark = 9 + Math.random() * 6; say(q, pick(L.houseKind), 1.8); } continue; }
      if (kind !== 'kind' && calm && e < 9 && h.bark <= 0) { h.bark = 5 + Math.random() * 4; q.turn(Math.atan2(d.x - q.x, d.z - q.z), 1, 1); q.pose.bark = 0.3; say(q, pick(L.houseBark), 1.6); }

      if (h.st === 'roam') {
        const to = h.legs[0];
        if (!to) { h.st = 'home'; continue; }
        if (h.t > 0) { p.mode = 'idle'; continue; } // stops to sniff
        h.stuck += walk(to, 1.8) ? dt * 12 : dt;
        if (dist(q, to) < 0.7 || h.stuck > 12) { h.stuck = 0; h.legs.shift(); if (Math.random() < 0.35) h.t = 1 + Math.random() * 3; }
        continue;
      }
      if (!h.to && h.t <= 0) {
        if (Math.random() < 0.3) { h.st = 'roam'; h.legs = this.roamLegs(h); h.stuck = 0; continue; }
        h.to = { x: h.home.x + (Math.random() - 0.5) * 5, z: h.home.z + (Math.random() - 0.5) * 3.5 }; h.t = 6; if (Math.random() < 0.35) h.to = null;
      }
      if (h.to) { if (dist(q, h.to) < 0.5 || walk(h.to, 1.5) || h.t <= 0) { h.to = null; h.t = 2 + Math.random() * 5; p.mode = 'idle'; } } else if (p.mode === 'move') p.mode = 'idle';
    }
  }
  protected bite(to: Dog | Man) { const d = this.dog; d.yaw = this.mdir = Math.atan2(to.x - d.x, to.z - d.z); if (dist(to, d) > 1.2) d.v = 6; this.act = { type: 'bite', t: 0, dur: 0.42, to }; }
  protected bitten(to: Dog | Man) {
    const d = this.dog; sfx.chomp(); if (dist(to, d) > (to === this.goose ? 2.3 : 2)) { pop('Cắn gió!', d.pos()); return; }
    if (to instanceof Man) { this.react('bite'); return; }
    if (to.id) { this.gang?.tell('bite', to.id); this.foeCd = 1; this.add(10, `Ngoạm ${to.name}!`, to.pos()); return; } // no fight, just cheek
    if (!this.foe) this.startFoe(to, to === this.goose ? this.bossHp : this.hdogs.some((h) => h.dog === to) ? 7 : this.mid === 'tan' ? 6 : 8);
    const f = this.foe!; if (f.st === 'rush') { pop('Cắn hụt!', d.pos()); return; }
    if (to === this.goose && f.st !== 'daze' && !(f.st === 'reel' && f.daze > 0)) { cry(to, 'tough'); pop(this.tough, d.pos(), 'bad'); d.v = -6; to.pose.bark = 0.2; return; }
    if (f.st === 'eye' || f.st === 'wind') this.maul(1, 'Ngoạm!', false); else this.maul(1, 'Ngoạm!');
  }
  /** The other one takes a hit; reel = it loses its balance for a moment. */
  protected maul(n: number, label: string, reel = true) {
    const f = this.foe!, q = f.q; f.hp -= n; this.add(15 * n, label, q.pos()); this.burst(q.pos().setY(0.7), q === this.goose ? '#ffffff' : '#dca445', 9, 1.8, 0.06, 3); cry(q, 'hurt');
    if (f.hp <= 0) return this.wonFoe(); if (reel) { if (f.st === 'daze') f.daze = Math.max(0, f.t - 0.3); f.st = 'reel'; f.t = 0.3; }
  }
  protected wonFoe() {
    const q = this.foe!.q, d = this.dog, house = this.hdogs.some((h) => h.dog === q); this.endFoe(); this.soft = 0; this.foeCd = 6; if (house) this.n.house++; else this.n.win++; this.event('win', d.x, d.z); this.add(house ? 150 : 300, house ? `Thắng ${q.name}!` : 'Thắng rồi!', d.pos(), 'big'); sfx.win(); this.beaten(q);
    const h = this.hdogs.find((k) => k.dog === q); if (h) { h.scared = scaredFor(); this.save(); }
  }
  protected beaten(q: Dog) {
    const d = this.dog; if (this.hdogs.some((h) => h.dog === q)) { say(q, pick(L.houseLost), 3); return; }
    if (q === this.goose) { this.n.goose++; q.pose.mode = 'sit'; say(q, L.gooseLost[0], 3); return; }
    this.vangRun = 7; this.vangPal = 0;
    if (this.mid === 'tan' && this.love.step === 5) { this.love = { step: 6, t: 4 }; say(q, 'Thôi, hoa này có chủ rồi!', 3); this.later(1.6, () => say(this.bong, BONG[6], 3)); }
    else { say(q, 'May cho mày, nhà mày gọi về ăn cơm!', 3); this.later(0.7, () => pop('Bà Nụ gọi: Mực ơi, về ăn cơm!', d.pos().add(V(0, 0.5, 0)))); }
  }
  protected stepFoe(dt: number) {
    const f = this.foe; if (!f) return; const q = f.q, d = this.dog, p = q.pose, g = q === this.goose, e = dist(q, d), mad = 1 + (1 - f.hp / f.max) * 0.3, to = Math.atan2(d.x - q.x, d.z - q.z); f.t -= dt; p.happy = 0;
    if (e > (g ? 21 : 15)) { say(q, pick(L.foeBored)); this.endFoe(); this.foeCd = 1.5; return; }
    const go = (yaw: number, sp: number) => { q.x += Math.sin(yaw) * sp * dt; q.z += Math.cos(yaw) * sp * dt; const hit = collide(q, 0.32); this.unmix(q, dt * (sp + 5)); q.y = groundY(q.x, q.z); return hit; };
    const wind = (t: number) => { f.st = 'wind'; f.t = t; pop('!', q.pos(), 'bad big'); cry(q, 'wind'); };
    if (f.st === 'eye') {
      const far = g ? 3.6 : 2.3; q.turn(to, dt, 8); if (e > far + 0.5) go(to, 3 * mad); else if (e < far - 0.5) go(to + Math.PI, 1.7); else go(to + (Math.PI / 2) * f.dir, 1.1); p.mode = 'move'; p.speed = 1.6;
      if (f.t < 0 && e < (g ? 6.5 : 4.2)) { f.again = false; wind(g ? 0.8 : 0.7); }
    } else if (f.st === 'wind') { p.mode = 'growl'; if (f.t > 0.2) q.turn(to, dt, 10); if (f.t < 0) { f.st = 'rush'; f.t = g ? 0.75 : 0.4; f.hit = false; cry(q, 'rush'); } }
    else if (f.st === 'rush') {
      p.mode = 'lunge'; const wall = go(q.yaw, (g ? 8.6 : 8) * mad), i = this.poops.findIndex((k) => this.low(k) && k.t > 0.5 && dist(k, q) < 0.7);
      if (i >= 0) { const k = this.poops.splice(i, 1)[0]; sfx.slip(); this.burst(V(k.x, 0.15, k.z), '#7a4a26', 14, 2.4, 0.06); this.n.slip++; this.event('slip', this.dog.x, this.dog.z); f.st = 'daze'; f.t = 2.8; this.maul(3, 'Giẫm mìn!'); return; }
      if (dist(q, d) < (g ? 1.65 : 1.45) && this.lift < 0.5 && !this.safe()) { // got him
        f.st = 'eye'; f.t = 1.5; f.gan--; this.hurt(undefined, Math.max(3, 4.5 - this.soft * 0.5)); // the bar under Mực is his health (Khỏe): the fight is lost when it is empty, he faints this.mdir = q.yaw; d.v = 5; say(q, pick(L.foeHit), 1.4);
        return;
      }
      if (wall && f.t < 0.6) { f.st = 'daze'; f.t = g ? 2.2 : 1.8; sfx.slap(); this.bonk(); return; }
      if (f.t < 0) { if (g && f.hp <= f.max / 2 && !f.again) { f.again = true; wind(0.45); } else { f.st = 'daze'; f.t = g ? 2.2 : 1.7; pop('Hụt!', q.pos()); } }
    } else if (f.st === 'daze') { p.mode = 'dazed'; if (Math.random() < dt * 9) this.burst(q.pos().setY(g ? 1.5 : 1), '#ffe14d', 1, 0.9, 0.06, 0, 0.6); if (f.t < 0) { f.st = 'eye'; f.t = 0.7; } }
    else { p.mode = 'hit'; go(to + Math.PI, 0.8); if (f.t < 0) { if (f.daze > 0) { f.st = 'daze'; f.t = f.daze; f.daze = 0; } else { f.st = 'eye'; f.t = 0.7; } } }
  }
  /** He ran into something. */
  protected bonk() { this.maul(1, 'Cốp!'); }
  protected gooseT = 0;
  protected stepGoose(dt: number) {
    const q = this.goose, d = this.dog, e = dist(q, d), home = { x: -4.5, z: 47 }; if (this.foe?.q === q) return; this.gooseT -= dt;
    if (this.mid === 'ngong' && this.jobDone <= 0 && this.foeCd <= 0 && e < 6.5 && d.z > 40.5 && this.started) { this.startFoe(q, 10); return; }
    if (dist(q, home) > 1) { q.turn(Math.atan2(home.x - q.x, home.z - q.z), dt, 5); q.x += Math.sin(q.yaw) * 1.8 * dt; q.z += Math.cos(q.yaw) * 1.8 * dt; collide(q, 0.32); this.unmix(q, dt * 6); q.y = groundY(q.x, q.z); q.pose.mode = 'move'; q.pose.speed = 1.8; }
    else { q.pose.mode = this.n.goose ? 'sit' : 'idle'; if (e < 8) q.turn(Math.atan2(d.x - q.x, d.z - q.z), dt, 3); }
    if (e < 6 && this.gooseT < 0 && this.started && !this.cut) { this.gooseT = rand(6, 10); q.pose.bark = 0.3; sfx.honkGoose(0.5); say(q, pick(this.n.goose ? L.gooseLost : L.goose)); }
  }

  // ------------------------------------------------------------------ Bông, and what comes of it
  /** Mực shows off in front of Bông; k is what he just did. */
  protected cheer(k: string) {
    const l = this.love; if (this.mid !== 'tan' || ['', 'jump', 'bark', 'groom'][l.step] !== k || dist(this.bong, this.dog) > 7) return;
    say(this.bong, BONG_YES[l.step], 2); sfx.aww(); this.burst(this.bong.pos().setY(1), '#ff6f91', 10, 1.2, 0.08, -1.8, 1.1); l.step++; l.t = 6; this.add(60, 'Bông thích!', this.dog.pos()); this.later(2.1, () => say(this.bong, BONG[this.love.step] ?? '', 3));
  }
  protected rude() { if (this.mid === 'tan' && this.love.step < 6 && dist(this.bong, this.dog) < 5) { this.later(0.4, () => say(this.bong, pick(L.rude))); } }
  protected gift() {
    const v = this.vang, b = this.bong; this.hold(''); this.love = { step: 5, t: 6 }; sfx.aww(); this.burst(b.pos().setY(1), '#ff6f91', 14, 1.4, 0.08, -1.8, 1.1); this.add(80, 'Xương xịn!', this.dog.pos()); say(b, 'Anh chu đáo ghê!', 2);
    v.x = 8.4; v.z = 21.4; v.hidden = false; this.vangRun = 0; this.vangPal = 0; this.foeCd = 0; this.later(1.4, () => say(v, 'Em ơi, anh có cả con gà!', 3)); this.later(3.2, () => say(b, BONG[5], 2.5));
  }
  protected stepBong(dt: number) {
    const q = this.bong, d = this.dog, l = this.love, e = dist(q, d); if (q.hidden) return; l.t -= dt; q.pose.happy = this.mid === 'tan' ? 1 : 0.6; const to = this.mid === 'tan' && l.step === 6 ? { x: NEST.x - 2.3, z: NEST.z - 0.6 } : null;
    if (to && dist(q, to) > 0.4 && this.act?.to !== q) { q.turn(Math.atan2(to.x - q.x, to.z - q.z), dt, 6); q.x += Math.sin(q.yaw) * 1.8 * dt; q.z += Math.cos(q.yaw) * 1.8 * dt; collide(q, 0.3); this.unmix(q, dt * 6); q.pose.mode = 'move'; q.pose.speed = 1.8; return; }
    q.pose.mode = 'sit'; if (e < 9) q.turn(Math.atan2(d.x - q.x, d.z - q.z), dt, 4);
    if (e < 8 && l.t < 0 && this.started) { l.t = 7; const line = this.mid === 'tan' ? BONG[l.step] : pick(L.bong); if (line) say(q, line, 3); }
  }
  protected outOfHay() {
    const d = this.dog, b = this.bong; this.nest.position.set(0, 0, 0); this.nest.scale.y = 1; d.hidden = b.hidden = false; d.x = NEST.x - 2.5; d.z = NEST.z - 1; b.x = NEST.x - 2.3; b.z = NEST.z + 0.9; b.yaw = -1.6; collide(b, 0.3); collide(d, 0.3); this.unmix(d, 1);
    this.love.step = 7; this.n.kids = 3; this.trail = []; this.pups.forEach((p, i) => { p.x = NEST.x - 1.9 + i * 0.1; p.z = NEST.z - 2.2 - i * 0.5; collide(p, 0.2); }); this.burst(V(NEST.x, 2, NEST.z), '#e6c25c', 24, 3, 0.07, 5); this.add(300, 'Lên chức bố!', d.pos(), 'big');
    say(b, 'Ba đứa này gọi anh bằng bố đấy.', 3); this.later(1.2, () => say(d, 'Nhanh thế á?!')); const m = this.men[2]; this.later(2.2, () => { m.go('idle'); m.chase = 0; this.anger(m, 'Con Mực! Làm gì trong đống rơm nhà bà?!'); });
  }
  /** Three puppies trot in Mực's footsteps by day and sleep in his bed at night. */
  protected stepPups(dt: number) {
    const d = this.dog, night = this.skyI === 3;
    this.pups.forEach((q, i) => {
      q.hidden = !this.n.kids; if (q.hidden) return;
      if (night) { q.x = BED.x + (i - 1) * 0.42; q.z = BED.z + (i % 2) * 0.22 - 0.1; q.y = 0.1; q.yaw = 0.5 + i * 0.5; q.pose.mode = 'sleep'; return; }
      const t = (d.v > 1 && this.trail[this.trail.length - 3 - i * 2]) || { x: d.x - Math.sin(d.yaw) * (1.3 + i * 0.5), z: d.z - Math.cos(d.yaw) * (1.3 + i * 0.5) }, e = dist(t, q); if (e > 12) { q.x = t.x; q.z = t.z; }
      const wall = [-0.4, 0, 0.7].some((k) => wallAt(q.x + Math.sin(q.yaw) * k, q.z + Math.cos(q.yaw) * k)); q.y += ((wall ? 2.15 : groundY(q.x, q.z)) - q.y) * ease(wall ? 20 : 9, dt); // over the wall, ears flapping
      if (e > 0.6) { const sp = Math.min(9, 1.2 + e * 2.4); q.turn(Math.atan2(t.x - q.x, t.z - q.z), dt, 14); q.x += Math.sin(q.yaw) * Math.min(sp * dt, e); q.z += Math.cos(q.yaw) * Math.min(sp * dt, e); q.pose.mode = q.y > 0.3 ? 'jump' : 'move'; q.pose.speed = sp * 1.3; }
      else { q.pose.mode = this.act?.type === 'sleep' ? 'sleep' : 'sit'; q.turn(Math.atan2(d.x - q.x, d.z - q.z), dt, 4); }
      for (const o of this.pups.slice(0, i)) { const k = dist(o, q); if (k < 0.5 && k > 1e-3) { q.x = o.x + ((q.x - o.x) / k) * 0.5; q.z = o.z + ((q.z - o.z) / k) * 0.5; } }
      this.unmix(q, 0.25);
    });
  }

  // ------------------------------------------------------------------ night watch
  protected stepGuard(dt: number) {
    const u = this.guard, R = [[-0.6, 31], [-0.6, 18], [-4.6, 18], [-10.6, 17.4]]; if (this.mid !== 'trong' || this.cut) return;
    if (!u.m) { if (u.i < NIGHT.length && (u.wait -= dt) < 0) { const m = (u.m = this.guests[NIGHT[u.i].who]); m.x = R[0][0]; m.z = R[0][1]; m.hidden = false; m.stuck = 0; m.go('walk'); u.wp = 1; u.go = 'in'; u.talk = 1.5; } return; }
    const m = u.m, N = NIGHT[u.i], bad = m === this.guests[1] || m === this.guests[3], gone = () => { m.hidden = true; m.x = m.z = 500; u.m = null; u.wait = 2.5; };
    if (m.mode === 'startle' || m.mode === 'laugh') { m.after -= dt; if (m.after > 0) return; }
    m.go(u.go === 'back' ? (bad ? 'chase' : 'walk') : bad ? 'sneak' : 'walk');
    if (u.go === 'in' && (u.talk -= dt) < 0) { u.talk = 4.5; say(m, pick(N.say), 2.8); }
    if (this.walk(m, { x: R[u.wp][0], z: R[u.wp][1] }, u.go === 'back' ? (bad ? 5.6 : 2.6) : bad ? 1.25 : 1.7, dt)) { u.wp += u.go === 'back' ? -1 : 1; if (u.wp < 0) return gone(); if (u.wp >= R.length) { if (u.go === 'home') return gone(); u.wp = R.length - 1; this.react('door'); } }
    if (m.stuck > 4) { m.stuck = 0; m.x = R[u.wp][0]; m.z = R[u.wp][1]; } // Mực is asleep in the gateway
  }
  /** Mực deals with a visitor (or fails to: 'door'). */
  protected react(how: 'bark' | 'bite' | 'lick' | 'door', chain = 1) {
    const u = this.guard, m = u.m, N = NIGHT[u.i]; if (!m || u.go !== 'in') return; const d = this.dog;
    const leave = (go: 'back' | 'home') => { u.go = go; if (go === 'back') u.wp = Math.max(0, u.wp - 1); };
    const good = (pts: number, label: string) => { u.i++; this.n.guard++; this.add(pts, label, d.pos(), 'big'); };
    const wrong = (label: string, nu: string) => { this.score = Math.max(0, this.score - 50); this.combo = 0; pop(label + '\n-50', d.pos(), 'bad'); this.later(0.8, () => this.nu(nu)); };
    if (how !== 'lick' && how !== 'door') { m.go('startle'); m.after = 0.8; }
    if (N.kind === 'ship') {
      if (how === 'bark') { good(80, 'Báo có hàng!'); say(m, 'Cảm ơn em chó, để hàng đây nhé!'); this.later(1.2, () => this.nu('Ra đây, ra đây!')); leave('back'); }
      else if (how === 'lick') say(m, 'Ngoan thế! Chủ đâu em?');
      else { wrong(how === 'bite' ? 'Cắn nhầm shipper!' : 'Shipper đợi mãi rồi về!', how === 'bite' ? 'Mực! Người ta giao hàng mà!' : 'Ơ, sao có hàng mà không gọi bà?'); say(m, how === 'bite' ? 'Một sao! Một sao nhé!' : 'Không ai nhận à? Tí em quay lại.'); leave('back'); }
    } else if (N.kind === 'khach') {
      if (how === 'lick' || how === 'door') { good(how === 'lick' ? 120 : 60, how === 'lick' ? 'Chào khách khéo!' : 'Mời khách vào!'); say(m, how === 'lick' ? 'Chó nhà này có học thật.' : 'Bà thông gia ơi, tôi vào nhé!'); leave('home'); if (u.wp > 3) u.wp = 3; }
      else { wrong(how === 'bite' ? 'Cắn nhầm ông thông gia!' : 'Sủa nhầm ông thông gia!', 'Trời ơi, ông thông gia đấy!'); say(m, how === 'bite' ? 'Ối cái quần mới may!' : 'Ối, tim tôi! Thôi tôi về.'); leave('back'); }
    } else if (how === 'bite' || (how === 'bark' && chain >= 3)) {
      const last = u.i === NIGHT.length - 1; good(how === 'bite' ? 180 : 130, how === 'bite' ? 'Rách quần trộm!' : 'Trộm chạy mất dép!'); sfx.yelp(); this.burst(V(m.x, 0.8, m.z), '#26262c', 10, 2, 0.06, 4); say(m, last ? (this.did.has('hen') ? 'Nhà này chó dữ quá, chuồn!' : 'Nhà này chó dữ quá, sang bắt con Vện!') : pick(['Ối! Quần của tao!', 'Chó dữ! Chó dữ!', 'Tao chừa rồi!']), 3); leave('back');
    } else if (how === 'bark') { say(m, pick(['Suỵt! Im nào!', 'Nhỏ mồm thôi, xúc xích này!'])); m.after = 1.4; }
    else if (how === 'lick') say(m, 'Ngoan thế này thì dễ quá...');
    else { wrong('Trộm vào được nhà!', 'Ối, ai lấy mất nồi thịt đông của bà?'); say(m, 'Hề hề, chó gì hiền thế!'); leave('back'); }
  }

  /** Cool-down after a bike bumps the dog. */
  protected rideHitT = 0;
  /** A person was just greeted (maps can count it for a mission). */
  protected onGreet(_m: Man) { /* nothing here */ }
  protected stepBike(b: Bike, dt: number) {
    // Riders go round a closed loop for ever: ring road and dike road (CIRCUITS).
    if (b.delay > 0) { b.delay -= dt * (this.act?.type === 'sleep' && onLane(this.dog.x, this.dog.z) ? 3 : 1); b.mesh.visible = false; if (b.delay <= 0) { b.s = b.s0 ?? 0; b.v = 6; b.off = b.offT = 0; b.wait = 0; b.asleep = false; } b.x = 0; b.z = 99; return; }
    const at = (s: number) => onTrack(b.tr!, s);
    const d = this.dog, p = at(b.s), fx = Math.sin(p.y), fz = Math.cos(p.y), rx = d.x - (p.x + fz * -b.off), rz = d.z - (p.z + fx * b.off), ahead = rx * fx + rz * fz, side = -rx * fz + rz * fx;
    let want = 6.2; const block = ahead > -0.4 && ahead < 5.2 && Math.abs(side) < 1.0 && b.offT === 0 && d.y < 1;
    if (block && !this.cut) {
      want = ahead < 3 ? 0 : 2.5; if (b.v < 0.8) { b.wait += dt; b.asleep ||= this.act?.type === 'sleep'; if (this.time - b.honked > 1.4) { b.honked = this.time; sfx.honk(); say({ pos: () => V(b.x, 2.25, b.z) }, pick(L.driver), 1.6); } if (b.wait > 2.4) { const lat = -(d.x - p.x) * fz + (d.z - p.z) * fx; b.offT = lat > -0.55 ? lat - 1.45 : lat + 1.45; b.offT = Math.max(-2.7, Math.min(0.75, b.offT)); say({ pos: () => V(b.x, 2.25, b.z) }, pick(L.driverPass), 2); } }
    } else if (b.offT !== 0) { want = 2.6; if (ahead < -1.6) { b.offT = 0; b.wait = 0; if (b.asleep) { this.n.dodge++; this.event('dodge', d.x, d.z); this.add(100, 'Xe phải né!', d.pos(), 'big'); } else this.add(30, 'Chặn xe!', d.pos()); b.asleep = false; } }
    for (const o of this.bikes) { if (o === b || !o.mesh.visible) continue; const rx2 = o.x - b.x, rz2 = o.z - b.z, ah = rx2 * Math.sin(b.yaw) + rz2 * Math.cos(b.yaw), sd = -rx2 * Math.cos(b.yaw) + rz2 * Math.sin(b.yaw); if (ah > 0.2 && ah < 3.6 && Math.abs(sd) < 0.9) want = Math.min(want, ah < 1.8 ? 0 : o.v); } // nobody rides through the bike in front
    b.v += (want - b.v) * ease(want < b.v ? 6 : 1.8, dt); b.s += b.v * dt; b.off += (b.offT - b.off) * ease(3, dt);
    if (b.s > b.tr!.len) b.s -= b.tr!.len;
    const q = at(b.s); b.x = q.x - Math.cos(q.y) * b.off; b.z = q.z + Math.sin(q.y) * b.off; b.yaw = q.y; b.mesh.visible = true; b.mesh.position.set(b.x, Math.abs(Math.sin(this.time * 17)) * 0.012 * b.v * 0.3, b.z); b.mesh.rotation.set(0, q.y - (b.offT - b.off) * 0.22, 0);
    this.rideHitT -= dt / this.bikes.length; if (this.rideHitT <= 0 && b.v > 2 && dist(b, d) < 1.05 && d.y < 0.5 && !this.safe() && !this.cut && this.started) { this.rideHitT = 2; b.v = 1; sfx.slap(); sfx.yelp(); sfx.honk(); this.hurt(undefined, 4); d.v = -5; say({ pos: () => V(b.x, 2.25, b.z) }, pick(['Chạy gì như bay vậy?!', 'Hú hồn! Có sao hông cưng?']), 2.2); } // a bike that runs into the dog bumps him
  }

  // ------------------------------------------------------------------ quests: the extra story steps and the side quests
  /** Slips the extra story steps in after the scripted mission they follow. */
  private injectStory() {
    for (const e of STORY[this.mapId as MapId] ?? []) {
      let i = this.missions.findIndex((m) => m.id === e.after); if (i < 0) continue; const sky = this.missions[i].sky; i++;
      while (i < this.missions.length && this.storyQ.some((x) => x.id === this.missions[i].id)) i++; // after the steps already put there
      this.storyQ.push({ ...e, story: true });
      this.missions.splice(i, 0, { id: e.id, sky, title: e.title, text: () => e.text, prog: () => (e.n > 1 ? `${Math.min(e.n, this.sq.p[e.id] ?? 0)}/${e.n}` : ''), done: () => (this.sq.p[e.id] ?? 0) >= e.n, at: () => this.qAt(e) });
    }
  }
  private qAt(e: Quest): P2 | null {
    if (e.who) { const m = this.men.find((q) => q.d.name === e.who) ?? this.dogs.find((q) => q.name === e.who); return m && m.x < 400 ? { x: m.x, z: m.z } : null; }
    return e.at ? { x: e.at[0], z: e.at[1] } : null;
  }
  /** Lists what the map offers and builds its side quests. */
  protected buildSide() {
    const seen = new Set<string>(), dogs: string[] = [];
    for (const d of this.dogs) if (!d.id && d.x < 400 && friendlyDog(d.name) && !this.hdogs.some((h) => h.dog === d) && !seen.has(d.name)) { seen.add(d.name); dogs.push(d.name); }
    const men = this.men.filter((m) => m.x < 400 && m.z > -300 && friendlyMan(m.d.name) && !m.d.angry).map((m) => ({ name: m.d.name, gives: m.gives })).filter((m, i, a) => a.findIndex((o) => o.name === m.name) === i);
    const places = (this.mapArt()?.places ?? XOMQUE_PLACES).map(([n, x, z]) => [n, x, z] as [string, number, number]);
    this.quests = sideQuests(this.mapId as MapId, { men, dogs, places, marks: marks.length });
  }
  /** Something happened that a quest may be waiting for. */
  event(type: string, x: number, z: number, who?: string) {
    const cur = this.missions[this.mi]?.id;
    for (const e of this.storyQ) if (e.type === type && cur === e.id && (!e.who || e.who === who) && (!e.at || Math.hypot(x - e.at[0], z - e.at[1]) <= e.at[2])) this.sq.p[e.id] = (this.sq.p[e.id] ?? 0) + 1;
    for (const e of this.quests) if (e.type === type && !this.sq.d.has(e.id) && (!e.who || e.who === who) && (!e.at || Math.hypot(x - e.at[0], z - e.at[1]) <= e.at[2])) this.bump(e, 1);
  }
  private bump(e: Quest, by: number) {
    const v = (this.sq.p[e.id] = (this.sq.p[e.id] ?? 0) + by);
    if (!e.story && v >= e.n && !this.sq.d.has(e.id)) { this.sq.d.add(e.id); this.qq.push(e); this.gain(e.pts); this.save(); }
  }
  private stepQuests(dt: number) {
    const a = this.act; if (a !== this.seenAct) { this.seenAct = a; if (a && (a.type === 'sniff' || a.type === 'dig' || a.type === 'howl')) this.event(a.type, this.dog.x, this.dog.z); }
    if (this.qq.length && (this.qqT -= dt) < 0) { const e = this.qq.shift()!; this.qqT = 2.8; sfx.win(); banner('Xong việc vặt!', `${e.title}  +${e.pts}`, 2400); }
    if ((this.qT -= dt) > 0 || this.over || this.cut) return; this.qT = 0.4; const d = this.dog, cur = this.missions[this.mi]?.id;
    for (const e of this.storyQ) if (e.type === 'visit' && e.id === cur && e.at && Math.hypot(d.x - e.at[0], d.z - e.at[1]) <= e.at[2]) this.sq.p[e.id] = e.n;
    for (const e of this.quests) if (e.type === 'visit' && !this.sq.d.has(e.id) && e.at && Math.hypot(d.x - e.at[0], d.z - e.at[1]) <= e.at[2]) this.bump(e, e.n);
  }
  /** A run of steps (eat 5, 15, 30...) shows only its first step that is not done yet. */
  private shown(): Quest[] { const first = new Set<string>(); return this.quests.filter((e) => { if (this.sq.d.has(e.id)) return false; if (!e.group) return true; if (first.has(e.group)) return false; first.add(e.group); return true; }); }
  /** Rows for the quest screens: the story line, the side quests still open, and the ones done. */
  questRows(view: 'story' | 'open' | 'done'): [string, string, string?][] {
    const cur = this.mi;
    if (view === 'story') return this.missions.map((m, i): [string, string, string?] => [m.title, this.did.has(m.id) ? '✓' : i === cur ? 'Đang làm' : '—', i === cur ? m.text() : undefined]);
    const prog = (e: Quest) => `${Math.min(e.n, this.sq.p[e.id] ?? 0)}/${e.n}`;
    if (view === 'done') return this.quests.filter((e) => this.sq.d.has(e.id)).map((e) => [e.title, `✓ +${e.pts}`]);
    const now = this.current(); return this.shown().sort((a, b) => (a === now ? -1 : b === now ? 1 : (this.sq.p[b.id] ?? 0) / b.n - (this.sq.p[a.id] ?? 0) / a.n)).map((e): [string, string, string?] => [(e === now ? '▶ ' : '') + e.title, prog(e), e.text]);
  }
  private deskQ = typeof matchMedia !== 'undefined' && matchMedia('(hover: hover) and (pointer: fine) and (min-width: 900px)').matches; private qKey = ''; private qTop = -1;
  /** The side quest on offer right now: one at a time. One already begun comes first; skipped ones wait until the rest are done or skipped. */
  current(): Quest | null {
    const list = this.shown(); if (!list.length) return null; const fresh = list.filter((e) => !this.sq.k.has(e.id)), pool = fresh.length ? fresh : list;
    return pool.find((e) => (this.sq.p[e.id] ?? 0) > 0) ?? pool[0];
  }
  /** Not in the mood for this one: on to the next. Only side quests can be skipped, never the story. */
  skipSide() {
    const e = this.current(); if (!e) return; this.sq.k.add(e.id); if (this.shown().every((q) => this.sq.k.has(q.id))) this.sq.k.clear(); this.qKey = ''; this.save();
  }
  /** Big screens: the side quest on offer, in a panel under the job card. Phones see the list in the pause screen instead. */
  private paintQuests() {
    if (!this.deskQ || !this.quests.length) return; const box = el.quests, top = Math.round(el.job.getBoundingClientRect().bottom + 10);
    if (top !== this.qTop) { this.qTop = top; box.style.top = `${top}px`; }
    const e = this.current(), got = e ? Math.min(e.n, this.sq.p[e.id] ?? 0) : 0, key = `${this.sq.d.size}|${e?.id}|${got}`; if (key === this.qKey) return; this.qKey = key;
    const q = (k: string) => box.querySelector(k) as HTMLElement; q('b').textContent = `Việc vặt ${this.sq.d.size}/${this.quests.length}`;
    q('strong').textContent = e ? e.title : 'Xong hết việc vặt!'; q('p').textContent = e ? e.text : 'Cả map không còn việc nào. Quậy tiếp đi.'; q('em').textContent = e && e.n > 1 ? `${got}/${e.n}` : ''; q('button').hidden = !e;
  }

  // ------------------------------------------------------------------ missions and story
  protected stepJob(dt: number) {
    const m = this.missions[this.mi];
    if (this.jobDone > 0) { this.jobDone -= dt; if (this.jobDone <= 0) { this.mi = this.next(); const q = this.enter(); banner(q.title, q.note ?? ''); this.save(); this.venTalk = 0; } return; }
    if (m.id !== 'hen' && m.done()) { this.did.add(m.id); this.jobDone = 2.3; sfx.win(); banner('Xong việc!', '+300 điểm'); this.gain(300); }
  }
  protected beginCut() { this.endFoe(); this.cut = { t: 0, i: -1 }; if (!this.fps) cutaway.set(false); clearFloats(); el.hud.hidden = true; this.act = null; this.n.met = 1; for (const m of this.men) m.rig.group.visible = false; }
  /** Films Mực and v talking, from the first place beside them where nothing stands in the way. Rays go outwards from the dogs, so a camera inside a rock or a house counts as blocked. */
  protected film(v: Dog) {
    const d = this.dog, y = d.y, mid = V((d.x + v.x) / 2, y + 0.7, (d.z + v.z) / 2); this.aim.copy(mid); if (this.cut!.shot) return; this.cut!.shot = true;
    const walls = this.scene.children.filter((o) => o.visible && o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh)), others = this.dogs.filter((o) => o !== d && o !== v && !o.hidden), a = Math.atan2(v.x - d.x, v.z - d.z), ray = new THREE.Raycaster(), dir = V(); let best = Infinity;
    for (const up of [1.5, 2.6]) for (const back of [3.8, 2.7]) for (const turn of [0, 0.4, -0.4, 0.8, -0.8]) for (const side of [1, -1]) {
      const g = a + side * (Math.PI / 2 + turn), c = V(mid.x + Math.sin(g) * back, y + up, mid.z + Math.cos(g) * back); let bad = 0;
      for (const o of others) { const x = o.x - mid.x, z = o.z - mid.z, t = Math.max(0.2, Math.min(1.2, (x * Math.sin(g) + z * Math.cos(g)) / back)) * back; if (Math.hypot(x - Math.sin(g) * t, z - Math.cos(g) * t) < 0.7) bad++; }
      for (const q of [d, v]) for (const [h, tail] of [[0.75, 0], [0.3, 0.45]]) { if (bad >= best) break; const k = q === d ? -tail : tail, from = V(q.x + Math.sin(a) * k, q.y + h, q.z + Math.cos(a) * k); dir.copy(c).sub(from); ray.far = dir.length() + 0.5; ray.set(from, dir.normalize()); if (ray.intersectObjects(walls, false).length) bad += 2; }
      if (bad < best) { best = bad; this.camPos.copy(c); } if (!best) return;
    }
  }
  protected stepCut(dt: number) {
    const c = this.cut!, d = this.dog, v = this.ven, t0 = c.t; c.t += dt; const hit = (t: number) => t0 < t && c.t >= t;
    const S: [number, string, string][] = [[0.1, 'Vện', 'Mực! Mai tao với mày lên phố chơi đi.'], [3, 'Mực', 'Phố có gì ăn?'], [5.2, 'Vện', 'Nghe bảo rác ở phố toàn đùi gà.'], [7.8, 'Vện', 'Ơ... xe ai kia? Có mùi xúc xích...'], [10.2, '', '']];
    for (const [t, who, tx] of S) if (hit(t)) talk(who, tx);
    if (c.t < 10.8) {
      const a = Math.atan2(v.x - d.x, v.z - d.z); d.turn(a, dt, 5); v.turn(a + Math.PI, dt, 5); this.unmix(d, dt * 4); d.v = 0; d.pose.mode = 'idle'; v.pose.mode = c.t > 7.8 ? 'idle' : 'sit';
      if (!this.fps) this.film(v); if (hit(8.2)) sfx.honk(0.3); if (hit(10.2)) el.fade.style.opacity = '1';
    } else {
      if (hit(10.8)) { el.fade.style.opacity = '0'; d.x = -0.6; d.z = -19; d.yaw = 0; v.x = 0; for (const b of this.bikes) { b.delay = 99; b.mesh.visible = false; } this.thief.visible = true; this.thief.position.set(-0.5, 0, -11); sfx.yelp(); if (!this.fps) this.camPos.set(1.2, 1.5, -23); }
      const s = c.t - 10.8, run = s < 6.2; this.thief.position.z += dt * (5.6 + s * 0.55); this.thief.position.x = -0.5 + Math.sin(s * 1.3) * 0.5; v.x = this.thief.position.x; v.z = this.thief.position.z - 1.02; v.y = 0.88; v.yaw = Math.PI; v.pose.mode = 'idle'; v.rig.group.scale.setScalar(0.78);
      if (hit(11.6)) say(v, 'MỰC ƠIII!', 2.6); if (hit(12.6)) { d.pose.bark = 0.22; sfx.bark(1, 1); sfx.bark(1.1, 1, 0.3); say(d, 'VỆN!!!', 2.2); }
      if (run) { d.z += dt * 5.9; d.pose.mode = 'move'; d.pose.speed = 5.9; } else d.pose.mode = this.fps ? 'sit' : 'howl'; if (hit(17.2)) { sfx.howl(); } if (hit(18.4)) talk('Mực', 'Chờ tao, Vện. Tao lên phố tìm mày.');
      const back = run ? 3.6 : 3.0, side = run ? 0.9 : 1.9; if (!this.fps) this.camPos.lerp(V(d.x + side, run ? 1.35 : 0.75, d.z - (run ? back : -1.6)), ease(run ? 5 : 1.6, dt)); this.aim.lerp(run ? V(d.x * 0.5, 0.8, d.z + 5) : V(d.x, 0.75, d.z), ease(4, dt));
      if (hit(21.6)) { talk('', ''); this.thief.visible = false; v.hidden = true; this.finish(); }
    }
    this.arrow.visible = false; el.edge.style.display = 'none';
    if (!this.fps) { this.camera.position.copy(this.camPos); this.camera.lookAt(this.aim); return; }
    const th = this.thief.position, s = c.t - 10.8; this.fov = s > 0 && s < 6.2 ? 6 : 0; if (hit(10.8)) this.vyaw = 0;
    const g = s < 0 ? (c.t > 8.5 ? this.toward(0.5, 0.9, -12) : this.toward(v.x, 0.62, v.z)) : s < 6.2 ? this.toward(th.x, 1, th.z) : ([0.09, s > 9 ? -0.12 : -0.5] as [number, number]); this.look(g[0], g[1], s < 0 ? 4 : s < 6.2 ? 9 : 2.2, dt);
  }
  protected finish() {
    this.cut = null; this.over = true; for (const m of this.men) m.rig.group.visible = true; this.score += 1500; this.best = Math.max(this.best, this.score); sfx.gong(); this.did.add('hen'); this.mi = this.next(); this.save();
    sheet({ title: 'Hết ngày ở xóm', lead: 'Vện bị bọn trộm chó chở lên phố. Hẹn gặp ở map 2: Hẻm Sài Gòn.', rows: this.summary(), buttons: [['Lên Sài Gòn tìm Vện', () => goTo('saigon')], ['Quậy tiếp trong xóm', () => { sheet(null); this.over = false; el.hud.hidden = false; const m = this.enter(); this.setView(this.fps); this.camYaw = this.dog.yaw; for (const b of this.bikes) b.delay = 5; banner(m.title, m.id === 'tudo' ? 'Cắm cờ hết xóm' : m.note ?? ''); }], ['Chơi lại từ đầu', () => this.reset()]] });
  }

  // ------------------------------------------------------------------ camera, HUD, meshes
  setView(fps: boolean, tell = false) {
    this.fps = fps; this.dog.inside = fps; this.camera.near = fps ? 0.06 : 0.1; this.camera.fov = 0; this.vyaw = this.camYaw; this.vtilt = this.tilt = -0.04; this.lid = 0; el.lids.style.setProperty('--l', '0'); this.camY = this.dog.y; cutaway.set(!fps && this.started);
    try { localStorage.setItem('doggy.view', fps ? '1' : '3'); } catch { /* ignore */ }
    if (tell) banner(fps ? 'Mắt con Mực' : 'Sau lưng Mực', fps ? 'Góc nhìn thứ nhất' : 'Camera cố định', 1100);
  }
  protected setFov(v: number) { if (Math.abs(this.camera.fov - v) > 0.05) { this.camera.fov = v; this.camera.updateProjectionMatrix(); } }
  /** Put the camera in Mực's head, looking at (yaw, tilt); k = how quickly the gaze gets there. */
  protected look(yaw: number, tilt: number, k: number, dt: number, roll = 0, lean = 0) {
    const d = this.dog, h = d.rig.bones.head; d.inside = true; h.updateWorldMatrix(true, false);
    this.eyeOff.lerp(V(0, this.camera.aspect < 1 ? 0.2 : 0.165, 0.02).applyMatrix4(h.matrixWorld).sub(d.rig.group.position).add(V(Math.cos(d.yaw) * lean, 0, -Math.sin(d.yaw) * lean)), ease(lean ? 7 : 13, dt)); // softened, so running does not make you seasick
    this.vyaw += wrap(yaw - this.vyaw) * ease(k, dt); this.vtilt += (tilt - this.vtilt) * ease(k, dt);
    const c = this.camera, s = this.shake * 0.45; this.shake *= Math.exp(-9 * dt); this.camPos.set(d.x + this.eyeOff.x, d.y + this.eyeOff.y, d.z + this.eyeOff.z); c.position.copy(this.camPos).add(V(rand(-1, 1) * s, rand(-1, 1) * s, 0));
    c.lookAt(c.position.x + Math.sin(this.vyaw) * Math.cos(this.vtilt), c.position.y - Math.sin(this.vtilt), c.position.z + Math.cos(this.vyaw) * Math.cos(this.vtilt)); if (roll) c.rotateZ(roll);
    this.setFov((c.aspect < 1 ? 86 : 60) + this.fov); this.aim.set(d.x, 0.8, d.z);
  }
  protected toward(x: number, y: number, z: number): [number, number] { const p = this.camPos, e = Math.max(0.15, Math.hypot(x - p.x, z - p.z)); return [Math.atan2(x - p.x, z - p.z), Math.max(-0.8, Math.min(1, -Math.atan2(y - p.y, e)))]; }
  /** First person: normally straight ahead; during an action he looks at what he is doing. */
  protected stepEye(dt: number) {
    const d = this.dog, a = this.act; this.camYaw += input.look; this.tilt = Math.max(-1.1, Math.min(1.15, this.tilt + input.lookY)); input.look = input.lookY = 0;
    if (performance.now() - input.lookAt > 1300 && Math.abs(d.v) > 1) this.tilt += (-0.04 - this.tilt) * ease(1.2, dt);
    let g: [number, number] = [this.camYaw, this.tilt], k = 26, roll = 0, lid = 0, lean = 0;
    if (a) {
      const to = a.to; k = 9; if (['eat', 'beg', 'lick', 'nuzzle', 'bite'].includes(a.type)) this.camYaw += wrap(d.yaw - this.camYaw) * ease(7, dt);
      if (a.type === 'eat') g = to && 'kind' in to ? this.toward(to.x, to.y, to.z) : [d.yaw, 0.7];
      else if (a.type === 'bite' && to) g = this.toward(to.x, 0.75, to.z);
      else if (a.type === 'hay') this.shake = Math.max(this.shake, 0.05);
      else if (a.type === 'drink') g = [this.camYaw, 0.7];
      else if ((a.type === 'beg' || a.type === 'lick') && to) g = this.toward(to.x, to instanceof Man ? to.pos().y * 0.86 : 0.8, to.z);
      else if (a.type === 'nuzzle' && to) g = this.toward(to.x, to instanceof Man ? 0.3 : 0.72, to.z);
      else if (a.type === 'pee') g = to ? this.toward(to.x, 0.25, to.z) : a.mark ? this.toward(a.mark.x, 0.3, a.mark.z) : [d.yaw + 1.7, 0.6];
      else if (a.type === 'poop') { if (a.t > 1.1) { const q = this.poops[this.poops.length - 1]; lean = 0.42; g = q ? this.toward(q.x, q.y + 0.1, q.z) : [d.yaw + 2.7, 0.6]; } else { g = [this.camYaw, 0.02]; this.shake = Math.max(this.shake, 0.012); } }
      else if (a.type === 'groom') g = [d.yaw + 1.75, 0.5];
      else if (a.type === 'sleep') { lid = a.t < 0.7 ? 1 : 0.66 + Math.sin(a.t * 1.8) * 0.12; k = 14; }
      else if (a.type === 'hit') { roll = Math.sin(a.t * 30) * 0.12; lid = a.t < 0.12 ? 0.8 : 0; k = 26; }
    }
    this.look(g[0], g[1], k, dt, roll, lean); if (Math.abs(lid - this.lid) > 0.01) { this.lid = lid; el.lids.style.setProperty('--l', lid.toFixed(2)); }
  }
  protected stepCam(dt: number) {
    if (this.fps) return this.stepEye(dt);
    // Locked behind Mực: same angle, same distance, always. Nothing moves it but steering; walls in the way are cut open instead (see cutaway).
    const d = this.dog; this.camYaw += input.look; input.look = input.lookY = 0; this.shake = 0;
    const fx = Math.sin(this.camYaw), fz = Math.cos(this.camYaw), c = this.camera; this.camY += (d.y - this.camY) * ease(10, dt);
    c.position.set(d.x - fx * CHASE.back, this.camY + CHASE.up, d.z - fz * CHASE.back); c.lookAt(d.x + fx * CHASE.ahead, this.camY + CHASE.aim, d.z + fz * CHASE.ahead);
    this.camPos.copy(c.position); this.aim.set(d.x, 0.8, d.z); this.setFov(c.aspect < 1 ? 72 : 52); cutaway.uIn.value += ((blocked(c.position.x, c.position.z, c.position.y) || (land.y && groundY(c.position.x, c.position.z) > c.position.y - 0.15) ? 1 : 0) - cutaway.uIn.value) * ease(12, dt); cutaway.uCam.value.copy(c.position); cutaway.uDog.value.set(d.x, d.y + 0.5, d.z);
  }
  protected stepHud(dt: number) {
    if ((this.hintT -= dt) < 0) {
      this.hintT = 0.12; bar('belly', this.belly, this.belly < 12); bar('bladder', this.bladder, this.bladder < 9); bar('power', this.power, this.winded); bar('hp', this.hp, this.hp < 25); if (el.rank.textContent !== this.rank()) el.rank.textContent = this.rank();
      const s = this.score.toLocaleString('vi-VN'); if (el.pts.textContent !== s) el.pts.textContent = s; el.combo.textContent = this.comboT > 0 && this.combo > 1 ? `Quậy x${this.combo}` : ''; el.pee.classList.toggle('dim', this.bladder < 9); el.poop.classList.toggle('dim', this.ammo < 1); el.poop.querySelector('q')!.textContent = String(this.ammo);
      const m = this.missions[this.mi]; if (this.jobDone <= 0) job(m.title, m.text(), m.prog(), !!this.foe || (!!this.guard.m && dist(this.guard.m, this.dog) < 7)); this.paintQuests();
    }
    // Beat ring: white shrinks onto gold
    const g = this.time - this.barkAt; el.beat.style.opacity = g < 0.95 ? '1' : '0'; if (g < 0.95) el.beatNow.style.setProperty('r', `${Math.max(20, 60 - (g / 0.62) * 22)}px`); if (g > 1.1) this.chain = 0;
    if (this.foe) { const f = this.foe, b = el.foe.querySelectorAll('u'); b[0].style.width = `${(f.hp / f.max) * 100}%`; b[1].style.width = `${this.hp}%`; }
    // Goal marker, or an arrow at the screen edge
    const at = this.jobDone > 0 ? null : this.missions[this.mi].at?.() ?? null; this.goal = at; this.arrow.visible = !!at; if (!at) { el.edge.style.display = 'none'; return; }
    const y = 1.7 + (land.y ? groundY(at.x, at.z) : 0) + Math.sin(this.time * 4) * 0.16; this.arrow.position.set(at.x, y + 0.3, at.z); this.arrow.rotation.y = this.time * 2; const far = dist(at, this.dog), q = this.arrow.position.clone().project(this.camera), W = innerWidth, H = innerHeight, off = q.z > 1 || Math.abs(q.x) > 0.92 || Math.abs(q.y) > 0.9; this.arrow.scale.setScalar(Math.max(this.fps ? 0.6 : 1, Math.min(2.4, far / 11))); if (this.fps && far < 2.4) this.arrow.visible = false;
    const edge = off && far > 3.5; el.edge.style.display = edge ? 'block' : 'none'; if (edge) { let dx = q.x, dy = -q.y; if (q.z > 1) { dx = -dx; dy = 1; } const a = Math.atan2(dy * H, dx * W), rx = W / 2 - 40, ry = H / 2 - (W < H ? 230 : 110), k = Math.min(rx / Math.abs(Math.cos(a) || 1e-6), ry / Math.abs(Math.sin(a) || 1e-6)); el.edge.style.transform = `translate(${W / 2 + Math.cos(a) * k}px,${H / 2 + Math.sin(a) * k}px)`; (el.edge.firstElementChild as HTMLElement).style.transform = `rotate(${a + Math.PI / 2}rad)`; el.edge.querySelector('span')!.textContent = `${Math.round(far)} m`; }
  }
  protected M = new THREE.Matrix4(); protected Q = new THREE.Quaternion(); protected E = new THREE.Euler(); protected ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  protected put(k: string, i: number, x: number, y: number, z: number, ry = 0, s = 1, sy = s, rx = 0) { this.M.compose(V(x, y, z), this.Q.setFromEuler(this.E.set(rx, ry, 0)), V(s, sy, s)); this.inst[k].setMatrixAt(i, this.M); }
  /** A crowded map hides who is far away here, before the shadows under everybody are laid out. */
  protected thin() { /* everybody is drawn */ }
  protected syncAll(dt: number) {
    for (const d of this.dogs) if (d.id || d === this.dog || this.hdogs.length === 0 || dist(d, this.dog) < 64) d.sync(dt); for (const d of this.pups) d.sync(dt); for (const m of [...this.men, ...this.guests, ...this.catchers.men]) { m.rig.group.visible = !m.hidden && !this.cut; if (m.hidden) continue; poseMan(m.rig, m, dt); m.rig.group.position.set(m.x, m.y, m.z); m.rig.group.rotation.y = m.yaw; }
    for (const m of [...this.men, ...this.catchers.men]) if (dist(m, this.dog) > 48) m.rig.group.visible = false; for (const o of this.dogs) if (o !== this.dog && !o.id && dist(o, this.dog) > 48) o.rig.group.visible = false; // too small to see from there: not worth their triangles
    const c: Record<string, number> = {}; let ring = 0; for (const f of this.foods) { const i = (c[f.kind] = (c[f.kind] ?? -1) + 1); if (f.back > 0) { this.inst[f.kind].setMatrixAt(i, this.ZERO); continue; } this.put(f.kind, i, f.x, f.y, f.z, f.x * 3); if (dist(f, this.dog) < 16) this.put('ring', ring++, f.x, this.low(f) ? (land.y ? groundY(f.x, f.z) : 0) + 0.04 : f.y + 0.01, f.z, 0, (f.steal ? 0.55 : 1) * (1 + Math.sin(this.time * 5) * 0.12)); } this.inst.ring.count = ring; for (const k of new Set(['bowl', 'bone', 'banhmi', 'gio', 'ga', 'ran', ...Object.keys(c)])) this.inst[k].count = (c[k] ?? -1) + 1;
    this.thin(); let k = 0; for (const d of [...this.dogs, ...this.pups]) { const g = d === this.dog || d.id ? standY(d.x, d.z, d.y) : land.y ? groundY(d.x, d.z) : 0; if (!d.hidden && (d === this.dog || d.rig.group.visible) && (d.y > -0.1 || land.floor(d.x, d.z) > 0) && (d === this.dog || d.id || d.y - g < 0.5) && g > -0.1) this.put('blob', k++, d.x, g + 0.045, d.z, d.yaw, 0.36 * Math.min(1, d.rig.group.scale.x) / (1 + (d.y - g) * 0.35)); } for (const m of [...this.men, ...this.guests, ...this.catchers.men]) if (!m.hidden && m.rig.group.visible) this.put('blob', k++, m.x, m.y + 0.045, m.z, 0, 0.38); for (const b of this.bikes) if (b.mesh.visible) this.put('blob', k++, b.x, 0.045, b.z, 0, 0.6); if (this.thief.visible) this.put('blob', k++, this.thief.position.x, 0.045, this.thief.position.z, 0, 0.7); this.inst.blob.count = k;
    let q = 0, w = 0; const pals = this.gang ? [...this.gang.all.values()] : []; marks.forEach((m, i) => { const o = m.mine ? this.mineC : pals.find((p) => p.flags.has(i))?.flagC; if (!o) return; const a = Math.atan2(-m.x * 0.3 + 1, 1), r = m.r * 0.8, y = land.y ? groundY(m.x + Math.sin(a) * r, m.z + Math.cos(a) * r) : 0; if (m.mine) this.put('puddle', w++, m.x + Math.sin(a) * r, y + 0.05, m.z + Math.cos(a) * r, 0, 0.5); this.put('flag', q, m.x + Math.sin(a) * (r + 0.1), y, m.z + Math.cos(a) * (r + 0.1), Math.sin(this.time * 1.5 + m.x) * 0.5, 1.15); this.inst.flag.setColorAt(q++, o); }); this.inst.puddle.count = w; this.inst.flag.count = q; if (this.inst.flag.instanceColor) this.inst.flag.instanceColor.needsUpdate = true;
    this.poops.forEach((p, i) => { const s = Math.min(1, p.t * 6); this.put('poop', i, p.x, p.y + 0.03, p.z, p.x * 5, s * 1.25); }); this.inst.poop.count = this.poops.length;
    let h = 0, u = 0; for (const n of this.hens) if (n.duck) this.put('duck', u++, n.x, n.y, n.z, n.yaw); else { const bob = n.v > 0.1 ? Math.abs(Math.sin(this.time * 12 + n.home.x)) * 0.03 : 0; this.put('hen', h++, n.x, n.y + bob, n.z, n.yaw, 1.15, 1.15, n.v < 0.1 && Math.sin(this.time * 3 + n.home.x) > 0.4 ? 0.7 : 0); } this.inst.hen.count = h; this.inst.duck.count = u;
    this.bits.forEach((b, i) => { if (b.t >= b.life) this.inst.bit.setMatrixAt(i, this.ZERO); else { this.put('bit', i, b.p.x, b.p.y, b.p.z, 0, b.s * (1 - (b.t / b.life) * 0.6)); this.inst.bit.setColorAt(i, b.c); } });
    for (const n in this.inst) this.inst[n].instanceMatrix.needsUpdate = true; if (this.inst.bit.instanceColor) this.inst.bit.instanceColor.needsUpdate = true;
  }
}
/** Places Vàng can walk to: along the lanes and the open square. */
const onLaneish = (m: Mark) => Math.abs(m.x) < 4 || (Math.abs(m.z - 4) < 5) || (m.x > 2 && m.x < 24 && m.z < 2 && m.z > -25);
