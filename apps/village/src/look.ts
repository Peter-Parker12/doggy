import type { DogLook } from './rig';

/** The player's own dog: breed, two fur colours, a pattern and a few extras. Cosmetic only, saved as one small number. */
export interface Dress { breed: number; fur: number; fur2: number; pattern: number; collar: number; extra: number }

type Shape = Pick<DogLook, 'ears' | 'muzzle' | 'tail' | 'coat' | 'ridge' | 'shaggy' | 'scale' | 'thin'>;
/** Size stays between 0.65 and 1.25: the body circles used for collisions follow `scale` and `thin`, and every gap on every map must stay passable. */
export const BREEDS: { name: string; native: boolean; shape: Shape }[] = [
  { name: 'Chó Cỏ', native: true, shape: {} },
  { name: 'Phú Quốc', native: true, shape: { ears: 'prick', ridge: '#3a2418', scale: 1.04, thin: 0.95 } },
  { name: "H'Mông cộc", native: true, shape: { ears: 'prick', tail: 'bob', scale: 0.96 } },
  { name: 'Bắc Hà', native: true, shape: { ears: 'prick', shaggy: true, scale: 1.08, thin: 1.12 } },
  { name: 'Lài', native: true, shape: { ears: 'prick', tail: 'sickle', muzzle: 'long', thin: 0.92 } },
  { name: 'Poodle', native: false, shape: { ears: 'floppy', coat: 'poodle', muzzle: 'long', scale: 0.85, thin: 0.95 } },
  { name: 'Chihuahua', native: false, shape: { ears: 'big', muzzle: 'short', scale: 0.66, thin: 0.9 } },
  { name: 'Phốc sóc', native: false, shape: { ears: 'small', coat: 'pom', tail: 'plume', muzzle: 'short', scale: 0.7 } },
  { name: 'Pug', native: false, shape: { ears: 'floppy', muzzle: 'flat', scale: 0.8, thin: 1.15 } },
  { name: 'Golden', native: false, shape: { ears: 'floppy', coat: 'golden', tail: 'plume', scale: 1.2, thin: 1.15 } },
  { name: 'Corgi', native: false, shape: { ears: 'big', tail: 'bob', scale: 0.78, thin: 1.1 } },
  { name: 'Husky', native: false, shape: { ears: 'prick', tail: 'plume', scale: 1.1, thin: 1.05 } },
];

/** Fur: coat, belly, muzzle. Number 0 is the old Mực. */
export const COATS: { name: string; fur: string; belly: string; accent: string }[] = [
  { name: 'Đen', fur: '#38333c', belly: '#efe0c4', accent: '#c98a4b' },
  { name: 'Trắng', fur: '#f6efe2', belly: '#ffffff', accent: '#f0c9ae' },
  { name: 'Kem', fur: '#e9d3a6', belly: '#f7ecd2', accent: '#f1d79c' },
  { name: 'Vàng', fur: '#dca445', belly: '#f7e6bf', accent: '#f1d79c' },
  { name: 'Nâu đỏ', fur: '#a8622c', belly: '#d9a066', accent: '#c98a5a' },
  { name: 'Socola', fur: '#5a3a28', belly: '#c9a07a', accent: '#3a2a24' },
  { name: 'Xám', fur: '#a9a39a', belly: '#e6e2da', accent: '#d6d1c7' },
  { name: 'Vàng cát', fur: '#c99a70', belly: '#e6cba6', accent: '#5a3626' },
  { name: 'Xám xanh', fur: '#7d8794', belly: '#d9dde2', accent: '#aab2bb' },
  { name: 'Nâu nhạt', fur: '#c9b79a', belly: '#efe6d4', accent: '#a98f70' },
  // Bright, high-contrast colours (appended: saved codes use the index)
  { name: 'Đỏ', fur: '#e02d2d', belly: '#ffd9d0', accent: '#a81818' },
  { name: 'Xanh lá', fur: '#22b04a', belly: '#d8f5c8', accent: '#14772f' },
  { name: 'Xanh dương', fur: '#1f78e0', belly: '#d2e6ff', accent: '#14509c' },
  { name: 'Vàng chanh', fur: '#ffd400', belly: '#fff6b0', accent: '#d9a600' },
  { name: 'Hồng', fur: '#ff5fa2', belly: '#ffe0ee', accent: '#c93676' },
  { name: 'Tím', fur: '#8a3fd1', belly: '#ead9ff', accent: '#5a24a0' },
];

