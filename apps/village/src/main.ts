import '@fontsource/lalezar/vietnamese-400.css';
import '@fontsource/lalezar/latin-400.css';
import '@fontsource/be-vietnam-pro/vietnamese-600.css';
import '@fontsource/be-vietnam-pro/latin-600.css';
import '@fontsource/be-vietnam-pro/vietnamese-800.css';
import '@fontsource/be-vietnam-pro/latin-800.css';
import './style.css';
import { marks } from './world';
import { CHAPTERS, before, isOpen, needs, road } from './story';
import { fmt, mapBoard, totalBoard } from './scores';
import { initAccount, mountAccount, signedIn, topScores } from './account';
import * as THREE from 'three';
import { isMuted, pauseAudio, setMuted, sfx, startAudio } from './audio';
import { fakeStick, initInput, input, readInput } from './input';
import { muteIcon, banner, clearFloats, el, sheet, talk, tickFloats } from './ui';
import { DongVan } from './dongvan';
import { Game, goTo, savedMap } from './game';
import { Hem } from './hem';
import { LangChai } from './langchai';
import { PhuQuoc } from './phuquoc';
import { MAPS } from './maps';
import { canJoin } from './net';
import { Pals, cleanName } from './pals';
import { QuanMot } from './quanmot';
import { TayNguyen } from './taynguyen';
import { Minimap } from './minimap';
import { mountDress } from './dress';
import { locked } from './look';
import { initPerf, mark, tick as perfTick } from './perf';

mark('imports');
await initAccount(); // signed in: start from the saves on the server
const account = mountAccount('tr');
const canvas = document.querySelector<HTMLCanvasElement>('#c')!;
// Multisampling on a big canvas is what slows laptops, so it is only for small windows.
const renderer = new THREE.WebGLRenderer({ canvas, antialias: devicePixelRatio < 2 && innerWidth * innerHeight < 700_000, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
renderer.toneMapping = THREE.NoToneMapping;
// Phones often report 3x: 2x already means four times the pixels of a normal screen, which is what slows a weak GPU, so touch devices start lower. The auto step-down below still applies.
let ratio = Math.min(devicePixelRatio, matchMedia('(hover: none), (pointer: coarse)').matches ? 1.5 : 2);
const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 260);
const here = MAPS.find((m) => m.id === savedMap())!, game = new { xomque: Game, saigon: Hem, langchai: LangChai, phuquoc: PhuQuoc, taynguyen: TayNguyen, dongvan: DongVan, quanmot: QuanMot }[here.id](camera, renderer);
document.title = `Doggy: ${here.name}`; el.title.querySelector('.logo p')!.textContent = here.tag; el.map.querySelector('li:last-child')!.lastChild!.textContent = here.guide;
el.where.append(...MAPS.map((m, i) => { const b = document.createElement('button'); b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(m === here)); b.dataset.m = m.id; const ch = CHAPTERS.find((c) => c.id === m.id); let fin = false; try { fin = !!ch && (JSON.parse(localStorage.getItem(`doggy.${m.id}.v1`) || '{}').did ?? []).includes(ch.done); } catch { /* bad save */ } b.textContent = `${i + 1}. ${m.name}${fin ? ' ✓' : ''}`; const open = isOpen(m.id); if (!open) { b.classList.add('locked'); b.setAttribute('aria-disabled', 'true'); b.textContent = `🔒 ${i + 1}. ${m.name}`; } b.onclick = () => { if (!open) { banner('Chưa mở khoá', `Xong map ${needs(m.id)} trước đã`, 2600); return; } if (m !== here) goTo(m.id); }; return b; }));

