import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../src/db';
import { addToInbox, markAllRead, markRead, readInbox } from '../src/db/inbox';
import { DEFAULT_SETTINGS, resetSettingsCache, saveSettings } from '../src/db/settings';
import { addItems, applyRules, AUTO_READ_MS, cleanItems, INBOX_MAX, relativeTime, unreadCount, type InboxItem } from '../src/lib/inbox';
import { createBackup } from '../src/lib/backup';
import { digestItems, episodeItems, ingestNew, newItems, NEW_PER_DAY, runReminders } from '../src/reco/reminders';

const DAY = 24 * 3600_000;
const NOW = Date.UTC(2026, 11, 19, 6, 0, 0);
const item = (n: number, ageMs = 0, extra: Partial<InboxItem> = {}): InboxItem => ({ id: `episode:${n}:s1e1`, kind: 'episode', title: `Show ${n}`, body: 'New episode today: S1 E1', to: `/title/tv/${n}`, createdAt: NOW - ageMs, ...extra });

describe('inbox rules', () => {
  it('keeps only the 20 newest', () => {
    // 25 items, one an hour apart; the oldest 5 go.
    const incoming = Array.from({ length: 25 }, (_, i) => item(i, i * 3600_000));
    const list = addItems([], incoming, NOW);
    expect(list).toHaveLength(INBOX_MAX);
    expect(INBOX_MAX).toBe(20);
    expect(list[0].id).toBe('episode:0:s1e1'); // newest first
    expect(list.map((i) => i.id)).not.toContain('episode:20:s1e1');
    expect(list.map((i) => i.id)).not.toContain('episode:24:s1e1');
    expect(list.map((i) => i.id)).toContain('episode:19:s1e1');
  });

  it('keeps the 20 newest when adding to a full inbox, dropping the oldest read or unread', () => {
    const full = addItems([], Array.from({ length: 20 }, (_, i) => item(i, (i + 1) * 3600_000)), NOW);
    const next = addItems(full, [item(100, 0)], NOW);
    expect(next).toHaveLength(20);
    expect(next[0].id).toBe('episode:100:s1e1');
    expect(next.map((i) => i.id)).not.toContain('episode:19:s1e1');
  });

  it('marks unread items read after 14 days', () => {
    const list = applyRules([item(1, 15 * DAY), item(2, 14 * DAY + 1000), item(3, 2 * DAY)], NOW);
    const by = Object.fromEntries(list.map((i) => [i.id, i]));
    expect(by['episode:1:s1e1'].readAt).toBe(NOW);
    expect(by['episode:2:s1e1'].readAt).toBe(NOW);
    expect(by['episode:3:s1e1'].readAt).toBeUndefined();
    expect(AUTO_READ_MS).toBe(14 * DAY);
  });

  it('leaves an unread item at 13 days unread, and exactly 14 days too', () => {
    const list = applyRules([item(1, 13 * DAY), item(2, 14 * DAY)], NOW);
    expect(list.every((i) => !i.readAt)).toBe(true);
    expect(unreadCount(list)).toBe(2);
  });

  it('does not touch items that are already read', () => {
    const list = applyRules([item(1, 30 * DAY, { readAt: NOW - 20 * DAY })], NOW);
    expect(list[0].readAt).toBe(NOW - 20 * DAY);
  });

  it('adding the same id again keeps the first one (and its read state)', () => {
    const first = addItems([], [item(1, 0, { readAt: NOW - 1000 })], NOW);
    const again = addItems(first, [item(1, 0, { body: 'changed' })], NOW);
    expect(again).toHaveLength(1);
    expect(again[0].readAt).toBe(NOW - 1000);
    expect(again[0].body).toBe('New episode today: S1 E1');
  });

  it('counts unread and writes "5 min ago" style times', () => {
    expect(unreadCount([item(1), item(2, 0, { readAt: 1 })])).toBe(1);
    expect(relativeTime(NOW - 30_000, NOW)).toBe('just now');
    expect(relativeTime(NOW - 5 * 60_000, NOW)).toBe('5 min ago');
    expect(relativeTime(NOW - 3 * 3600_000, NOW)).toBe('3 h ago');
    expect(relativeTime(NOW - 2 * DAY, NOW)).toBe('2 d ago');
  });

  it('cleans garbage out of a stored list', () => {
    expect(cleanItems('x')).toEqual([]);
    expect(cleanItems({ items: [] })).toEqual([]);
    const ok = item(1);
    const cleaned = cleanItems([ok, null, 5, { id: 'x' }, { ...ok, id: 'y', kind: 'weird' }, { ...ok, id: 'z', to: 'https://evil.example' }, { ...ok, id: 'w', createdAt: Number.NaN }]);
    expect(cleaned).toEqual([ok]);
  });
});

