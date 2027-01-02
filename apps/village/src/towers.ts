import * as THREE from 'three';
import type { Batch } from './build';
import { rnd } from './build';
import { boxes } from './world';

export interface TowerLook { glass: string; frame: string; stone: string; crown: 'flat' | 'step' | 'spire' | 'round'; lit?: string }
/**
 * A glass tower: two-floor stone podium with a lobby, a shaft with a band at every floor, a crown, and lit windows for the night batch.
 * (x, z) is the centre; the lobby is on the side `front` points to (+1 looks south, -1 north). Solid up to the roof so nobody climbs it.
 */
export function tower(b: Batch, glow: Batch, x: number, z: number, w: number, d: number, h: number, front: 1 | -1, o: TowerLook) {
  const fz = z + front * d / 2;
  b.box(x, 0, z, w + 2, 7.2, d + 2, o.stone, { tex: 'stone' }); // podium
  b.box(x, 0.3, fz + front * 1.02, w - 3, 4.6, 0.06, '#27343c'); // lobby glass
  for (let i = 0; i <= 6; i++) b.box(x - (w - 3) / 2 + (i * (w - 3)) / 6, 0.3, fz + front * 1.05, 0.22, 4.6, 0.14, o.frame);
  b.box(x, 5, fz + front * 1.6, w - 1, 0.25, 1.4, o.frame).box(x, 0, fz + front * 1.02, w - 3, 0.3, 0.2, o.frame);
  glow.box(x, 0.4, fz + front * 1.08, w - 3.4, 4.4, 0.04, '#ffe7a8'); // the lobby is lit at night
  const top = h; b.box(x, 7.2, z, w, top - 7.2, d, o.glass);
  const floors = Math.floor((top - 7.2) / 3.6);
  for (let f = 0; f <= floors; f++) b.box(x, 7.2 + f * 3.6, z, w + 0.3, 0.34, d + 0.3, o.frame);
  for (let i = 0; i <= 4; i++) { const px = x - w / 2 + (i * w) / 4; b.box(px, 7.2, fz + front * 0.08, 0.3, top - 7.2, 0.3, o.frame); b.box(px, 7.2, z - front * d / 2 - front * 0.08, 0.3, top - 7.2, 0.3, o.frame); }
  for (const s of [-1, 1]) for (let i = 0; i <= 3; i++) b.box(x + s * (w / 2 + 0.08), 7.2, z - d / 2 + (i * d) / 3, 0.3, top - 7.2, 0.3, o.frame);
  // Lit windows: a few panes per floor on the street face and both sides (flat quads: two triangles each)
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), lit = o.lit ?? '#ffd98a';
  for (let f = 1; f < floors; f++) for (let k = 0; k < 3; k++) {
    if (rnd() < 0.45) continue; const px = x - w / 2 + 1.2 + rnd() * (w - 2.4), y = 7.2 + f * 3.6 + 0.7, zz = fz + front * 0.2;
    if (front > 0) glow.quad(V(px, y, zz), V(px + 2.2, y, zz), V(px + 2.2, y + 1.5, zz), V(px, y + 1.5, zz), lit); else glow.quad(V(px, y, zz), V(px, y + 1.5, zz), V(px + 2.2, y + 1.5, zz), V(px + 2.2, y, zz), lit);
    if (rnd() < 0.5) { const sd = rnd() < 0.5 ? -1 : 1, xx = x + sd * (w / 2 + 0.2), z0 = z + (rnd() - 0.5) * (d - 3), z1 = z0 + 2.2; if (sd > 0) glow.quad(V(xx, y, z0), V(xx, y + 1.5, z0), V(xx, y + 1.5, z1), V(xx, y, z1), lit); else glow.quad(V(xx, y, z0), V(xx, y, z1), V(xx, y + 1.5, z1), V(xx, y + 1.5, z0), lit); }
  }
  if (o.crown === 'step') { b.box(x, top, z, w * 0.72, 6, d * 0.72, o.glass).box(x, top + 6, z, w * 0.42, 5, d * 0.42, o.frame).bar([x, top + 11, z], [x, top + 22, z], 0.18, '#d9dee1'); glow.ball(x, top + 22.2, z, 0.3, 0.3, 0.3, '#ff5a4a'); }
  else if (o.crown === 'spire') { b.box(x, top, z, w * 0.6, 4, d * 0.6, o.frame).box(x, top + 4, z, w * 0.3, 8, d * 0.3, o.glass).bar([x, top + 12, z], [x, top + 34, z], 0.22, '#e9eef0'); glow.ball(x, top + 34.3, z, 0.35, 0.35, 0.35, '#ff5a4a'); glow.box(x, top + 4.2, z, w * 0.32, 0.5, d * 0.32, '#8fd0ff'); }
  else if (o.crown === 'round') { b.cyl(x, top, z, w * 0.33, w * 0.33, 3, 18, o.frame).cyl(x, top + 3, z, w * 0.28, w * 0.28, 0.4, 18, '#dfe7ea'); glow.cyl(x, top + 3.2, z, w * 0.3, w * 0.3, 0.3, 18, '#ff9a7a'); }
  else { b.box(x, top, z, w - 1, 1.2, d - 1, o.frame).box(x + w * 0.2, top + 1.2, z, 3, 3, 3, '#cfd6da'); glow.box(x, top + 1.3, z - front * d / 2 + front, w * 0.7, 0.3, 0.2, '#ffd98a'); }
  boxes.push({ x0: x - w / 2 - 1, x1: x + w / 2 + 1, z0: z - d / 2 - 1, z1: z + d / 2 + 1, h: 400 });
}
