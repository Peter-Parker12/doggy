import * as THREE from 'three';

const $ = <T extends HTMLElement>(q: string) => document.querySelector(q) as T;
export const el = { hud: $('#hud'), title: $('#title'), go: $<HTMLButtonElement>('#go'), how: $('#how'), rank: $('#rank'), pts: $('#pts b'), combo: $('#combo'), job: $('#job'), quests: $('#quests'), act: $('#act'), pee: $('#pee'), poop: $('#poop'), bark: $('#bark'), jump: $('#jump'), lick: $('#lick'), bite: $('#bite'), beat: $('#beat'), beatNow: $('#beat .now'), mute: $('#mute'), pause: $('#pause'), sheet: $('#sheet'), edge: $('#edge'), fade: $('#fade'), talk: $('#talk'), stick: $('#stick'), map: $('#map'), view: $('#view'), lids: $('#lids'), foe: $('#foe'), pick: $('#pick'), where: $('#where'), mode: $('#mode'), name: $<HTMLInputElement>('#name'), turn: $('#turn'), stay: $('#stay'), knob: $('#stick i') };

const svg = (p: string) => `<svg viewBox="0 0 40 40" aria-hidden="true">${p}</svg>`;
export const ICON: Record<string, string> = {
  bark: svg('<path d="M6 16h7l10-8v24l-10-8H6zM29 14c3 3 3 9 0 12M33 9c6 6 6 16 0 22"/>'),
  pee: svg('<path d="M20 5c7 9 11 14 11 20a11 11 0 0 1-22 0c0-6 4-11 11-20z"/><path d="M15 26c0 3 2 5 5 5"/>'),
  poop: svg('<path d="M20 5c4 3 5 6 2 9 6 0 8 6 4 9 7 1 8 11 0 11H14c-8 0-7-10 0-11-4-3-3-8 2-9 4-1 5-4 4-9z"/>'),
  lick: svg('<path d="M6 11c7 5 21 5 28 0M13 14v11a7 7 0 0 0 14 0V14M20 16v9"/>'),
  jump: svg('<path d="M5 33h30M8 26C11 10 25 6 32 18M32 18l1-9M32 18l-9-1"/>'),
  dash: svg('<path d="M19 7l13 13-13 13M7 11l9 9-9 9"/>'),
  eat: svg('<path d="M13 21 21 13c-2-5 5-9 8-4 5 0 5 8-1 9l-8 8c2 5-4 9-8 5-5 0-6-8 1-10z"/>'),
  sleep: svg('<path d="M8 9h13L8 25h13M25 19h8l-8 11h8"/>'),
  beg: svg('<ellipse cx="20" cy="26" rx="8" ry="7"/><path d="M8 19v-3M15 12V8M25 12V8M32 19v-3"/>'),
  drink: svg('<path d="M5 14c5-5 10 5 15 0s10 5 15 0M5 25c5-5 10 5 15 0s10 5 15 0"/>'),
  wake: svg('<circle cx="20" cy="20" r="7"/><path d="M20 4v4M20 32v4M4 20h4M32 20h4M9 9l3 3M28 28l3 3M31 9l-3 3M12 28l-3 3"/>'),
  bite: svg('<path d="M5 12c9-6 21-6 30 0l-4 8-4-6-4 7-3-7-3 7-4-7-4 6zM8 29c8 6 16 6 24 0l-4-5-4 4-4-4-4 4-4-4z"/>'),
  heart: svg('<path d="M20 33C8 25 5 19 5 14c0-8 11-10 15-2 4-8 15-6 15 2 0 5-3 11-15 19z"/>'),
  photo: svg('<path d="M5 13h8l3-5h8l3 5h8v20H5z"/><circle cx="20" cy="22" r="6"/>'),
  talk: svg('<path d="M6 8h28v18H19l-8 7v-7H6z"/>'),
  sniff: svg('<path d="M9 14c0-6 22-6 22 0 0 9-6 12-11 12S9 23 9 14zM15 16h.1M25 16h.1M7 34c3-4 5 1 8-3M33 34c-3-4-5 1-8-3"/>'),
  dig: svg('<path d="M4 31c6 0 7-11 16-11s10 11 16 11zM14 14l-3-7M20 13V5M26 14l3-7"/>'),
  howl: svg('<path d="M10 34c0-10 2-15 8-19L30 6l-4 12c3 3 3 9 3 16M32 14c3 2 4 5 3 9"/>'),
};
const fillIcon = { on: '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l6 5V4L8 9zM17 8c2 2 2 6 0 8l1.4 1.4c3-3 3-8 0-11z"/></svg>', off: '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l6 5V4L8 9zM16 9l5 6M21 9l-5 6" stroke="#2a1510" stroke-width="2.4"/></svg>', view: '<svg viewBox="0 0 24 24"><path d="M12 5C6.5 5 2.7 9.5 1.5 12c1.2 2.5 5 7 10.500 7s9.300-4.500 10.500-7C21.300 9.500 17.500 5 12 5z"/><circle cx="12" cy="12" r="4.200" fill="#ffeec2"/><circle cx="12" cy="12" r="2"/></svg>', pause: '<svg viewBox="0 0 24 24"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>' };
for (const k of ['bark', 'pee', 'poop', 'lick', 'jump', 'bite'] as const) el[k].querySelector('.ic')!.innerHTML = ICON[k];
el.pause.innerHTML = fillIcon.pause; el.view.innerHTML = fillIcon.view;
export const muteIcon = (m: boolean) => { el.mute.innerHTML = m ? fillIcon.off : fillIcon.on; el.mute.setAttribute('aria-label', m ? 'Bật tiếng' : 'Tắt tiếng'); };

