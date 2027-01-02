// Three players in one map through the real server, each in its own browser window.
//   pnpm --filter @dog/village build && pnpm --filter @dog/village playtest:together
import { chromium } from 'playwright-core';
import { Client } from 'colyseus.js';
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, copyFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), shots = join(here, 'shots'), site = mkdtempSync(join(tmpdir(), 'doggy-')), PORT = '2599', server = join(here, '../../server');
mkdirSync(shots, { recursive: true }); copyFileSync(join(here, '../dist/index.html'), join(site, 'index.html'));
const srv = spawn(process.execPath, ['--import', 'tsx', 'src/index.ts'], { cwd: server, env: { ...process.env, PORT, CLIENT_DIST: site }, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise((ok, no) => { srv.stdout.on('data', (b) => String(b).includes('listening') && ok()); srv.on('exit', () => no(new Error('server stopped'))); });
const browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' }), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let failed = 0; const check = (name, ok, got = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : '  got: ' + JSON.stringify(got)}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function player(name, map = 'xomque', w = 390, h = 844) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true }), p = await ctx.newPage(); p.setDefaultTimeout(90000); p.on('pageerror', (e) => check('no script errors', false, String(e)));
  await p.addInitScript((m) => { for (const i of ['xomque', 'saigon', 'langchai', 'phuquoc', 'taynguyen', 'dongvan', 'quanmot']) localStorage.setItem('doggy.intro.' + i, '1'); localStorage.setItem('doggy.map', m); delete Element.prototype.requestFullscreen; }, map);
  await p.goto(`http://localhost:${PORT}/`); await p.waitForFunction(() => window.__doggy && !document.querySelector('#go').disabled);
  await p.fill('#name', name); if (name === 'Mít') await p.screenshot({ path: join(shots, 'together-title.png') });
  await p.click('#go'); await p.evaluate(() => { __doggy.manual(); __doggy.game.noNap = true; document.querySelector('#stay').click(); }); return p;
}
/** Lets real time pass for the network while every game's clock is stepped by hand. */
const run = async (ps, sec) => { for (let t = 0; t < sec; t += 0.2) { await Promise.all(ps.map((p) => p.evaluate(() => __doggy.run(0.2)))); await sleep(60); } };
const pals = (p) => p.evaluate(() => [...__doggy.game.gang.all.values()].map((q) => ({ name: q.name, x: q.x, z: q.z, mode: q.pose.mode, flags: [...q.flags] })));
const at = (p, x, z, yaw = 0) => p.evaluate(([x, z, yaw]) => { const g = __doggy.game; g.dog.x = x; g.dog.z = z; g.dog.yaw = g.camYaw = g.mdir = yaw; }, [x, z, yaw]);
const tap = (p, k) => p.evaluate((k) => { __doggy.input.press[k] = true; __doggy.run(1 / 30); }, k);
const draw = (p) => p.evaluate(() => __doggy.draw());

try {
  const a = await player('Mít'), b = await player('Bưởi'), c = await player('<b>Ổi</b>'), far = await player('Xa', 'saigon'), all = [a, b, c, far];
  await sleep(500); await run(all, 2);
  check('everybody sees the others, by name', JSON.stringify((await pals(a)).map((q) => q.name).sort()) === JSON.stringify(['Bưởi', 'bỔib']), await pals(a));
  check('another map is another room', (await pals(far)).length === 0, await pals(far));
  // on the open road outside bà Nụ's
  await at(a, -1, 10); await at(b, 0.3, 12, Math.PI); await at(c, -2.4, 12.4, 2.6); await run(all, 1.5);
  const seen = (await pals(a)).find((q) => q.name === 'Bưởi'), real = await b.evaluate(() => ({ x: __doggy.game.dog.x, z: __doggy.game.dog.z }));
  check('a dog stands where its player put it', Math.hypot(seen.x - real.x, seen.z - real.z) < 0.4, [seen, real]);
  const cost = await draw(a); check('three dogs: under 150k triangles and 100 draw calls', cost.tris < 150000 && cost.calls < 100, cost); await a.screenshot({ path: join(shots, 'together-meet.png') });
  await a.evaluate(() => __doggy.fakeStick(0, 1)); await run(all, 0.6); await b.screenshot({ path: join(shots, 'together-b.png') }); await a.evaluate(() => __doggy.fakeStick(0, 0));

  await at(a, 0.3, 10.9); await at(b, 0.3, 12.3, Math.PI); await at(c, -6, 4); await run(all, 0.8);
  const label = await a.evaluate(() => __doggy.game.context().label); check('near another player the gold button bites', label === 'Cắn', label);
  await tap(a, 'bite'); let hit = false; for (let i = 0; i < 8 && !hit; i++) { await run(all, 0.2); hit = (await b.evaluate(() => __doggy.game.act?.type)) === 'hit'; } check('the bitten one feels it', hit);
  check('no boss fight starts over it', await a.evaluate(() => !__doggy.game.foe));
  await run(all, 2.5); await at(a, 0.3, 10.9); await at(b, 0.3, 12.3, Math.PI); await run(all, 0.6); const pts = await b.evaluate(() => __doggy.game.score);
  await tap(a, 'lick'); await run(all, 1.8); check('a lick makes both happy', (await b.evaluate(() => __doggy.game.score)) > pts);

  // flags: b takes a post that a already owns
  const post = await a.evaluate(() => { const g = __doggy.game; g.vangT = 99; return g.missions.find((m) => m.id === 'dat').at(); });
  const mark = async (p) => { await at(p, post.x + post.r + 0.3, post.z); await p.evaluate(() => { __doggy.game.bladder = 90; }); await run(all, 0.2); await tap(p, 'pee'); await run(all, 1.6); };
  const mine = (p) => p.evaluate(() => __doggy.game.myState().f.length);
  await at(b, 0, 20); await mark(a); check('a owns the post, and b sees that', (await mine(a)) === 1 && (await pals(b)).find((q) => q.name === 'Mít').flags.length === 1, [await mine(a), await pals(b)]);
  await at(a, post.x + 2.6, post.z + 2.6, -2.4); await run(all, 1.5); await mark(b); check('b takes it over', (await mine(a)) === 0 && (await mine(b)) === 1, [await mine(a), await mine(b)]); await draw(b); await b.screenshot({ path: join(shots, 'together-flag.png') });

  await b.evaluate(() => { document.querySelector('#pause').click(); }); const list = await b.evaluate(() => document.querySelector('#sheet ul').textContent); check('the pause sheet lists the players', list.includes('Mít'), list);
  await b.evaluate(() => __doggy.draw()); await b.screenshot({ path: join(shots, 'together-pause.png') });
  await c.close(); await sleep(2000); await run([a, b], 0.5); check('who leaves is gone', (await pals(a)).length === 1 && (await a.evaluate(() => __doggy.game.dogs.filter((q) => q.id).length)) === 1, await pals(a));
  // the wide map takes sixteen: one real player and fifteen puppets around it, plus one too many
  const bots = [], w = await player('Đông', 'quanmot', 844, 390); await sleep(400);
  for (let i = 0; i < 16; i++) { const r = await new Client(`ws://localhost:${PORT}`).joinOrCreate('village', { map: 'quanmot' }); r.onMessage('*', () => {}); bots.push(r); }
  const say = () => bots.forEach((r, i) => r.send('s', { m: 'quanmot', n: `Bot ${i}`, t: Date.now() % 1e6, x: i < 13 ? Math.sin(i * 0.48) * (3 + (i % 3)) : 48, z: i < 13 ? 4 + Math.cos(i * 0.48) * (3 + (i % 3)) : -120, y: 0, r: i, v: 0, j: 0, k: ['idle', 'sit'][i % 2], h: 0, p: i, f: [], e: [] }));
  await at(w, 0, -4); for (let i = 0; i < 8; i++) { say(); await run([w], 0.2); await sleep(60); }
  check('sixteen in one room, the next one opens another', new Set(bots.map((r) => r.roomId)).size === 2 && (await pals(w)).length === 15, [bots.map((r) => r.roomId), (await pals(w)).length]);
  const crowd = await draw(w); check(`a crowd on the wide map: under 150k triangles and 100 draw calls (${crowd.tris}, ${crowd.calls})`, crowd.tris < 150000 && crowd.calls < 100, crowd); await w.screenshot({ path: join(shots, 'together-crowd.png') });
  await w.evaluate(() => { document.querySelector('#map').click(); __doggy.draw(); __doggy.draw(); }); await w.screenshot({ path: join(shots, 'together-crowdmap.png') }); await Promise.all(bots.map((r) => r.leave())); await w.close();
  // no answer for a while: he naps instead of standing frozen
  await run([a], 5); check('a silent player falls asleep', (await pals(a))[0].mode === 'sleep', await pals(a));
  srv.kill(); await sleep(400); await run([a], 0.5); check('server gone: the game goes on alone', (await pals(a)).length === 0 && (await a.evaluate(() => { const t = __doggy.game.time; __doggy.run(1); return __doggy.game.time > t; })));

  // the published page has no server: claude.ai connects whoever has it open. Stand-in: a room between two tabs.
  const ctx = await browser.newContext({ viewport: { width: 740, height: 360 }, isMobile: true, hasTouch: true });
  await ctx.addInitScript(() => { delete Element.prototype.requestFullscreen; const id = Math.random().toString(36).slice(2), all = new Map([[id, { peer: id, sameTab: true, kind: 'viewer', presence: {} }]]), ch = new BroadcastChannel('room'); ch.onmessage = (e) => all.set(e.data[0], { peer: e.data[0], sameTab: false, kind: 'viewer', presence: e.data[1] }); window.claude = { use: async () => ({ peers: () => [...all.values()], presence: async (s) => ch.postMessage([id, s]) }) }; });
  const two = []; for (const name of ['Một', 'Hai']) { const p = await ctx.newPage(); p.setDefaultTimeout(90000); await p.goto(pathToFileURL(join(here, '../dist/index.html')).href); await p.waitForFunction(() => window.__doggy && !document.querySelector('#go').disabled); const top = await p.evaluate(() => document.querySelector('#go').getBoundingClientRect().top); check('sideways title: the red button is on the screen', top >= 0, top); await p.fill('#name', name); await p.screenshot({ path: join(shots, 'together-wide.png') }); await p.click('#go'); await p.evaluate(() => __doggy.manual()); two.push(p); }
  await run(two, 1.5); check('the published page connects too', (await pals(two[0]))[0]?.name === 'Hai' && (await pals(two[1]))[0]?.name === 'Một', await pals(two[0]));
} catch (e) { failed++; console.error(e); }
srv.removeAllListeners('exit'); srv.kill(); await browser.close();
console.log(failed ? `\n${failed} check(s) failed` : `\nAll good. Pictures: ${shots}`); process.exit(failed ? 1 : 0);
