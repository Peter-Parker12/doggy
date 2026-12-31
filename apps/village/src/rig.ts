import * as THREE from 'three';

/** One merged, vertex-coloured SkinnedMesh per character: a full animated dog or person is one draw call. */
type Col = THREE.ColorRepresentation | ((x: number, y: number, z: number) => THREE.ColorRepresentation);

export class Rig {
  bones: Record<string, THREE.Bone> = {};
  private rest: Record<string, THREE.Vector3> = {};
  private list: THREE.Bone[] = [];
  private p: number[] = []; private n: number[] = []; private c: number[] = []; private si: number[] = []; private sw: number[] = [];
  readonly group = new THREE.Group();
  mesh!: THREE.SkinnedMesh;
  /** Wanted joint angles; the real ones ease towards them. */
  want: Record<string, number[]> = {};

  bone(name: string, parent: string | null, x: number, y: number, z: number) {
    const b = new THREE.Bone();
    b.position.set(x, y, z);
    this.rest[name] = new THREE.Vector3(x, y, z).add(parent ? this.rest[parent] : new THREE.Vector3());
    if (parent) this.bones[parent].add(b);
    this.bones[name] = b; this.list.push(b);
    return this;
  }
  /** Add a shape to a bone; position is relative to the bone. */
  part(bone: string, g: THREE.BufferGeometry, color: Col, x: number, y: number, z: number, s: number[] = [1, 1, 1], r: number[] = [0, 0, 0]) {
    const o = this.rest[bone], idx = this.list.indexOf(this.bones[bone]);
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z).add(o), new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0], r[1], r[2])), new THREE.Vector3(s[0], s[1], s[2]));
    const src = g.index ? g.toNonIndexed() : g, nm = new THREE.Matrix3().getNormalMatrix(m);
    const v = new THREE.Vector3(), col = new THREE.Color();
    for (let i = 0; i < src.attributes.position.count; i++) {
      v.fromBufferAttribute(src.attributes.position as THREE.BufferAttribute, i);
      col.set(typeof color === 'function' ? color(v.x, v.y, v.z) : color);
      v.applyMatrix4(m); this.p.push(v.x, v.y, v.z);
      v.fromBufferAttribute(src.attributes.normal as THREE.BufferAttribute, i).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z);
      this.c.push(col.r, col.g, col.b); this.si.push(idx, 0, 0, 0); this.sw.push(1, 0, 0, 0);
    }
    return this;
  }
  ball(b: string, c: Col, x: number, y: number, z: number, rx: number, ry = rx, rz = rx, r?: number[], q = 10) { return this.part(b, new THREE.SphereGeometry(1, q, Math.max(5, q - 3)), c, x, y, z, [rx, ry, rz], r); }
  cyl(b: string, c: Col, x: number, y: number, z: number, r0: number, r1: number, h: number, r?: number[], q = 7) { return this.part(b, new THREE.CylinderGeometry(r1, r0, h, q), c, x, y, z, [1, 1, 1], r); }
  box(b: string, c: Col, x: number, y: number, z: number, w: number, h: number, d: number, r?: number[]) { return this.part(b, new THREE.BoxGeometry(w, h, d), c, x, y, z, [1, 1, 1], r); }

  build(mat: THREE.Material, scale = 1) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.sw, 4));
    const m = (this.mesh = new THREE.SkinnedMesh(g, mat));
    m.add(this.list[0]);
    m.bind(new THREE.Skeleton(this.list));
    m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.8, 0), 2.4);
    this.p = this.n = this.c = this.si = this.sw = [];
    this.group.add(m); this.group.scale.setScalar(scale);
    return this;
  }
  set(name: string, x = 0, y = 0, z = 0) { this.want[name] = [x, y, z]; }
  /** Ease joints to their wanted angles. */
  ease(dt: number, k = 14) {
    const a = 1 - Math.exp(-k * dt);
    for (const n in this.bones) {
      const w = this.want[n] ?? [0, 0, 0], r = this.bones[n].rotation;
      r.x += (w[0] - r.x) * a; r.y += (w[1] - r.y) * a; r.z += (w[2] - r.z) * a;
    }
  }
  offset(name: string, y: number, z = 0) { const b = this.bones[name]; b.position.y = this.localY[name] + y; b.position.z = this.localZ[name] + z; }
  private localY: Record<string, number> = {}; private localZ: Record<string, number> = {};
  lock() { for (const n in this.bones) { this.localY[n] = this.bones[n].position.y; this.localZ[n] = this.bones[n].position.z; } return this; }
}

