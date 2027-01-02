import type { MapId } from './maps';

/** The story road: Mực follows Vện's trail across six maps. `clue` is what Mực knows when he gets off the ride; `done` is the mission id that ends the map (in its save); `line` is what he says on arrival. Map 7 is the online city and has no chapter. */
export const CHAPTERS: { id: MapId; title: string; clue: string; line: string; done: string }[] = [
  { id: 'xomque', title: 'Xóm quê', clue: 'Vện, bạn thân của Mực, bị bọn trộm chó chở lên phố sau bữa cỗ ở đình.', line: 'Hôm nay làm quen xóm đã, rồi đi tìm Vện.', done: 'hen' },
  { id: 'saigon', title: 'Hẻm Sài Gòn', clue: 'Bọn trộm chở Vện lên Sài Gòn. Mực nhảy lên xe chở rau, xuống giữa khu Bàn Cờ.', line: 'Đông người, đông xe… Vện ơi, mày ở đâu?', done: 'vet' },
  { id: 'langchai', title: 'Làng chài', clue: 'Vện trốn khỏi lồng, leo xe cá về miền Trung. Mực đi chuyến xe cá bốn giờ sáng.', line: 'Mùi biển. Vện từng ngủ ở đây, tao ngửi ra được.', done: 'hoi' },
  { id: 'phuquoc', title: 'Phú Quốc', clue: 'Vện nhảy lên tàu cá ra đảo, mà bọn trộm cũng có kho ngoài đó.', line: 'Đảo to thế này, nhưng dấu chân Vện vẫn còn đâu đây.', done: 'hoi' },
  { id: 'taynguyen', title: 'Tây Nguyên', clue: 'Vện trốn trong bao tiêu, theo ghe về đất liền rồi lên cao nguyên. Mực đi nhờ xe cà phê.', line: 'Lạnh và cao. Phải hú lên mới có ai trả lời.', done: 'hoi' },
  { id: 'dongvan', title: 'Núi đá', clue: 'Vện bị nhốt lồng chở lên núi đá phía Bắc. Đây là chặng cuối.', line: 'Vện, tao đến rồi. Đợi tao leo nốt.', done: 'cuu' },
];
/** Rows for the chapter card: done, here, or still ahead. */
export function road(here: MapId, saved: (id: MapId) => string[]): [string, string][] {
  return CHAPTERS.map((c, i): [string, string] => [`${i + 1}. ${c.title}`, c.id === here ? 'Đang ở đây' : saved(c.id).includes(c.done) ? 'Xong ✓' : '—']);
}
/** The chapter that comes right before this one, if this map is on the story road. */
export const before = (id: MapId) => { const i = CHAPTERS.findIndex((c) => c.id === id); return i > 0 ? CHAPTERS[i - 1].id : null; };

/** Maps open one after another: a map opens when the one before it is finished (its ending mission is in its save). Map 7 follows map 6. */
export const ORDER: MapId[] = [...CHAPTERS.map((c) => c.id), 'quanmot'];
/** Automated play-throughs and ?unlock skip the locks. */
const bypass = () => (typeof navigator !== 'undefined' && navigator.webdriver) || (typeof location !== 'undefined' && /[?&]unlock/.test(location.search));
export function finished(id: MapId): boolean {
  const c = CHAPTERS.find((q) => q.id === id); if (!c) return false;
  try { return ((JSON.parse(localStorage.getItem(`doggy.${id}.v1`) || '{}').did as string[]) ?? []).includes(c.done); } catch { return false; }
}
export function isOpen(id: MapId): boolean { const i = ORDER.indexOf(id); return i <= 0 || bypass() || finished(ORDER[i - 1]); }
/** The map to finish first, for the lock message. */
export const needs = (id: MapId): string => { const i = ORDER.indexOf(id); return i > 0 ? CHAPTERS.find((c) => c.id === ORDER[i - 1])?.title ?? '' : ''; };
/** The last map that is open. */
export const furthestOpen = (): MapId => { let k: MapId = ORDER[0]; for (const id of ORDER) if (isOpen(id)) k = id; else break; return k; };
