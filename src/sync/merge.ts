import { mergeRecords } from '../lib/backup';
import { cleanPeople, type FavPerson } from '../lib/people';
import type { StreamingRow } from '../lib/streaming';
import { isSaved, type CustomList, type UserItem } from '../lib/types';
import { REMOVABLE_KEYS, SYNCED_SETTINGS, type SyncedSettings } from '../db/settings';

export interface SyncPayload {
  app: 'MovieMango';
  version: 1;
  savedAt: number;
  items: UserItem[];
  lists: CustomList[];
  /** Where library titles stream (optional: older app versions don't send it). */
  streaming?: StreamingRow[];
  /** Favourite people, with removal tombstones (optional: older app versions don't send it). */
  people?: FavPerson[];
  settings: Partial<SyncedSettings>;
  settingsUpdatedAt: number;
}

export function pickSynced(s: SyncedSettings): Partial<SyncedSettings> {
  return Object.fromEntries(SYNCED_SETTINGS.map((k) => [k, s[k]])) as Partial<SyncedSettings>;
}

/**
 * Newest-wins per title and per list; for settings, the side changed most recently wins,
 * but an empty API key never overwrites a saved one (so a fresh device picks up your keys).
 */
export function mergePayloads(local: SyncPayload, remote: SyncPayload | null): SyncPayload {
  if (!remote) return local;
  const items = mergeRecords(local.items, remote.items ?? [], (i) => i.key);
  const localWins = local.settingsUpdatedAt >= remote.settingsUpdatedAt;
  const [winner, loser] = localWins ? [local.settings, remote.settings] : [remote.settings, local.settings];
  const settings: Partial<SyncedSettings> = { ...loser, ...winner };
  if (!settings.tmdbToken && loser.tmdbToken) settings.tmdbToken = loser.tmdbToken;
  const sideAt = { local: local.settingsUpdatedAt, remote: remote.settingsUpdatedAt };
  const loserAt = localWins ? sideAt.remote : sideAt.local;
  for (const [k, markerKey] of Object.entries(REMOVABLE_KEYS) as [keyof typeof REMOVABLE_KEYS, (typeof REMOVABLE_KEYS)[keyof typeof REMOVABLE_KEYS]][]) {
    // An empty key never overwrites a saved one (a new device with no keys must not wipe the Drive copy), unless the
    // user pressed Remove. Rule: the newest removal time on either side beats a saved key whose side's settings last
    // changed before it (loserAt <= removedAt); a side that changed settings after the removal is newer and keeps its key.
    // A key saved after a removal clears the marker, so it then wins through the normal newest-wins merge.
    const removedAt = Math.max(local.settings[markerKey] ?? 0, remote.settings[markerKey] ?? 0);
    // With no removal at all the old rule applies whatever the timestamps are (a Drive copy first saved with settingsUpdatedAt 0 must keep its key).
    if (!settings[k] && loser[k] && (!removedAt || loserAt > removedAt)) settings[k] = loser[k];
    if (removedAt || markerKey in settings) settings[markerKey] = settings[k] ? 0 : removedAt;
  }
  const people = mergePeople(local.people, remote.people);
  return {
    app: 'MovieMango',
    version: 1,
    savedAt: Date.now(),
    items,
    lists: mergeRecords(local.lists, remote.lists ?? [], (l) => l.id),
    streaming: libraryStreaming(mergeRecords(local.streaming ?? [], remote.streaming ?? [], (r) => r.key), items),
    ...(people.length ? { people } : {}),
    settings,
    settingsUpdatedAt: Math.max(local.settingsUpdatedAt, remote.settingsUpdatedAt),
  };
}

/** Newest-wins per person; a payload without `people` (older app) counts as none. */
export function mergePeople(local?: FavPerson[], remote?: unknown): FavPerson[] {
  return mergeRecords(cleanPeople(local), cleanPeople(remote), (p) => String(p.id));
}

/** Only titles still in the library keep their streaming info in Drive. */
export function libraryStreaming(rows: StreamingRow[], items: UserItem[]): StreamingRow[] {
  const saved = new Set(items.filter(isSaved).map((i) => i.key));
  return rows.filter((r) => saved.has(r.key));
}

/** Same content, ignoring when it was saved. */
export function sameContent(a: SyncPayload | null, b: SyncPayload) {
  if (!a) return false;
  const strip = (p: SyncPayload) => JSON.stringify({ ...p, savedAt: 0 });
  return strip(a) === strip(b);
}