describe('inbox store', () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
    resetSettingsCache();
    localStorage.clear();
  });

  it('round-trips, applies the cap and auto-read on write, and marks read', async () => {
    const now = Date.now();
    const list = await addToInbox(Array.from({ length: 22 }, (_, i) => item(i, i * 1000 + 1000)).map((i) => ({ ...i, createdAt: now - (now - i.createdAt) })), now);
    expect(list).toHaveLength(20);
    await markRead(list[0].id, now);
    expect(unreadCount(await readInbox(now))).toBe(19);
    await markAllRead(now);
    expect(unreadCount(await readInbox(now))).toBe(0);
    expect(await readInbox(now)).toHaveLength(20);
  });

  it('auto-reads an old unread item when it is read back, and writes that down', async () => {
    const now = Date.now();
    await db.kv.put({ key: 'inbox', value: { items: [item(1, 0, { createdAt: now - 15 * DAY }), item(2, 0, { createdAt: now - 13 * DAY })], updatedAt: 0 } });
    const list = await readInbox(now);
    expect(unreadCount(list)).toBe(1);
    const stored = (await db.kv.get('inbox'))!.value as { items: InboxItem[] };
    expect(stored.items.find((i) => i.id === 'episode:1:s1e1')?.readAt).toBe(now);
  });

  it('treats a corrupt stored value as an empty inbox, and still accepts new items', async () => {
    await db.kv.put({ key: 'inbox', value: 'garbage' });
    expect(await readInbox()).toEqual([]);
    await db.kv.put({ key: 'inbox', value: { items: 'x' } });
    expect(await readInbox()).toEqual([]);
    expect(await addToInbox([item(1, 0, { createdAt: Date.now() })])).toHaveLength(1);
  });

  it('is not in the JSON backup', async () => {
    await addToInbox([item(1, 0, { createdAt: Date.now() })]);
    const file = JSON.stringify(await createBackup());
    expect(file).not.toContain('episode:1:s1e1');
    expect(Object.keys(JSON.parse(file))).not.toContain('inbox');
  });
});

describe('reminders: what goes into the inbox', () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
    resetSettingsCache();
    localStorage.clear();
    await saveSettings({ ...DEFAULT_SETTINGS, onboarded: true });
  });

  it('episodes: today and just-aired only, with stable ids', () => {
    const base = { key: 'tv:211', tmdbId: 211, title: 'Madras Nights', season: 2, episode: 5, airDate: '2026-12-19' };
    const items = episodeItems([{ ...base, kind: 'today' }, { ...base, episode: 4, kind: 'aired' }, { ...base, episode: 6, kind: 'week' }], NOW);
    expect(items.map((i) => [i.id, i.body])).toEqual([
      ['episode:211:s2e5', 'New episode today: S2 E5'],
      ['episode:211:s2e4', 'S2 E4 is out'],
    ]);
    expect(items[0].to).toBe('/title/tv/211');
  });

  it('arrived and left: one item per service, dated by when the change was noticed', () => {
    const items = digestItems([{ key: 'movie:102', title: 'Starfall', kind: 'arrived', services: ['netflix', 'prime'], at: NOW }, { key: 'movie:bad', title: 'x', kind: 'left', services: ['prime'] }]);
    expect(items.map((i) => i.id)).toEqual(['arrived:movie:102:netflix:20261219', 'arrived:movie:102:prime:20261219']);
    expect(items[0].body).toBe('Now on Netflix');
  });

  it('new on your services: at most 3 a day, never the same title twice', async () => {
    const list = ['a', 'b', 'c', 'd', 'e'].map((k, i) => ({ key: `movie:${700 + i}`, title: `Film ${k}`, services: ['netflix'] }));
    await ingestNew(list, undefined, NOW);
    expect((await readInbox(NOW)).filter((i) => i.kind === 'new')).toHaveLength(NEW_PER_DAY);
    await ingestNew(list, undefined, NOW + 1000); // same day: nothing more
    expect((await readInbox(NOW)).filter((i) => i.kind === 'new')).toHaveLength(3);
    await ingestNew(list, undefined, NOW + DAY); // next day: the two not offered yet, not the first three again
    const ids = (await readInbox(NOW + DAY)).filter((i) => i.kind === 'new').map((i) => i.id);
    expect(ids.sort()).toEqual(newItems(list).map((i) => i.id).sort());
  });

  it('does nothing when reminders are off', async () => {
    await saveSettings({ reminders: false });
    await ingestNew([{ key: 'movie:700', title: 'Film', services: ['netflix'] }], undefined, NOW);
    expect(await readInbox(NOW)).toEqual([]);
    expect(await runReminders([], { ...DEFAULT_SETTINGS, onboarded: true, reminders: false }, NOW)).toBe(false);
  });

  it('the check runs at most every 30 minutes', async () => {
    const s = { ...DEFAULT_SETTINGS, onboarded: true };
    expect(await runReminders([], s, NOW)).toBe(true);
    expect(await runReminders([], s, NOW + 10 * 60_000)).toBe(false);
    expect(await runReminders([], s, NOW + 31 * 60_000)).toBe(true);
  });
});
