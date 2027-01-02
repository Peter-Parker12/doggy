import type { Game } from './game';
import { BOWL, FEAST, HAY, boxes, eaves, pond, rounds, yards } from './world';

/** Round minimap (turns with the camera). Tap it for the whole village, north up, with place names. */
const PLACES: [string, number, number][] = [['Nhà Mực', -14, 20], ['Nhà trưởng thôn', -16, -14], ['Nhà bà Lụa', 14, 20], ['Tạp hoá', 16, -13.6], ['Giếng', 9, -6], ['Đình', 0, -55], ['Chợ', 37, -13], ['Xóm Tây', -74, 4], ['Xóm Đông', 120, 4], ['Vườn ổi', -63, -47], ['Ruộng lúa', -30, 86], ['Ruộng lúa', 40, 88], ['Cổng làng', 0, 35.5], ['Ao sen', pond.x, pond.z], ['Gốc đa', 11, 45], ['Cây đa đầu làng', 70, 12], ['Giếng đầu làng', 70.5, -8], ['Cầu', 80, 4], ['Sông', 80, -34]];
export interface MapArt { /** What the picture covers, where that is not the usual 112 by 130 m. */ area?: { x0: number; z0: number; w: number; h: number }; places: [string, number, number][]; paint(box: (x0: number, z0: number, x1: number, z1: number, c: string) => void, dot: (x: number, z: number, r: number, c: string) => void): void }
const INK = '#2a1510';

export class Minimap {
  big = false;
  private base = document.createElement('canvas'); private g: CanvasRenderingContext2D; private tick = 0; private X0 = -56; private Z0 = -56; private W = 156; private H: number; private S = 6;
  constructor(private btn: HTMLElement, private cv: HTMLCanvasElement, private art: MapArt | null = null) { this.g = cv.getContext('2d')!; this.H = art ? 130 : 186; if (!art) { this.X0 = -104; this.Z0 = -72; this.W = 256; this.S = 5; } if (art?.area) { const a = art.area; this.X0 = a.x0; this.Z0 = a.z0; this.W = a.w; this.H = a.h; this.S = 3; } this.paintBase(); }

  /** The village itself never changes: draw it once. */
  private paintBase() {
    const { X0, Z0, W, S } = this; this.base.width = W * S; this.base.height = this.H * S; const g = this.base.getContext('2d')!; g.scale(S, S); g.translate(-X0, -Z0);
    const box = (x0: number, z0: number, x1: number, z1: number, c: string) => { g.fillStyle = c; g.fillRect(x0, z0, x1 - x0, z1 - z0); };
    const dot = (x: number, z: number, r: number, c: string) => { g.fillStyle = c; g.beginPath(); g.arc(x, z, r, 0, 7); g.fill(); };
    if (this.art) { box(X0, Z0, X0 + W, Z0 + this.H, '#8d8a84'); this.art.paint(box, dot); return; }
    box(X0, Z0, X0 + W, Z0 + this.H, '#6f9b3c'); box(-100, -70, 160, 33.5, '#d9c48c'); box(-27, 33, 27, 58, '#d9c48c'); box(-98, 58, 74, 113, '#a9c24e');
    for (const y of yards) box(y.x0, y.z0, y.x1, y.z1, '#e8b796');
    box(-2.3, -44, 2.3, 113, '#fff3d6'); box(-96, 1.8, 136, 6.2, '#fff3d6'); box(75.5, -72, 84.5, 114, '#5aa3b8'); box(75, 1.8, 85, 6.2, '#b07a48');
    dot(pond.x, pond.z, pond.r, '#5aa3b8');
    for (const b of boxes) if (b.h > 1 && b.h < 3) box(b.x0 - 0.15, b.z0 - 0.15, b.x1 + 0.15, b.z1 + 0.15, '#9a5a34');
    for (const b of eaves) box(b.x0, b.z0, b.x1, b.z1, '#c8553a');
    box(-10.5, -61, 10.5, -49.4, '#a8301c'); box(24, -25, 49.5, -1.6, '#d8b98f'); box(-4.6, 35.4, 4.6, 40.6, '#a8301c');
    for (const c of rounds) { if (c.r === 0.28) dot(c.x, c.z, 1.7, '#4f8a35'); else if (c.r === 0.2) dot(c.x, c.z, 1.2, '#5f9a3e'); else if (c.r === 1.6) dot(c.x, c.z, 1.6, '#f0c53c'); else if (c.r === 1.3) dot(c.x, c.z, 1.4, '#5aa3b8'); else if (c.r === 1.75) dot(c.x, c.z, 4.6, '#3f7a2c'); }
    box(BOWL.x - 0.4, BOWL.z - 0.4, BOWL.x + 0.4, BOWL.z + 0.4, '#1f5f8b'); box(FEAST.x - 1.6, FEAST.z - 0.9, FEAST.x + 1.6, FEAST.z + 0.9, '#c8321f'); void HAY;
  }

  toggle(on = !this.big) { this.big = on; this.btn.classList.toggle('big', on); this.btn.setAttribute('aria-label', on ? 'Đóng bản đồ' : 'Mở bản đồ'); this.tick = 0; }

