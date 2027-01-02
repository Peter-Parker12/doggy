import { sfx } from './audio';

/**
 * The dog-catcher chase as its own screen: a side-on runner. Mực runs right, two catchers with nets run behind.
 * Jump over crates and puddles, duck under washing lines. A hit costs a heart and lets the catchers close in; bones push them back.
 * Reach the finish with a heart left to get away. Nothing graphic: a caught dog is simply scooped up in a basket.
 */
export interface RunOpts { map: string; easy: boolean; hearts?: number; seconds?: number; onEnd: (won: boolean) => void }
type Ob = { k: 'crate' | 'puddle' | 'line' | 'bone' | 'barrel'; x: number; w: number; h: number; hit: boolean };
const THEME: Record<string, { sky: [string, string]; far: string; near: string; ground: string; line: string; crate: string }> = {
  xomque: { sky: ['#9fd4f2', '#f7e9b8'], far: '#7fae5f', near: '#5f8f48', ground: '#b98b5a', line: '#8a5a33', crate: '#a8743c' },
  saigon: { sky: ['#f4b982', '#f7dfae'], far: '#9c8f86', near: '#7d7069', ground: '#6f6a66', line: '#4a4744', crate: '#b5693a' },
  langchai: { sky: ['#8fd3ea', '#f9efc9'], far: '#4f9fb8', near: '#3f8aa3', ground: '#e0c48a', line: '#9a7a44', crate: '#b5763a' },
  phuquoc: { sky: ['#7fd6e0', '#fdf0c8'], far: '#3fae9f', near: '#2f9a8a', ground: '#efd9a0', line: '#a88a52', crate: '#b5763a' },
  taynguyen: { sky: ['#c9d9ec', '#f3dcb0'], far: '#9a6a44', near: '#7a4f32', ground: '#c9793f', line: '#6a3f22', crate: '#8a5a2f' },
  dongvan: { sky: ['#b7c9dc', '#eee3cf'], far: '#8c918f', near: '#6f7573', ground: '#9a9b8f', line: '#5f625c', crate: '#7a7c72' },
  quanmot: { sky: ['#f4b982', '#f7dfae'], far: '#9c8f86', near: '#7d7069', ground: '#6f6a66', line: '#4a4744', crate: '#b5693a' },
};
const VH = 360, GND = 0.8; // the world is 360 units tall; the ground is at 80% of it

