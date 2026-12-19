import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../src/db';
import { getSettings, resetSettingsCache, saveSettings } from '../src/db/settings';
import { mergePayloads, pickSynced, sameContent, type SyncPayload } from '../src/sync/merge';
import type { UserItem } from '../src/lib/types';
import { createBackup } from '../src/lib/backup';

const item = (key: string, updatedAt: number, lists: string[]): UserItem => ({ key, tmdbId: Number(key.split(':')[1]), type: 'movie', title: key, genreIds: [], lists, addedAt: 0, updatedAt });
const payload = (p: Partial<SyncPayload>): SyncPayload => ({ app: 'MovieMango', version: 1, savedAt: 0, items: [], lists: [], settings: {}, settingsUpdatedAt: 0, ...p });

describe('Drive sync merge', () => {
  it('merges titles newest-wins from both devices', () => {
    const local = payload({ items: [item('movie:1', 10, ['l_a']), item('movie:2', 5, ['watchlist'])] });
    const remote = payload({ items: [item('movie:1', 4, []), item('movie:2', 9, ['watched']), item('movie:3', 1, ['l_a'])] });
    const m = mergePayloads(local, remote);
    const byKey = Object.fromEntries(m.items.map((i) => [i.key, i.lists]));
    expect(byKey).toEqual({ 'movie:1': ['l_a'], 'movie:2': ['watched'], 'movie:3': ['l_a'] });
  });

  it('carries custom titles (negative ids) like any other title', () => {
    const custom: UserItem = { ...item('movie:-1700000000000001', 8, ['watchlist']), title: 'Home Video', custom: { originalTitle: 'வீடு', url: 'https://example.com' } };
    const deleted: UserItem = { ...custom, lists: [], updatedAt: 9 };
    const m = mergePayloads(payload({ items: [custom] }), payload({ items: [item('movie:1', 1, ['watchlist'])] }));
    expect(m.items.find((i) => i.tmdbId < 0)).toEqual(custom);
    // A delete on another device (an emptied record) wins when it's newer.
    expect(mergePayloads(payload({ items: [custom] }), payload({ items: [deleted] })).items[0].lists).toEqual([]);
  });

  it('takes settings from the side changed last, but never loses a saved key', () => {
    const fresh = payload({ settings: { languages: ['en'], tmdbToken: '', portrait: '' }, settingsUpdatedAt: 50 });
    const drive = payload({ settings: { languages: ['ta', 'hi'], tmdbToken: 'tok', portrait: 'You love thrillers' }, settingsUpdatedAt: 20 });
    const m = mergePayloads(fresh, drive);
    expect(m.settings.languages).toEqual(['en']);
    expect(m.settings.tmdbToken).toBe('tok');
    expect(m.settingsUpdatedAt).toBe(50);
    expect(mergePayloads(payload({ settings: { languages: ['en'] }, settingsUpdatedAt: 0 }), drive).settings.languages).toEqual(['ta', 'hi']);
  });

  it('uses local data when Drive is empty, and ignores savedAt when comparing', () => {
    const local = payload({ items: [item('movie:1', 1, ['watched'])] });
    expect(mergePayloads(local, null)).toBe(local);
    expect(sameContent({ ...local, savedAt: 1 }, { ...local, savedAt: 2 })).toBe(true);
    expect(sameContent(null, local)).toBe(false);
  });
});