export interface DogLook { fur: Col; belly: string; accent: string; collar: string; floppy?: boolean; scale?: number; thin?: number; bow?: string; /** Same bones, other animal. */ kind?: 'cat' | 'boar'; /** Phú Quốc: hair growing the wrong way along the back. */ ridge?: string; /** H'Mông: born with a stump for a tail. */ bob?: boolean; /** Bắc Hà: long coat. */ shaggy?: boolean; /** Ear shape for both ears (default: the village mix). */ ears?: 'prick' | 'floppy' | 'big' | 'small'; /** Muzzle length. */ muzzle?: 'long' | 'short' | 'flat'; /** Tail shape. */ tail?: 'plume' | 'sickle' | 'bob'; /** Extra coat. */ coat?: 'poodle' | 'pom' | 'golden'; /** Bandana colour. */ scarf?: string }

export function makeDog(mat: THREE.Material, L: DogLook) {
  const r = new Rig(), t = L.thin ?? 1, cat = L.kind === 'cat', pig = L.kind === 'boar';
  r.bone('root', null, 0, 0, 0).bone('body', 'root', 0, 0.42, 0).bone('neck', 'body', 0, 0.1, 0.24).bone('head', 'neck', 0, 0.2, 0.1)
    .bone('jaw', 'head', 0, -0.05, 0.12).bone('lid', 'head', 0, 0, 0).bone('face', 'head', 0, 0, 0).bone('tongue', 'jaw', 0, 0.012, 0.08).bone('earL', 'head', 0.09, 0.12, -0.02).bone('earR', 'head', -0.09, 0.12, -0.02)
    .bone('tail', 'body', 0, 0.1, -0.3).bone('tail2', 'tail', 0, 0.13, -0.09);
  for (const [n, x, z] of [['FL', 0.1, 0.2], ['FR', -0.1, 0.2], ['BL', 0.1, -0.22], ['BR', -0.1, -0.22]] as const)
    r.bone(n, 'body', x, -0.04, z).bone(n + '2', n, 0, -0.19, 0);
  // Trunk
  r.ball('body', L.fur, 0, 0.01, -0.05, 0.175 * t, 0.18 * t, 0.33, undefined, 14);
  r.ball('body', L.fur, 0, 0.03, 0.15, 0.185 * t, 0.205 * t, 0.2, undefined, 12);
  r.ball('body', L.belly, 0, -0.03, 0.25, 0.125, 0.15, 0.12);
  r.cyl('neck', L.fur, 0, 0.08, 0.03, 0.12, 0.1, 0.24, [0.5, 0, 0], 9);
  if (L.shaggy) r.ball('neck', L.fur, 0, 0.05, 0.01, 0.19, 0.19, 0.15).ball('body', L.fur, 0, -0.06, -0.02, 0.17, 0.17, 0.3).ball('body', L.belly, 0, -0.03, 0.27, 0.15, 0.18, 0.12);
  if (L.ridge) r.ball('body', L.ridge, 0, 0.17, -0.08, 0.032, 0.035, 0.27).ball('body', L.ridge, 0, 0.2, 0.14, 0.06, 0.03, 0.06);
  if (pig) for (let i = 0; i < 6; i++) r.box('body', L.accent, 0, 0.2 - Math.abs(i - 3) * 0.012, 0.24 - i * 0.09, 0.03, 0.13, 0.08, [-0.5, 0, 0]);
  if (L.collar) r.cyl('neck', L.collar, 0, 0.07, 0.03, 0.128, 0.122, 0.055, [0.5, 0, 0], 10);
  if (L.collar) r.ball('neck', '#f2c23c', 0, 0.0, 0.15, 0.032);
  // Head: large and readable on a small screen
  r.ball('face', L.fur, 0, 0.05, 0.02, 0.165, 0.15, 0.16, undefined, 14);
  if (cat) { r.ball('head', L.accent, 0, 0.005, 0.135, 0.075, 0.05, 0.06, undefined, 10).ball('head', '#e58a8a', 0, 0.035, 0.192, 0.02, 0.015, 0.014); for (const s of [1, -1]) for (const q of [-0.2, 0.1]) r.box('head', '#f4f0e6', s * 0.13, 0.005 + q * 0.06, 0.15, 0.16, 0.006, 0.006, [0, s * 0.4, s * q]); }
  else if (pig) { r.cyl('head', L.fur, 0, 0, 0.2, 0.105, 0.07, 0.26, [Math.PI / 2, 0, 0], 9).cyl('head', '#b98078', 0, 0, 0.335, 0.075, 0.072, 0.03, [Math.PI / 2, 0, 0], 9); for (const s of [1, -1]) r.cyl('head', '#fff6de', s * 0.09, 0.0, 0.24, 0.02, 0.004, 0.14, [-0.3, 0, -s * 0.5], 5).ball('head', '#4a2a28', s * 0.028, 0, 0.352, 0.014, 0.02, 0.008); }
  else {
    const m = L.muzzle === 'long' ? 1.25 : L.muzzle === 'short' ? 0.75 : L.muzzle === 'flat' ? 0.5 : 1, len = 0.12 * m, cz = 0.04 + len, wide = L.muzzle === 'flat' ? 1.1 : 1;
    r.ball('head', L.accent, 0, -0.005, cz, 0.085 * wide, 0.066, len, undefined, 10); r.ball('head', '#17120f', 0, 0.035, cz + len - 0.01, 0.038 * wide, 0.03, 0.028);
  }
  { const m = !cat && !pig ? (L.muzzle === 'long' ? 1.25 : L.muzzle === 'short' ? 0.75 : L.muzzle === 'flat' ? 0.5 : 1) : 1; r.ball('jaw', L.accent, 0, -0.012, 0.03 * m, 0.066, 0.03, 0.1 * m); r.ball('jaw', '#e8697a', 0, 0.006, 0.06 * m, 0.036, 0.013, 0.085 * m); }
  r.ball('tongue', '#f0788a', 0, 0, 0.09, 0.042, 0.014, 0.11); r.box('tongue', '#cf5468', 0, 0.013, 0.08, 0.008, 0.004, 0.15);
  for (const s of [1, -1]) {
    r.ball('face', '#ffffff', s * 0.075, 0.085, 0.135, 0.046, 0.052, 0.034, undefined, 9);
    r.ball('face', '#17120f', s * 0.07, 0.082, 0.163, 0.025, 0.03, 0.016, undefined, 8);
    r.ball('face', L.accent, s * 0.07, 0.15, 0.125, 0.034, 0.018, 0.024);
    r.ball('lid', L.fur, s * 0.076, 0.087, 0.14, 0.052, 0.058, 0.042, undefined, 9); r.box('lid', '#17120f', s * 0.074, 0.066, 0.178, 0.06, 0.008, 0.01);
    const e = s > 0 ? 'earL' : 'earR', es = L.ears === 'big' ? 1.45 : L.ears === 'small' ? 0.7 : 1, flop = !cat && !pig && (L.ears ? L.ears === 'floppy' : L.floppy || s < 0);
    if (flop) { r.ball(e, L.fur, s * 0.045, 0.02, 0.02, 0.06, 0.03, 0.05, [0, 0, -s * 0.4]); r.ball(e, L.fur, s * 0.09, -0.035, 0.035, 0.03, 0.075, 0.05, [0, 0, s * 0.35]); }
    else { r.cyl(e, L.fur, s * 0.01, 0.07 * es, 0, 0.062 * es, 0.006, 0.19 * es, [-0.1, 0, -s * 0.18], 5); r.cyl(e, L.accent, s * 0.01, 0.06 * es, 0.018, 0.038 * es, 0.004, 0.13 * es, [-0.02, 0, -s * 0.18], 4); }
  }
  if (L.bow) { for (const s of [1, -1]) r.ball('head', L.bow, s * 0.055, 0.215, 0.03, 0.055, 0.038, 0.025, [0, 0, s * 0.45]); r.ball('head', '#f2c23c', 0, 0.21, 0.045, 0.022); }
  if (L.scarf) { r.cyl('neck', L.scarf, 0, 0.07, 0.03, 0.14, 0.13, 0.07, [0.5, 0, 0], 10); r.box('neck', L.scarf, 0, 0.0, 0.14, 0.1, 0.1, 0.012, [-0.25, 0, Math.PI / 4]); }
  if (L.coat === 'poodle') { r.ball('head', L.fur, 0, 0.19, 0.0, 0.14, 0.1, 0.14, undefined, 9); for (const s of [1, -1]) { r.ball('head', L.fur, s * 0.14, 0.02, 0.0, 0.07, 0.11, 0.08, undefined, 8); r.ball('neck', L.fur, s * 0.07, 0.08, 0.03, 0.09, 0.1, 0.09, undefined, 8); } r.ball('neck', L.fur, 0, 0.12, 0.05, 0.14, 0.12, 0.12, undefined, 9); r.ball('body', L.fur, 0, 0.14, -0.02, 0.16, 0.11, 0.26, undefined, 10); for (const n of ['FL', 'FR', 'BL', 'BR']) r.ball(n, L.fur, 0, -0.1, 0, 0.085, 0.07, 0.085, undefined, 8); }
  if (L.coat === 'pom') { r.ball('body', L.fur, 0, 0.04, -0.03, 0.27, 0.24, 0.38, undefined, 12); r.ball('neck', L.fur, 0, 0.09, 0.07, 0.2, 0.18, 0.16, undefined, 10); r.ball('head', L.fur, 0, 0.0, 0.0, 0.19, 0.17, 0.17, undefined, 10); for (const n of ['FL', 'FR', 'BL', 'BR']) r.ball(n, L.fur, 0, -0.07, 0, 0.075, 0.1, 0.08, undefined, 7); }
  if (L.coat === 'golden') { r.ball('neck', L.fur, 0, 0.06, 0.07, 0.17, 0.16, 0.14, undefined, 9); r.ball('body', L.belly, 0, -0.1, 0.05, 0.14, 0.09, 0.28, undefined, 9); for (const n of ['BL', 'BR']) r.ball(n, L.fur, 0, -0.04, -0.03, 0.09, 0.13, 0.09, undefined, 8); for (const n of ['FL', 'FR']) r.ball(n, L.belly, 0, -0.11, -0.03, 0.05, 0.07, 0.05, undefined, 7); }
  if (L.bob || L.tail === 'bob') r.ball('tail', L.fur, 0, 0.02, -0.03, 0.05, 0.05, 0.05);
  else if (L.tail === 'plume') { r.cyl('tail', L.fur, 0, 0.06, -0.05, 0.05, 0.045, 0.17, [-0.6, 0, 0]); r.ball('tail2', L.fur, 0, 0.0, -0.02, 0.1, 0.13, 0.1); r.ball('tail2', L.belly, 0, 0.1, 0.05, 0.075, 0.08, 0.09); }
  else if (L.tail === 'sickle') { r.cyl('tail', L.fur, 0, 0.09, -0.07, 0.04, 0.03, 0.26, [-0.9, 0, 0]); r.cyl('tail2', L.fur, 0, 0.1, 0.03, 0.03, 0.02, 0.22, [-0.2, 0, 0]); }
  else if (cat) r.cyl('tail', L.fur, 0, 0.09, -0.07, 0.034, 0.03, 0.24, [-0.6, 0, 0]).cyl('tail2', L.fur, 0, 0.17, -0.05, 0.03, 0.024, 0.28, [0.05, 0, 0]).ball('tail2', L.belly, 0, 0.32, -0.045, 0.03, 0.05, 0.03);
  else if (pig) r.cyl('tail', L.fur, 0, 0, -0.09, 0.02, 0.012, 0.2, [-1.9, 0, 0], 5);
  else {
    // Curled tail
    r.cyl('tail', L.fur, 0, 0.06, -0.05, 0.045, 0.04, 0.17, [-0.6, 0, 0]);
    r.ball('tail2', L.fur, 0, 0.02, 0.0, 0.045, 0.075, 0.045);
    r.ball('tail2', L.belly, 0, 0.085, 0.045, 0.036, 0.04, 0.06);
    if (L.shaggy) r.ball('tail2', L.fur, 0, 0.04, 0.02, 0.09, 0.12, 0.12);
  }
  for (const n of ['FL', 'FR', 'BL', 'BR']) {
    const back = n[0] === 'B';
    r.ball(n, L.fur, 0, -0.06, 0, back ? 0.072 : 0.058, 0.13, back ? 0.095 : 0.065);
    r.cyl(n + '2', L.fur, 0, -0.07, 0, 0.036, 0.042, 0.17);
    r.ball(n + '2', L.accent, 0, -0.165, 0.022, 0.044, 0.028, 0.06);
  }
  return r.build(mat, L.scale ?? 1).lock();
}

