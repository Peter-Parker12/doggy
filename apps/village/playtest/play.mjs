// Plays the built game by itself and checks the things that are easy to break.
//   pnpm --filter @dog/village build && pnpm --filter @dog/village playtest
// ONLY=saigon, phase2, wide, endings, langchai, phuquoc, taynguyen, dongvan or quanmot runs one part.
// Uses the Chrome installed on this computer (set CHROME=/path/to/chrome to use another one).
// Pictures land in apps/village/playtest/shots: look at them, most bugs here are visual.
import { chromium } from 'playwright-core';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), shots = join(here, 'shots'), page0 = pathToFileURL(join(here, '../dist/index.html')).href;
mkdirSync(shots, { recursive: true });
const browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' }), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let failed = 0;
const check = (name, ok, got = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : '  got: ' + JSON.stringify(got)}`); };

/** Opens the game with a save, stops the real clock and adds helpers. The clock then only moves through D.run(seconds). */
async function open({ w = 390, h = 844, touch = true, view = 3, save, wide = 'refuse', upright = true, map } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: touch, hasTouch: touch });
  const p = await ctx.newPage(); p.on('pageerror', (e) => check('no script errors', false, String(e)));
  if (map || save) await p.addInitScript(([m, s]) => { if (m) localStorage.setItem('doggy.map', m); if (s) localStorage.setItem(m ? `doggy.${m}.v1` : 'doggy.xomque.v1', JSON.stringify(s)); }, [map, save]);
  // The first-visit intro cards stop the clock: these runs have already seen them.
  await p.addInitScript(() => { for (const m of ['xomque', 'saigon', 'langchai', 'phuquoc', 'taynguyen', 'dongvan', 'quanmot']) localStorage.setItem('doggy.intro.' + m, '1'); });
  // Fullscreen and the sideways lock, as a phone would answer: 'refuse', 'missing' (iPhone) or 'allow'. D.asked lists what the game asked for.
  await p.addInitScript((wide) => {
    const E = Element.prototype, O = ScreenOrientation.prototype, asked = (window.asked = []); let full = null;
    if (wide === 'missing') { delete E.requestFullscreen; delete E.webkitRequestFullscreen; delete E.webkitRequestFullScreen; delete O.lock; return; }
    const answer = (what, then) => { asked.push(what); return wide === 'allow' ? Promise.resolve().then(then) : Promise.reject(new TypeError('no')); };
    window.setFull = (e) => { full = e; document.dispatchEvent(new Event('fullscreenchange')); };
    Object.defineProperty(document, 'fullscreenElement', { get: () => full });
    E.requestFullscreen = function () { return answer(navigator.userActivation.isActive ? 'full' : 'full without a tap', () => window.setFull(this)); };
    O.lock = (o) => answer(o + (full ? '' : ' too early'));
  }, wide);
  await p.goto(page0); await p.waitForFunction(() => window.__doggy && !document.querySelector('#go').disabled);
  await p.evaluate(() => {
    const D = window.__doggy, G = D.game, d = G.dog; D.manual(); G.noNap = true;
    // The old single yellow button is now two: 'act' means whichever of them would do something right now (bite first), as it did then.
    D.biting = () => { G.noBite = false; return G.context().icon === 'bite'; };
    D.actLabel = { get textContent() { G.noBite = false; return G.context().label; } };
    // The Phi button is gone (keys: hold Shift, touch: stick to the edge); 'dash' still means "start galloping" here.
    D.press = (k) => { if (k === 'dash') { G.dash = true; return; } else D.input.press[k === 'act' && D.biting() ? 'bite' : k] = true; D.run(1 / 30); };
    D.go = (x, z, max = 25, r = 0.5) => { for (let t = 0; t < max && Math.hypot(x - d.x, z - d.z) > r; t += 1 / 30) { G.camYaw = Math.atan2(x - d.x, z - d.z); D.fakeStick(0, 0.9); D.run(1 / 30); } D.fakeStick(0, 0); D.run(0.15); };
    D.path = (a) => a.forEach((q) => D.go(...q));
    D.tp = (x, z, y = 0) => { d.x = x; d.z = z; d.y = y; d.v = 0; G.power = 100; G.winded = false; D.run(0.1); };
    D.dir = (yaw, sec, jump, stop) => { let j = false; for (let t = 0; t < sec; t += 1 / 30) { G.camYaw = yaw; D.fakeStick(0, G.dash ? 1 : 0.9); if (!j && jump?.()) { j = true; D.input.press.jump = true; } D.run(1 / 30); if (stop?.()) break; } D.fakeStick(0, 0); };
    /** How deep two dogs are inside each other, in metres (0 = apart). `tongue` is a's tongue alone: about 0 = touching, negative = short of the fur. */
    D.mix = (a, b) => {
      const V = G.dog.pos().constructor, v = new V(), w = new V(), out = { body: 0, tongue: -9 };
      for (const o of [a, b]) o.rig.group.updateMatrixWorld(true);
      for (const [p, q] of [[a, b], [b, a]]) {
        const m = p.rig.mesh, B = q.rig.bones, si = m.geometry.attributes.skinIndex, tg = m.skeleton.bones.indexOf(p.rig.bones.tongue), t = q === G.lu ? 1.25 : q === G.vang ? 1.12 : 1; // trunk widths as in rig.ts
        const solid = [[B.body, 0, 0.01, -0.05, 0.175 * t, 0.18 * t, 0.33], [B.body, 0, 0.03, 0.15, 0.185 * t, 0.205 * t, 0.2], [B.head, 0, 0.05, 0.02, 0.165, 0.15, 0.16], [B.head, 0, -0.005, 0.16, 0.085, 0.066, 0.12]].map(([bone, ...n]) => [bone.matrixWorld.clone().invert(), ...n]);
        for (let i = 0; i < si.count; i++) { m.getVertexPosition(i, w).applyMatrix4(m.matrixWorld); for (const [inv, x, y, z, rx, ry, rz] of solid) {
          v.copy(w).applyMatrix4(inv); const deep = (1 - Math.hypot((v.x - x) / rx, (v.y - y) / ry, (v.z - z) / rz)) * Math.min(rx, ry, rz);
          if (si.getX(i) !== tg) out.body = Math.max(out.body, deep); else if (p === a) out.tongue = Math.max(out.tongue, deep); }
        }
      }
      return out;
    };
  });
  await p.click(`#pick button[data-v="${view}"]`); await p.click('#go');
  if (touch && w < h && upright) { await p.waitForTimeout(600); await p.evaluate(() => window.__doggy.run(0.01)); await p.click('#stay'); } // the hint to turn the phone
  await p.evaluate(() => window.__doggy.run(0.5));
  return p;
}
async function shot(p, name) {
  await p.evaluate(() => { document.querySelector('#banner').classList.remove('on'); window.__doggy.draw(); document.querySelector('#banner').style.transition = 'none'; const c = document.querySelector('#c'); let i = document.querySelector('#shotimg'); if (!i) { i = new Image(); i.id = 'shotimg'; i.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none'; c.after(i); } i.src = c.toDataURL('image/jpeg', 0.9); return i.decode(); });
  await p.screenshot({ path: join(shots, name + '.jpg'), type: 'jpeg', quality: 85 });
}
/** Buttons that are too small, off the screen, or on top of Mực. */
const badButtons = (p) => p.evaluate(() => {
  const D = __doggy, G = D.game, m = G.dog.rig.mesh, v = G.dog.pos(), pts = [], bad = []; D.draw(); G.dog.rig.group.updateMatrixWorld(true);
  for (let i = 0; i < m.geometry.attributes.position.count; i++) { m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld).project(G.camera); pts.push([((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight]); }
  for (const b of document.querySelectorAll('#pad button')) { const r = b.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2; if (r.width < 44 || r.left < 0 || r.right > innerWidth || r.bottom > innerHeight || pts.some(([a, c]) => Math.hypot(a - x, c - y) < r.width / 2)) bad.push([b.id, Math.round(r.width)]); }
  return bad;
});
/** Starts the ending from eight sides of the other dog and returns, for the worst one, how much of the picture each of the two fills (counted as pixels that change when he is hidden). */
const endingSeen = (p, partner) => p.evaluate((partner) => {
  const D = __doggy, G = D.game, v = G[partner], c = document.querySelector('#c'), k = document.createElement('canvas'), x = k.getContext('2d', { willReadFrequently: true }); k.width = 210; k.height = 97; const grab = () => { D.draw(); x.drawImage(c, 0, 0, 210, 97); return x.getImageData(0, 0, 210, 97).data; }; let worst = [1]; const at = [v.x, v.z, v.y];
  for (let i = 0; i < 8; i++) { G.cut = null; D.tp(at[0] + Math.sin((i * Math.PI) / 4) * 2.1, at[1] + Math.cos((i * Math.PI) / 4) * 2.1, at[2] + 0.3); D.run(0.4); v.x = at[0]; v.z = at[1]; G.beginCut(); D.run(2); const all = grab();
    for (const o of [G.dog, v]) { o.rig.group.visible = false; const b = grab(); o.rig.group.visible = true; let n = 0; for (let j = 0; j < b.length; j += 4) if (Math.abs(b[j] - all[j]) + Math.abs(b[j + 1] - all[j + 1]) + Math.abs(b[j + 2] - all[j + 2]) > 24) n++; if (n / (210 * 97) < worst[0]) worst = [n / (210 * 97), i, o.name]; } }
  return worst; }, partner);
for (const [map, id, partner] of [['xomque', 'hen', 'ven'], ['saigon', 'vet', 'goose'], ['langchai', 'hoi', 'goose'], ['phuquoc', 'hoi', 'goose'], ['taynguyen', 'hoi', 'goose'], ['dongvan', 'cuu', 'venDog']]) if (!process.env.ONLY || process.env.ONLY === map || process.env.ONLY === 'endings') {
  const p = await open({ map, w: 844, h: 390, save: { score: 2000, oai: 32, belly: 60, bladder: 90, ammo: 2, n: { eat: 2, goose: 1 }, id, did: map === 'dongvan' ? ['dau', 'trum'] : [] } }); await p.evaluate(() => __doggy.run(1)); const r = await endingSeen(p, partner); check(`${map}: both dogs can be seen in the last talk, from every side`, r[0] > 0.005, r); await p.context().close();
}
/** Fights like a careful beginner: runs aside when the other one is about to charge, bites when it is dazed. */
const fight = () => { const D = __doggy, G = D.game, d = G.dog; D.duel = (each) => { let lost = 0, was = null, t = 0; for (; t < 150; t += 1 / 30) {
  each?.(); const f = G.foe; if (!f) { if (was && was.gan <= 0) lost++; if (was && was.hp <= 0) break; was = null; D.fakeStick(0, 0); D.run(1 / 30); return { t, lost, over: true }; } was = f;
  const q = f.q, to = Math.atan2(q.x - d.x, q.z - d.z), e = Math.hypot(q.x - d.x, q.z - d.z);
  if (f.st === 'wind' || f.st === 'rush') { G.camYaw = q.yaw + Math.PI / 2; D.fakeStick(0, 0.9); } else if (f.st === 'daze' || f.st === 'reel') { G.camYaw = to; if (e > 1.6) D.fakeStick(0, 0.9); else { D.fakeStick(0, 0); if (!G.act) D.input.press.bite = true; } } else { G.camYaw = to; D.fakeStick(0, 0); }
  D.run(1 / 30); } return { t, lost }; }; };
const base = { score: 2000, oai: 32, belly: 60, bladder: 80, ammo: 2, n: { eat: 2 } };

await (await import('./maps.mjs')).default({ open, shot, check, badButtons, fight }); // maps 3 to 7
if (['endings', 'langchai', 'phuquoc', 'taynguyen', 'dongvan', 'quanmot'].includes(process.env.ONLY)) { await browser.close(); process.exit(failed ? 1 : 0); }
if (!process.env.ONLY || process.env.ONLY === 'saigon') { // Map 2: Hẻm Sài Gòn
  const base2 = { score: 2000, oai: 32, belly: 60, bladder: 90, ammo: 2, n: { eat: 2 } }, order = ['den', 'gam', 'quan', 'qua', 'checkin', 'cuoi', 'bat', 'cot', 'ki', 'trum', 'vet'], at2 = (id, more) => ({ ...base2, id, did: order.slice(0, order.indexOf(id) < 0 ? 11 : order.indexOf(id)), ...more });
  { // The title screen: pick the other map, and come back
    const ctx = await browser.newContext({ viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true }), p = await ctx.newPage(); p.on('pageerror', (e) => check('no script errors (Sài Gòn title)', false, String(e)));
    const ready = () => p.waitForFunction(() => window.__doggy && !document.querySelector('#go').disabled); await p.goto(page0); await ready(); await p.click('#where [data-m=saigon]'); await p.waitForFunction(() => document.title.includes('Sài Gòn')); await ready(); await p.waitForTimeout(400); await p.screenshot({ path: join(shots, '20-title.jpg'), type: 'jpeg' });
    const fits = await p.evaluate(() => [...document.querySelectorAll('#title button, #title a, #title p')].every((b) => { const r = b.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight; })); check('title with two maps fits 360 px', fits);
    await p.click('#where [data-m=xomque]'); await p.waitForFunction(() => !document.title.includes('Sài Gòn')); check('back to map 1', true); await ctx.close();
  }
  let p = await open({ map: 'saigon' }); await shot(p, '21-start');
  const look = (n, x, z, yaw, y = 0) => p.evaluate(([x, z, yaw]) => { const D = __doggy, G = D.game; D.press('bark'); D.tp(x, z); G.dog.yaw = G.camYaw = G.vyaw = G.mdir = yaw; D.run(0.6); D.clearFloats(); }, [x, z, yaw]).then(() => shot(p, n));
  const H = Math.PI / 2;
  await look('22-alley', 0, 14, Math.PI); await look('22-street', -10, 28.8, 0.6); await look('22-com', -12, 7.6, Math.PI); await look('22-market', 12, -16.6, Math.PI); await look('22-hem47', 24, 20, Math.PI); await look('22-cross', -4, 8, -H); await look('22-flats', -38, 48, -1.3); await look('22-square', 0, 29, 0); await look('22-market-gate', 3, 52, 0.1); await look('22-church', -27, 47, -0.15); await look('22-post', 28, 46, 0.15); await look('22-coffee', -21, 53, Math.PI); await look('22-under', -5.2, -1.9, H); await look('22-under-truck', 17.8, -29, 0);
  await p.click('#map'); await shot(p, '23-map'); await p.click('#map');
  if (process.env.LOOK) { await browser.close(); process.exit(0); }
  let r = await p.evaluate(() => { const D = __doggy, G = D.game; G.x.cross = G.x.dish = 0; D.tp(0, 28); D.go(0.6, 23.4, 9); D.run(0.2); const label = __doggy.actLabel.textContent; D.press('act'); D.run(1); return label; }); await shot(p, '24-migoi'); check('Mì Gói can be greeted', r === 'Chào', r);
  r = await p.evaluate(() => { const D = __doggy, G = D.game; D.run(11); const out = { mid: G.mid }; G.tried.clear(); D.tp(1.35, 21.4); D.go(1.35, 13.6, 9); out.trike = G.tried.size; D.tp(-9.4, -1.9); D.go(-1, -1.9, 9); out.car = G.tried.size; out.x = G.dog.x; D.tp(17.8, -24.6); D.go(17.8, -33.1, 9, 0.8); out.truck = G.tried.size; D.run(3); return { ...out, now: G.mid }; });
  check('crawls through a trike, a car and a truck', r.mid === 'gam' && r.trike === 1 && r.car === 2 && r.truck === 3 && r.x > -1.7 && r.now === 'quan', r);
  r = await p.evaluate(() => { const D = __doggy, G = D.game, [sau, tam, hai] = G.men, out = []; const beg = () => { D.press('act'); D.run(2.5); out.push(G.x.dish); };
    D.tp(-12.4, 5); D.run(0.2); beg(); D.tp(10.2, -16.6); beg(); D.press('lick'); D.run(2.5); beg(); D.tp(3.4, 28.4); D.press('bark'); D.run(0.55); D.press('bark'); D.run(0.55); D.press('bark'); D.run(0.5); out.push(G.x.dish); D.run(4); return { out, mid: G.mid }; });
  check('three stalls, three tempers', r.out.join() === '1,1,3,7' && r.mid === 'qua', r); await p.context().close();

  p = await open({ map: 'saigon', w: 844, h: 390, save: at2('qua') });
  r = await p.evaluate(() => { const D = __doggy, G = D.game, out = { close: 9, hits: 0 }, h = G.hurt.bind(G); G.hurt = (...a) => { out.hits++; h(...a); }; const sc = G.score;
    for (let i = 0; i < 24; i++) { const x = [-14, 0, 10, -30][i % 4]; D.tp(x, i % 2 ? 42.2 : 29.6); D.run((i * 0.37) % 2); const to = i % 2 ? 29.6 : 42.2; for (let t = 0; t < 12 && Math.abs(G.dog.z - to) > 0.5; t += 1 / 30) { G.camYaw = i % 2 ? Math.PI : 0; D.fakeStick(0, i % 3 ? 0.9 : 0.55); D.run(1 / 30); for (const b of G.bikes) out.close = Math.min(out.close, Math.hypot(b.x - G.dog.x, b.z - G.dog.z)); } D.fakeStick(0, 0); }
    return { ...out, cross: G.x.cross, did: G.did.has('qua'), pts: G.score >= sc }; }); check('24 steady crossings, nobody touches him', r.hits === 0 && r.close > 0.6 && r.cross >= 20 && r.did, r);
  r = await p.evaluate(() => { const D = __doggy, G = D.game; let hits = 0; const h = G.hurt.bind(G); G.hurt = (...a) => { hits++; h(...a); }; const c = G.x.cross; for (let i = 0; i < 16; i++) { D.tp(-14 + i, i % 2 ? 42.2 : 29.6); D.run(0.3 * i); D.press('dash'); D.dir(i % 2 ? Math.PI : 0, 2); } return { hits, n: G.x.cross - c }; }); check('galloping across gets him bumped now and then', r.hits > 0 && r.hits < 14, r);
  await p.evaluate(() => { const D = __doggy; D.tp(-2, 34.4); D.game.camYaw = 0.5; D.run(1.6); }); await shot(p, '25-crossing'); await p.context().close();

  // The square: four postcards, then the pigeons
  for (const [view, w, h] of [[3, 844, 390], [1, 390, 844]]) {
    p = await open({ map: 'saigon', w, h, view, save: at2('checkin') });
    for (const [i, x, z] of [[0, 0, 46.4], [1, -29, 46.2], [2, 18.4, 48.4], [3, 0, 53]]) { r = await p.evaluate(([x, z]) => { const D = __doggy; D.tp(x + 0.5, z); D.run(0.2); const l = __doggy.actLabel.textContent; D.press('act'); D.run(1.2); return l; }, [x, z]); await p.waitForTimeout(600); check(`a yellow ring offers a picture (${i}, view ${view})`, r === 'Chụp', r); await shot(p, `33-card${i}-view${view}`); await p.evaluate(() => __doggy.run(2.6)); }
    r = await p.evaluate(() => { const D = __doggy, G = D.game; const o = { pic: G.x.pic, hud: !document.querySelector('#hud').hidden, card: document.querySelector('#postcard').className, inside: G.dog.inside }; D.run(4); return { ...o, mid: G.mid }; }); check(`four postcards finish the job (view ${view})`, r.pic === 15 && r.hud && r.card === '' && r.inside === (view === 1) && r.mid === 'cuoi', r); await p.context().close();
  }
  p = await open({ map: 'saigon', w: 844, h: 390, save: at2('cuoi') });
  r = await p.evaluate(() => { const D = __doggy, G = D.game, out = []; const back = () => { D.tp(-39, 54); G.dog.yaw = G.camYaw = Math.PI / 2; D.run(8); }, go = () => { D.press('dash'); D.dir(Math.PI / 2, 2, null, () => G.card || G.cue < -1.5); };
    back(); for (let i = 0; i < 400 && !(G.cue > 0.2 && G.cue < 0.4); i++) D.run(1 / 30); go(); out.push(G.x.wed); back(); for (let i = 0; i < 400 && !(G.cue > 1.9 && G.cue < 2.1); i++) D.run(1 / 30); go(); out.push(!!G.card); D.run(1); return out; }); await p.waitForTimeout(600); await shot(p, '34-wedding'); check('too early spoils the photo, on three it works', r[0] === 0 && r[1], r);
  r = await p.evaluate(() => { const D = __doggy, G = D.game; D.run(2); let n = 0; for (; n < 5 && G.mid === 'cuoi' && G.x.wed < 3; n++) { D.tp(-39, 54); G.dog.yaw = G.camYaw = Math.PI / 2; D.run(6); for (let i = 0; i < 500 && !(G.cue > 1.9 && G.cue < 2.1); i++) D.run(1 / 30); D.press('dash'); D.dir(Math.PI / 2, 2, null, () => G.card); D.run(4); } D.run(3); return { n, wed: G.x.wed, mid: G.mid, y: G.dog.y }; }); check('three good photos finish the wedding', r.wed === 3 && r.mid === 'bat' && r.y < 0.1, r); await p.context().close();
  p = await open({ map: 'saigon', w: 844, h: 390 }); for (const t of [0.1, 1.5, 1.6, 1.6]) { await p.evaluate((t) => __doggy.run(t), t); await shot(p, `35-arrive-${t === 0.1 ? 0 : t === 1.5 ? 1 : 2 + (globalThis.arr = (globalThis.arr ?? -1) + 1)}`); }
  r = await p.evaluate(() => { const D = __doggy, G = D.game; D.run(3); return { card: G.card, hud: document.querySelector('#hud').hidden, yaw: G.camYaw, z: G.dog.z }; }); check('the opening flight lands behind Mực', !r.card && !r.hud && Math.abs(r.yaw - Math.PI) < 0.01 && r.z === 28.6, r); await p.context().close();

  // The heaviest views: every corner of the map, all the way round, at night
  for (const view of [1, 3]) { p = await open({ map: 'saigon', w: 844, h: 390, view, save: at2('trum') }); r = await p.evaluate(() => { const D = __doggy, G = D.game; let tris = 0, calls = 0; for (const [x, z] of [[0, 28.6], [0, 44], [0, 58], [0, 14], [-29, 46], [30, 48], [-40, 30], [40, 30], [12, -16], [0, -40], [-40, 58], [-24, 0], [24, 0], [40, -40], [-40, -40]]) for (let k = 0; k < 8; k++) { D.tp(x, z); G.dog.yaw = G.camYaw = G.vyaw = G.mdir = (k * Math.PI) / 4; D.run(0.05); const q = D.draw(); tris = Math.max(tris, q.tris); calls = Math.max(calls, q.calls); } return { tris, calls }; }); check(`the heaviest view stays in budget (view ${view}: ${r.tris}, ${r.calls})`, r.tris < 150000 && r.calls < 100, r); await p.context().close(); }
  p = await open({ map: 'saigon', w: 844, h: 390, save: at2('bat') });
  r = await p.evaluate(() => { const D = __doggy, G = D.game, m = G.men[8], out = []; for (let i = 0; i < 3; i++) { m.x = -0.6; m.z = 8; m.mode = 'idle'; D.tp(0.2, 14.4); G.dog.yaw = G.camYaw = 0; for (let t = 0; t < 8 && m.chase <= 0; t += 0.1) D.run(0.1); out.push(m.chase > 0); if (!i) window.pic = 1; D.go(1.35, 17.2, 4); D.run(2); out.push(G.x.bat); D.run(4); } return { out, mid: G.mid }; }); check('hiding under a trike shakes the dogcatcher off', r.out.join() === 'true,1,true,2,true,3' && r.mid === 'cot', r); await p.context().close();
  p = await open({ map: 'saigon', w: 844, h: 390, save: at2('bat') });
  r = await p.evaluate(() => { const D = __doggy, G = D.game, m = G.men[8]; m.x = -0.6; m.z = 8; D.tp(0.2, 13); G.dog.yaw = G.camYaw = Math.PI; for (let t = 0; t < 8 && m.chase <= 0; t += 0.1) D.run(0.1); D.run(1.4); }); await shot(p, '26-catcher');
  r = await p.evaluate(() => { const D = __doggy; D.run(4); const G = D.game; return { bat: G.x.bat }; }); check('getting caught does not count', r.bat === 0, r); await p.context().close();

  p = await open({ map: 'saigon', w: 844, h: 390, save: at2('cot') }); await p.evaluate(fight);
  r = await p.evaluate(() => { const D = __doggy, G = D.game; for (const z of [23, 10.6, 1, -11.6, -24]) { G.bladder = 90; D.tp(24, z); D.press('pee'); D.run(1.6); } D.run(1); return { mid: G.mid, jobDone: G.did.has('cot') }; }); check('four posts in alley 47', r.jobDone, r);
  r = await p.evaluate(() => { const D = __doggy, G = D.game, g = G.vang; D.run(4); let q; for (let i = 0; i < 3 && G.n.win < 1; i++) { G.vangRun = 0; G.vangPal = 0; D.tp(g.x, g.z + 1.6); D.press('act'); D.run(0.5); q = D.duel(); D.run(5); } return { ...q, win: G.n.win, mid: G.mid }; }); check('a careful beginner beats Ki', r.win === 1, r); await p.context().close();

  for (const view of [3, 1]) { p = await open({ map: 'saigon', w: 844, h: 390, view, save: at2('trum') }); await p.evaluate(fight);
    await p.evaluate(() => { const D = __doggy, G = D.game; D.tp(12, -18.5); G.dog.yaw = G.camYaw = G.vyaw = Math.PI; D.run(0.6); }); await shot(p, `27-market-night-view${view}`); for (const [i, x, z, yaw] of [['a', 0, 44, 0], ['b', 0, 58, Math.PI]]) { await p.evaluate(([x, z, yaw]) => { const D = __doggy, G = D.game; D.tp(x, z); G.dog.yaw = G.camYaw = G.vyaw = yaw; G.tilt = -0.25; D.run(0.6); }, [x, z, yaw]); await shot(p, `36-square-night-${i}-view${view}`); }
    await p.evaluate(() => { const D = __doggy, G = D.game; D.go(12.2, -20.5, 3); for (let i = 0; i < 300 && G.foe?.st !== 'wind'; i++) { G.camYaw = Math.atan2(G.goose.x - G.dog.x, G.goose.z - G.dog.z); D.run(1 / 30); } D.run(0.3); }); await shot(p, `28-seo-view${view}`);
    r = await p.evaluate(() => { const D = __doggy, G = D.game; let q; for (let i = 0; i < 4 && !G.n.goose; i++) { D.tp(12.2, -20.5); D.run(5); q = D.duel(); if (G.foe) break; } D.run(3); return { ...q, n: G.n.goose, mid: G.mid }; }); check(`Sẹo can be beaten in the open (view ${view})`, r.n === 1 && r.mid === 'vet', r); await p.context().close(); }
  p = await open({ map: 'saigon', w: 844, h: 390, save: at2('trum') });
  r = await p.evaluate(() => { const D = __doggy, G = D.game; let hit = 0; const b = G.bonk.bind(G); G.bonk = () => { const h = G.foe.hp; b(); hit = Math.max(hit, h - (G.foe?.hp ?? 0)); }; D.go(12.2, -20.6, 6); D.run(1); D.tp(17.8, -29); G.camYaw = 0; for (let t = 0; t < 25 && !hit; t += 1 / 30) D.run(1 / 30); return { hit, foe: G.foe?.hp }; }); check('Sẹo rams the truck Mực hides under', r.hit === 2, r); await shot(p, '29-seo-truck'); await p.context().close();

  for (const view of [3, 1]) { p = await open({ map: 'saigon', w: view === 1 ? 844 : 390, h: view === 1 ? 390 : 844, view, save: at2('vet') });
    await p.evaluate(() => { const D = __doggy, G = D.game; D.go(12.2, -20, 1); D.tp(12.2, -23.4); D.press('act'); D.run(8); }); await shot(p, `30-ask-view${view}`); await p.evaluate(() => { __doggy.run(13); }); await shot(p, `31-lorry-view${view}`);
    r = await p.evaluate(() => { const D = __doggy, G = D.game; D.run(7); const o = { over: G.over, sheet: !document.querySelector('#sheet').hidden, saved: JSON.parse(localStorage.getItem('doggy.saigon.v1')).did.includes('vet'), village: localStorage.getItem('doggy.xomque.v1') }; [...document.querySelectorAll('#sheet button')].find((b) => b.textContent.startsWith('Quậy tiếp')).click(); D.run(2); return { ...o, mid: G.mid, y: G.dog.y }; }); check(`the ending plays through, then free play (view ${view})`, r.over && r.sheet && r.saved && r.mid === 'van' && r.y < 0.1 && r.village === null, r); await p.context().close(); }
  for (const view of [1, 3]) { // A random player in the alleys
    p = await open({ map: 'saigon', view, save: at2('tudo') });
    r = await p.evaluate(() => { const D = __doggy, G = D.game; let s = 7, bad = 0, calls = 0, tris = 0, stuck = 0; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, L = [];
      for (let i = 0; i < 260; i++) { if (i % 26 === 0) { const q = [[0, 28], [0, -30], [24, 0], [-24, 0], [12, -20], [-12, 5], [30, 29], [-30, 52], [16, 48], [-40, -14]][i / 26]; D.tp(...q); } const x = G.dog.x, z = G.dog.z; D.fakeStick(rnd() * 2 - 1, rnd() * 1.8 - 0.3); if (rnd() < 0.4) D.press('dash'); if (rnd() < 0.4) D.press('jump'); D.run(0.3 + rnd() * 0.6); if (rnd() < 0.6) D.press(['act', 'bark', 'pee', 'poop', 'lick'][(rnd() * 5) | 0]); D.run(0.3); void x; void z;
        for (const o of [...G.dogs, ...G.men]) if (!o.hidden && (!isFinite(o.x + o.z) || o.x < -100 || o.x > 153 || o.z < -67 || o.z > 113)) bad++; if (i % 10 === 0) { const q = D.draw(); calls = Math.max(calls, q.calls); tris = Math.max(tris, q.tris); } }
      return { bad, calls, tris, stuck, L }; });
    check(`Sài Gòn: nobody leaves the map (view ${view})`, r.bad === 0, r); check(`Sài Gòn: under 150k triangles and 100 draw calls (view ${view}: ${r.tris}, ${r.calls})`, r.tris < 150000 && r.calls < 100, r); await p.context().close(); }
  for (const [w, h, n] of [[360, 640, 'small'], [844, 390, 'landscape'], [1280, 720, 'desktop']]) { p = await open({ map: 'saigon', w, h, touch: n !== 'desktop', save: at2('quan') }); await p.evaluate(() => { const D = __doggy; D.tp(-12, 7.4); D.game.camYaw = Math.PI; D.run(0.5); }); await shot(p, `32-${n}`); const bad = await badButtons(p); check(`Sài Gòn: buttons fit (${n})`, !bad.length, bad); await p.context().close(); }
  if (process.env.ONLY === 'saigon') { await browser.close(); process.exit(failed ? 1 : 0); }
}
if (process.env.ONLY !== 'phase2') { // Phones start fullscreen and sideways, or say how to
  const save = { ...base, id: 'dat' }, state = (p) => p.evaluate(async () => { for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame); __doggy.run(0.1); return { asked: asked.join(), hint: !document.querySelector('#turn').hidden, sheet: !document.querySelector('#sheet').hidden, paused: __doggy.game.paused, started: __doggy.game.started }; });
  const land = { width: 844, height: 390 }, port = { width: 390, height: 844 }, later = (p) => p.waitForTimeout(700), is = (s, asked, hint, sheet = false) => s.started && s.asked === asked && s.hint === hint && s.sheet === sheet && s.paused === (hint || sheet);
  let p = await open({ save, wide: 'allow', upright: false }), s; await p.setViewportSize(land); await later(p); s = await state(p);
  check('a tap on start asks for fullscreen, then sideways', is(s, 'full,landscape', false), s);
  await p.evaluate(() => setFull(null)); s = await state(p); check('leaving fullscreen waits on the pause sheet', is(s, 'full,landscape', false, true), s);
  await p.tap('#sheet .row button'); await later(p); s = await state(p); check('the resume button goes fullscreen again', is(s, 'full,landscape,full,landscape', false), s);
  for (const wide of ['refuse', 'missing']) {
    const asked = wide === 'refuse' ? 'full' : '';
    p = await open({ save, wide, upright: false }); await later(p); s = await state(p); check(`fullscreen ${wide}: the hint holds the game`, is(s, asked, true), s);
    if (wide === 'missing') { await shot(p, '09-turn-hint'); await p.setViewportSize({ width: 360, height: 640 }); await shot(p, '09-turn-hint-small'); }
    await p.setViewportSize(land); s = await state(p); check(`fullscreen ${wide}: turning the phone clears it`, is(s, asked, false), s);
    await p.setViewportSize(port); s = await state(p); const again = s.hint; await p.tap('#stay'); s = await state(p); check(`fullscreen ${wide}: upright is a choice`, again && is(s, asked, false), s);
    await p.setViewportSize(land); await state(p); await p.setViewportSize(port); await p.tap('#pause'); await p.tap('#sheet .row button'); await later(p); s = await state(p); check(`fullscreen ${wide}: no nagging after that`, !s.hint && !s.paused, s);
  }
  p = await open({ save, upright: false }); await later(p); await state(p); await p.evaluate(() => setFull(null)); s = await state(p); check('hint and pause sheet never show together', s.sheet && !s.hint && s.paused, s);
  p = await open({ save, touch: false, w: 700, h: 900, wide: 'allow' }); await later(p); s = await state(p); check('desktop asks for nothing', is(s, '', false), s);
  // The real browser, inside a frame that forbids fullscreen (as in a chat app)
  const ctx = await browser.newContext({ viewport: port, isMobile: true, hasTouch: true }); await ctx.addInitScript(() => { for (const m of ['xomque', 'saigon', 'langchai', 'phuquoc', 'taynguyen', 'dongvan', 'quanmot']) localStorage.setItem('doggy.intro.' + m, '1'); }); p = await ctx.newPage(); const errors = []; p.on('pageerror', (e) => errors.push(String(e)));
  await p.route(/(frame|game)\.test/, (q) => q.fulfill({ contentType: 'text/html', body: q.request().url().includes('game.test') ? readFileSync(fileURLToPath(page0)) : '<body style="margin:0"><iframe src="http://game.test/" style="border:0;width:100vw;height:100vh">' })); await p.goto('http://frame.test/');
  const f = p.frameLocator('iframe'); await f.locator('#go:enabled').tap(); await f.locator('#stay').tap(); await p.waitForTimeout(300); const g = await p.frames()[1].evaluate(() => ({ started: __doggy.game.started, paused: __doggy.game.paused, full: !!document.fullscreenElement }));
  check('starts inside a frame that forbids fullscreen', g.started && !g.paused && !g.full && !errors.length, { g, errors });
  await ctx.close(); p = await open({ w: 844, h: 390 }); await p.evaluate(() => { __doggy.game.mi = 3; __doggy.game.save(); }); await p.tap('#pause'); await Promise.all([p.waitForEvent('load'), p.tap('#sheet .row button:nth-child(2)')]); await p.waitForSelector('#go:enabled');
  s = await p.evaluate(() => __doggy.game.mid + document.querySelector('#go').textContent); check('starting over really starts over', s === 'anVào xóm', s); await p.context().close();
  // Room for everything when sideways, also beside a notch
  for (const [w, h, notch] of [[844, 390, 47], [640, 360, 0], [640, 360, 32], [740, 360, 0]]) {
    p = await open({ save: { ...base, id: 'sua', oai: 100 }, wide: 'missing', upright: false }); await later(p); await state(p); await p.setViewportSize({ width: w, height: h }); // the longest text and rank
    if (notch) await p.addStyleTag({ content: `:root { --sal: ${notch}px; --sar: ${notch}px; --sab: 21px }` });
    await p.evaluate(() => { __doggy.game.score = 12000; }); await state(p); await shot(p, `10-turned-${w}x${h}${notch ? '-notch' : ''}`);
    const bad = [...(await badButtons(p)), ...(await p.evaluate((notch) => {
      const n = ['card', 'job', 'pts', 'view', 'mute', 'pause', 'map', 'stick', 'pad'], R = n.map((k) => document.getElementById(k).getBoundingClientRect()), bad = [];
      const c = document.querySelector('#c'), G = __doggy.game; if (Math.abs(G.camera.aspect - innerWidth / innerHeight) > 0.01 || c.clientWidth !== innerWidth) bad.push('camera');
      R.forEach((a, i) => { if (a.left < notch || a.right > innerWidth - notch || a.top < 0 || a.bottom > innerHeight) bad.push(n[i] + ' off screen'); R.slice(i + 1).forEach((b, j) => { if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1) bad.push(n[i] + ' on ' + n[i + 1 + j]); }); });
      const m = G.dog.rig.mesh, v = G.dog.pos(), j = R[1]; for (let i = 0; i < m.geometry.attributes.position.count; i++) { m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld).project(G.camera); const x = ((v.x + 1) / 2) * innerWidth, y = ((1 - v.y) / 2) * innerHeight; if (x > j.left && x < j.right && y < j.bottom) { bad.push('job on Mực'); break; } }
      const r = document.querySelector('#rank'); if (r.scrollWidth > r.clientWidth) bad.push('rank cut off');
      return bad; }, notch))];
    check(`turned to ${w}x${h}${notch ? ' with a notch' : ''}: everything fits`, !bad.length, bad);
  }
  if (process.env.ONLY === 'wide') { await browser.close(); process.exit(failed ? 1 : 0); }
}
{ // Phase 2: fights, courtship, chickens, the goose, the night watch
  const at = (id, more = {}) => ({ ...base, id, ...more });
  let p = await open({ w: 844, h: 390, save: at('can') }), r; await p.evaluate(fight);
  r = await p.evaluate(() => { const D = __doggy, G = D.game, o = {}; G.noNap = false; D.tp(-3, 20); G.act = null; G.stillT = 0; D.run(4.4); o.at4 = G.act?.type ?? null; D.run(1); o.at5 = G.act?.type ?? null; D.fakeStick(0, 0.9); D.run(0.6); D.fakeStick(0, 0); o.moved = G.act?.type ?? null; G.noNap = true; return o; }); check('standing still for 5 s lays the dog down, moving wakes it', r.at4 === null && r.at5 === 'sleep' && r.moved === null, r);
  r = await p.evaluate(() => { const D = __doggy, G = D.game, g = G.vang; D.tp(g.x - 1.4, g.z); G.dog.yaw = G.camYaw = Math.PI / 2; const label = __doggy.actLabel; D.run(0.1); const l = label.textContent; D.press('act'); const a1 = G.act?.type; D.run(0.5); return { l, foe: !!G.foe, a1, a2: G.act?.type, paused: G.paused, st: G.started, over: G.over, cut: !!G.cut, carry: G.carry, air: G.air, cr: G.catchers.run, press: { ...D.input.press }, mid: G.mid }; }); check('the yellow button bites when Vàng is near', r.l === 'Cắn' && r.foe, r);
  await p.evaluate(() => { const D = __doggy, G = D.game; for (let i = 0; i < 200 && G.foe?.st !== 'wind'; i++) D.run(1 / 30); D.run(0.3); }); await shot(p, '11-fight-vang');
  r = await p.evaluate(() => __doggy.duel()); check('a careful beginner beats Vàng', await p.evaluate(() => { __doggy.run(3); return __doggy.game.did.has('can'); }), r);
  await p.context().close(); p = await open({ w: 844, h: 390, save: at('can') });
  r = await p.evaluate(() => { const D = __doggy, G = D.game, g = G.vang, o = G.score; D.tp(g.x - 1.4, g.z); D.press('act'); D.run(0.3); for (let t = 0; t < 40 && G.foe; t += 1 / 30) D.run(1 / 30); D.run(2); return { foe: !!G.foe, bar: document.querySelector('#foe').hidden, hp: Math.round(G.hp), fainted: Math.hypot(G.dog.x - G.BED.x, G.dog.z - G.BED.z) < 6 }; }); check('standing still loses: Khỏe runs out, he faints at the bed', !r.foe && r.bar && r.hp >= 40 && r.hp <= 60, r);
  await p.context().close();

  p = await open({ w: 844, h: 390, save: at('ga') }); await p.evaluate(() => { __doggy.tp(-15, 21); __doggy.game.camYaw = Math.PI / 2; __doggy.run(0.5); }); await shot(p, '12-rice');
  r = await p.evaluate(() => { const D = __doggy, G = D.game; let t = 0; for (; t < 200 && !G.did.has('ga'); t += 1) { D.go(-9.4 + (t % 2 ? 2 : -2), 21, 2); D.press('bark'); } return { t, n: G.n.ga }; }); check('chickens can be chased off the rice', r.t < 200 && r.t > 4, r); await p.context().close();

  p = await open({ w: 844, h: 390, save: at('tan') }); await p.evaluate(fight);
  r = await p.evaluate(() => { const D = __doggy, G = D.game, L = [], S = () => L.push(G.love.step); D.tp(11.6, 20.6); G.camYaw = Math.PI / 2; D.press('act'); D.run(2.5); S(); D.press('jump'); D.run(3); S(); D.press('bark'); D.run(0.55); D.press('bark'); D.run(0.55); D.press('bark'); D.run(3); S(); D.tp(9.6, 20.6); D.press('lick'); D.run(5); S(); return L; }); check('Bông: chat, jump, sing, wash', r.join() === '1,2,3,4', r); await shot(p, '13-bong');
  r = await p.evaluate(() => { const D = __doggy, G = D.game, b = G.foods.find((f) => f.kind === 'bone' && f.back <= 0); D.tp(b.x, b.z - 0.8); D.press('act'); const c = G.carry; D.tp(11.6, 20.6); D.press('act'); D.run(4); return { c, step: G.love.step, v: [G.vang.x, G.vang.z] }; }); check('Bông gets a bone, Vàng turns up', r.c === 'bone' && r.step === 5, r);
  r = await p.evaluate(() => { const D = __doggy, G = D.game, g = G.vang; D.tp(g.x + 1.5, g.z); D.press('act'); D.run(0.5); const q = D.duel(); D.run(4); return { ...q, step: G.love.step }; }); check('Vàng is sent home', r.step === 6, r);
  await p.evaluate(() => { const D = __doggy, G = D.game; D.tp(14.6, 21.6); G.camYaw = 0.9; D.press('act'); D.run(2); }); await shot(p, '14-hay');
  r = await p.evaluate(() => { const D = __doggy, G = D.game; D.run(2.9); const o = { step: G.love.step, kids: G.n.kids, hid: G.dog.hidden, spot: [G.dog.x, G.dog.z] }; return o; }); check('puppies, and everybody back out of the hay', r.kids === 3 && !r.hid && r.step === 7, r); await shot(p, '15-puppies');
  r = await p.evaluate(() => { const D = __doggy, G = D.game; for (const m of G.men) m.chase = 0; D.path([[6, 20], [0, 20], [0, 5]]); D.run(1); return G.pups.map((q) => Math.hypot(q.x - G.dog.x, q.z - G.dog.z)); }); check('puppies follow', r.every((e) => e < 4), r); await shot(p, '16-puppies-follow'); await p.context().close();

  for (const view of [3, 1]) { p = await open({ w: 844, h: 390, view, save: at('ngong') }); await p.evaluate(fight);
    await p.evaluate(() => { const D = __doggy, G = D.game; D.tp(-1.5, 41.5); G.camYaw = Math.atan2(G.goose.x + 1.5, G.goose.z - 41.5); D.run(0.3); for (let i = 0; i < 300 && G.foe?.st !== 'wind'; i++) D.run(1 / 30); D.run(0.4); }); await shot(p, `17-goose-view${view}`);
    r = await p.evaluate(() => { const D = __doggy, G = D.game; let q; for (let i = 0; i < 4 && !G.n.goose; i++) { D.tp(-1.5, 42); D.run(5); q = D.duel(); if (G.foe) break; } D.run(3); return { ...q, n: G.n.goose }; }); check(`the goose can be beaten (view ${view})`, r.n === 1, r); await p.context().close(); }
  p = await open({ w: 360, h: 640, save: at('ngong') }); await p.evaluate(() => { const D = __doggy, G = D.game; D.tp(-1.5, 41.5); G.camYaw = Math.atan2(G.goose.x + 1.5, G.goose.z - 41.5); D.run(0.3); for (let i = 0; i < 300 && G.foe?.st !== 'wind'; i++) D.run(1 / 30); }); r = await badButtons(p); check('buttons still fit in a fight, 360 px wide', !r.length, r); await shot(p, '17-goose-small'); await p.context().close();
  p = await open({ save: at('ngong') }); r = await p.evaluate(() => { const D = __doggy, G = D.game; D.tp(-3, 43.5); D.run(0.2); const f = G.foe; D.press('act'); D.run(0.4); const hp = f.hp; f.st = 'rush'; f.t = 0.7; G.goose.x = -4; G.goose.z = 50; G.goose.yaw = Math.PI; G.poops.push({ x: -4, z: 48, y: 0, t: 2 }); D.tp(3, 44); D.run(0.4); return { hp, after: f.hp }; }); check('biting the goose head on fails; a mine hurts it', r.hp === 10 && r.after === 7, r);
  await p.evaluate(() => { __doggy.clearFloats(); __doggy.run(0.2); }); await shot(p, '18-goose-dazed'); await p.context().close();

  p = await open({ w: 844, h: 390, save: at('trong', { n: { eat: 2, kids: 3 } }) }); await p.evaluate(() => { const D = __doggy, G = D.game; D.next = () => { for (let i = 0; i < 900 && !(G.guard.m && G.guard.go === 'in' && G.guard.m.x < -4); i++) D.run(1 / 30); const m = G.guard.m; D.tp(m.x - 1.5, m.z); G.camYaw = Math.PI / 2; return m.d.name; }; D.tp(-7.5, 18); G.camYaw = Math.PI / 2; });
  r = await p.evaluate(() => { const D = __doggy, G = D.game, o = G.score; D.next(); D.press('act'); D.run(0.5); return { i: G.guard.i, go: G.guard.go, less: o - G.score }; }); check('biting the delivery man is a mistake', r.i === 0 && r.go === 'back' && r.less > 0, r);
  r = []; for (const [i, keys] of ['bark', 'act', 'lick', 'bark3', 'bark', 'act'].entries()) { r.push(await p.evaluate(() => __doggy.next())); await shot(p, `19-night-${i}`); r.push(await p.evaluate((k) => { const D = __doggy; if (k === 'bark3') for (let j = 0; j < 3; j++) { D.press('bark'); D.run(0.55); } else D.press(k); D.run(1.3); return D.game.guard.i; }, keys)); if (i === 2) await shot(p, '19-night-greeting'); }
  check('six visitors, each handled the right way', r.filter((q) => typeof q === 'number').join() === '1,2,3,4,5,6', r);
  r = await p.evaluate(() => { const D = __doggy, G = D.game; D.run(12); return { mid: G.mid, men: G.men.every((m) => !m.hidden && Math.abs(m.x) < 160), xs: G.men.map((m) => Math.round(m.x)).join() }; }); check('then the meeting with Vện, village awake again', r.men && r.mid === 'hen', r);
  r = await p.evaluate(() => { const D = __doggy, G = D.game; G.save(); const s = JSON.parse(localStorage.getItem('doggy.xomque.v1')); return s.id + s.did.length; }); check('progress is saved', r === 'hen19', r); await p.context().close();

  p = await open({ save: { id: 'tudo', score: 5000, oai: 50, n: { eat: 3 } } }); r = await p.evaluate(() => { const G = __doggy.game; return { mid: G.mid, ven: G.ven.hidden, score: G.score }; }); check('a finished phase 1 save goes on to the new missions', r.mid === 'ban' && r.ven && r.score === 5000, r); await p.context().close();
  p = await open({ save: at('min') }); r = await p.evaluate(() => { const G = __doggy.game; const a = G.mid; G.n.slip++; __doggy.run(3); return [a, G.mid].join(); }); check('an old save in the middle keeps its place', r === 'min,ban', r); await p.context().close();
  if (process.env.ONLY === 'phase2') { await browser.close(); process.exit(failed ? 1 : 0); }
}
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
{ // Dogs touch, they do not pass through each other
  const p = await open({ save: { ...base, id: 'liem' } });
  await p.evaluate(() => {
    const D = __doggy, G = D.game, d = G.dog, X = -30, Z = 4;
    for (const m of G.men) { m.wait = 1e9; m.x = 40; m.z = -40; }
    /** Mực runs east into a dog standing at (X, Z); then he has to be able to walk away. */
    D.meet = (o, mode, yaw, stick, dash, off = 0) => {
      o.x = X; o.z = Z; o.yaw = yaw; o.pose.mode = mode; D.fakeStick(0, 0); D.tp(X - 4, Z + off); d.yaw = G.camYaw = Math.PI / 2; D.run(0.3); if (dash) D.press('dash');
      let deep = 0, shake = 0; const P = [];
      for (let i = 0; i < 100; i++) { G.camYaw = Math.PI / 2; D.fakeStick(0, stick); D.run(1 / 30); deep = Math.max(deep, D.mix(d, o).body); P.push([d.x, d.z]); }
      for (let i = 72; i < 100; i++) shake = Math.max(shake, Math.hypot(P[i][0] - 2 * P[i - 1][0] + P[i - 2][0], P[i][1] - 2 * P[i - 1][1] + P[i - 2][1]));
      const x = d.x; D.fakeStick(0, -1); D.run(1); D.fakeStick(0, 0); return { deep: +deep.toFixed(3), shake: +shake.toFixed(3), away: +(x - d.x).toFixed(1) };
    };
  });
  const r = await p.evaluate(() => { const D = __doggy, G = D.game, out = {}, H = Math.PI / 2;
    for (const [n, yaw] of [['front', -H], ['side', 0], ['back', H]]) for (const [s, stick, dash] of [['walk', 0.6, false], ['gallop', 1, true]]) for (const off of [0, 0.15]) out[`stand ${n} ${s} ${off}`] = D.meet(G.lu, 'idle', yaw, stick, dash, off);
    for (const [n, yaw] of [['front', -H], ['side', 0], ['back', H]]) out[`asleep ${n}`] = D.meet(G.lu, 'sleep', yaw, 1, false);
    G.lu.x = 11.6; G.lu.z = -14.6; out['Vện front'] = D.meet(G.ven, 'sit', -H, 1, false); out['Vện gallop'] = D.meet(G.ven, 'sit', -H, 1, true, 0.1); return out; });
  if (process.env.SHOW) console.log(r);
  const bad = Object.entries(r).filter(([, q]) => q.deep > 0.02 || q.shake > 0.02 || q.away < 0.8);
  check('dogs touch without passing through, shaking or sticking', !bad.length, Object.fromEntries(bad));
  await p.evaluate(() => { const D = __doggy, G = D.game; D.meet(G.ven, 'sit', -Math.PI / 2, 1, false); D.dir(Math.PI / 2, 2); D.run(0.3); D.clearFloats(); });
  const side = async (name) => { await p.evaluate(() => { const D = __doggy, G = D.game, c = G.camera, x = (G.dog.x + G.ven.x) / 2, z = (G.dog.z + G.ven.z) / 2; c.position.set(x + 0.5, 1.1, z + 1.9); c.lookAt(x, 0.55, z); c.updateMatrixWorld(); }); await shot(p, name); };
  await side('07-dogs-touch');
  const lick = await p.evaluate(() => { const D = __doggy, G = D.game; let body = 0, tongue = -9; D.press('lick'); for (let i = 0; i < 40; i++) { D.run(1 / 30); const q = D.mix(G.dog, G.ven); body = Math.max(body, q.body); tongue = Math.max(tongue, q.tongue); } return { body, tongue }; });
  if (process.env.SHOW) console.log(lick);
  check('licking a dog: only the tongue touches', lick.body < 0.02 && lick.tongue > -0.03 && lick.tongue < 0.06, lick); await side('08-dogs-lick');
  const v = await p.evaluate(() => { const D = __doggy, G = D.game, g = G.vang; G.ven.x = -0.9; G.ven.z = 14.6; let deep = 0, shake = 0; for (const mode of ['stand', 'sleep']) for (let k = 0; k < 4; k++) { D.fakeStick(0, 0); D.run(2); D.tp(11 + k, 3.1); G.dog.yaw = G.camYaw = k * 1.57; { const w = [[20, 3], [3.2, 5], [4, -6], [8, -5]][Math.floor(G.time / 9) % 4], a = Math.atan2(w[0] - G.dog.x, w[1] - G.dog.z); g.x = G.dog.x - Math.sin(a) * 2.5; g.z = G.dog.z - Math.cos(a) * 2.5; } if (mode === 'sleep') D.press('act'); let q = [g.x, g.z, g.x, g.z]; for (let i = 0; i < 120; i++) { D.run(1 / 30); deep = Math.max(deep, D.mix(G.dog, g).body); shake = Math.max(shake, Math.hypot(g.x - q[2] - (q[2] - q[0]), g.z - q[3] - (q[3] - q[1]))); q = [q[2], q[3], g.x, g.z]; } } return { deep, shake }; });
  if (process.env.SHOW) console.log(v);
  check('Vàng walks around Mực, not through him', v.deep < 0.02, v);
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
  const p = await open({ view, save: { ...base, id: 'dat', n: { eat: 2, kids: 3 } } });
  const r = await p.evaluate(() => { const D = __doggy, G = D.game; let s = 5, bad = 0, calls = 0, tris = 0; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 260; i++) { D.fakeStick(rnd() * 2 - 1, rnd() * 1.8 - 0.4); if (rnd() < 0.4) D.press('dash'); if (rnd() < 0.4) D.press('jump'); D.run(0.3 + rnd() * 0.6); if (rnd() < 0.6) D.press(['act', 'bark', 'pee', 'poop', 'lick'][(rnd() * 5) | 0]); D.run(0.3);
      for (const o of [G.dog, G.vang, G.goose, G.bong, ...G.pups, ...G.men]) if (!isFinite(o.x + o.z) || Math.abs(o.x) > 52 || Math.abs(o.z) > 60) bad++; if (i % 20 === 0) { const q = D.draw(); calls = Math.max(calls, q.calls); tris = Math.max(tris, q.tris); } }
    return { bad, calls, tris }; });
  check(`nobody leaves the map (view ${view})`, r.bad === 0, r); check(`under 150k triangles and 100 draw calls (view ${view}: ${r.tris}, ${r.calls})`, r.tris < 150000 && r.calls < 100, r);
}
for (const [w, h, n] of [[360, 640, 'small-phone'], [844, 390, 'landscape'], [1280, 720, 'desktop']]) { const p = await open({ w, h, touch: n !== 'desktop', save: { ...base, id: 'dat' } }); await shot(p, `06-${n}`); const bad = await badButtons(p); check(`buttons are big enough and clear of Mực (${n})`, !bad.length, bad); }

await browser.close();
console.log(failed ? `\n${failed} check(s) failed` : `\nAll good. Pictures: ${shots}`); process.exit(failed ? 1 : 0);
