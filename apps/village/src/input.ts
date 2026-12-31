import { el } from './ui';

/** Touch first: left half is a floating stick, right half drags the camera, buttons sit under the right thumb. */
export const input = { x: 0, y: 0, mag: 0, look: 0, lookY: 0, lookAt: 0, locked: false, gallop: false, press: { act: false, bark: false, pee: false, poop: false, lick: false, jump: false, bite: false } };
const keys = new Set<string>();
let stickId = -1, ox = 0, oy = 0, lookId = -1, lx = 0, ly = 0, sx = 0, sy = 0;
const R = 52;

export function initInput(canvas: HTMLElement, active: () => boolean, onPause: () => void, onMap: () => void, onView: () => void) {
  canvas.addEventListener('pointerdown', (e) => {
    if (!active()) return;
    if (e.pointerType !== 'mouse' && e.clientX < innerWidth * 0.5 && stickId < 0) {
      stickId = e.pointerId; ox = Math.max(70, e.clientX); oy = Math.min(innerHeight - 70, e.clientY);
      el.stick.style.cssText = `left:${ox - 62}px;top:${oy - 62}px;bottom:auto`; move(e.clientX, e.clientY);
    } else if (lookId < 0) { lookId = e.pointerId; lx = e.clientX; ly = e.clientY; }
    try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic events */ }
  });
  const move = (x: number, y: number) => { let dx = x - ox, dy = y - oy; const d = Math.hypot(dx, dy), k = d > R ? R / d : 1; dx *= k; dy *= k; sx = dx / R; sy = -dy / R; el.knob.style.transform = `translate(${dx}px,${dy}px)`; };
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId === stickId) move(e.clientX, e.clientY);
    else if (e.pointerId === lookId) { input.look -= (e.clientX - lx) * 0.0062; input.lookY += (e.clientY - ly) * 0.003; lx = e.clientX; ly = e.clientY; input.lookAt = performance.now(); }
  });
  // Desktop first person: click the picture to steer with the mouse, Esc to let go.
  canvas.addEventListener('click', () => { if (active() && matchMedia('(pointer: fine)').matches && !document.pointerLockElement) { try { void (canvas.requestPointerLock() as unknown as Promise<void> | undefined)?.catch?.(() => {}); } catch { /* not allowed here: dragging still works */ } } });
  document.addEventListener('pointerlockchange', () => { input.locked = document.pointerLockElement === canvas; lookId = -1; });
  document.addEventListener('mousemove', (e) => { if (!input.locked || !active()) return; input.look -= e.movementX * 0.0026; input.lookY += e.movementY * 0.0022; input.lookAt = performance.now(); });
  const up = (e: PointerEvent) => { if (e.pointerId === stickId) { stickId = -1; sx = sy = 0; el.stick.style.cssText = ''; el.knob.style.transform = ''; } if (e.pointerId === lookId) lookId = -1; };
  // Turning the phone moves everything under the thumbs: let go of the stick.
  matchMedia('(orientation: portrait)').addEventListener('change', () => { stickId = lookId = -1; sx = sy = 0; el.stick.style.cssText = el.knob.style.transform = ''; });
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  for (const k of ['act', 'bark', 'pee', 'poop', 'lick', 'jump', 'bite'] as const) {
    const b = el[k];
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.classList.add('on'); if (active()) input.press[k] = true; });
    for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, () => b.classList.remove('on'));
    b.addEventListener('click', (e) => { if (e.detail === 0 && active()) input.press[k] = true; });
  }
  addEventListener('keydown', (e) => {
    if (e.code === 'Escape') return onPause(); if (e.code === 'KeyM' && !e.repeat) return onMap(); if (e.code === 'KeyV' && !e.repeat) return onView();
    if (!active() || e.repeat) return;
    if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); // arrows do nothing, but must not scroll the page
    keys.add(e.code);
    if ((e.target as HTMLElement)?.tagName === 'BUTTON') (e.target as HTMLElement).blur();
    if (e.code === 'Space') input.press.jump = true; if (e.code === 'KeyJ' || e.code === 'Enter') input.press.act = true;
    if (e.code === 'KeyK') input.press.bite = true; if (e.code === 'KeyL') input.press.bark = true; if (e.code === 'KeyU') input.press.pee = true; if (e.code === 'KeyI') input.press.poop = true; if (e.code === 'KeyO') input.press.lick = true;
  });
  addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); });
  for (const n of ['contextmenu', 'gesturestart', 'dblclick', 'selectstart']) addEventListener(n, (e) => e.preventDefault());
}
export function readInput() {
  const k = (a: string, b: string) => (keys.has(a) || keys.has(b) ? 1 : 0);
  let x = sx, y = sy;
  const kx = k('KeyD', '') - k('KeyA', ''), ky = k('KeyW', '') - k('KeyS', ''); // WASD only
  if (kx || ky) { const d = Math.hypot(kx, ky), m = 1; x = (kx / d) * m; y = (ky / d) * m; }
  input.gallop = keys.has('ShiftLeft') || keys.has('ShiftRight') || (!kx && !ky && Math.hypot(sx, sy) > 0.97); // keys: hold Shift. Touch: push the stick to its very edge
  const d = Math.hypot(x, y); input.mag = d < 0.14 ? 0 : Math.min(1, d); input.x = x; input.y = y;
}
/** Used by the automated play-through. */
export const fakeStick = (x: number, y: number) => { sx = x; sy = y; };
