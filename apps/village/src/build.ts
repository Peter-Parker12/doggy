import * as THREE from 'three';

/** Low-poly geometry batching: everything static ends up in a handful of draw calls. */
export type Tex = 'plain' | 'stone' | 'tile' | 'brick';
export interface Opt { ry?: number; rx?: number; rz?: number; tex?: Tex; jit?: number }
type Buf = { p: number[]; n: number[]; c: number[]; u: number[] };

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const tmpC = new THREE.Color();
let seed = 7;
/** Deterministic random so the village is identical on every phone. */
export const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
export const rr = (a: number, b: number) => a + rnd() * (b - a);

const TEX_SCALE: Record<Tex, number> = { plain: 1, stone: 2, tile: 1.6, brick: 1.6 };

export class Batch {
  private bufs = new Map<string, Buf>();
  private base = new THREE.Matrix4();
  /** `far`: how many chunks each way from the middle; whatever lies further out shares the outer ones. */
  constructor(private chunk = 0, private far = 2) {}

  /** Following calls are placed relative to this spot. */
  at(x: number, y: number, z: number, ry = 0) {
    this.base.makeRotationY(ry).setPosition(x, y, z);
    return this;
  }
  origin() { this.base.identity(); return this; }

  private buf(x: number, z: number, tex: Tex): Buf {
    const q = (v: number) => Math.max(-this.far, Math.min(this.far - 1, Math.floor(v / this.chunk))), k = this.chunk ? `${q(x)},${q(z)}|${tex}` : `0|${tex}`;
    let b = this.bufs.get(k);
    if (!b) this.bufs.set(k, (b = { p: [], n: [], c: [], u: [] }));
    return b;
  }

  private tri(b: Buf, A: THREE.Vector3, B: THREE.Vector3, C: THREE.Vector3, col: THREE.Color, tex: Tex, smooth?: THREE.Vector3[]) {
    const n = V().subVectors(B, A).cross(V().subVectors(C, A)).normalize();
    const flat = Math.abs(n.y) > 0.98;
    const t = flat ? V(1, 0, 0) : V(n.z, 0, -n.x).normalize();
    const bt = flat ? V(0, 0, 1) : V().crossVectors(n, t);
    const s = TEX_SCALE[tex];
    [A, B, C].forEach((q, i) => {
      const m = smooth ? smooth[i] : n;
      b.p.push(q.x, q.y, q.z); b.n.push(m.x, m.y, m.z); b.c.push(col.r, col.g, col.b);
      b.u.push(q.dot(t) / s, q.dot(bt) / s);
    });
  }

  geo(g: THREE.BufferGeometry, color: THREE.ColorRepresentation, m: THREE.Matrix4, o: Opt = {}, smooth = false) {
    const src = g.index ? g.toNonIndexed() : g;
    const full = this.base.clone().multiply(m);
    const nm = new THREE.Matrix3().getNormalMatrix(full);
    const P = src.attributes.position, N = src.attributes.normal;
    const c0 = V().setFromMatrixPosition(full);
    const b = this.buf(c0.x, c0.z, o.tex ?? 'plain');
    const col = tmpC.set(color).clone();
    if (o.jit) col.offsetHSL(rr(-0.01, 0.01), 0, rr(-o.jit, o.jit));
    for (let i = 0; i < P.count; i += 3) {
      const v = [0, 1, 2].map((k) => V().fromBufferAttribute(P as THREE.BufferAttribute, i + k).applyMatrix4(full));
      const sn = smooth ? [0, 1, 2].map((k) => V().fromBufferAttribute(N as THREE.BufferAttribute, i + k).applyMatrix3(nm).normalize()) : undefined;
      this.tri(b, v[0], v[1], v[2], col, o.tex ?? 'plain', sn);
    }
    return this;
  }