/** The boss of the village gate: long neck, bad temper. */
export function makeGoose(mat: THREE.Material, scale = 1) {
  const r = new Rig(), W = '#fbf7ea', G = '#d9d3c4', O = '#f08c1c';
  r.bone('root', null, 0, 0, 0).bone('body', 'root', 0, 0.42, 0).bone('neck', 'body', 0, 0.1, 0.24).bone('neck2', 'neck', 0, 0.26, 0.03).bone('head', 'neck2', 0, 0.26, 0).bone('jaw', 'head', 0, -0.02, 0.08)
    .bone('wingL', 'body', 0.17, 0.08, 0.08).bone('wingR', 'body', -0.17, 0.08, 0.08).bone('legL', 'body', 0.09, -0.12, 0).bone('legR', 'body', -0.09, -0.12, 0);
  r.ball('body', W, 0, 0, 0, 0.21, 0.2, 0.34, undefined, 14).ball('body', W, 0, 0.03, 0.17, 0.17, 0.17, 0.17, undefined, 12).cyl('body', G, 0, 0.1, -0.36, 0.13, 0.03, 0.26, [-1.1, 0, 0], 6);
  r.cyl('neck', W, 0, 0.13, 0.015, 0.095, 0.07, 0.3, [0.1, 0, 0], 9).cyl('neck2', W, 0, 0.13, 0, 0.07, 0.06, 0.3, undefined, 9).ball('neck2', W, 0, 0, 0, 0.072);
  r.cyl('neck', '#c8321f', 0, 0.09, 0.012, 0.105, 0.098, 0.05, [0.1, 0, 0], 10);
  r.ball('head', W, 0, 0.03, 0.02, 0.092, 0.088, 0.115, undefined, 12).ball('head', O, 0, 0.105, 0.09, 0.035, 0.04, 0.045).part('head', new THREE.ConeGeometry(0.05, 0.19, 6), O, 0, 0.02, 0.19, [1, 1, 0.6], [Math.PI / 2, 0, 0]);
  r.part('jaw', new THREE.ConeGeometry(0.04, 0.15, 6), '#d9741a', 0, -0.015, 0.09, [1, 1, 0.45], [Math.PI / 2, 0, 0]);
  for (const s of [1, -1]) {
    r.ball('head', '#17120f', s * 0.078, 0.05, 0.05, 0.02, 0.024, 0.02).box('head', '#2a1510', s * 0.075, 0.088, 0.06, 0.03, 0.016, 0.07, [0.35, 0, s * -0.5]); // angry brow
    const w = s > 0 ? 'wingL' : 'wingR', l = s > 0 ? 'legL' : 'legR';
    r.ball(w, G, s * 0.03, -0.08, -0.12, 0.035, 0.14, 0.25).ball(w, W, s * 0.045, -0.05, -0.06, 0.03, 0.1, 0.17);
    r.cyl(l, O, 0, -0.14, 0, 0.022, 0.026, 0.26, undefined, 5).box(l, O, 0, -0.285, 0.05, 0.13, 0.025, 0.17);
  }
  return r.build(mat, scale).lock();
}