  draw(game: Game) {
    if (!this.big && this.tick++ % 2) return; // half rate is plenty for the small one
    const css = this.cv.clientWidth, cssH = this.cv.clientHeight; if (!css) return; const q = Math.min(devicePixelRatio, 2), g = this.g;
    if (this.cv.width !== Math.round(css * q) || this.cv.height !== Math.round(cssH * q)) { this.cv.width = Math.round(css * q); this.cv.height = Math.round(cssH * q); }
    const { X0, Z0, W } = this, m = game.mapData(), big = this.big, k = big ? Math.min(css / W, cssH / this.H) : css / 2 / 25; // pixels per metre
    const rot = big ? 0 : -Math.PI / 2 - Math.atan2(Math.cos(m.cam), Math.sin(m.cam)), cx = css / 2, cy = big ? cssH / 2 : css * 0.56, ox = big ? X0 + W / 2 : m.x, oz = big ? Z0 + this.H / 2 : m.z, c = Math.cos(rot), s = Math.sin(rot);
    const at = (x: number, z: number): [number, number] => { const dx = (x - ox) * k, dz = (z - oz) * k; return [cx + dx * c - dz * s, cy + dx * s + dz * c]; };
    g.setTransform(q, 0, 0, q, 0, 0); g.fillStyle = this.art ? '#8d8a84' : '#6f9b3c'; g.fillRect(0, 0, css, cssH);
    g.save(); g.translate(cx, cy); g.rotate(rot); g.scale(k, k); g.translate(-ox, -oz); g.imageSmoothingEnabled = true; g.drawImage(this.base, X0, Z0, W, this.H); g.restore();
    const dot = (x: number, z: number, r: number, fill: string, line = 1.5) => { const [a, b] = at(x, z); g.beginPath(); g.arc(a, b, r, 0, 7); g.fillStyle = fill; g.fill(); if (line) { g.lineWidth = line; g.strokeStyle = INK; g.stroke(); } };
    const u = big ? 1.35 : 1;
    for (const f of m.food) dot(f.x, f.z, 2 * u, '#ff9d3c', 0.8);
    for (const f of m.flags) { const [a, b] = at(f.x, f.z); g.fillStyle = '#ffc72e'; g.strokeStyle = INK; g.lineWidth = 1.2; g.beginPath(); g.moveTo(a, b); g.lineTo(a, b - 8 * u); g.lineTo(a + 7 * u, b - 5.5 * u); g.lineTo(a, b - 3 * u); g.fill(); g.stroke(); }
    for (const b of m.bikes) dot(b.x, b.z, 3 * u, '#8b9299');
    for (const p of m.men) dot(p.x, p.z, (p.angry ? 4.6 : 3.2) * u, p.angry ? (Math.floor(performance.now() / 160) % 2 ? '#ff2d1a' : '#ffffff') : p.friend ? '#ff8fb0' : '#ffffff');
    const rim = (a: number, b: number): [number, number] => { const dx = a - css / 2, dy = b - css / 2, e = Math.hypot(dx, dy), R = css / 2 - 9; return big || e <= R ? [a, b] : [css / 2 + (dx / e) * R, css / 2 + (dy / e) * R]; };
    for (const d of m.dogs) { if (!d.pal) { dot(d.x, d.z, 3.6 * u, d.color); continue; } const [a, b] = rim(...at(d.x, d.z)); g.beginPath(); g.arc(a, b, 4.4 * u, 0, 7); g.fillStyle = d.color; g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke(); } // friends out of range stay on the rim: that is where to run
    if (big) {
      g.font = `800 ${Math.max(11, Math.min(14, css / 28))}px "Be Vietnam Pro", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      for (const [t, x, z] of this.art?.places ?? PLACES) { const [a, b] = at(x, z); g.lineWidth = 4; g.strokeStyle = '#fff8e2'; g.strokeText(t, a, b); g.fillStyle = INK; g.fillText(t, a, b); }
    }
    if (m.goal) { // keep the goal on the rim when it is out of range
      const [a, b] = rim(...at(m.goal.x, m.goal.z));
      const r = (6 + Math.sin(performance.now() / 160) * 1.2) * u; g.beginPath(); g.moveTo(a, b - r); g.lineTo(a + r, b); g.lineTo(a, b + r); g.lineTo(a - r, b); g.closePath(); g.fillStyle = '#ffc72e'; g.fill(); g.lineWidth = 2; g.strokeStyle = INK; g.stroke();
    }
    // Mực: an arrow pointing where he faces
    const [a, b] = at(m.x, m.z); g.save(); g.translate(a, b); g.rotate(rot + Math.atan2(Math.cos(m.yaw), Math.sin(m.yaw)) + Math.PI / 2); g.beginPath(); g.moveTo(0, -10 * u); g.lineTo(7 * u, 7 * u); g.lineTo(0, 3.5 * u); g.lineTo(-7 * u, 7 * u); g.closePath(); g.fillStyle = '#c8321f'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke(); g.restore();
    if (!big) { const [nx, ny] = [css / 2 + s * (css / 2 - 9), css / 2 - c * (css / 2 - 9)]; g.font = '800 11px "Be Vietnam Pro", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 3; g.strokeStyle = '#fff8e2'; g.strokeText('B', nx, ny); g.fillStyle = INK; g.fillText('B', nx, ny); }
  }
}