mark('game built');
initPerf(here.id);
const map = new Minimap(el.map, el.map.querySelector('canvas')!, game.mapArt());
let W = 0, H = 0;
/** Resolution scale actually used: never more than about 1.3 million pixels, however big the window or sharp the screen. */
const eff = () => Math.max(0.6, Math.min(ratio, Math.sqrt(1_300_000 / Math.max(1, innerWidth * innerHeight))));
function resize() {
  W = innerWidth; H = innerHeight; renderer.setPixelRatio(eff()); renderer.setSize(W, H, false);
  camera.aspect = W / H; if (!game.started) camera.fov = W < H ? 74 : 52; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

const touch = matchMedia('(hover: none), (pointer: coarse)').matches;
el.how.textContent = touch ? 'Ngón trái để chạy và rẽ, vuốt nửa phải để quay hướng. Kéo ngón cái ra sát mép vòng để phi, rồi Nhảy là bay qua tường.' : 'WASD chạy (tay trái), giữ Shift để phi. Tay phải: phím cách nhảy, J hành động, K cắn, L sủa, U tè, I mìn, O liếm. M bản đồ, V đổi góc nhìn. Bấm vào hình để lái bằng chuột.';
const pickView = (fps: boolean) => { game.fps = fps; for (const b of el.pick.querySelectorAll('button')) b.setAttribute('aria-checked', String((b.dataset.v === '1') === fps)); };
for (const b of el.pick.querySelectorAll('button')) b.onclick = () => pickView(b.dataset.v === '1');
pickView(game.fps);
// Together is the normal way to play wherever there is a connection.
const kept = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } }, keep = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };
let pals: Pals | null = null, together = canJoin && kept('doggy.chung') !== '0';
const pickMode = (on: boolean) => { together = on; el.name.hidden = !on; for (const b of el.mode.querySelectorAll('button')) b.setAttribute('aria-checked', String((b.dataset.c === '1') === on)); };
for (const b of el.mode.querySelectorAll('button')) b.onclick = () => { pickMode(b.dataset.c === '1'); keep('doggy.chung', b.dataset.c!); };
el.mode.hidden = !canJoin; el.name.value = kept('doggy.ten') ?? ''; pickMode(together);
muteIcon(false);
el.mute.onclick = () => { setMuted(!isMuted()); muteIcon(isMuted()); };
/** The big map stops the clock while it is open. */
function showMap(on: boolean) { if (!game.started || game.over || (on && game.paused)) return; map.toggle(on); game.paused = on; }
el.map.onclick = () => { showMap(!map.big); el.map.blur(); };
/** A short intro the first time someone enters a map: three cards, and it can be skipped. It stops the clock while it is open. */
let teaching = false;
function intro() {
  const key = `doggy.intro.${here.id}`; if (kept(key)) return;
  const steps: [string, string][] = touch ? [
    ['Chạy và nhìn', 'Kéo ngón trái để chạy, kéo ra sát mép vòng để phi nhanh. Vuốt nửa màn hình bên phải để quay camera. Phi rồi Nhảy là bay qua tường.'],
    ['Ăn thì cứ lại gần', 'Đồ ăn rơi hay bày ở đâu, chỉ cần chạy tới là tự ăn. Ba thanh ở góc: Bụng, Nước, Sức. Điểm càng cao, danh hiệu càng to.'],
    ['Các nút', 'Nút vàng lớn tự đổi theo tình huống: chào, xin, cắn, tán, đào... Mấy nút nhỏ là Sủa, Tè, Ị, Liếm. Làm theo thẻ nhiệm vụ ở trên.'],
    ['Coi chừng người bắt chó', 'Hai gã đi rải bả: miếng thịt có khói xanh. Ăn vào là choáng và bị rượt. Khi đó bấm nút NHẢY (chạm) đúng lúc vạch trắng chạy vào vùng xanh để né. Sai ba lần là bị bắt và mất điểm.'],
  ] : [
    ['Chạy và nhìn', 'W A S D để chạy. Giữ Shift để phi, phím cách để nhảy (phi rồi nhảy là bay qua tường). Bấm vào màn hình rồi di chuột để quay camera.'],
    ['Ăn thì cứ lại gần', 'Đồ ăn rơi hay bày ở đâu, chỉ cần chạy tới là tự ăn. Ba thanh ở góc: Bụng, Nước, Sức. Điểm càng cao, danh hiệu càng to.'],
    ['Các phím', 'Tay trái WASD, tay phải các phím còn lại. J là hành động theo tình huống (chào, xin, tán, đào...). K cắn, L sủa, U tè, I mìn, O liếm. M bản đồ, V đổi góc nhìn, Esc nghỉ. Làm theo thẻ nhiệm vụ ở trên.'],
    ['Coi chừng người bắt chó', 'Hai gã đi rải bả: miếng thịt có khói xanh. Ăn vào là choáng và bị rượt. Khi đó bấm phím Cách đúng lúc vạch trắng chạy vào vùng xanh để né. Sai ba lần là bị bắt và mất điểm.'],
  ];
  let i = 0; teaching = true; game.paused = true;
  const done = () => { teaching = false; keep(key, '1'); sheet(null); game.paused = false; };
  const show = () => sheet({ title: `${steps[i][0]} (${i + 1}/${steps.length})`, lead: steps[i][1], buttons: [[i < steps.length - 1 ? 'Tiếp' : 'Vào việc', () => { if (++i < steps.length) show(); else done(); }], ['Bỏ qua hướng dẫn', done]] });
  show();
}
/** Arriving from the previous map on the story road: a card with the clue, the road so far, and Mực's first words. Any other way in goes straight on. */
function chapter(next: () => void) {
  let from: string | null = null; try { from = sessionStorage.getItem('doggy.from'); sessionStorage.removeItem('doggy.from'); } catch { /* private mode */ }
  const i = CHAPTERS.findIndex((c) => c.id === here.id);
  if (i < 1 || from !== before(here.id) || game.hasSave()) { next(); return; }
  const c = CHAPTERS[i], saved = (id: string) => { try { return (JSON.parse(localStorage.getItem(`doggy.${id}.v1`) || '{}').did as string[]) ?? []; } catch { return []; } };
  game.paused = true; teaching = true;
  sheet({ title: `Chặng ${i + 1}: ${c.title}`, lead: c.clue, rows: road(here.id, saved), buttons: [['Xuống xe', () => { teaching = false; game.paused = false; sheet(null); talk('Mực', c.line); setTimeout(() => talk('', ''), 4200); next(); }]] });
}
/** Story line, open side quests, finished side quests: one screen with a picker (this is where phones see them). */
function showQuests(view: 'story' | 'open' | 'done') {
  const n = game.quests.length, d = game.sq.d.size;
  sheet({ title: 'Nhiệm vụ', lead: view === 'story' ? 'Cốt truyện: đi theo dấu Vện, làm lần lượt.' : view === 'open' ? `Việc vặt: làm lúc nào cũng được, không cần theo thứ tự. Xong ${d}/${n}.` : `Việc vặt đã xong: ${d}/${n}.`, rows: game.questRows(view), pick: { options: [['story', 'Cốt truyện'], ['open', 'Việc vặt chưa xong'], ['done', 'Việc vặt đã xong']], value: view, on: (v) => showQuests(v as 'story' | 'open' | 'done') }, buttons: [...(view === 'open' && game.current() ? [['Bỏ qua việc đầu danh sách', () => { game.skipSide(); showQuests('open'); }] as [string, () => void]] : []), ['Quay lại', () => pause(true)], ['Quậy tiếp', () => pause(false)]] });
}
/** Pick another map from the pause screen. Maps open one after another. */
function showMaps(sel: string) {
  const m = MAPS.find((q) => q.id === sel)!, open = isOpen(m.id);
  sheet({ title: 'Đổi map', lead: open ? 'Tiến trình mỗi map được lưu riêng, đi rồi quay lại vẫn còn.' : `Chưa mở khoá: xong map ${needs(m.id)} trước đã.`, pick: { options: MAPS.map((q, i): [string, string] => [q.id, `${isOpen(q.id) ? '' : '🔒 '}${i + 1}. ${q.name}`]), value: sel, on: showMaps }, buttons: [[open ? (m.id === here.id ? 'Ở lại map này' : 'Đi tới map này') : 'Chưa mở', () => { if (!open) return; if (m.id === here.id) { pause(false); return; } game.save(); goTo(m.id); }], ['Quay lại', () => pause(true)]] });
}
function pause(p: boolean) {
  if (teaching) return;
  if (p && held) { held = false; el.turn.hidden = true; } // the pause sheet takes over from the hint
  if (map.big) { showMap(false); if (!p) return; }
  if (!game.started || game.over) return; game.paused = p; pauseAudio(p);
  const rest = (top: [string, string][]) => sheet({ title: pals && game.mapId === 'quanmot' ? 'Bảng điểm phòng' : 'Nghỉ tí', lead: 'Chó cũng cần nghỉ. Tiến trình đã được lưu.', rows: [...(pals?.list() ?? []), ...game.summary(), ...top], buttons: [['Quậy tiếp', () => pause(false)], ['Nhiệm vụ', () => showQuests('story')], ['Đổi map', () => showMaps(here.id)], ['Về trang chủ', () => { game.save(); location.reload(); }]] });
  const mine = (): [string, string][] => [['— Bảng điểm map này —', ''], ...fmt(mapBoard(game.mapId, 5))];
  if (p) { game.save(); rest(mine()); if (game.mapId !== 'quanmot' && signedIn()) void topScores(game.mapId).then((t) => { if (game.paused && t.length) rest([...mine(), ['— Bảng điểm online —', ''], ...t.map((q, i): [string, string] => [`${i + 1}. ${q.name}`, `${q.score.toLocaleString('vi-VN')} điểm`])]); }); } else sheet(null);
  if (p) game.save(); else void goWide();
}