type Fn = (x: number, y: number, z: number) => string;
/** Patterns are functions of the unit-sized shape of each body part (y above 0 is its upper half), as Vện's stripes already are. */
export const PATTERNS: { name: string; make: (a: string, b: string) => string | Fn }[] = [
  { name: 'Một màu', make: (a) => a },
  { name: 'Vện', make: (a, b) => (x, _y, z) => (Math.sin(z * 9 + x * 2) > 0.25 ? b : a) },
  { name: 'Đốm', make: (a, b) => (x, y, z) => (Math.sin(x * 7 + 1) + Math.sin(y * 6 + 2) + Math.sin(z * 7) > 1.55 ? b : a) },
  { name: 'Mảng', make: (a, b) => (x, y, z) => (Math.sin(x * 3 + 1) + Math.sin(y * 3) + Math.sin(z * 3 + 2) > 0.8 ? b : a) },
  { name: 'Yên ngựa', make: (a, b) => (_x, y) => (y > 0.1 ? b : a) },
  { name: 'Chân và mặt', make: (a, b) => (_x, y) => (y < -0.05 ? b : a) },
  { name: 'Áo vest', make: (a, b) => (_x, y, z) => (y < -0.1 || z > 0.4 ? b : a) },
  { name: 'Cẩm thạch', make: (a, b) => (x, y, z) => (Math.sin(x * 5 + y * 2) * Math.sin(z * 4 + 1) + Math.sin(y * 7 + x * 3) > 0.35 ? b : a) },
];

export const COLLARS = ['#d5402b', '#1f7fb0', '#2f9e57', '#f2c23c', '#e0487f', '#8a4fc0', '#2a2a2e', ''];
export const EXTRAS = ['Không', 'Nơ', 'Khăn'];

export const DEFAULT: Dress = { breed: 0, fur: 0, fur2: 6, pattern: 0, collar: 0, extra: 0 };
const KEY = 'doggy.look.v1';
const FIELDS: [keyof Dress, number][] = [['breed', BREEDS.length], ['fur', COATS.length], ['fur2', COATS.length], ['pattern', PATTERNS.length], ['collar', COLLARS.length], ['extra', EXTRAS.length]];

/** A whole look in one integer: this is what other players get, so unpack clamps every field. */
export function pack(d: Dress) { let n = 0; for (const [k, m] of FIELDS) n = n * 16 + Math.max(0, Math.min(m - 1, Math.floor(d[k]) || 0)); return n; }
export function unpack(v: unknown): Dress {
  const d = { ...DEFAULT }; if (typeof v !== 'number' || !Number.isInteger(v) || v < 0 || v > 0xffffff) return d;
  let n = v;
  for (let i = FIELDS.length - 1; i >= 0; i--) { const [k, m] = FIELDS[i]; d[k] = Math.min(m - 1, n % 16); n = Math.floor(n / 16); }
  return d;
}

export function lookOf(d: Dress): DogLook {
  const c = COATS[d.fur], c2 = COATS[d.fur2], collar = COLLARS[d.collar], mark = collar || '#d5402b';
  return { ...BREEDS[d.breed].shape, fur: PATTERNS[d.pattern].make(c.fur, c2.fur), belly: c.belly, accent: c.accent, collar, ...(d.extra === 1 ? { bow: mark } : d.extra === 2 ? { scarf: mark } : {}) };
}

export function loadDress(): Dress { try { return unpack(Number(localStorage.getItem(KEY))); } catch { return { ...DEFAULT }; } }
export function saveDress(d: Dress) { try { localStorage.setItem(KEY, String(pack(d))); } catch { /* private mode */ } }
/** Switch to true to let players dress Mực again after the first time. */
export const REDRESS = false;
const SET = 'doggy.lookset.v1';
/** The look is final once chosen (until REDRESS is turned on). */
export const locked = () => { try { return !REDRESS && localStorage.getItem(SET) === '1'; } catch { return false; } };
export function lock() { try { localStorage.setItem(SET, '1'); } catch { /* private mode */ } }
/** Mực as the player dressed him. */
export const myLook = (): DogLook => lookOf(loadDress());
