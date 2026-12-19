import { db } from '../db';
import { DEFAULT_SETTINGS, DEVICE_ONLY_SETTINGS, getSettings, REMOVABLE_KEYS, saveSettings, SECRET_SETTINGS, type Settings } from '../db/settings';
import { cleanPeople, type FavPerson } from './people';
import type { CustomList, UserItem } from './types';

/** "Key removed at" timestamps belong to Drive sync, not to a backup file. */
const REMOVAL_MARKERS = Object.values(REMOVABLE_KEYS) as (keyof Settings)[];

export interface Backup {
  app: 'MovieMango';
  version: 1;
  exportedAt: string;
  items: UserItem[];
  lists: CustomList[];
  /** Favourite people (optional: backups from before 0.6 don't have it). */
  people?: FavPerson[];
  settings: Partial<Settings>;
}

/** Everything the user created, minus API keys (a backup file may be shared or stored elsewhere). */
export async function createBackup(): Promise<Backup> {
  const settings: Partial<Settings> = { ...(await getSettings()) };
  for (const k of [...SECRET_SETTINGS, ...DEVICE_ONLY_SETTINGS, ...REMOVAL_MARKERS]) delete settings[k];
  return { app: 'MovieMango', version: 1, exportedAt: new Date().toISOString(), items: await db.items.toArray(), lists: await db.lists.toArray(), people: await db.people.toArray(), settings };
}

/** Newest-wins merge per record, so restoring an older backup never overwrites newer changes. */
export function mergeRecords<T extends { updatedAt: number }>(local: T[], incoming: T[], key: (t: T) => string): T[] {
  const out = new Map(local.map((r) => [key(r), r]));
  for (const r of incoming) {
    const mine = out.get(key(r));
    if (!mine || r.updatedAt > mine.updatedAt) out.set(key(r), r);
  }
  return [...out.values()];
}

export async function restoreBackup(raw: unknown): Promise<{ items: number; lists: number; people: number }> {
  const b = raw as Backup;
  if (!b || b.app !== 'MovieMango' || !Array.isArray(b.items) || !Array.isArray(b.lists)) throw new Error('This file is not a MovieMango backup.');
  const people = cleanPeople(b.people);
  await db.transaction('rw', db.items, db.lists, db.people, async () => {
    await db.items.bulkPut(mergeRecords(await db.items.toArray(), b.items, (i) => i.key));
    await db.lists.bulkPut(mergeRecords(await db.lists.toArray(), b.lists, (l) => l.id));
    if (people.length) await db.people.bulkPut(mergeRecords(await db.people.toArray(), people, (p) => String(p.id)));
  });
  const keep = Object.fromEntries(Object.entries(b.settings ?? {}).filter(([k]) => k in DEFAULT_SETTINGS && !SECRET_SETTINGS.includes(k as keyof Settings) && !DEVICE_ONLY_SETTINGS.includes(k as keyof Settings) && !REMOVAL_MARKERS.includes(k as keyof Settings)));
  await saveSettings(keep);
  return { items: b.items.length, lists: b.lists.length, people: people.filter((p) => !p.deleted).length };
}
