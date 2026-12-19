import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearTitleCaches, TITLE_CACHE_KEYS } from '../src/lib/erase';

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe('Erase everything: device caches', () => {
  it('covers exactly the title-bearing caches', () => {
    expect([...TITLE_CACHE_KEYS].sort()).toEqual(
      ['mm.inboxNewDay', 'mm.inboxNewSeen', 'mm.remindersAt', 'mm.streamDigest', 'mm.streamSnap', 'mm.streamSnapAt', 'mm.upcoming', 'mm.whatsNew'].sort(),
    );
  });

  it('removes them and keeps view preferences and other keys', () => {
    for (const k of TITLE_CACHE_KEYS) localStorage.setItem(k, '{"v":["movie:1"],"exp":9999999999999}');
    const keep = { 'mm.sort.library': 'year', 'mm.view.watchlist': '{"mode":"grid"}', 'mm.mdblist.blocked': '1', 'mm.driveToken': '{}', other: 'x' };
    for (const [k, v] of Object.entries(keep)) localStorage.setItem(k, v);
    clearTitleCaches();
    for (const k of TITLE_CACHE_KEYS) expect(localStorage.getItem(k)).toBeNull();
    for (const [k, v] of Object.entries(keep)) expect(localStorage.getItem(k)).toBe(v);
  });

  it('never throws when localStorage is broken', () => {
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });
    expect(() => clearTitleCaches()).not.toThrow();
  });
});
