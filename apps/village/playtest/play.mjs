// Plays the built game by itself and checks the things that are easy to break.
//   pnpm --filter @dog/village build && pnpm --filter @dog/village playtest
// Uses the Chrome installed on this computer (set CHROME=/path/to/chrome to use another one).
// Pictures land in apps/village/playtest/shots: look at them, most bugs here are visual.
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), shots = join(here, 'shots'), page0 = pathToFileURL(join(here, '../dist/index.html')).href;
mkdirSync(shots, { recursive: true });
const browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' }), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let failed = 0;
const check = (name, ok, got = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : '  got: ' + JSON.stringify(got)}`); };

/** Opens the game with a save, stops the real clock and adds helpers. The clock then only moves through D.run(seconds). */
async function open({ w = 390, h = 844, touch = true, view = 3, save } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: touch, hasTouch: touch });
  const p = await ctx.newPage(); p.on('pageerror', (e) => check('no script errors', false, String(e)));
  if (save) await p.addInitScript((s) => localStorage.setItem('doggy.xomque.v1', JSON.stringify(s)), save);
  await p.goto(page0); await p.waitForFunction(() => window.__doggy && !document.querySelector('#go').disabled);
  await p.evaluate(() => {
    const D = window.__doggy, G = D.game, d = G.dog; D.manual();
    D.press = (k) => { D.input.press[k] = true; D.run(1 / 30); };
    D.go = (x, z, max = 25, r = 0.5) => { for (let t = 0; t < max && Math.hypot(x - d.x, z - d.z) > r; t += 1 / 30) { G.camYaw = Math.atan2(x - d.x, z - d.z); D.fakeStick(0, 1); D.run(1 / 30); } D.fakeStick(0, 0); D.run(0.15); };
    D.path = (a) => a.forEach((q) => D.go(...q));
    D.tp = (x, z, y = 0) => { d.x = x; d.z = z; d.y = y; d.v = 0; G.power = 100; G.winded = false; D.run(0.1); };
    D.dir = (yaw, sec, jump, stop) => { let j = false; for (let t = 0; t < sec; t += 1 / 30) { G.camYaw = yaw; D.fakeStick(0, 1); if (!j && jump?.()) { j = true; D.input.press.jump = true; } D.run(1 / 30); if (stop?.()) break; } D.fakeStick(0, 0); };
  });
  await p.click(`#pick button[data-v="${view}"]`); await p.click('#go'); await p.evaluate(() => window.__doggy.run(0.5));
  return p;
}
async function shot(p, name) {
  await p.evaluate(() => { document.querySelector('#banner').classList.remove('on'); window.__doggy.draw(); const c = document.querySelector('#c'); let i = document.querySelector('#shotimg'); if (!i) { i = new Image(); i.id = 'shotimg'; i.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none'; c.after(i); } i.src = c.toDataURL('image/jpeg', 0.9); return i.decode(); });
  await p.screenshot({ path: join(shots, name + '.jpg'), type: 'jpeg', quality: 85 });
}
const base = { score: 2000, oai: 32, belly: 60, bladder: 80, ammo: 2, n: { eat: 2 } };

{ // First minutes: breakfast, then over the wall
  const p = await open(); await shot(p, '01-start');
  check('breakfast', await p.evaluate(() => { const D = __doggy; D.go(-9, 17.4); D.press('act'); D.run(5); return D.game.mid === 'nhay'; }));
  check('gallop + jump clears a wall', await p.evaluate(() => { const D = __doggy, G = D.game; D.tp(-13, 21.8); D.press('dash'); D.dir(Math.PI / 2, 3, () => G.dog.x > -5.6, () => G.dog.x > 0); D.run(1); return G.n.hop === 1; }));
  check('jump without a gallop does not', await p.evaluate(() => { const D = __doggy, G = D.game, h = G.n.hop; D.tp(8, 22); D.dir(-Math.PI / 2, 2.5, () => G.dog.x < 5); D.run(1); return G.n.hop === h && G.dog.x > 3; }));
}
{ // Stealing the giò and getting it home
  const p = await open({ save: { ...base, id: 'gio' } });
  const won = await p.evaluate(() => { const D = __doggy, G = D.game; for (let i = 0; i < 4 && !G.n.gio; i++) { D.path([[-5, 18], [-0.8, 18], [0, -12], [-6, -12], [-11, -10.6]]); D.run(8); D.press('act'); D.run(0.6); D.path([[-6, -12], [0, -12], [0, 17], [-5, 18], [-12, 22.5], [-18, 24.5]]); D.run(2); } return G.n.gio; });
  check('giò can be carried home', won > 0, won);
}
{ // Licking, and the locked camera
  const p = await open({ save: { ...base, id: 'liem' } });
  await p.evaluate(() => { const D = __doggy, m = D.game.men[5]; m.wait = 99; m.x = -1; m.z = 9; D.tp(-1, 10.3); D.press('lick'); D.run(0.8); }); await shot(p, '02-lick');
  check('licking makes a friend', await p.evaluate(() => { __doggy.run(2); return __doggy.game.men[5].friend; }));
  const cam = await p.evaluate(() => { const D = __doggy, G = D.game, c = G.camera, L = []; const y = G.camYaw; for (const k of ['lick', 'pee', 'poop', 'act', 'bark']) { D.press(k); for (let i = 0; i < 40; i++) { D.run(1 / 30); L.push(Math.hypot(c.position.x - G.dog.x, c.position.z - G.dog.z)); } } return { min: Math.min(...L), max: Math.max(...L), drift: Math.abs(G.camYaw - y) }; });
  check('chase camera never moves by itself', cam.max - cam.min < 1e-6 && cam.drift < 1e-6, cam);
  await p.tap('#map'); check('big map pauses the game', await p.evaluate(() => __doggy.game.paused)); await shot(p, '03-map');
}
{ // First person
  const p = await open({ view: 1, save: { ...base, id: 'liem' } }); await p.evaluate(() => { __doggy.path([[-5, 18], [-0.8, 18]]); }); await shot(p, '04-fps');
}
for (const view of [1, 3]) { // The ending, in both views
  const p = await open({ view, save: { ...base, id: 'hen' } });
  await p.evaluate(() => { const D = __doggy; D.path([[-5, 18], [-0.8, 18], [0, 0], [0, -31]]); D.press('act'); D.run(12.5); }); await shot(p, `05-ending-view${view}`);
  check(`ending plays through (view ${view})`, await p.evaluate(() => { __doggy.run(11); return __doggy.game.over && !document.querySelector('#sheet').hidden; }));
}
for (const view of [1, 3]) { // A random player for a few minutes: nothing escapes, nothing gets too heavy
  const p = await open({ view, save: { ...base, id: 'dat' } });
  const r = await p.evaluate(() => { const D = __doggy, G = D.game; let s = 5, bad = 0, calls = 0, tris = 0; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 260; i++) { D.fakeStick(rnd() * 2 - 1, rnd() * 1.8 - 0.4); if (rnd() < 0.4) D.press('dash'); if (rnd() < 0.4) D.press('jump'); D.run(0.3 + rnd() * 0.6); if (rnd() < 0.6) D.press(['act', 'bark', 'pee', 'poop', 'lick'][(rnd() * 5) | 0]); D.run(0.3);
      for (const o of [G.dog, ...G.men]) if (!isFinite(o.x + o.z) || Math.abs(o.x) > 52 || Math.abs(o.z) > 60) bad++; if (i % 20 === 0) { const q = D.draw(); calls = Math.max(calls, q.calls); tris = Math.max(tris, q.tris); } }
    return { bad, calls, tris }; });
  check(`nobody leaves the map (view ${view})`, r.bad === 0, r); check(`under 150k triangles and 100 draw calls (view ${view}: ${r.tris}, ${r.calls})`, r.tris < 150000 && r.calls < 100, r);
}
for (const [w, h, n] of [[360, 640, 'small-phone'], [844, 390, 'landscape'], [1280, 720, 'desktop']]) { const p = await open({ w, h, touch: n !== 'desktop', save: { ...base, id: 'dat' } }); await shot(p, `06-${n}`); }

await browser.close();
console.log(failed ? `\n${failed} check(s) failed` : `\nAll good. Pictures: ${shots}`); process.exit(failed ? 1 : 0);
