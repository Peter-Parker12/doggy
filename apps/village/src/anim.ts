import type { Rig } from './rig';

export type DogMode = 'idle' | 'move' | 'eat' | 'pee' | 'poop' | 'sleep' | 'beg' | 'sit' | 'hit' | 'howl' | 'drink' | 'jump' | 'lick' | 'nuzzle' | 'groom' | 'growl' | 'lunge' | 'dazed' | 'crawl' | 'dig';
export interface DogPose { mode: DogMode; t: number; phase: number; speed: number; bark: number; look: number; happy: number; vy: number; land: number; tilt: number }
export const newPose = (): DogPose => ({ mode: 'idle', t: 0, phase: 0, speed: 0, bark: 0, look: 0, happy: 1, vy: 0, land: 0, tilt: 0 });

export function poseDog(r: Rig, p: DogPose, dt: number) {
  p.t += dt; const t = p.t, s = Math.sin; let y = 0, k = 16;
  const wag = s(t * (6 + p.happy * 7)) * 0.28 * p.happy;
  r.set('body'); r.set('neck'); r.set('head', 0, p.look); r.set('jaw'); r.set('tail', -0.2, wag, wag); r.set('tail2', 0, wag);
  r.set('earL', 0, 0, 0); r.set('earR', 0, 0, 0);
  for (const n of ['FL', 'FR', 'BL', 'BR']) { r.set(n); r.set(n + '2'); }
  if (p.mode === 'idle') { r.set('body', s(t * 2) * 0.012); r.set('neck', s(t * 2) * 0.03); }
  if (p.mode === 'move') {
    k = 45; const run = Math.min(1, Math.max(0, (p.speed - 2.8) / 2)), gal = Math.min(1, Math.max(0, (p.speed - 6) / 2)); p.phase += dt * (5.5 + p.speed * (2.15 - gal * 0.25)); const a = p.phase, A = 0.5 + run * 0.5 + gal * 0.3;
    const g = run > 0.5 ? { FL: 0, FR: 0.5, BL: Math.PI, BR: Math.PI + 0.5 } : { FL: 0, BR: 0, FR: Math.PI, BL: Math.PI };
    for (const [n, o] of Object.entries(g)) { r.set(n, s(a + o) * A); r.set(n + '2', (n[0] === 'F' ? -1 : 1) * Math.max(0, Math.cos(a + o)) * -0.7 * (n[0] === 'F' ? -1 : 1)); }
    r.set('body', run * s(a) * (0.13 + gal * 0.14)); y = Math.abs(s(a)) * (0.02 + run * 0.06 + gal * 0.06) - gal * 0.04; r.set('neck', 0.12 * run - run * s(a) * 0.1); r.set('jaw', run * 0.45);
    r.set('earL', -0.5 * run + s(a) * 0.15, 0, 0); r.set('earR', -0.7 * run + s(a) * 0.2, 0, 0); r.set('tail', -0.4 * run, wag, wag);
  }
  if (p.mode === 'jump') { // stretched on the way up, reaching for the ground on the way down
    k = 20; const u = Math.max(-1, Math.min(1, p.vy / 5)); r.set('body', -0.45 * u); r.set('neck', 0.25 * u); r.set('jaw', 0.5); for (const n of ['FL', 'FR']) { r.set(n, u > 0 ? -1.25 : -0.55); r.set(n + '2', u > 0 ? 0.5 : 0); } for (const n of ['BL', 'BR']) { r.set(n, u > 0 ? 1.15 : -0.2); r.set(n + '2', u > 0 ? 0.35 : 0.7); }
    r.set('earL', 0.5 * u, 0, 0.5); r.set('earR', 0.5 * u, 0, -0.5); r.set('tail', -0.9 * u);
  }
  if (p.tilt && (p.mode === 'idle' || p.mode === 'move' || p.mode === 'jump')) r.want.head[0] += p.tilt; // first person: the nose follows the eyes
  let lap = 0;
  if (p.mode === 'lick') { // up on the hind legs, paws on whoever it is
    y = 0.1; lap = 0.5 + 0.5 * s(t * 15); r.set('body', -0.98); r.set('BL', 0.95); r.set('BR', 0.95); r.set('BL2', -0.1); r.set('BR2', -0.1); r.set('FL', -0.75 + s(t * 6) * 0.08); r.set('FR', -0.75 - s(t * 6) * 0.08); r.set('neck', 0.35); r.set('head', 0.2 - lap * 0.4, s(t * 4) * 0.2); r.set('jaw', 0.55); r.set('tail', 0, s(t * 22) * 0.7, s(t * 22) * 0.4);
  }
  if (p.mode === 'nuzzle') { lap = 0.5 + 0.5 * s(t * 14); r.set('neck', 0.3); r.set('head', 0.12 - lap * 0.38, s(t * 3) * 0.15); r.set('jaw', 0.5); r.set('tail', 0, s(t * 20) * 0.6, s(t * 20) * 0.3); }
  if (p.mode === 'groom') { // the yoga pose every dog owner knows
    y = -0.17; lap = 0.5 + 0.5 * s(t * 13); r.set('body', -0.42, 0, -0.3); r.set('BL', -0.7, 0, 2.55 + s(t * 5) * 0.08); r.set('BL2', 0.1); r.set('BR', -1.2, 0, -0.2); r.set('BR2', 1.2); r.set('FR', 0.42); r.set('FL', 0.35, 0, 0.2); r.set('neck', 0.95, 0.75, 0.1); r.set('head', 0.55 - lap * 0.35, 0.65, 0.2); r.set('jaw', 0.5); r.set('tail', 0.3);
  }
  r.bones.tongue.scale.set(lap ? 1 : 0.01, lap ? 1 : 0.01, lap ? 0.45 + lap * 0.95 : 0.01);
  if (p.land > 0) { p.land -= dt; y -= 0.1; k = 30; }
  if (p.mode === 'eat' || p.mode === 'drink') { r.set('body', 0.2); y = -0.04; r.set('neck', 1.05 + s(t * 14) * 0.07); r.set('head', 0.1); r.set('jaw', 0.25 + s(t * 14) * 0.3); r.set('FL', -0.35); r.set('FR', -0.35); }
  if (p.mode === 'pee') { r.set('BL', 0.25, 0, 1.25); r.set('BL2', -0.7); r.set('body', -0.04, 0, -0.14); r.set('neck', -0.25); r.set('head', -0.15, -0.5, 0.12); r.set('BR', 0, 0, 0.14); r.set('tail', -0.9); }
  if (p.mode === 'poop') { const q = s(t * 38) * 0.02; y = -0.12 + q * 0.3; r.set('body', -0.5, q); r.set('neck', 0.25); r.set('head', 0.12, p.look, q * 3); for (const n of ['BL', 'BR']) { r.set(n, -0.55); r.set(n + '2', 1.25); } r.set('FL', 0.45); r.set('FR', 0.45); r.set('tail', -1.3); r.set('earL', -0.6, 0, 0.3); r.set('earR', -0.6, 0, -0.3); }
  if (p.mode === 'sleep') { y = -0.3 + s(t * 1.8) * 0.012; r.set('body', 0.04, 0, 0.1); for (const n of ['FL', 'FR']) r.set(n, -1.45); for (const n of ['BL', 'BR']) { r.set(n, -1.25); r.set(n + '2', 0.3); } r.set('neck', 0.85); r.set('head', -0.6, 0.35, 0.15); r.set('tail', 0.7, 0.9); r.set('jaw', Math.max(0, s(t * 1.8)) * 0.2); }
  if (p.mode === 'beg' || p.mode === 'sit' || p.mode === 'howl' || p.mode === 'dazed') {
    y = -0.13; r.set('body', -0.72); r.set('BL', -0.8, 0, 0.15); r.set('BR', -0.8, 0, -0.15); r.set('BL2', 1.5); r.set('BR2', 1.5); r.set('FL', 0.66); r.set('FR', 0.66); r.set('neck', 0.35); r.set('head', 0.3 + s(t * 2) * 0.03, p.look, s(t * 0.9) * 0.12);
    if (p.mode === 'beg') { r.set('FL', -0.9 + s(t * 12) * 0.35); r.set('FR', -0.9 + s(t * 12 + 1) * 0.35); r.set('FL2', -0.9); r.set('FR2', -0.9); r.set('head', 0.1, p.look, 0.3); }
    if (p.mode === 'dazed') { r.set('head', 0.2 + s(t * 6) * 0.25, Math.cos(t * 6) * 0.35, s(t * 6) * 0.35); r.set('jaw', 0.5); r.set('body', -0.66, 0, s(t * 3) * 0.1); }
    if (p.mode === 'howl') { r.set('neck', -0.35); r.set('head', -0.55); r.set('jaw', 0.55); }
  }
  if (p.mode === 'growl') { k = 22; y = -0.07 + s(t * 45) * 0.006; r.set('body', 0.2, s(t * 45) * 0.02); r.set('neck', 0.3); r.set('head', -0.35); r.set('jaw', 0.35); r.set('tail', -0.7); r.set('FL', -0.5); r.set('FR', -0.5); r.set('BL', -0.3); r.set('BR', -0.3); r.set('earL', -0.8, 0, 0.3); r.set('earR', -0.8, 0, -0.3); }
  if (p.mode === 'lunge') { k = 40; y = 0.05; r.set('body', -0.12); r.set('neck', 0.25); r.set('head', -0.25); r.set('jaw', 0.85 * Math.abs(s(t * 11))); for (const n of ['FL', 'FR']) r.set(n, -1.1); for (const n of ['BL', 'BR']) r.set(n, 0.95); r.set('tail', -0.7); }
  if (p.mode === 'dig') { k = 40; const a = s(t * 24); y = -0.05; r.set('body', 0.32); r.set('neck', 0.5); r.set('head', 0.25, s(t * 5) * 0.2); r.set('FL', -0.8 + a * 0.7); r.set('FR', -0.8 - a * 0.7); r.set('BL', -0.3, 0, 0.2); r.set('BR', -0.3, 0, -0.2); r.set('tail', -0.4, s(t * 20) * 0.6); }
  if (p.mode === 'crawl') { // belly to the ground, under a parked car
    k = 26; p.phase += dt * (1 + p.speed * 3.2); const a = s(p.phase); y = -0.2; r.set('body', 0.03, a * 0.1); r.set('neck', 0.95); r.set('head', -0.85); r.set('tail', 1.2); r.set('earL', -0.7); r.set('earR', -0.7);
    for (const [n, o] of [['FL', 1], ['BR', 1], ['FR', -1], ['BL', -1]] as const) { const f = n[0] === 'F'; r.set(n, (f ? -1.1 : -1) + a * o * 0.4, 0, (n[1] === 'L' ? 1 : -1) * 0.35); r.set(n + '2', f ? 0.2 : 1.4); }
  }
  if (p.mode === 'hit') { r.set('body', 0, 0, s(t * 30) * 0.18); r.set('head', 0, s(t * 26) * 0.5, 0); r.set('tail', 1.1); y = -0.1; for (const n of ['FL', 'FR', 'BL', 'BR']) r.set(n, 0, 0, n[1] === 'L' ? 0.25 : -0.25); }
  if (p.bark > 0) { p.bark -= dt; const b = Math.max(0, p.bark) / 0.22; r.set('neck', -0.45 * b); r.set('head', -0.15); r.set('jaw', 0.85 * b); y += 0.05 * b; k = 40; }
  r.ease(dt, k);
  const b = r.bones.body.position; r.offset('body', b.y - 0.42 + (y - (b.y - 0.42)) * (1 - Math.exp(-k * dt)));
  r.bones.lid.scale.setScalar(p.mode === 'sleep' || t % 3.7 < 0.11 ? 1 : 0.01);
}