  private mat(x: number, y: number, z: number, o: Opt, s = V(1, 1, 1)) {
    return new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0, 'YXZ')), s);
  }
  /** Box standing on y (y = bottom). */
  box(x: number, y: number, z: number, w: number, h: number, d: number, c: THREE.ColorRepresentation, o: Opt = {}) {
    const g = new THREE.BoxGeometry(w, h, d); if (y === 0 && !o.rx && !o.rz && this.base.elements[13] === 0) g.setIndex([...g.index!.array].filter((_, i) => i < 18 || i > 23)); // nobody sees the underside of what stands on the ground
    return this.geo(g, c, this.mat(x, y + h / 2, z, o), o);
  }
  cyl(x: number, y: number, z: number, r0: number, r1: number, h: number, seg: number, c: THREE.ColorRepresentation, o: Opt = {}) {
    return this.geo(new THREE.CylinderGeometry(r1, r0, h, seg), c, this.mat(x, y + h / 2, z, o), o);
  }
  ball(x: number, y: number, z: number, rx: number, ry: number, rz: number, c: THREE.ColorRepresentation, o: Opt & { det?: number } = {}) {
    return this.geo(new THREE.IcosahedronGeometry(1, o.det ?? 1), c, this.mat(x, y, z, o, V(rx, ry, rz)), o);
  }
  /** Bar between two points. */
  bar(a: number[], b: number[], r: number, c: THREE.ColorRepresentation, seg = 5, r1 = r) {
    const A = V(a[0], a[1], a[2]), B = V(b[0], b[1], b[2]), d = V().subVectors(B, A);
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize());
    const m = new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(0.5), q, V(1, 1, 1));
    return this.geo(new THREE.CylinderGeometry(r1, r, d.length(), seg, 1, r < 0.06), c, m); // wires and rails: no end caps
  }
  quad(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, color: THREE.ColorRepresentation, o: Opt = {}) {
    const P = [a, b, c, d].map((v) => v.clone().applyMatrix4(this.base));
    const buf = this.buf((P[0].x + P[2].x) / 2, (P[0].z + P[2].z) / 2, o.tex ?? 'plain');
    const col = tmpC.set(color).clone();
    if (o.jit) col.offsetHSL(0, 0, rr(-o.jit, o.jit));
    this.tri(buf, P[0], P[1], P[2], col, o.tex ?? 'plain');
    this.tri(buf, P[0], P[2], P[3], col, o.tex ?? 'plain');
    return this;
  }
  floor(x0: number, z0: number, x1: number, z1: number, y: number, c: THREE.ColorRepresentation, tex: Tex = 'plain') {
    // Split so each piece lands in the right chunk.
    const step = 30;
    for (let x = x0; x < x1 - 1e-3; x += step) for (let z = z0; z < z1 - 1e-3; z += step) {
      const X = Math.min(x + step, x1), Z = Math.min(z + step, z1);
      this.quad(V(x, y, z), V(x, y, Z), V(X, y, Z), V(X, y, z), c, { tex });
    }
    return this;
  }
  /** Two-slope tiled roof, ridge along local x, eave height y. */
  gable(cx: number, y: number, cz: number, w: number, d: number, h: number, c: THREE.ColorRepresentation, wall: THREE.ColorRepresentation, over = 0.6, tex: Tex = 'tile') {
    const W = w / 2 + over * 0.6, D = d / 2 + over, drop = (over * h) / (d / 2), t = 0.14;
    const e = y - drop;
    for (const s of [-1, 1]) {
      const a = V(cx - W, e, cz + s * D), b = V(cx + W, e, cz + s * D), r1 = V(cx + W, y + h, cz), r0 = V(cx - W, y + h, cz);
      if (s > 0) this.quad(a, b, r1, r0, c, { tex }); else this.quad(b, a, r0, r1, c, { tex });
      const up = V(0, t, 0);
      if (s > 0) this.quad(a.clone().sub(up), b.clone().sub(up), b, a, '#5d3a2c'); else this.quad(b.clone().sub(up), a.clone().sub(up), a, b, '#5d3a2c');
      for (const [ex, dir] of [[-W, -1], [W, 1]] as const) {
        const p = V(cx + ex, e, cz + s * D), q = V(cx + ex, y + h, cz);
        this.quad(p, q, q.clone().sub(up), p.clone().sub(up), '#5d3a2c'); void dir;
      }
    }
    for (const s of [-1, 1]) {
      const X = cx + (s * w) / 2;
      this.quad(V(X, y, cz - d / 2), V(X, y, cz + d / 2), V(X, y + h, cz), V(X, y + h, cz), wall, { tex: 'stone' });
    }
    this.box(cx, y + h - 0.06, cz, W * 2 + 0.1, 0.24, 0.3, '#8d4a34');
    return this;
  }
  /** Communal-house roof: hipped, sagging slopes, corners swept up. */
  templeRoof(cx: number, y: number, cz: number, w: number, d: number, h: number, c: THREE.ColorRepresentation) {
    const N = 12, M = 5, ridge = w * 0.3, lift = 1.25, flare = 0.55;
    const face = (P: (t: number, s: number) => THREE.Vector3) => {
      for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
        const t0 = -1 + (2 * i) / N, t1 = -1 + (2 * (i + 1)) / N, s0 = j / M, s1 = (j + 1) / M;
        this.quad(P(t0, s0), P(t1, s0), P(t1, s1), P(t0, s1), c, { tex: 'tile' });
      }
    };
    const Y = (t: number, s: number) => y + h * Math.pow(s, 1.35) + lift * Math.pow(Math.abs(t), 5) * Math.pow(1 - s, 2);
    const f = (t: number, s: number) => 1 + (flare / 6) * Math.pow(Math.abs(t), 5) * (1 - s);
    for (const g of [1, -1]) {
      face((t, s) => V(cx + g * t * ((w / 2) * (1 - s) + ridge * s) * f(t, s), Y(t, s), cz + g * (d / 2) * (1 - s) * f(t, s)));
      face((t, s) => V(cx + g * ((w / 2) * (1 - s) + ridge * s) * f(t, s), Y(t, s), cz - g * t * (d / 2) * (1 - s) * f(t, s)));
    }
    this.box(cx, y + h - 0.1, cz, ridge * 2 + 0.6, 0.45, 0.4, '#8a4632');
    // Two dragons facing the moon, reduced to simple curls.
    for (const g of [1, -1]) {
      this.bar([cx + g * (ridge + 0.2), y + h + 0.2, cz], [cx + g * (ridge + 0.8), y + h + 1.1, cz], 0.18, '#a4573d', 5, 0.05);
      this.bar([cx + g * 1.2, y + h + 0.3, cz], [cx + g * 2.4, y + h + 0.75, cz], 0.12, '#a4573d', 5, 0.05);
      this.bar([cx + g * 1.2, y + h + 0.3, cz], [cx + g * 0.9, y + h + 0.95, cz], 0.12, '#a4573d', 5, 0.07);
    }
    this.ball(cx, y + h + 0.75, cz, 0.3, 0.3, 0.12, '#e0a93b');
    return this;
  }

  private static toGeo(b: Buf) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2));
    return g;
  }
  meshes(mats: Record<Tex, THREE.Material>) {
    const out: THREE.Mesh[] = [];
    for (const [k, b] of this.bufs) {
      const m = new THREE.Mesh(Batch.toGeo(b), mats[k.split('|')[1] as Tex]);
      m.castShadow = m.receiveShadow = true;
      m.matrixAutoUpdate = false;
      out.push(m);
    }
    return out;
  }
  /** Everything as one plain geometry (for small moving or instanced things). */
  single() {
    const all: Buf = { p: [], n: [], c: [], u: [] };
    for (const b of this.bufs.values()) for (const k of ['p', 'n', 'c', 'u'] as const) for (const v of b[k]) all[k].push(v);
    return Batch.toGeo(all);
  }
}