/** Phones play sideways and fullscreen. Browsers only allow it from a tap, and may refuse (iPhone, links opened inside other apps): then the hint asks. */
let settled = false, held = false, stay = false;
type Old = { webkitRequestFullscreen?(): void; webkitFullscreenElement?: Element };
const isFull = () => !!(document.fullscreenElement ?? (document as Old).webkitFullscreenElement);
async function goWide() {
  if (!touch) return; settled = false; const r = document.documentElement;
  try {
    if (!isFull()) await (r.requestFullscreen ? r.requestFullscreen({ navigationUI: 'hide' }) : (r as Old).webkitRequestFullscreen?.());
    if (!stay) await (screen.orientation as { lock?(o: string): Promise<void> } | undefined)?.lock?.('landscape');
  } catch { /* not allowed here: the game goes on */ }
  setTimeout(() => { settled = true; }, 400); // the page may still be turning
}
/** Holds the game while a phone is upright, until it is turned or the player picks upright. */
function turnHint() {
  const on = settled && !stay && H > W && game.started && !game.over && (held || !game.paused);
  if (on !== held) { held = on; el.turn.hidden = !on; game.paused = on; pauseAudio(on); }
}
el.stay.onclick = () => { stay = true; turnHint(); };
// Back gesture: do not force it, wait on the pause sheet. Its button goes fullscreen again.
for (const n of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(n, () => { if (touch && !isFull()) pause(true); });
el.pause.onclick = () => pause(!game.paused);
initInput(canvas, () => game.started && !game.paused && !game.over, () => (map.big ? showMap(false) : pause(!game.paused)), () => { if (map.big || !game.paused) showMap(!map.big); }, () => { if (game.started && !game.paused) game.setView(!game.fps, true); });
el.view.onclick = () => { if (game.started && !game.paused) game.setView(!game.fps, true); el.view.blur(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });

const dressing = document.querySelector<HTMLElement>('#dressing')!, foot = document.querySelector<HTMLElement>('.foot')!;
el.quests.querySelector('button')!.onclick = () => game.skipSide();
const boardBtn = document.querySelector<HTMLButtonElement>('#boards')!;
const showBoards = (v = 'all') => sheet({ title: 'Bảng điểm', lead: v === 'all' ? 'Tổng điểm tốt nhất của mỗi chú chó trên mọi map (trên máy này).' : `Điểm tốt nhất trên map ${MAPS.find((m) => m.id === v)!.name} (trên máy này).`, rows: fmt(v === 'all' ? totalBoard() : mapBoard(v)), pick: { options: [['all', 'Tổng tất cả các map'], ...MAPS.map((m): [string, string] => [m.id, m.name])], value: v, on: showBoards }, buttons: [['Đóng', () => sheet(null)]] });
boardBtn.onclick = () => showBoards();
mountDress(dressing, (d) => game.restyle(d), () => { dressing.hidden = true; foot.hidden = false; game.dressing = false; el.title.classList.remove('dress'); 
dressBtn.hidden = locked(); });
const dressBtn = document.querySelector<HTMLButtonElement>('#dress')!;
// Drag anywhere outside the panel to look around the dog: sideways walks around it, up and down raises or lowers the camera.
{ let id = -1, px = 0, py = 0;
  el.title.addEventListener('pointerdown', (e) => { if (!game.dressing || id >= 0 || (e.target as HTMLElement).closest('#dressing, button, input')) return; id = e.pointerId; px = e.clientX; py = e.clientY; el.title.setPointerCapture(id); });
  el.title.addEventListener('pointermove', (e) => { if (e.pointerId !== id) return; game.dressA -= (e.clientX - px) * 0.012; game.dressH = Math.max(-0.2, Math.min(1.2, game.dressH + (e.clientY - py) * 0.006)); px = e.clientX; py = e.clientY; });
  for (const n of ['pointerup', 'pointercancel']) el.title.addEventListener(n, (e) => { if ((e as PointerEvent).pointerId === id) id = -1; });
}
dressBtn.hidden = locked(); dressBtn.onclick = () => { game.dressA = game.dog.yaw; game.dressH = 0; dressing.hidden = false; foot.hidden = true; game.dressing = true; el.title.classList.add('dress'); };
el.go.onclick = () => { mark('tap start'); account.hide(); startAudio(); el.title.hidden = true; el.hud.hidden = false; game.start(); chapter(intro); if (together) { keep('doggy.ten', el.name.value); game.gang = pals = new Pals(game, here.id, cleanName(el.name.value)); } void goWide(); sfx.bark(1, 0.8, 0.15); sfx.bark(1.05, 0.8, 0.42); };

let last = 0, slow = 0, frames = 0, auto = true, first = false;
function frame(now: number) {
  if (auto) requestAnimationFrame(frame);
  const real = Math.min(0.25, (now - last) / 1000), dt = Math.min(0.05, real); last = now;
  if (innerWidth !== W || innerHeight !== H) resize(); // some phones report the old size in the resize event
  pals?.tick(real); turnHint(); if (!game.paused) { readInput(); game.step(dt); }
  renderer.render(game.scene, camera); if (game.started) map.draw(game); if (!first) { first = true; mark('first frame'); } perfTick(real, game.dog.x, game.dog.z, renderer.info.render.triangles, renderer.info.render.calls, game.started); tickFloats(game.paused ? 0 : dt, camera, W, H);
  // Drop resolution on phones that cannot keep up.
  if (game.started && !game.paused && ++frames > 40) { slow = slow * 0.97 + (real > 1 / 45 ? 1 : 0) * 0.03; if (slow > 0.6 && eff() > 0.8) { ratio = Math.max(0.8, eff() * 0.78); slow = 0; frames = 0; resize(); } }
}
document.fonts.ready.then(() => { mark('button ready'); el.go.disabled = false; el.go.textContent = game.hasSave() ? 'Quậy tiếp' : here.go; });
requestAnimationFrame(frame);

// Hook for the automated play-through in tools/ (step the clock by hand, no waiting).
(window as unknown as Record<string, unknown>).__doggy = {
  game, input, fakeStick, banner, clearFloats, marks,
  map, manual() { auto = false; },
  run(sec: number, each?: () => void) { for (let t = 0; t < sec; t += 1 / 30) { each?.(); pals?.tick(1 / 30); turnHint(); if (!game.paused) { readInput(); game.step(1 / 30); } tickFloats(1 / 30, camera, W, H); } },
  draw() { renderer.render(game.scene, camera); if (game.started) { map.draw(game); map.draw(game); } return { calls: renderer.info.render.calls, tris: renderer.info.render.triangles }; },
};
