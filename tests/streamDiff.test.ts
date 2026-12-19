import { describe, expect, it } from 'vitest';
import { diffSnap, snapFrom } from '../src/lib/streamDiff';
import type { StreamingRow } from '../src/lib/streaming';
import type { UserItem } from '../src/lib/types';

const item = (id: number, lists = ['watchlist'], type: 'movie' | 'tv' = 'movie'): UserItem => ({ key: `${type}:${id}`, tmdbId: id, type, title: `T${id}`, genreIds: [], lists, addedAt: 0, updatedAt: 0 });
const row = (key: string, services: string[]): StreamingRow => ({ key, services: services.map((k) => ({ key: k, since: 0 })), firstCheckedAt: 0, checkedAt: 0, updatedAt: 0 });
const rows = (...r: StreamingRow[]) => new Map(r.map((x) => [x.key, x]));
const MINE = ['netflix', 'prime'];

describe('streamDiff', () => {
  it('first run (nothing stored) reports nothing', () => {
    const next = snapFrom(rows(row('movie:1', ['netflix'])), [item(1)]);
    expect(diffSnap(undefined, next, MINE)).toEqual({ arrived: [], left: [] });
    expect(diffSnap('junk' as never, next, MINE)).toEqual({ arrived: [], left: [] });
  });

  it('reports an arrival on one of my services', () => {
    const prev = snapFrom(rows(row('movie:1', [])), [item(1)]);
    const next = snapFrom(rows(row('movie:1', ['netflix'])), [item(1)]);
    expect(diffSnap(prev, next, MINE)).toEqual({ arrived: [{ key: 'movie:1', services: ['netflix'] }], left: [] });
  });

  it('reports a departure', () => {
    const prev = snapFrom(rows(row('movie:1', ['netflix', 'prime'])), [item(1)]);
    const next = snapFrom(rows(row('movie:1', ['netflix'])), [item(1)]);
    expect(diffSnap(prev, next, MINE)).toEqual({ arrived: [], left: [{ key: 'movie:1', services: ['prime'] }] });
  });

  it('ignores custom titles, titles outside the library and titles with no streaming row', () => {
    const custom = { ...item(5), tmdbId: -5, key: 'movie:-5' };
    const notSaved = item(6, []);
    const snap = snapFrom(rows(row('movie:-5', ['netflix']), row('movie:6', ['netflix']), row('movie:7', ['netflix'])), [custom, notSaved, item(7), item(8)]);
    expect(Object.keys(snap)).toEqual(['movie:7']); // 8 has no row
  });

  it('a title that has no row now is not reported as having left', () => {
    const prev = { 'movie:1': ['netflix'] };
    expect(diffSnap(prev, {}, MINE)).toEqual({ arrived: [], left: [] });
  });

  it('ignores services that are not mine, and changing my services is not a change', () => {
    const prev = { 'movie:1': ['zee5'] };
    const next = { 'movie:1': ['sonyliv'] };
    expect(diffSnap(prev, next, MINE)).toEqual({ arrived: [], left: [] });
    // I add Zee5 to my services: it was there before and still is, so nothing changed.
    expect(diffSnap({ 'movie:1': ['zee5'] }, { 'movie:1': ['zee5'] }, [...MINE, 'zee5'])).toEqual({ arrived: [], left: [] });
  });
});