/** The fixed bite button: lit when there is something in reach to bite. */
export function setBite(ready: boolean, hot: boolean) { el.bite.classList.toggle('dim', !ready); el.bite.classList.toggle('hot', ready && hot); }
let actKey = '', card = { left: 0, right: 0, bottom: 0 };
export function setAct(label: string, icon: string, hot: boolean) {
  const k = label + icon + hot; if (k === actKey) return; actKey = k;
  el.act.querySelector('small')!.textContent = label; el.act.querySelector('.ic')!.innerHTML = ICON[icon]; el.act.classList.toggle('hot', hot);
}

interface Float { d: HTMLDivElement; at: () => THREE.Vector3; t: number; life: number; rise: number; key?: unknown }
const floats: Float[] = [], box = $('#floats'), v = new THREE.Vector3();
function add(cls: string, text: string, at: () => THREE.Vector3, life: number, rise: number, key?: unknown) {
  if (key) { const o = floats.findIndex((f) => f.key === key); if (o >= 0) { floats[o].d.remove(); floats.splice(o, 1); } }
  if (floats.length > 14) floats.shift()!.d.remove();
  const d = document.createElement('div'); d.className = cls; d.textContent = text; box.append(d); floats.push({ d, at, t: 0, life, rise, key });
}
export const pop = (text: string, p: THREE.Vector3, cls = '') => { const q = p.clone(); add('pop ' + cls, text, () => q, 1.3, 1.1); };
export const say = (who: { pos: () => THREE.Vector3; dog?: boolean }, text: string, life = 2.2) => add('say' + (who.dog ? ' dog' : ''), text, who.pos, life, 0, who);
export const clearFloats = () => { for (const f of floats.splice(0)) f.d.remove(); };
export function tickFloats(dt: number, cam: THREE.Camera, w: number, h: number) {
  for (let i = floats.length - 1; i >= 0; i--) {
    const f = floats[i]; f.t += dt;
    if (f.t > f.life) { f.d.remove(); floats.splice(i, 1); continue; }
    v.copy(f.at()); const far = v.distanceTo(cam.position); v.y += f.rise * (1 - Math.exp(-f.t * 2.5)); v.project(cam);
    const behind = v.z > 1; if ((behind && !f.rise) || far > 34) { f.d.style.opacity = '0'; continue; }
    if (behind) v.set(0, 0.3, 0); // points scored behind your back still show
    const hw = Math.min(w / 2, f.d.offsetWidth / 2 + 6), tall = f.d.offsetHeight + 6; let x = Math.max(hw, Math.min(w - hw, ((v.x + 1) / 2) * w)), y = Math.max(tall, ((1 - v.y) / 2) * h);
    if (x - hw < card.right && x + hw > card.left && y - tall < card.bottom) { if (w > h && x > card.left && card.right + hw * 2 < w) { x = card.right + hw; y = Math.max(y, 58 + tall); } else y = card.bottom + tall; } // beside the task card when lying down, under it when standing
    const s = Math.min(1, f.t * 9) * (f.rise ? 1 : Math.max(0.62, Math.min(1, 9 / far)));
    f.d.style.opacity = String(Math.min(1, (f.life - f.t) * 4)); f.d.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%) scale(${s})`;
  }
}

let bt = 0;
export function banner(a: string, b: string, ms = 1900) { const n = $('#banner'); n.querySelector('b')!.textContent = a; n.querySelector('span')!.textContent = b; (n.querySelector('span') as HTMLElement).hidden = !b; n.classList.add('on'); clearTimeout(bt); bt = window.setTimeout(() => n.classList.remove('on'), ms); }
export function talk(who: string, text: string) { el.talk.classList.toggle('on', !!text); if (text) { el.talk.querySelector('b')!.textContent = who; el.talk.querySelector('p')!.textContent = text; } }
/** White flash, then a postcard frame around the picture; null takes it away. */
export function postcard(name: string | null) { const n = $('#postcard'); n.classList.toggle('on', name !== null); if (name !== null) n.querySelector('b')!.textContent = name; }
let shownAt = 0;
el.job.onclick = () => { shownAt = el.job.classList.contains('min') ? performance.now() : 0; };
/** On a phone the explanation folds away after a while, or at once in a fight; tap the card to read it again. */
export function job(title: string, text: string, prog: string, fold = false) { card = el.job.getBoundingClientRect(); const [b, p, e] = el.job.children; if (b.textContent !== title || p.textContent !== text) shownAt = performance.now(); el.job.classList.toggle('min', fold || (Math.min(innerWidth, innerHeight) < 600 && performance.now() - shownAt > 11000)); if (b.textContent !== title) b.textContent = title; if (p.textContent !== text) p.textContent = text; if (e.textContent !== prog) e.textContent = prog; }
export function sheet(o: { title: string; lead: string; rows?: [string, string, string?][]; buttons: [string, () => void][]; pick?: { options: [string, string][]; value: string; on: (v: string) => void } } | null) {
  el.sheet.hidden = !o; if (!o) return;
  el.sheet.querySelector('select')?.remove();
  if (o.pick) { const q = document.createElement('select'), k = o.pick; q.setAttribute('aria-label', 'Chọn danh sách'); q.className = 'pick'; q.append(...k.options.map(([v, t]) => { const e = document.createElement('option'); e.value = v; e.textContent = t; e.selected = v === k.value; return e; })); q.onchange = () => k.on(q.value); el.sheet.querySelector('.lead')!.after(q); }
  el.sheet.querySelector('h2')!.textContent = o.title; el.sheet.querySelector('.lead')!.textContent = o.lead;
  el.sheet.querySelector('ul')!.replaceChildren(...(o.rows ?? []).map(([a, b, c]) => { const l = document.createElement('li'), s = document.createElement('span'), q = document.createElement('b'); s.textContent = a; q.textContent = b; l.append(s, q); if (c) { const m = document.createElement('small'); m.textContent = c; l.append(m); } return l; }));
  el.sheet.querySelector('.row')!.replaceChildren(...o.buttons.map(([t, f]) => { const b = document.createElement('button'); b.textContent = t; b.onclick = f; return b; }));
}
const bars = Object.fromEntries([...document.querySelectorAll<HTMLElement>('.bar')].map((b) => [b.dataset.k!, b]));
export function bar(k: string, val: number, low = false) { const b = bars[k]; (b.querySelector('u') as HTMLElement).style.width = val.toFixed(0) + '%'; b.classList.toggle('low', low); }