export function poseGoose(r: Rig, p: DogPose, dt: number) {
  p.t += dt; const t = p.t, s = Math.sin; let y = 0, k = 16;
  const wings = (a: number) => { r.set('wingL', 0, 0, a); r.set('wingR', 0, 0, -a); };
  r.set('body', 0, 0, 0); r.set('neck', -0.05 + s(t * 1.6) * 0.03); r.set('neck2', 0.05); r.set('head', 0.05, s(t * 0.8) * 0.5); r.set('jaw'); wings(0.05); r.set('legL'); r.set('legR');
  if (p.mode === 'move') { k = 30; p.phase += dt * (6 + p.speed * 1.6); const a = s(p.phase); r.set('body', 0, 0, a * 0.13); r.set('legL', a * 0.6); r.set('legR', -a * 0.6); r.set('head', 0.05 + a * 0.1); }
  if (p.mode === 'growl') { k = 20; r.set('body', 0.15); r.set('neck', 0.95); r.set('neck2', 0.55 + s(t * 30) * 0.05); r.set('head', -1.4); r.set('jaw', 0.6); wings(1.35 + s(t * 22) * 0.2); }
  if (p.mode === 'lunge') { k = 40; p.phase += dt * 26; const a = s(p.phase); y = 0.06; r.set('body', 0.1, 0, a * 0.1); r.set('neck', 1.15); r.set('neck2', 0.3); r.set('head', -1.4); r.set('jaw', 0.7); wings(1.5 + s(t * 34) * 0.6); r.set('legL', a); r.set('legR', -a); }
  if (p.mode === 'dazed') { y = -0.2; r.set('body', -0.1, 0, s(t * 3) * 0.12); r.set('neck', s(t * 5) * 0.45, 0, Math.cos(t * 5) * 0.45); r.set('neck2', 0.4); r.set('jaw', 0.4); wings(0.75); r.set('legL', -1.3); r.set('legR', -1.3); }
  if (p.mode === 'hit') { k = 30; r.set('body', -0.3, 0, s(t * 30) * 0.2); r.set('neck', -0.5); r.set('jaw', 0.8); wings(1.2 + s(t * 40) * 0.5); }
  if (p.mode === 'sit') { y = -0.24; r.set('neck', 0.5); r.set('neck2', 0.6); r.set('head', -0.5); r.set('legL', -1.4); r.set('legR', -1.4); }
  if (p.bark > 0) { p.bark -= dt; r.set('neck', -0.3); r.set('head', -0.3); r.set('jaw', 0.8); k = 30; }
  r.ease(dt, k); const b = r.bones.body.position; r.offset('body', b.y - 0.42 + (y - (b.y - 0.42)) * (1 - Math.exp(-k * dt)));
}