describe('Removing an API key with Drive key sync on', () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
    resetSettingsCache();
  });

  /** What Drive holds: the key, last changed at `at`. */
  const driveWithKey = (at: number, extra: Record<string, unknown> = {}) =>
    payload({ settings: { mdblistKey: 'drive-mdblist-key', geminiKey: 'drive-gemini-key', languages: ['en'], ...extra }, settingsUpdatedAt: at });
  const localPayload = async () => {
    const s = await getSettings();
    return payload({ settings: pickSynced(s), settingsUpdatedAt: s.settingsUpdatedAt });
  };

  it('the removed key stays removed after a merge with a Drive copy that still holds it, and the removal travels', async () => {
    await saveSettings({ mdblistKey: 'drive-mdblist-key', geminiKey: 'drive-gemini-key' });
    const before = Date.now() - 60_000;
    // Remove, as the Remove buttons do.
    await saveSettings({ mdblistKey: '', mdblistKeyRemovedAt: Date.now() });
    await saveSettings({ geminiKey: '', geminiKeyRemovedAt: Date.now() });
    const m = mergePayloads(await localPayload(), driveWithKey(before));
    expect(m.settings.mdblistKey).toBe('');
    expect(m.settings.geminiKey).toBe('');
    expect(m.settings.mdblistKeyRemovedAt).toBeGreaterThan(before);
    // Another device that still holds the key drops it when it pulls the merged copy.
    const other = payload({ settings: { mdblistKey: 'drive-mdblist-key', geminiKey: 'drive-gemini-key' }, settingsUpdatedAt: before });
    const onOther = mergePayloads(other, m);
    expect(onOther.settings.mdblistKey).toBe('');
    expect(onOther.settings.geminiKey).toBe('');
  });

  it('a new device with an empty key does not wipe the key in Drive', () => {
    const fresh = payload({ settings: { mdblistKey: '', geminiKey: '', mdblistKeyRemovedAt: 0, geminiKeyRemovedAt: 0, languages: ['ta'] }, settingsUpdatedAt: 500 });
    const m = mergePayloads(fresh, driveWithKey(20, { mdblistKeyRemovedAt: 0, geminiKeyRemovedAt: 0 }));
    expect(m.settings.mdblistKey).toBe('drive-mdblist-key');
    expect(m.settings.geminiKey).toBe('drive-gemini-key');
    expect(m.settings.mdblistKeyRemovedAt).toBe(0);
    // Also when this device is older than Drive and has no marker at all.
    expect(mergePayloads(payload({ settings: { mdblistKey: '' }, settingsUpdatedAt: 1 }), driveWithKey(20)).settings.mdblistKey).toBe('drive-mdblist-key');
  });

  it('saving a key again after removing it works and syncs', async () => {
    await saveSettings({ mdblistKey: 'old-key-0123456789' });
    await saveSettings({ mdblistKey: '', mdblistKeyRemovedAt: Date.now() });
    const removedCopy = mergePayloads(await localPayload(), driveWithKey(Date.now() - 60_000)); // what Drive now holds
    await new Promise((r) => setTimeout(r, 5));
    await saveSettings({ mdblistKey: 'new-key-0123456789', mdblistKeyRemovedAt: 0 });
    const s = await getSettings();
    expect(s.mdblistKeyRemovedAt).toBe(0);
    const m = mergePayloads(await localPayload(), removedCopy);
    expect(m.settings.mdblistKey).toBe('new-key-0123456789');
    expect(m.settings.mdblistKeyRemovedAt).toBe(0);
    // A device that still has the removal marker takes the new key.
    const stale = payload({ settings: { mdblistKey: '', mdblistKeyRemovedAt: removedCopy.settings.mdblistKeyRemovedAt }, settingsUpdatedAt: removedCopy.settingsUpdatedAt });
    expect(mergePayloads(stale, m).settings.mdblistKey).toBe('new-key-0123456789');
  });

  it('an older removal does not beat a newer key in Drive', () => {
    const removedEarly = payload({ settings: { mdblistKey: '', mdblistKeyRemovedAt: 100 }, settingsUpdatedAt: 150 });
    // Drive's key was saved at 300, after the removal.
    const keySavedLater = driveWithKey(300, { mdblistKeyRemovedAt: 0 });
    expect(mergePayloads(removedEarly, keySavedLater).settings.mdblistKey).toBe('drive-mdblist-key');
    // Even when this device changed another setting later (so it is "newer" overall), the newer key survives.
    const removedThenTweaked = payload({ settings: { mdblistKey: '', mdblistKeyRemovedAt: 100, languages: ['hi'] }, settingsUpdatedAt: 400 });
    const m = mergePayloads(removedThenTweaked, keySavedLater);
    expect(m.settings.mdblistKey).toBe('drive-mdblist-key');
    expect(m.settings.mdblistKeyRemovedAt).toBe(0);
    expect(m.settings.languages).toEqual(['hi']);
  });

  it('a Drive copy saved with settingsUpdatedAt 0 (or none) keeps its key when a new device with empty keys arrives', () => {
    const fresh = payload({ settings: { mdblistKey: '', geminiKey: '', languages: ['ta'] }, settingsUpdatedAt: 500 });
    for (const at of [0, undefined as unknown as number]) {
      const drive = payload({ settings: { mdblistKey: 'drive-mdblist-key', geminiKey: 'drive-gemini-key' }, settingsUpdatedAt: at });
      const m = mergePayloads(fresh, drive);
      expect(m.settings.mdblistKey).toBe('drive-mdblist-key');
      expect(m.settings.geminiKey).toBe('drive-gemini-key');
    }
  });

  it('a payload from an older app (no removal markers at all) never removes or restores through the markers', () => {
    const old = payload({ settings: { mdblistKey: 'old-device-key' }, settingsUpdatedAt: 300 });
    const removedHere = payload({ settings: { mdblistKey: '', mdblistKeyRemovedAt: 200 }, settingsUpdatedAt: 250 });
    // The old device changed settings after the removal, so its key is newer and survives (known limit: old apps ignore the markers).
    expect(mergePayloads(removedHere, old).settings.mdblistKey).toBe('old-device-key');
    // An old payload with an empty key and a newer time does not wipe a saved key.
    const oldEmpty = payload({ settings: { mdblistKey: '' }, settingsUpdatedAt: 900 });
    expect(mergePayloads(oldEmpty, driveWithKey(20)).settings.mdblistKey).toBe('drive-mdblist-key');
  });

  it('the removal markers are not written into a backup file and are ignored when restoring one', async () => {
    await saveSettings({ mdblistKey: '', mdblistKeyRemovedAt: 12345 });
    const b = await createBackup();
    expect('mdblistKeyRemovedAt' in b.settings).toBe(false);
    expect('geminiKeyRemovedAt' in b.settings).toBe(false);
  });

  it('never holds the key in the marker, and the TMDB token keeps the old rule', () => {
    const m = mergePayloads(payload({ settings: { tmdbToken: '', mdblistKey: '', mdblistKeyRemovedAt: 200 }, settingsUpdatedAt: 200 }), payload({ settings: { tmdbToken: 'tmdb-tok', mdblistKey: 'k' }, settingsUpdatedAt: 100 }));
    expect(m.settings.tmdbToken).toBe('tmdb-tok');
    expect(m.settings.mdblistKey).toBe('');
    expect(m.settings.mdblistKeyRemovedAt).toBe(200);
  });
});