export interface ManLook { shirt: string; pants: string; skin?: string; hair?: string; hat?: 'non' | 'cap' | 'bun' | 'scarf' | 'none'; hold?: 'broom' | 'rod' | 'phone' | 'tray' | 'fan' | 'gift' | 'net' | 'tickets' | 'gong' | 'torch'; /** Woven skirt. */ wrap?: string; /** Coloured bands on hem, cuffs and waist. */ trim?: string; cap?: string; skirt?: string; mask?: boolean; back?: string; belly?: number; scale?: number }

export function makeMan(mat: THREE.Material, L: ManLook) {
  const r = new Rig(), sk = L.skin ?? '#d99a6c', hair = L.hair ?? '#241a18', b = L.belly ?? 1;
  r.bone('root', null, 0, 0, 0).bone('body', 'root', 0, 0.72, 0).bone('head', 'body', 0, 0.56, 0)
    .bone('armL', 'body', 0.23, 0.44, 0).bone('foreL', 'armL', 0.03, -0.24, 0).bone('armR', 'body', -0.23, 0.44, 0).bone('foreR', 'armR', -0.03, -0.24, 0)
    .bone('legL', 'body', 0.1, 0, 0).bone('legR', 'body', -0.1, 0, 0);
  r.ball('body', L.shirt, 0, 0.3, 0, 0.225, 0.28, 0.16, undefined, 12);
  r.ball('body', L.shirt, 0, 0.14, 0.02 * b, 0.215 * b, 0.19, 0.17 * b, undefined, 12);
  r.ball('body', L.pants, 0, 0.0, 0, 0.2, 0.12, 0.155, undefined, 10);
  r.ball('head', sk, 0, 0.17, 0, 0.19, 0.2, 0.185, undefined, 14);
  r.ball('head', sk, 0, 0.14, 0.185, 0.035, 0.035, 0.04);
  r.box('head', '#7b2c22', 0, 0.065, 0.172, 0.09, 0.022, 0.03);
  for (const s of [1, -1]) {
    r.ball('head', '#ffffff', s * 0.072, 0.2, 0.155, 0.036, 0.04, 0.026);
    r.ball('head', '#1a1412', s * 0.07, 0.198, 0.178, 0.019, 0.023, 0.012);
    r.box('head', hair, s * 0.073, 0.262, 0.172, 0.075, 0.018, 0.02, [0, 0, s * -0.16]);
    r.ball('head', sk, s * 0.19, 0.17, 0, 0.03, 0.045, 0.03);
  }
  if (L.hat !== 'cap') { r.ball('head', hair, 0, 0.25, -0.035, 0.2, 0.17, 0.185, undefined, 12); }
  if (L.hat === 'bun') r.ball('head', hair, 0, 0.32, -0.19, 0.09);
  if (L.hat === 'non') { r.cyl('head', '#ecd9a4', 0, 0.42, -0.01, 0.4, 0.01, 0.27, [0.06, 0, 0], 16); r.cyl('head', '#c9ab67', 0, 0.288, -0.01, 0.405, 0.4, 0.015, [0.06, 0, 0], 16); }
  if (L.hat === 'cap') { r.ball('head', L.cap ?? '#4d6b3a', 0, 0.27, -0.01, 0.205, 0.14, 0.2, undefined, 12); r.box('head', L.cap ?? '#3d5630', 0, 0.27, 0.2, 0.24, 0.02, 0.14); }
  for (const [a, f, s] of [['armL', 'foreL', 1], ['armR', 'foreR', -1]] as const) {
    r.ball(a, L.shirt, s * 0.015, -0.09, 0, 0.068, 0.16, 0.068);
    r.cyl(f, sk, 0, -0.08, 0, 0.038, 0.044, 0.2); r.ball(f, sk, 0, -0.2, 0, 0.05);
  }
  for (const n of ['legL', 'legR']) {
    r.cyl(n, L.pants, 0, -0.3, 0, 0.07, 0.09, 0.56); r.ball(n, sk, 0, -0.62, 0.03, 0.055, 0.05, 0.08); r.box(n, '#2e6da4', 0, -0.69, 0.04, 0.11, 0.035, 0.23);
  }
  if (L.hold === 'broom') { r.cyl('foreR', '#a97b45', 0, -0.2, 0.25, 0.016, 0.016, 1.1, [1.25, 0, 0], 5); r.cyl('foreR', '#d8b365', 0, -0.4, 0.86, 0.13, 0.04, 0.36, [1.25 + Math.PI, 0, 0], 7); }
  if (L.skirt) { r.cyl('body', L.skirt, 0, -0.27, 0, 0.42, 0.17, 0.78, undefined, 14); r.cyl('head', '#f4f4f8', 0, -0.02, -0.19, 0.24, 0.1, 0.62, [0.12, 0, 0], 10); }
  if (L.mask) { r.ball('head', '#17171b', 0, 0.1, 0.012, 0.194, 0.105, 0.187, undefined, 12); r.box('head', '#17171b', 0, 0.12, 0.17, 0.12, 0.09, 0.09); }
  if (L.back) { r.box('body', L.back, 0, 0.34, -0.32, 0.44, 0.44, 0.34); r.box('body', '#fff6d8', 0, 0.36, -0.495, 0.3, 0.14, 0.01); }
  if (L.hold === 'gift') { r.box('foreL', '#d5402b', 0, -0.32, 0.05, 0.2, 0.17, 0.2); r.box('foreL', '#f2c23c', 0, -0.32, 0.05, 0.04, 0.175, 0.205); r.box('foreL', '#f2c23c', 0, -0.32, 0.05, 0.205, 0.175, 0.04); }
  if (L.hold === 'net') { r.cyl('foreR', '#c9a15a', 0, -0.2, 0.45, 0.018, 0.018, 1.2, [1.45, 0, 0], 5); r.part('foreR', new THREE.TorusGeometry(0.27, 0.02, 5, 14), '#d5402b', 0, -0.27, 1.28, [1, 1, 1], [Math.PI / 2, 0, 0]); r.cyl('foreR', '#e9f1ee', 0, -0.45, 1.28, 0.05, 0.25, 0.36, undefined, 9); }
  if (L.hold === 'tickets') { r.box('foreL', '#fff6d8', 0, -0.25, 0.1, 0.24, 0.02, 0.32, [0.5, 0, 0]); for (let i = 0; i < 6; i++) r.box('foreL', ['#e0487f', '#2f7fb0', '#3f9a5a'][i % 3], (i % 2 ? 0.055 : -0.055), -0.235 - Math.floor(i / 2) * -0.045, 0.02 + Math.floor(i / 2) * 0.09, 0.09, 0.012, 0.07, [0.5, 0, 0]); }
  if (L.hat === 'scarf') { r.cyl('head', L.cap ?? '#26324a', 0, 0.3, -0.015, 0.205, 0.215, 0.12, undefined, 12); if (L.trim) r.cyl('head', L.trim, 0, 0.27, -0.015, 0.214, 0.216, 0.03, undefined, 12); }
  if (L.wrap) { r.cyl('body', L.wrap, 0, -0.2, 0, 0.27, 0.185, 0.5, undefined, 12); if (L.trim) r.cyl('body', L.trim, 0, -0.4, 0, 0.274, 0.262, 0.07, undefined, 12); }
  if (L.trim) { r.cyl('body', L.trim, 0, 0.03, 0, 0.208, 0.212, 0.06, undefined, 12); for (const f of ['foreL', 'foreR']) r.cyl(f, L.trim, 0, -0.02, 0, 0.052, 0.056, 0.05); }
  if (L.hold === 'gong') r.cyl('foreL', '#c08a3a', 0, -0.32, 0.08, 0.2, 0.2, 0.05, [Math.PI / 2, 0, 0], 14).ball('foreL', '#e0b050', 0, -0.32, 0.12, 0.06, 0.06, 0.04);
  if (L.hold === 'torch') r.cyl('foreR', '#2c3138', 0, -0.24, 0.1, 0.035, 0.05, 0.26, [Math.PI / 2, 0, 0], 8).cyl('foreR', '#fff3b0', 0, -0.24, 0.235, 0.052, 0.052, 0.02, [Math.PI / 2, 0, 0], 8);
  if (L.hold === 'rod') { // bamboo fishing rod held out over the water (sitting): pole up and forward from the hand, a line, a red float
    const up = 0.44, dy = Math.sin(up), dz = Math.cos(up), hx = 0.2, hy = 0.2, hz = 0.5, a = -0.4, b = 2.6, mid = (a + b) / 2;
    r.cyl('body', '#c9a15a', hx, hy + dy * mid, hz + dz * mid, 0.03, 0.01, b - a, [Math.PI / 2 - up, 0, 0], 5);
    r.cyl('body', '#eeeeee', hx, hy + dy * b - 0.85, hz + dz * b, 0.006, 0.006, 1.7, undefined, 3).ball('body', '#d5281e', hx, hy + dy * b - 1.62, hz + dz * b, 0.05, 0.05, 0.05);
  }
  if (L.hold === 'phone') r.box('foreR', '#20242c', 0, -0.25, 0.05, 0.08, 0.02, 0.15);
  if (L.hold === 'fan') r.ball('foreR', '#d9b56a', 0, -0.33, 0.06, 0.13, 0.13, 0.012);
  if (L.hold === 'tray') { r.cyl('body', '#b9884c', 0, 0.3, 0.44, 0.27, 0.3, 0.07, undefined, 12); for (let i = 0; i < 7; i++) r.ball('body', '#d98a32', Math.cos(i * 0.9) * (i ? 0.17 : 0), 0.36, 0.44 + Math.sin(i * 0.9) * (i ? 0.17 : 0), 0.06, 0.05, 0.06); }
  return r.build(mat, L.scale ?? 1).lock();
}
