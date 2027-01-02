import { MAPS } from './maps';

/** Local score boards: each map keeps the best score per dog name on this device (key doggy.scores.v1). */
const K = 'doggy.scores.v1';
export type Row = { name: string; score: number };
type Store = Record<string, Record<string, number>>;
const me = () => (localStorage.getItem('doggy.ten') || 'Chó ẩn danh').slice(0, 16);
function read(): Store { try { const s = JSON.parse(localStorage.getItem(K) || '{}'); return s && typeof s === 'object' ? s : {}; } catch { return {}; } }
function write(s: Store) { try { localStorage.setItem(K, JSON.stringify(s)); } catch { /* full or blocked */ } }

/** Called on every save: keeps the best score of this dog on this map. */
export function record(map: string, score: number, name = me()) {
  score = Math.floor(score); if (!(score > 0)) return;
  const s = read(), m = (s[map] ??= {}); if ((m[name] ?? 0) >= score) return; m[name] = score; write(s);
}
/** Scores made before this board existed live in the map saves: bring them in under the current name. */
function seed() {
  for (const m of MAPS) { try { const d = JSON.parse(localStorage.getItem(`doggy.${m.id}.v1`) || 'null'); if (d) record(m.id, Math.max(+d.best || 0, +d.score || 0)); } catch { /* ignore */ } }
}
const rank = (o: Record<string, number>): Row[] => Object.entries(o).map(([name, score]) => ({ name, score })).sort((a, b) => b.score - a.score);
export function mapBoard(map: string, n = 10): Row[] { seed(); return rank(read()[map] ?? {}).slice(0, n); }
/** Every dog's best scores on all maps added up. */
export function totalBoard(n = 10): Row[] {
  seed(); const t: Record<string, number> = {};
  for (const m of Object.values(read())) for (const [k, v] of Object.entries(m)) t[k] = (t[k] ?? 0) + v;
  return rank(t).slice(0, n);
}
export const fmt = (r: Row[], mine = me()): [string, string][] => (r.length ? r.map((q, i): [string, string] => [`${i + 1}. ${q.name}${q.name === mine ? ' (bạn)' : ''}`, `${q.score.toLocaleString('vi-VN')} điểm`]) : [['Chưa có điểm', '']]);