function canvasTex(size: number, draw: (g: CanvasRenderingContext2D, s: number) => void) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d')!, size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const grey = (v: number) => `rgb(${v},${v},${v})`;

/** city: the same four slots painted as stained plaster, corrugated iron and pavement tiles. */
export function makeMaterials(city = false): Record<Tex, THREE.Material> {
  // Laterite: big pitted blocks in running bond.
  const stone = canvasTex(256, (g, s) => {
    g.fillStyle = grey(150); g.fillRect(0, 0, s, s);
    const rows = 8, cols = 4, h = s / rows, w = s / cols;
    for (let r = 0; r < rows; r++) for (let c = -1; c < cols; c++) {
      const x = c * w + (r % 2 ? w / 2 : 0), v = rr(205, 252);
      g.fillStyle = grey(v); g.fillRect(x + 2, r * h + 2, w - 4, h - 4);
      for (let i = 0; i < 16; i++) { g.fillStyle = `rgba(60,25,10,${rr(0.12, 0.4)})`; const q = rr(1, 3.4); g.fillRect(x + rr(4, w - 8), r * h + rr(4, h - 8), q, q); }
    }
  });
  // Curved clay tiles, overlapping rows.
  const tile = canvasTex(256, (g, s) => {
    g.fillStyle = grey(120); g.fillRect(0, 0, s, s);
    const n = 8, w = s / n;
    for (let r = n; r >= -1; r--) for (let c = -1; c <= n; c++) {
      const x = c * w + (r % 2 ? w / 2 : 0), y = r * w, v = rr(190, 255);
      g.fillStyle = 'rgba(40,10,0,.45)'; g.beginPath(); g.arc(x + w / 2, y + w * 0.62, w * 0.52, 0, 7); g.fill();
      g.fillStyle = grey(v); g.beginPath(); g.arc(x + w / 2, y + w * 0.5, w * 0.48, 0, 7); g.fill(); g.fillRect(x + w * 0.03, y - w * 0.4, w * 0.94, w * 0.9);
    }
  });
  // Herringbone-ish paving brick.
  const brick = canvasTex(256, (g, s) => {
    g.fillStyle = grey(165); g.fillRect(0, 0, s, s);
    const n = 8, q = s / n;
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const k = (r + c) % 4; g.fillStyle = grey(rr(208, 255));
      if (k === 0) g.fillRect(c * q + 1.5, r * q + 1.5, q * 2 - 3, q - 3);
      else if (k === 2) g.fillRect(c * q + 1.5, r * q + 1.5, q - 3, q * 2 - 3);
      if (k === 0 && c === n - 1) g.fillRect(-q + 1.5, r * q + 1.5, q * 2 - 3, q - 3);
      if (k === 2 && r === n - 1) g.fillRect(c * q + 1.5, -q + 1.5, q - 3, q * 2 - 3);
    }
  });
  const mk = (map?: THREE.Texture) => new THREE.MeshLambertMaterial({ vertexColors: true, map: map ?? null, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide });
  if (city) {
    const plaster = canvasTex(256, (g, s) => { // rain streaks and patched corners
      g.fillStyle = grey(246); g.fillRect(0, 0, s, s);
      for (let i = 0; i < 46; i++) { const x = rr(0, s), w = rr(2, 9), h = rr(30, 150), q = g.createLinearGradient(0, 0, 0, h), y = rr(0, s - h); q.addColorStop(0, 'rgba(70,62,50,0.13)'); q.addColorStop(1, 'rgba(70,62,50,0)'); g.save(); g.translate(x, y); g.fillStyle = q; g.fillRect(0, 0, w, h); g.restore(); }
      for (let i = 0; i < 9; i++) { g.fillStyle = `rgba(110,96,80,${rr(0.04, 0.1)})`; g.fillRect(rr(0, s), rr(0, s), rr(14, 50), rr(8, 26)); }
    });
    const iron = canvasTex(128, (g, s) => { for (let x = 0; x < s; x++) { g.fillStyle = grey(Math.round(212 + Math.sin((x / s) * Math.PI * 24) * 40)); g.fillRect(x, 0, 1, s); } for (let i = 0; i < 24; i++) { g.fillStyle = `rgba(120,60,20,${rr(0.06, 0.2)})`; g.fillRect(rr(0, s), rr(0, s), rr(1, 4), rr(6, 30)); } });
    const paving = canvasTex(256, (g, s) => { const n = 4, q = s / n; g.fillStyle = grey(176); g.fillRect(0, 0, s, s); for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) { g.fillStyle = grey(rr(222, 252)); g.fillRect(c * q + 1.5, r * q + 1.5, q - 3, q - 3); } });
    return { plain: mk(), stone: mk(plaster), tile: mk(iron), brick: mk(paving) };
  }
  return { plain: mk(), stone: mk(stone), tile: mk(tile), brick: mk(brick) };
}
