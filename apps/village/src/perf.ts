/** Timing log for any browser (desktop or phone). Add ?perf to the address (or set localStorage doggy.perf) and a small panel shows
 *  how long the page took to get ready and which frames were slow and where. Click "copy" to paste the numbers to someone. */
export const on = /[?&]perf\b/.test(location.search) || localStorage.getItem('doggy.perf') === '1';
const marks: [string, number][] = [];
export function mark(name: string) { if (on) marks.push([name, Math.round(performance.now())]); }
mark('script');

type Slow = { ms: number; at: number; where: string; tris: number; calls: number };
const slow: Slow[] = [], win: number[] = [];
let box: HTMLPreElement | null = null, frames = 0, hitches = 0, last = '', mapId = '';

export function initPerf(map: string) {
  if (!on) return; mapId = map;
  const wrap = document.createElement('div'); wrap.style.cssText = 'position:fixed;left:4px;top:4px;z-index:99;font:10px/1.25 monospace;color:#0f0;background:#000b;padding:4px 6px;border-radius:6px;max-width:70vw;pointer-events:none;white-space:pre';
  box = document.createElement('pre'); box.style.margin = '0'; wrap.append(box);
  const b = document.createElement('button'); b.textContent = 'copy'; b.style.cssText = 'pointer-events:auto;font:10px monospace;margin-top:3px'; b.onclick = () => { void navigator.clipboard?.writeText(report()); b.textContent = 'copied'; };
  wrap.append(b); document.body.append(wrap);
}

/** Call once per frame with the real frame time, the player's place and the renderer's counters. */
export function tick(real: number, x: number, z: number, tris: number, calls: number, started: boolean) {
  if (!on || !started) return; frames++;
  const ms = real * 1000; win.push(ms); if (win.length > 120) win.shift();
  if (ms > 50) { hitches++; slow.push({ ms: Math.round(ms), at: Math.round(performance.now() / 100) / 10, where: `${x.toFixed(0)},${z.toFixed(0)}`, tris, calls }); slow.sort((a, b) => b.ms - a.ms); if (slow.length > 8) slow.pop(); }
  if (frames % 15 === 0 && box) { last = report(); box.textContent = last; }
}

function report() {
  const s = [...win].sort((a, b) => a - b), avg = win.length ? win.reduce((a, b) => a + b, 0) / win.length : 0, p95 = s[Math.floor(s.length * 0.95)] ?? 0;
  const lines = [`map ${mapId}  ${innerWidth}x${innerHeight} @${devicePixelRatio}x  ${navigator.hardwareConcurrency} cores`, `fps ${avg ? (1000 / avg).toFixed(0) : '-'}  avg ${avg.toFixed(1)} ms  p95 ${p95.toFixed(1)} ms  hitches>50ms ${hitches}`,
    'boot: ' + marks.map(([n, t], i) => `${n} ${t}${i ? ` (+${t - marks[i - 1][1]})` : ''}`).join(' | ')];
  if (slow.length) lines.push('slowest: ' + slow.map((q) => `${q.ms}ms @${q.at}s (${q.where}) ${q.tris}t/${q.calls}c`).join('; '));
  return lines.join('\n');
}
