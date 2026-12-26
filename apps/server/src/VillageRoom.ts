import { Room, type Client } from '@colyseus/core';

/** Shared play for apps/village: passes each dog's latest state on to the others in the same map. It keeps no rules and trusts nothing; the receiving game checks every field. */
export class VillageRoom extends Room {
  override maxClients = 8;
  private last = new Map<string, number>();

  override onCreate(options: { map?: unknown }) {
    if (typeof options?.map !== 'string' || !/^[a-z]{1,16}$/.test(options.map)) throw new Error('bad map');
    if (options.map === 'quanmot') this.maxClients = 16; // the wide map; the same number as ROOM in apps/village/src/maps.ts
    this.onMessage('s', (client, state: unknown) => {
      const now = Date.now(); // the game sends ten a second; anything much faster is dropped, the next one says it all again
      if (now - (this.last.get(client.sessionId) ?? 0) < 40 || typeof state !== 'object' || !state || JSON.stringify(state).length > 2048) return;
      this.last.set(client.sessionId, now); this.broadcast('s', [client.sessionId, state], { except: client });
    });
  }

  override onLeave(client: Client) { this.last.delete(client.sessionId); this.broadcast('x', client.sessionId); }
}
