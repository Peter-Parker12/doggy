import { Client, type Room } from 'colyseus.js';
import type { MapId } from './maps';

/** The wire. Everybody keeps sending one small object about their own dog and reads the latest one of everybody else; there are no other messages. */
export interface Net { me(): string; send(state: Record<string, unknown>): void; others(): Map<string, unknown>; }

/** What claude.ai gives a published page (only the calls used here). */
interface Peer { peer: string; sameTab: boolean; kind: string; presence: unknown }
interface Lobby { presence(p: Record<string, unknown>): Promise<void>; peers(): readonly Peer[] }
const claude = (window as unknown as { claude?: { use(n: 'room'): Promise<Lobby | null> } }).claude;

/** Opened from a file there is nobody to talk to. */
export const canJoin = !!claude || location.protocol.startsWith('http');

/** `lost` is called each time the connection cannot be made or breaks; the server one keeps trying by itself. */
export async function connect(map: MapId, lost: () => void): Promise<Net | null> {
  if (claude) {
    const room = await claude.use('room').catch(() => null); if (!room) { lost(); return null; }
    return {
      me: () => room.peers().find((p) => p.sameTab)?.peer ?? '', send: (s) => void room.presence(s).catch(() => {}),
      others: () => new Map(room.peers().filter((p) => !p.sameTab && p.kind === 'viewer').map((p) => [p.peer, p.presence])),
    };
  }
  const client = new Client(import.meta.env.DEV ? `ws://${location.hostname}:2567` : `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`), all = new Map<string, unknown>(); let room: Room | null = null, wait = 2;
  const join = async () => {
    try {
      const r = await client.joinOrCreate('village', { map }); room = r; wait = 2;
      r.onMessage('s', ([id, s]: [string, unknown]) => all.set(id, s)); r.onMessage('x', (id: string) => all.delete(id));
      r.onLeave(() => { room = null; all.clear(); lost(); setTimeout(join, 1000); });
    } catch { lost(); setTimeout(join, (wait = Math.min(30, wait * 2)) * 1000); }
  };
  void join();
  return { me: () => room?.sessionId ?? '', send: (s) => room?.send('s', s), others: () => all };
}