export function runChase(o: RunOpts): () => void {
  const th = THEME[o.map] ?? THEME.xomque, SECS = o.seconds ?? (o.easy ? 20 : 24), HEARTS = o.hearts ?? 3;
  const root = document.createElement('div'); root.id = 'runner'; root.setAttribute('role', 'application'); root.setAttribute('aria-label', 'Chạy trốn người bắt chó');
  root.innerHTML = '<canvas></canvas><div class="rn-top"><span class="rn-h"></span><span class="rn-t"></span></div><p class="rn-say">Chạy trốn!</p><div class="rn-keys"><button class="rn-duck" type="button"><b>CÚI</b></button><button class="rn-jump" type="button"><b>NHẢY</b></button></div>';
  document.body.append(root);
  const cv = root.querySelector('canvas')!, g = cv.getContext('2d')!, hud = root.querySelector<HTMLElement>('.rn-h')!, clock = root.querySelector<HTMLElement>('.rn-t')!, say = root.querySelector<HTMLElement>('.rn-say')!;
  let W = 0, S = 1, H = 0; const fit = () => { const r = Math.min(devicePixelRatio, 2); W = innerWidth; H = innerHeight; cv.width = W * r; cv.height = H * r; S = H / VH; g.setTransform(r, 0, 0, r, 0, 0); }; fit(); addEventListener('resize', fit);

  // state
  const gy = () => H * GND;
  let t = 0, dist = 0, vy = 0, y = 0, duck = false, duckKey = false, duckBtn = false, hearts = HEARTS, hurt = 0, gap = 100, over = false, go = -1.6, stumbleT = 0, bones = 0, nextAt = 520; const obs: Ob[] = []; let seed = (Math.random() * 1e9) | 0;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const speed = () => (o.easy ? 250 : 290) + Math.min(90, t * 4);
  const jump = () => { if (over || go < 0 || y > 1) return; vy = 640; sfx.whoosh(); };
  const addOb = () => {
    const r = rnd(), x = dist + W / S + 60;
    const k: Ob['k'] = r < 0.3 ? 'crate' : r < 0.52 ? 'puddle' : r < 0.74 ? 'line' : r < 0.88 ? 'barrel' : 'bone';
    const sz = { crate: [38, 38], puddle: [70, 8], line: [90, 0], barrel: [30, 46], bone: [22, 14] }[k]; obs.push({ k, x, w: sz[0], h: sz[1], hit: false });
    if (k === 'bone') obs[obs.length - 1].h = 70 + rnd() * 30; // bones float at jump height
    nextAt = x + speed() * (1.15 + rnd() * 0.7) + sz[0];
  };
  const finish = (won: boolean) => { if (over) return; over = true; say.textContent = won ? 'Thoát rồi!' : 'Bị úp rọ!'; say.classList.add('on'); won ? sfx.win() : sfx.slap(); setTimeout(() => { cleanup(); o.onEnd(won); }, 900); };

  // input
  const key = (e: KeyboardEvent, down: boolean) => {
    const c = e.code; const isJ = c === 'Space' || c === 'ArrowUp' || c === 'KeyW', isD = c === 'ArrowDown' || c === 'KeyS' || c === 'ShiftLeft' || c === 'ShiftRight';
    if (!isJ && !isD) return; e.preventDefault(); e.stopImmediatePropagation(); if (isJ && down && !e.repeat) jump(); if (isD) duckKey = down;
  };
  const kd = (e: KeyboardEvent) => key(e, true), ku = (e: KeyboardEvent) => key(e, false); addEventListener('keydown', kd, true); addEventListener('keyup', ku, true);
  const bj = root.querySelector<HTMLElement>('.rn-jump')!, bd = root.querySelector<HTMLElement>('.rn-duck')!;
  bj.addEventListener('pointerdown', (e) => { e.preventDefault(); jump(); bj.classList.add('on'); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) bj.addEventListener(n, () => bj.classList.remove('on'));
  bd.addEventListener('pointerdown', (e) => { e.preventDefault(); duckBtn = true; bd.classList.add('on'); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) bd.addEventListener(n, () => { duckBtn = false; bd.classList.remove('on'); });
  // swipe on the scene itself: up jumps, down ducks for a moment
  let sx = 0, sy = 0, swT = 0; cv.addEventListener('pointerdown', (e) => { sx = e.clientX; sy = e.clientY; if (e.clientY < H * 0.6) jump(); }); cv.addEventListener('pointermove', (e) => { if (e.buttons && e.clientY - sy > 40) swT = 0.5; });

  let raf = 0, last = 0;
  const cleanup = () => { delete (window as unknown as Record<string, unknown>).__runner; cancelAnimationFrame(raf); removeEventListener('keydown', kd, true); removeEventListener('keyup', ku, true); removeEventListener('resize', fit); root.remove(); };
  const api = { cleanup, state: () => ({ t, hearts, over, y, duck, gap, speed: speed() }), ahead: () => obs.filter((b) => !b.hit && b.x + b.w > dist + (W * 0.3) / S - 20).map((b) => ({ k: b.k, d: b.x - dist - (W * 0.3) / S })), skip: (won: boolean) => finish(won) };
  (window as unknown as Record<string, unknown>).__runner = api;

  const step = (dt: number) => {
    go += dt; if (go < 0) { say.textContent = go < -0.8 ? 'Sẵn sàng…' : 'CHẠY!'; say.classList.add('on'); return; } say.classList.remove('on');
    if (over) return; t += dt; swT = Math.max(0, swT - dt); duck = (duckKey || duckBtn || swT > 0) && y < 1;
    vy -= 1800 * dt; y = Math.max(0, y + vy * dt); if (y === 0 && vy < 0) vy = 0;
    const v = speed() * (stumbleT > 0 ? 0.55 : 1); stumbleT = Math.max(0, stumbleT - dt); hurt = Math.max(0, hurt - dt); dist += v * dt;
    while (nextAt < dist + W / S + 200) addOb();
    // catchers: drift back in when the dog is clear
    gap = Math.min(150, gap + dt * 2.5);
    const dx = (W * 0.3) / S; // the dog is drawn a third of the way across
    const dogH = duck ? 22 : 44, dogTop = y + dogH, dogL = dist + dx - 17, dogR = dist + dx + 19;
    for (const b of obs) {
      if (b.hit) continue; const L = b.x, R = b.x + b.w; if (R < dogL || L > dogR) continue;
      if (b.k === 'bone') { if (y + 4 < b.h + 14 && dogTop > b.h) { b.hit = true; bones++; gap = Math.min(170, gap + 28); sfx.coin(6); } continue; }
      let hitIt = false;
      if (b.k === 'line') hitIt = dogTop > 30; // the washing line hangs 30 units over the ground: only a ducking dog passes
      else hitIt = y < b.h - 2; // crate, barrel and puddle: clear them in the air
      if (hitIt) { b.hit = true; hearts--; hurt = 0.5; stumbleT = 0.7; gap -= 42; sfx.yelp(); if (hearts <= 0 || gap < 20) finish(false); }
    }
    while (obs.length && obs[0].x + obs[0].w < dist - 100) obs.shift();
    if (t >= SECS) finish(true);
  };

  const draw = () => {
    const sc = S; g.clearRect(0, 0, W, H); const sk = g.createLinearGradient(0, 0, 0, gy()); sk.addColorStop(0, th.sky[0]); sk.addColorStop(1, th.sky[1]); g.fillStyle = sk; g.fillRect(0, 0, W, gy());
    // hills: two parallax layers
    const hill = (col: string, par: number, amp: number, base: number) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, gy()); for (let x = 0; x <= W + 20; x += 20) g.lineTo(x, gy() - base * sc - Math.sin((x + dist * par) / (90 * sc) + par * 9) * amp * sc - Math.sin((x + dist * par) / (37 * sc)) * amp * 0.3 * sc); g.lineTo(W, gy()); g.closePath(); g.fill(); };
    hill(th.far, 0.15, 22, 52); hill(th.near, 0.4, 14, 22);
    g.fillStyle = th.ground; g.fillRect(0, gy(), W, H - gy()); g.fillStyle = th.line; for (let x = -((dist * sc) % (60 * sc)); x < W; x += 60 * sc) g.fillRect(x, gy() + 10 * sc, 28 * sc, 3 * sc);
    const X = (wx: number) => (wx - dist) * sc, dogX = W * 0.3;
    for (const b of obs) {
      if (b.hit && b.k !== 'line' && b.k !== 'puddle') continue; const x = X(b.x), w = b.w * sc;
      if (b.k === 'crate') { g.fillStyle = th.crate; g.fillRect(x, gy() - b.h * sc, w, b.h * sc); g.strokeStyle = '#4a2f18'; g.lineWidth = 3; g.strokeRect(x, gy() - b.h * sc, w, b.h * sc); g.beginPath(); g.moveTo(x, gy() - b.h * sc); g.lineTo(x + w, gy()); g.moveTo(x + w, gy() - b.h * sc); g.lineTo(x, gy()); g.stroke(); }
      else if (b.k === 'barrel') { g.fillStyle = '#3f6fae'; g.fillRect(x, gy() - b.h * sc, w, b.h * sc); g.fillStyle = '#2b4f85'; for (const k of [0.25, 0.7]) g.fillRect(x, gy() - b.h * sc * (1 - k), w, 4 * sc); }
      else if (b.k === 'puddle') { g.fillStyle = b.hit ? 'rgba(90,60,30,.5)' : '#5aa0c8'; g.beginPath(); g.ellipse(x + w / 2, gy() + 4 * sc, w / 2, 7 * sc, 0, 0, Math.PI * 2); g.fill(); }
      else if (b.k === 'line') { const top = gy() - 62 * sc; g.strokeStyle = '#3a2a1a'; g.lineWidth = 4 * sc; for (const px of [x - 4 * sc, x + w + 4 * sc]) { g.beginPath(); g.moveTo(px, gy()); g.lineTo(px, top); g.stroke(); } g.lineWidth = 2; g.beginPath(); g.moveTo(x - 4 * sc, top); g.lineTo(x + w + 4 * sc, top); g.stroke(); const cl = ['#e84f4f', '#f2c744', '#4fa6e8', '#ffffff']; for (let i = 0; i < 4; i++) { g.fillStyle = cl[i]; g.fillRect(x + (6 + i * 21) * sc, top, 16 * sc, 32 * sc); } }
      else { g.fillStyle = '#fff6df'; const yy = gy() - b.h * sc; g.fillRect(x, yy, w, 8 * sc); g.beginPath(); for (const ex of [0, w]) { g.arc(x + ex, yy, 6 * sc, 0, 7); } g.fill(); g.beginPath(); for (const ex of [0, w]) g.arc(x + ex, yy + 8 * sc, 6 * sc, 0, 7); g.fill(); }
    }
    // Mực
    const run = Math.sin(t * 22), bob = y > 0 ? 0 : Math.abs(run) * 3 * sc, dy = gy() - y * sc - bob, body = duck ? 0.62 : 1; g.save(); g.translate(dogX, dy);
    if (hurt > 0 && Math.floor(t * 20) % 2) g.globalAlpha = 0.4;
    g.fillStyle = '#2a211c'; g.fillRect(-24 * sc, -26 * sc * body, 40 * sc, 16 * sc * body); // body
    g.fillRect(8 * sc, -34 * sc * body, 16 * sc, 16 * sc * body); g.fillStyle = '#d99a4b'; g.fillRect(18 * sc, -28 * sc * body, 9 * sc, 8 * sc * body); g.fillStyle = '#2a211c'; g.fillRect(8 * sc, -40 * sc * body, 5 * sc, 7 * sc); // head, snout, ear
    g.fillStyle = '#fff'; g.fillRect(17 * sc, -32 * sc * body, 3 * sc, 3 * sc); g.fillStyle = '#d8453a'; g.fillRect(6 * sc, -26 * sc * body, 4 * sc, 9 * sc * body); // eye, collar
    g.strokeStyle = '#2a211c'; g.lineWidth = 5 * sc; g.lineCap = 'round'; g.beginPath(); g.moveTo(-24 * sc, -22 * sc * body); g.lineTo(-34 * sc, (-30 + Math.sin(t * 18) * 4) * sc * body); g.stroke(); // tail
    const legs = y > 0 ? [[-16, -6], [-6, 6], [8, -4], [16, 8]] : [[-16, run * 8], [-6, -run * 8], [8, -run * 8], [16, run * 8]]; g.lineWidth = 5 * sc; for (const [lx, sw] of legs) { g.beginPath(); g.moveTo(lx * sc, -10 * sc * body); g.lineTo((lx + sw) * sc, 0); g.stroke(); }
    g.restore();
    // the two catchers, each with a net on a pole
    const cx = dogX - gap * sc; for (let i = 0; i < 2; i++) {
      const px = cx - i * 46 * sc, r2 = Math.sin(t * 17 + i * 2), yy = gy(); g.save(); g.translate(px, yy - Math.abs(r2) * 2 * sc);
      g.strokeStyle = i ? '#3a4a2a' : '#4a3a2a'; g.lineWidth = 7 * sc; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, -30 * sc); g.lineTo(-6 * sc, -8 * sc); g.moveTo(0, -30 * sc); g.lineTo((8 + r2 * 6) * sc, 0); g.moveTo(-6 * sc, -8 * sc); g.lineTo((-6 - r2 * 6) * sc, 0); g.stroke();
      g.fillStyle = i ? '#6f7f4f' : '#8a6f4f'; g.fillRect(-11 * sc, -62 * sc, 20 * sc, 34 * sc); g.fillStyle = '#e8b98a'; g.beginPath(); g.arc(0, -72 * sc, 9 * sc, 0, 7); g.fill(); g.fillStyle = '#d9c28a'; g.fillRect(-12 * sc, -82 * sc, 24 * sc, 5 * sc); // hat
      g.strokeStyle = '#7a5a33'; g.lineWidth = 3 * sc; g.beginPath(); g.moveTo(4 * sc, -50 * sc); g.lineTo(52 * sc, -56 * sc); g.stroke(); g.strokeStyle = '#555'; g.lineWidth = 2; g.beginPath(); g.ellipse(58 * sc, -56 * sc, 9 * sc, 13 * sc, 0, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.moveTo(52 * sc, -56 * sc); g.lineTo(64 * sc, -56 * sc); g.moveTo(58 * sc, -69 * sc); g.lineTo(58 * sc, -43 * sc); g.stroke();
      g.restore();
    }
    // progress bar: a small dog on the way home
    const pw = Math.min(W - 40, 420), px0 = (W - pw) / 2, py = 54; g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(px0, py, pw, 8); g.fillStyle = '#ffc72e'; g.fillRect(px0, py, pw * Math.min(1, t / SECS), 8); g.fillStyle = '#fff'; g.beginPath(); g.arc(px0 + pw * Math.min(1, t / SECS), py + 4, 8, 0, 7); g.fill();
    if (hurt > 0) { g.fillStyle = `rgba(213,40,30,${hurt * 0.4})`; g.fillRect(0, 0, W, H); }
  };
  const loop = (now: number) => { const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now; step(dt); draw(); hud.textContent = '♥'.repeat(Math.max(0, hearts)) + '♡'.repeat(Math.max(0, HEARTS - hearts)); clock.textContent = `${Math.max(0, Math.ceil(SECS - t))}s · ${bones}🦴`; if (!over || t < SECS + 2) raf = requestAnimationFrame(loop); };
  raf = requestAnimationFrame(loop); if (typeof document !== 'undefined') document.body.classList.remove('sick');
  return cleanup;
}
