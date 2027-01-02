// House dogs: 1 to 3 a yard. They wander the lanes; friendly, guard or fierce by temper; a beaten one stays scared for 2 to 3 game days.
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
await p.$eval('#pick button[data-v="3"]', (e) => e.click()); await p.$eval('#go', (e) => e.click()); await p.evaluate(() => __doggy.run(8));
const out = await p.evaluate(() => {
  const D = __doggy, G = D.game, d = G.dog, r = [], n0 = G.score, DAY = 300;
  const away = () => { d.x = 0; d.z = 20; d.v = 0; };
  const put = (x, z) => { d.x = x; d.z = z; d.v = 0; };
  const byHouse = {}; for (const k of G.hdogs) (byHouse[k.house] ??= []).push(k);
  r.push(['counts 1-3', Object.values(byHouse).every((a) => a.length >= 1 && a.length <= 3)]);
  const kinds = [G.hdogs.filter((k) => k.hostile < 40).length, G.hdogs.filter((k) => k.hostile >= 40 && k.hostile < 70).length, G.hdogs.filter((k) => k.hostile >= 70).length];
  r.push(['friendly, guard and fierce dogs all exist', kinds.every((n) => n > 0), kinds]);

  // wandering: leave the player far away and watch the yards
  G.foeCd = 0; put(-95, -60); const out = new Set(), far = {};
  for (let t = 0; t < 240; t += 0.5) { put(-95, -60); D.run(0.5); for (const k of G.hdogs) { const q = k.dog, c = k.rect; if (q.x < c.x0 - 1 || q.x > c.x1 + 1 || q.z < c.z0 - 1 || q.z > c.z1 + 1) { out.add(k); far[k.key] = Math.max(far[k.key] || 0, Math.hypot(q.x - k.home.x, q.z - k.home.z)); } } }
  r.push(['dogs wander out onto the map', out.size > G.hdogs.length / 3 && Math.max(...Object.values(far)) > 12, [out.size, G.hdogs.length, Math.max(0, ...Object.values(far))]]);
  // and they find their way back
  const back = new Set(); for (let t = 0; t < 240; t += 0.5) { put(-95, -60); D.run(0.5); for (const k of out) { const q = k.dog, c = k.rect; if (q.x > c.x0 && q.x < c.x1 && q.z > c.z0 && q.z < c.z1) back.add(k); } }
  r.push(['every wanderer gets home again', back.size === out.size, [back.size, out.size, [...out].filter((k) => !back.has(k)).map((k) => [k.key, k.st, Math.round(k.dog.x), Math.round(k.dog.z), k.trail.length])]]);

  const reset = (k) => { Object.assign(k.dog, { x: k.home.x, z: k.home.z }); Object.assign(k, { st: 'yard', cd: 0, scared: 0, to: null, t: 30, legs: [], trail: [] }); };
  const calm = () => { for (const k of G.hdogs) reset(k); G.foeCd = 0; G.act = null; G.hp = 100; };
  const meet = (k, sec) => { calm(); k.dog.yaw = 0; put(k.home.x, k.home.z + 3); let t = 0; while (!G.foe && t < sec) { D.run(0.1); t += 0.1; } return t; };
  const drop = () => { if (G.foe) { away(); put(-95, -60); D.run(1); } };

  const nice = G.hdogs.find((k) => k.hostile < 40 && byHouse[k.house].every((o) => o.hostile < 40)) ?? G.hdogs.find((k) => k.hostile < 40);
  meet(nice, 4); r.push(['a friendly dog never attacks', !G.foe || G.foe.q !== nice.dog, nice.hostile]); drop();

  const guard = G.hdogs.find((k) => k.hostile >= 40 && k.hostile < 70);
  meet(guard, 6); r.push(['a guard dog charges in its yard', !!G.foe && G.hdogs.some((k) => k.dog === G.foe.q)]); drop();

  const fierce = G.hdogs.find((k) => k.hostile >= 70);
  calm(); for (const k of G.hdogs) if (k !== fierce) k.cd = 99; Object.assign(fierce.dog, { x: 10, z: 4, yaw: -Math.PI / 2 }); Object.assign(fierce, { st: 'home', trail: [] }); put(3, 4);
  D.run(2); r.push(['fierce dogs leave a new player alone on the road', G.mid === 'an' && !G.foe, G.mid]);
  G.mi = G.missions.findIndex((m) => m.id === 'tudo'); G.foeCd = 0; Object.assign(fierce.dog, { x: 10, z: 4, yaw: -Math.PI / 2 }); Object.assign(fierce, { st: 'home', cd: 0, trail: [] }); put(3, 4);
  let t = 0; while (!G.foe && t < 5) { D.run(0.1); t += 0.1; } r.push(['a fierce dog attacks out on the road when it sees you', G.foe?.q === fierce.dog, [fierce.st, fierce.dog.x, fierce.dog.z]]);

  const q = fierce.dog; for (let i = 0; i < 40 && G.foe; i++) { q.x = d.x + 1; q.z = d.z; G.foe.st = 'daze'; G.foe.t = 3; D.input.press.bite = true; D.run(0.6); d.x = q.x - 1; }
  r.push(['beaten: points and house counter', G.n.house >= 1 && G.score > n0, { house: G.n.house, gain: G.score - n0 }]);
  r.push(['afraid for 2 to 3 game days', fierce.scared > DAY * 2 - 5 && fierce.scared <= DAY * 3, fierce.scared]);
  r.push(['it runs for home', fierce.st === 'home', fierce.st]);
  G.save(); const s = JSON.parse(localStorage.getItem(G.key)); r.push(['the fear is saved', s.fear[fierce.key] > DAY, s.fear]);
  reset(fierce); fierce.scared = 100; G.foeCd = 0; put(fierce.home.x, fierce.home.z + 2.5); const e0 = Math.hypot(q.x - d.x, q.z - d.z); D.run(1.5);
  r.push(['a scared dog backs off and never attacks', !G.foe && (Math.hypot(q.x - d.x, q.z - d.z) > e0 + 0.5 || q.pose.mode === 'sit'), [e0, Math.hypot(q.x - d.x, q.z - d.z), q.pose.mode]]);
  put(q.x + 1, q.z); D.run(0.1); r.push(['and cannot be picked on', G.context().label !== 'Cắn' || G.hdogs.some((k) => k !== fierce && Math.hypot(k.dog.x - d.x, k.dog.z - d.z) < 2.2), G.context().label]);
  put(-95, -60); fierce.scared = 1; D.run(2); r.push(['the fear wears off', fierce.scared <= 0, fierce.scared]);
  return r;
});
for (const o of out) console.log(o[1] ? 'ok  ' : 'FAIL', o[0], o[1] ? '' : JSON.stringify(o[2]));
await browser.close();
