import { describe, expect, it } from 'vitest';
import type { UserItem } from '../src/lib/types';
import { buildRecap, bulkKeys, parseRecapYear, recapSeason, recapYear } from '../src/lib/yearRecap';

let n = 0;
const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).getTime();
const item = (extra: Partial<UserItem> = {}): UserItem => {
  n++;
  return { key: `movie:${n}`, tmdbId: n, type: 'movie', title: `T${n}`, genreIds: [], lists: ['watched'], addedAt: 0, updatedAt: 0, ...extra };
};
/** `count` watched items one second apart starting at `start`. */
const run = (count: number, start: number, extra: Partial<UserItem> = {}) => Array.from({ length: count }, (_, i) => item({ watchedAt: start + i * 1000, ...extra }));

describe('year recap', () => {
  it('counts by local calendar year, with 1 Jan at local midnight', () => {
    const items = [
      item({ watchedAt: new Date(2026, 0, 1, 0, 0, 0).getTime() }),
      item({ watchedAt: new Date(2025, 11, 31, 23, 59, 59).getTime() }),
      item({ watchedAt: new Date(2026, 11, 31, 23, 59, 59).getTime() }),
      item({ watchedAt: new Date(2027, 0, 1, 0, 0, 0).getTime() }),
    ];
    const r = buildRecap(items, 2026, { includeBulk: false });
    expect(r.count).toBe(2);
    expect(r.months[0]).toBe(1);
    expect(r.months[11]).toBe(1);
  });

  it('ignores un-watched titles that still carry a watchedAt', () => {
    const items = [item({ watchedAt: at(2026, 3, 1), lists: ['watchlist'] }), item({ watchedAt: at(2026, 3, 2) })];
    expect(buildRecap(items, 2026, { includeBulk: false }).count).toBe(1);
  });

  it('still counts a watched title you gave 👎', () => {
    expect(buildRecap([item({ watchedAt: at(2026, 3, 1), rating: 'dislike' })], 2026, { includeBulk: false }).count).toBe(1);
  });

  it('treats 5 or more within 60 s of each other as bulk, leaves them out by default, and counts them', () => {
    const items = [...run(5, at(2026, 6, 1)), item({ watchedAt: at(2026, 7, 1) })];
    const r = buildRecap(items, 2026, { includeBulk: false });
    expect(r.count).toBe(1);
    expect(r.bulkExcluded).toBe(5);
    expect(r.bulkTotal).toBe(5);
  });

  it('chains runs: each gap within 60 s counts even if the whole run is longer', () => {
    const start = at(2026, 6, 1);
    const items = Array.from({ length: 6 }, (_, i) => item({ watchedAt: start + i * 50_000 }));
    expect(bulkKeys(items).size).toBe(6);
  });

  it('does not treat 4 in a row as bulk, nor 5 spread over minutes', () => {
    expect(bulkKeys(run(4, at(2026, 6, 1))).size).toBe(0);
    const spread = Array.from({ length: 5 }, (_, i) => item({ watchedAt: at(2026, 6, 1) + i * 120_000 }));
    expect(bulkKeys(spread).size).toBe(0);
  });

  it('adds bulk titles back with includeBulk', () => {
    const items = [...run(5, at(2026, 6, 1)), item({ watchedAt: at(2026, 7, 1) })];
    const r = buildRecap(items, 2026, { includeBulk: true });
    expect(r.count).toBe(6);
    expect(r.bulkExcluded).toBe(0);
    expect(r.bulkTotal).toBe(5);
  });

  it('counts watched titles with no date', () => {
    const r = buildRecap([item(), item({ watchedAt: at(2026, 2, 2) })], 2026, { includeBulk: false });
    expect(r.undated).toBe(1);
    expect(r.count).toBe(1);
  });

  it('adds up hours from films with a runtime only', () => {
    const items = [
      item({ watchedAt: at(2026, 1, 5), runtime: 120 }),
      item({ watchedAt: at(2026, 1, 6), runtime: 90 }),
      item({ watchedAt: at(2026, 1, 7), type: 'tv', runtime: 45 }),
      item({ watchedAt: at(2026, 1, 8) }),
    ];
    const r = buildRecap(items, 2026, { includeBulk: false });
    expect(r.hours).toBe(4); // 210 min = 3.5 h, rounded
    expect(r.movies).toBe(3);
    expect(r.shows).toBe(1);
  });

  it('ranks genres and languages by count, ties by name, using the first 3 genres', () => {
    const items = [
      item({ watchedAt: at(2026, 1, 1), genreIds: [18, 35, 53, 28], originalLanguage: 'ta' }),
      item({ watchedAt: at(2026, 1, 2), genreIds: [18, 53], originalLanguage: 'ta' }),
      item({ watchedAt: at(2026, 1, 3), genreIds: [35], originalLanguage: 'hi' }),
    ];
    const r = buildRecap(items, 2026, { includeBulk: false });
    expect(r.topGenres.map((g) => [g.name, g.count])).toEqual([['Comedy', 2], ['Drama', 2], ['Thriller', 2]]);
    expect(r.topLanguages.map((l) => [l.name, l.count])).toEqual([['Tamil', 2], ['Hindi', 1]]);
  });

  it('lists loved titles oldest first and counts liked', () => {
    const a = item({ watchedAt: at(2026, 5, 1), rating: 'love' });
    const b = item({ watchedAt: at(2026, 2, 1), rating: 'love' });
    const c = item({ watchedAt: at(2026, 3, 1), rating: 'like' });
    const r = buildRecap([a, b, c], 2026, { includeBulk: false });
    expect(r.loved.map((i) => i.key)).toEqual([b.key, a.key]);
    expect(r.liked).toBe(1);
  });

  it('recaps the previous year in January, and accepts ?y= between 2020 and this year', () => {
    expect(recapYear(new Date(2027, 0, 15))).toBe(2026);
    expect(recapYear(new Date(2026, 11, 19))).toBe(2026);
    expect(recapSeason(new Date(2026, 10, 30))).toBe(false);
    expect(recapSeason(new Date(2026, 11, 1))).toBe(true);
    expect(recapSeason(new Date(2027, 0, 31))).toBe(true);
    expect(recapSeason(new Date(2027, 1, 1))).toBe(false);
    const now = new Date(2026, 11, 19);
    expect(parseRecapYear('2024', now)).toBe(2024);
    expect(parseRecapYear('2019', now)).toBe(2026);
    expect(parseRecapYear('2031', now)).toBe(2026);
    expect(parseRecapYear('abc', now)).toBe(2026);
    expect(parseRecapYear(null, now)).toBe(2026);
  });
});
