import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { db } from './index';
import { addItems, applyRules, cleanItems, type InboxItem } from '../lib/inbox';
import { quietly } from '../lib/guard';

/**
 * The inbox lives in one `kv` row. It is device-local: Drive sync reads only the `settings` row and backups hold
 * items, lists, people and settings, so it is in neither. Every function here catches and returns a safe value.
 */
const KEY = 'inbox';

const itemsOf = (value: unknown): InboxItem[] => cleanItems((value as { items?: unknown } | undefined)?.items);

const same = (a: InboxItem[], b: InboxItem[]) => JSON.stringify(a) === JSON.stringify(b);

/** The stored items with the rules applied (and written back when they changed). */
export async function readInbox(now = Date.now()): Promise<InboxItem[]> {
  return quietly(async () => {
    const row = await db.kv.get(KEY);
    const raw = itemsOf(row?.value);
    const list = applyRules(raw, now);
    if (row && !same(raw, list)) await db.kv.put({ key: KEY, value: { items: list, updatedAt: now } });
    return list;
  }, []);
}

/** Adds items in one transaction. Returns the new list (or [] if the store isn't available). */
export async function addToInbox(incoming: InboxItem[], now = Date.now()): Promise<InboxItem[]> {
  if (!incoming.length) return readInbox(now);
  return quietly(
    () =>
      db.transaction('rw', db.kv, async () => {
        const row = await db.kv.get(KEY);
        const list = addItems(itemsOf(row?.value), incoming, now);
        await db.kv.put({ key: KEY, value: { items: list, updatedAt: now } });
        return list;
      }),
    [],
  );
}

async function update(change: (list: InboxItem[]) => InboxItem[], now = Date.now()) {
  await quietly(
    () =>
      db.transaction('rw', db.kv, async () => {
        const row = await db.kv.get(KEY);
        const list = applyRules(change(itemsOf(row?.value)), now);
        await db.kv.put({ key: KEY, value: { items: list, updatedAt: now } });
      }),
    undefined,
  );
}

export const markRead = (id: string, now = Date.now()) => update((l) => l.map((i) => (i.id === id && !i.readAt ? { ...i, readAt: now } : i)), now);
export const markAllRead = (now = Date.now()) => update((l) => l.map((i) => (i.readAt ? i : { ...i, readAt: now })), now);

/**
 * Live inbox for React (undefined until the first read). It applies the rules on the way out without writing, and
 * re-reads when the app comes back to the front (a background check may have added items from another context).
 */
export function useInbox(): InboxItem[] | undefined {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    void readInbox(); // keep the stored copy tidy
    const onVisible = () => document.visibilityState === 'visible' && setTick((t) => t + 1);
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);
  return useLiveQuery(
    async () => {
      try {
        return applyRules(itemsOf((await db.kv.get(KEY))?.value), Date.now());
      } catch {
        return [] as InboxItem[];
      }
    },
    [tick],
  );
}
