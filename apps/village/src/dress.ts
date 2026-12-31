import { REDRESS, lock, BREEDS, COATS, COLLARS, EXTRAS, PATTERNS, loadDress, saveDress, type Dress } from './look';

/** The "dress up Mực" panel on the title screen. Every tap calls `change`, which re-skins the dog on screen at once. */
export function mountDress(panel: HTMLElement, change: (d: Dress) => void, done: () => void) {
  const d = loadDress();
  const row = (title: string, key: keyof Dress, items: string[], swatch = false) => {
    const wrap = document.createElement('div'); wrap.className = 'drow'; const h = document.createElement('span'); h.textContent = title; wrap.append(h);
    const box = document.createElement('div'); box.className = swatch ? 'dsw' : 'dbt'; box.setAttribute('role', 'radiogroup'); box.setAttribute('aria-label', title);
    const mark = () => { [...box.children].forEach((b, i) => b.setAttribute('aria-checked', String(i === d[key]))); };
    items.forEach((t, i) => {
      const b = document.createElement('button'); b.setAttribute('role', 'radio'); b.title = t; if (swatch) { b.style.background = t || '#fff'; b.textContent = t ? '' : '✕'; b.setAttribute('aria-label', t || 'không'); } else b.textContent = t;
      b.onclick = () => { d[key] = i; mark(); change(d); }; box.append(b);
    });
    mark(); wrap.append(box); return wrap;
  };
  const ok = document.createElement('button'); ok.className = 'dok'; ok.textContent = REDRESS ? 'Xong' : 'Chốt dáng (không đổi lại được)'; ok.onclick = () => { saveDress(d); lock(); done(); };
  panel.append(
    row('Giống', 'breed', BREEDS.map((b) => b.name)), row('Màu lông', 'fur', COATS.map((c) => c.fur), true), row('Hoa văn', 'pattern', PATTERNS.map((p) => p.name)),
    row('Màu phụ (hoa văn)', 'fur2', COATS.map((c) => c.fur), true), row('Vòng cổ', 'collar', COLLARS, true), row('Phụ kiện', 'extra', EXTRAS), ok,
  );
  return d;
}
