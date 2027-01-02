// House dogs: how hostile each one is, how long a game day lasts, and how long a beaten dog stays scared.

/** Seconds of play in one game day. The sky still follows the story; this only times things like a beaten dog's fear. */
export const DAY = 300;

/** 0 = very friendly, 99 = very fierce. Fixed by yard and place in the yard, so a dog keeps its temper between visits. */
export const hostility = (house: number, i: number) => (house * 37 + i * 61 + 23) % 100;

/** kind: never attacks. guard: charges whoever walks into its yard. fierce: attacks as soon as it sees you, anywhere. */
export type Temper = 'kind' | 'guard' | 'fierce';
export const temper = (hostile: number): Temper => (hostile < 40 ? 'kind' : hostile < 70 ? 'guard' : 'fierce');
export const TEMPER_NAME: Record<Temper, string> = { kind: 'hiền', guard: 'giữ nhà', fierce: 'dữ' };

/** A beaten dog is scared of you for 2 to 3 game days. */
export const scaredFor = (r = Math.random()) => DAY * (2 + r);
