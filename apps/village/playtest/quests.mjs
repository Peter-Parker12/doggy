// Two quest systems: the extra story steps really complete, each map has 50+ side quests, and the counts are saved.
//   pnpm --filter @dog/village build && CHROME=... node playtest/quests.mjs [map ...]
import { chromium } from 'playwright-core';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), page0 = pathToFileURL(join(here, '../dist/index.html')).href;
const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let failed = 0; const check = (n, ok, got) => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${ok ? '' : '  got: ' + JSON.stringify(got)}`); };
const maps = process.argv.slice(2).length ? process.argv.slice(2) : ['xomque', 'saigon', 'langchai', 'phuquoc', 'taynguyen', 'dongvan'];
for (const map of maps) {
  const p = await (await browser.newContext({ viewport: { width: 844, height: 390 } })).newPage(); p.on('pageerror', (e) => console.log('ERR', String(e)));
  await p.addInitScript(() => { for (const m of ['xomque', 'saigon', 'langchai', 'phuquoc', 'taynguyen', 'dongvan']) localStorage.setItem(`doggy.intro.${m}`, '1'); });
  await p.goto(page0 + '?map=' + map); await p.waitForFunction(() => window.__doggy && !document.querySelector('#go').disabled, null, { timeout: 200000 });
  await p.evaluate(() => { const D = __doggy; D.manual(); D.game.noNap = true; }); await p.evaluate(() => document.querySelector('#go').click()); await p.evaluate(() => __doggy.run(1));
  let r = await p.evaluate(() => { const G = __doggy.game, names = new Set([...G.men.map((m) => m.d.name), ...G.dogs.map((d) => d.name)]); const ids = [...G.quests, ...G.storyQ].map((e) => e.id); return { side: G.quests.length, story: G.missions.length - 1, dup: ids.length - new Set(ids).size, bad: [...G.quests, ...G.storyQ].filter((e) => e.who && e.type !== 'photo' && !names.has(e.who)).map((e) => e.id) }; });
  check(`${map}: 50+ side quests, 10+ story steps, no duplicate ids, everyone they name exists`, r.side >= 50 && r.story >= 10 && r.dup === 0 && r.bad.length === 0, r);
  const extras = await p.evaluate(() => __doggy.game.storyQ.map((e) => ({ id: e.id, type: e.type, who: e.who, at: e.at, n: e.n })));
  for (const e of extras) {
    r = await p.evaluate(async (e) => { const D = __doggy, G = D.game; G.mi = G.missions.findIndex((m) => m.id === e.id); G.jobDone = 0; let label = '';
      if (e.type === 'visit') { Object.assign(G.dog, { x: e.at[0], z: e.at[1], y: 0, v: 0 }); D.run(1); return { p: G.sq.p[e.id] ?? 0, label }; }
      const m = G.men.find((q) => q.d.name === e.who); if (!m) return { missing: true };
      for (let i = 0; i < 6 && (G.sq.p[e.id] ?? 0) < e.n; i++) { m.greeted = m.begged = -99; Object.assign(G.dog, { x: m.x + 0.7, z: m.z + 1.2, y: 0, v: 0 }); G.act = null; D.run(0.3); label = G.context()?.label ?? ''; D.input.press.act = true; D.run(0.05); D.run(2.5); }
      return { p: G.sq.p[e.id] ?? 0, label }; }, e);
    check(`${map}: story step "${e.id}" (${e.type}) completes`, !r.missing && r.p >= e.n, r);
  }
  r = await p.evaluate(() => { const G = __doggy.game; const e = G.quests.find((q) => q.type === 'bark' && !q.at && q.n === 10); for (let i = 0; i < 10; i++) G.event('bark', 0, 0); G.save(); const s = JSON.parse(localStorage.getItem(G.key ?? 'x')); return { done: G.sq.d.has(e.id), saved: !!s && s.sq.d.includes(e.id), rows: G.questRows('done').length, open: G.questRows('open').length }; });
  check(`${map}: finishing a side quest pays out and is saved`, r.done && r.saved && r.rows >= 1 && r.open > 20, r);
  await p.context().close();
}
await browser.close(); process.exit(failed ? 1 : 0);
