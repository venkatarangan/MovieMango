import { describe, expect, it } from 'vitest';
import type { TmdbListItem } from '../src/api/tmdb';
import { orderParts, partSubtitle, positionOf } from '../src/lib/franchise';
import type { UserItem } from '../src/lib/types';

const part = (id: number, release_date?: string): TmdbListItem => ({ id, title: `Part ${id}`, release_date });

describe('franchise order', () => {
  it('sorts by release date, undated last in TMDB order, dropping duplicates, without touching the input', () => {
    const input = Object.freeze([part(3, ''), part(2, '2019-01-01'), part(9), part(1, '2015-05-05'), part(2, '2019-01-01'), part(4, '2015-05-05')]) as TmdbListItem[];
    const out = orderParts(input);
    expect(out.map((p) => p.id)).toEqual([1, 4, 2, 3, 9]);
    expect(out).not.toBe(input);
    expect(input.map((p) => p.id)).toEqual([3, 2, 9, 1, 2, 4]);
  });

  it('copes with missing or odd input', () => {
    expect(orderParts(undefined)).toEqual([]);
    expect(orderParts(null)).toEqual([]);
    expect(orderParts('x' as unknown as TmdbListItem[])).toEqual([]);
  });

  it('finds a film’s position', () => {
    const parts = orderParts([part(2, '2019-01-01'), part(1, '2015-01-01')]);
    expect(positionOf(parts, 2)).toEqual({ index: 1, total: 2 });
    expect(positionOf(parts, 7)).toBeNull();
  });

  it('writes the line under each poster', () => {
    const item = (lists: string[], rating?: UserItem['rating']) => ({ lists, rating }) as UserItem;
    expect(partSubtitle(part(1, '2015-06-01'), undefined, '2026-12-19')).toBe('2015');
    expect(partSubtitle(part(1, '2015-06-01'), item(['watched'], 'love'), '2026-12-19')).toBe('2015 · ✓ Watched · ❤️');
    expect(partSubtitle(part(1, '2015-06-01'), item(['watchlist']), '2026-12-19')).toBe('2015 · On watchlist');
    expect(partSubtitle(part(1, '2027-06-01'), undefined, '2026-12-19')).toBe('Coming 2027');
    expect(partSubtitle(part(1, ''), undefined, '2026-12-19')).toBe('Date not announced');
  });
});
