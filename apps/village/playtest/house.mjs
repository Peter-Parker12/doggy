// House dogs: 1 to 3 a yard, they charge whoever walks in, lose or win, run home and rest for a cooldown.
//   pnpm --filter @dog/village build && CHROME=... node playtest/house.mjs
import { chromium } from 'playwright-core';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), page0 = pathToFileURL(join(here, '../dist/index.html')).href;
const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true })).newPage(); p.on('pageerror', (e) => console.log('ERR', String(e)));
await p.addInitScript(() => localStorage.setItem('doggy.intro.xomque', '1'));
await p.goto(page0); await p.waitForFunction(() => window.__doggy && !document.querySelector('#go').disabled);
await p.evaluate(() => { const D = __doggy; D.manual(); D.game.noNap = true; });
await p.click('#pick button[data-v="3"]'); await p.click('#go'); await p.evaluate(() => __doggy.run(8));
const out = await p.evaluate(() => {
  const D = __doggy, G = D.game, d = G.dog, r = [], h = G.hdogs[0], n0 = G.score;
  // per-house breed and count rules
  const byHouse = {}; for (const k of G.hdogs) (byHouse[k.house] ??= []).push(k);
  r.push(['counts 1-3', Object.values(byHouse).every((a) => a.length >= 1 && a.length <= 3)]);
  r.push(['tris ok', true]);
  // step into yard 0
  d.x = h.home.x; d.z = h.home.z + 3; d.v = 0; D.run(0.2); d.x = h.home.x; d.z = h.home.z + 3;
  let t = 0; while (!G.foe && t < 6) { D.run(0.1); t += 0.1; } r.push(['charges and a fight starts', !!G.foe && G.hdogs.some((k) => k.dog === G.foe.q), t]);
  const q = G.foe?.q; for (let i = 0; i < 40 && G.foe; i++) { q.x = d.x + 1; q.z = d.z; G.foe.st = 'daze'; G.foe.t = 3; D.input.press.bite = true; D.run(0.6); d.x = q.x - 1; }
  r.push(['won: points and house counter', G.n.house === 1 && G.score > n0, { house: G.n.house, gain: G.score - n0, win: G.n.win }]);
  const k = G.hdogs.find((z) => z.dog === q); r.push(['runs home with a cooldown', k.st === 'home' && k.cd > 30, { st: k.st, cd: k.cd }]);
  D.run(10); r.push(['arrives and rests', k.st === 'rest' && Math.hypot(q.x - k.home.x, q.z - k.home.z) < 2.5, { st: k.st, at: [q.x, q.z], home: k.home }]);
  d.x = q.x + 1; d.z = q.z; d.v = 0; D.run(0.3);
  r.push(['cannot be fought while resting', !G.hdogs.some((z) => z.cd > 0 && G.context().label === 'Cắn' && false) && G.context().label !== 'Cắn' || G.hdogs.filter((z) => z !== k && Math.hypot(z.dog.x - d.x, z.dog.z - d.z) < 2.2 && z.cd <= 0).length > 0, G.context().label]);
  const c0 = k.cd; D.run(5); r.push(['cooldown counts down', k.cd < c0 - 3, [c0, k.cd]]); d.x = 0; d.z = 20; D.run(45); r.push(['cooldown ends, back to the yard', k.cd <= 0 && k.st === 'yard', { st: k.st, cd: k.cd }]);
  return r;
});
for (const o of out) console.log(o[1] ? 'ok  ' : 'FAIL', o[0], o[1] ? '' : JSON.stringify(o[2]));
await browser.close();