export type ManMode = 'idle' | 'walk' | 'chase' | 'startle' | 'slip' | 'sit' | 'sweep' | 'phone' | 'throw' | 'tray' | 'laugh' | 'sneak';
export function poseMan(r: Rig, m: { mode: ManMode; t: number; phase: number; speed: number; hold?: string }, dt: number) {
  m.t += dt; const t = m.t, s = Math.sin; let y = 0, k = 14, rx = 0;
  r.set('body', 0, 0, s(t * 1.7) * 0.015); r.set('head', 0, s(t * 0.6) * 0.25); r.set('armL', 0, 0, 0.12); r.set('armR', 0, 0, -0.12); r.set('foreL', -0.2); r.set('foreR', -0.2); r.set('legL'); r.set('legR');
  if (m.mode === 'walk' || m.mode === 'chase') {
    k = 30; m.phase += dt * (3.2 + m.speed * 1.9); const a = s(m.phase), A = m.mode === 'chase' ? 0.95 : 0.55; r.set('legL', a * A); r.set('legR', -a * A); y = Math.abs(Math.cos(m.phase)) * 0.05;
    r.set('armL', -a * A, 0, 0.12); r.set('armR', a * A, 0, -0.12); r.set('head');
    if (m.mode === 'chase') { r.set('body', 0.22); r.set('armR', -2.5 + s(t * 14) * 0.25, 0, -0.2); r.set('foreR', -0.4); }
  }
  if (m.mode === 'sneak') { k = 18; m.phase += dt * 5; const a = s(m.phase); y = -0.1; r.set('body', 0.5); r.set('head', -0.3, s(t * 2.2) * 0.7); r.set('legL', a * 0.7 - 0.3); r.set('legR', -a * 0.7 - 0.3); r.set('armL', -1.2 + a * 0.2, 0, 0.2); r.set('armR', -1.2 - a * 0.2, 0, -0.2); r.set('foreL', -1.1); r.set('foreR', -1.1); }
  if (m.hold === 'tray' && m.mode !== 'startle' && m.mode !== 'slip') { r.set('armL', -0.75, 0, 0.1); r.set('armR', -0.75, 0, -0.1); r.set('foreL', -0.75); r.set('foreR', -0.75); }
  if (m.hold === 'phone' && (m.mode === 'walk' || m.mode === 'idle')) { r.set('armR', -0.85, 0.3, 0.1); r.set('foreR', -1.0); r.set('head', 0.45); }
  if (m.mode === 'sweep') { r.set('body', 0.25, s(t * 2.4) * 0.3); r.set('armL', -0.9, 0, -0.2); r.set('armR', -0.8, 0, 0.2); r.set('foreL', -0.4); r.set('foreR', 0.1); r.set('head', 0.15); }
  if (m.mode === 'startle') { k = 24; y = Math.max(0, s(Math.min(1, m.t * 3.4) * Math.PI)) * 0.4; r.set('armL', 0, 0, 2.5); r.set('armR', 0, 0, -2.5); r.set('body', -0.2); r.set('head', -0.1); r.set('legL', 0, 0, 0.3); r.set('legR', 0, 0, -0.3); }
  if (m.mode === 'laugh') { k = 24; y = Math.abs(s(t * 11)) * 0.035; r.set('body', 0.12 + s(t * 11) * 0.05, 0, s(t * 5.5) * 0.12); r.set('head', -0.15, 0, s(t * 5.5) * 0.18); r.set('armL', -0.5, 0, 0.75 + s(t * 11) * 0.2); r.set('armR', -0.5, 0, -0.75 - s(t * 11) * 0.2); r.set('foreL', -0.8); r.set('foreR', -0.8); }
  if (m.mode === 'throw') { k = 26; r.set('armR', m.t < 0.22 ? -3 : -0.8, 0, -0.1); r.set('body', m.t < 0.22 ? -0.2 : 0.35); }
  if (m.mode === 'slip') { k = 22; const u = m.t; rx = u < 1.9 ? -1.45 : 0; y = u < 0.5 ? s((u / 0.5) * Math.PI) * 0.75 : u < 1.9 ? 0.12 : 0; r.set('armL', s(u * 22) * 0.5, 0, 2); r.set('armR', -s(u * 22) * 0.5, 0, -2); r.set('legL', -0.9 + s(u * 16) * 0.3); r.set('legR', -0.5 - s(u * 16) * 0.3); }
  if (m.mode === 'sit') { y = -0.4; r.set('legL', -1.45, 0, 0.1); r.set('legR', -1.45, 0, -0.1); r.set('armR', -0.9 + s(t * 5) * 0.2); r.set('foreR', -0.9); r.set('armL', -0.5); r.set('foreL', -0.7); }
  r.set('root', rx); r.ease(dt, k);
  const p = r.bones.root.position; r.offset('root', p.y + (y - p.y) * (1 - Math.exp(-k * dt)));
}
