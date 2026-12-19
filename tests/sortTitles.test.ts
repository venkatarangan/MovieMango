import { beforeEach, describe, expect, it } from 'vitest';
import { loadPageSort } from '../src/lib/sortPref';
import { applyView, SORTS } from '../src/lib/listView';
import { compareNames, firstGenre, ratingOf, sortName, sortTitles, TITLE_SORTS, type SortableTitle, type TitleSortKey } from '../src/lib/sortTitles';
import type { UserItem } from '../src/lib/types';

const t = (title: string, extra: Partial<SortableTitle> = {}): SortableTitle => ({ title, genreIds: [], ...extra });
const order = (items: SortableTitle[], key: TitleSortKey | 'default') => sortTitles(items, key, (x) => x).map((x) => x.title);

describe('sortName', () => {
  it('ignores case, leading quotes and leading The/A/An', () => {
    expect(sortName('The Ninth Clue')).toBe('ninth clue');
    expect(sortName('An Evening')).toBe('evening');
    expect(sortName('a Quiet Place')).toBe('quiet place');
    expect(sortName('“Starfall”')).toBe('starfall”');
    expect(sortName('  THE  Dark Knight')).toBe('dark knight');
  });
  it('keeps a title that is only an article, or that merely starts with those letters', () => {
    expect(sortName('The')).toBe('the');
    expect(sortName('Theory of Everything')).toBe('theory of everything');
    expect(sortName('Annie')).toBe('annie');
    expect(sortName('Another Round')).toBe('another round');
  });
  it('compares names without the article', () => {
    expect(['The Zebra', 'Apple', 'A Bee', 'The Cat'].sort(compareNames)).toEqual(['Apple', 'A Bee', 'The Cat', 'The Zebra']);
  });
});

describe('name sorts', () => {
  const list = [t('The Ninth Clue'), t('Madras Nights'), t('a Little Comets'), t('Zodiac')];
  it('A–Z and Z–A ignore articles and case', () => {
    expect(order(list, 'title')).toEqual(['a Little Comets', 'Madras Nights', 'The Ninth Clue', 'Zodiac']);
    expect(order(list, 'titleDesc')).toEqual(['Zodiac', 'The Ninth Clue', 'Madras Nights', 'a Little Comets']);
  });
  it('sorts digits naturally', () => {
    expect(order([t('Part 10'), t('Part 2')], 'title')).toEqual(['Part 2', 'Part 10']);
  });
});

describe('year sorts', () => {
  const list = [t('No year'), t('Old', { year: 1999 }), t('New', { year: 2024 }), t('Zero', { year: 0 }), t('Mid', { year: 2010 })];
  it('newest first, missing year last', () => {
    expect(order(list, 'newest')).toEqual(['New', 'Mid', 'Old', 'No year', 'Zero']);
  });
  it('oldest first, missing year still last', () => {
    expect(order(list, 'oldest')).toEqual(['Old', 'Mid', 'New', 'No year', 'Zero']);
  });
  it('ties by name', () => {
    expect(order([t('B', { year: 2000 }), t('The A', { year: 2000 }), t('C', { year: 2001 })], 'newest')).toEqual(['C', 'The A', 'B']);
  });
});

describe('genre sort', () => {
  it('uses the first genre name, ties by name, no genre last', () => {
    const list = [t('Nogenre'), t('Zeta', { genreIds: [35, 18] }), t('Alpha', { genreIds: [35] }), t('Thriller one', { genreIds: [53] }), t('Action one', { genreIds: [28] }), t('Drama', { genreIds: [18] })];
    expect(order(list, 'genre')).toEqual(['Action one', 'Alpha', 'Zeta', 'Drama', 'Thriller one', 'Nogenre']);
  });
  it('names a genre from either films or shows', () => {
    expect(firstGenre({ genreIds: [10759] })).toBe('Action & Adventure');
    expect(firstGenre({ genreIds: [28] })).toBe('Action');
    expect(firstGenre({ genreIds: [] })).toBeUndefined();
  });
});

describe('TMDB rating sorts', () => {
  const list = [t('Unrated'), t('Zero', { voteAverage: 0, voteCount: 0 }), t('No votes', { voteAverage: 8, voteCount: 0 }), t('Low', { voteAverage: 5.2, voteCount: 90 }), t('High', { voteAverage: 8.4, voteCount: 900 }), t('Saved', { voteAverage: 7 })];
  it('highest first, unrated and zero-vote titles last', () => {
    expect(order(list, 'tmdb')).toEqual(['High', 'Saved', 'Low', 'No votes', 'Unrated', 'Zero']);
  });
  it('lowest first, unrated still last', () => {
    expect(order(list, 'tmdbAsc')).toEqual(['Low', 'Saved', 'High', 'No votes', 'Unrated', 'Zero']);
  });
  it('ratingOf treats 0, NaN and zero votes as unrated', () => {
    expect(ratingOf({ voteAverage: 0 })).toBeUndefined();
    expect(ratingOf({ voteAverage: NaN })).toBeUndefined();
    expect(ratingOf({ voteAverage: 7, voteCount: 0 })).toBeUndefined();
    expect(ratingOf({ voteAverage: 7 })).toBe(7);
  });
  it('ties by name', () => {
    expect(order([t('B', { voteAverage: 7, voteCount: 5 }), t('A', { voteAverage: 7, voteCount: 9 })], 'tmdb')).toEqual(['A', 'B']);
  });
});

describe('sortTitles', () => {
  it('returns a copy and never changes the input (cached TMDB objects are shared)', () => {
    const input = Object.freeze([t('B'), t('A')]) as SortableTitle[];
    const out = sortTitles(input, 'title', (x) => x);
    expect(out.map((x) => x.title)).toEqual(['A', 'B']);
    expect(input.map((x) => x.title)).toEqual(['B', 'A']);
    expect(out).not.toBe(input);
  });
  it('keeps the page order for "default" or no key', () => {
    const input = [t('B'), t('A')];
    expect(order(input, 'default')).toEqual(['B', 'A']);
    expect(sortTitles(input, undefined, (x) => x).map((x) => x.title)).toEqual(['B', 'A']);
  });
  it('every shared key has a label and a comparator', () => {
    for (const s of TITLE_SORTS) expect(() => sortTitles([t('a'), t('b')], s.key, (x) => x)).not.toThrow();
  });
});

const item = (n: number, extra: Partial<UserItem> = {}): UserItem => ({ key: `movie:${n}`, tmdbId: n, type: 'movie', title: `T${n}`, genreIds: [], lists: ['watchlist'], addedAt: n, updatedAt: n, ...extra });

describe('Library sorts (applyView)', () => {
  const items = [item(1, { title: 'The Zed', year: 2001, voteAverage: 6, genreIds: [18] }), item(2, { title: 'Alpha', year: 1990, voteAverage: 8, genreIds: [35] }), item(3, { title: 'Custom one', tmdbId: -3, key: 'movie:-3' }), item(4, { title: 'Beta', year: 2020, voteAverage: 0, voteCount: 0, genreIds: [28] })];
  const run = (sort: (typeof SORTS)[number]['key']) => applyView(items, { type: 'all', sort }).map((i) => i.title);
  it('offers every sort once, the old ones included', () => {
    expect(SORTS.map((s) => s.key)).toEqual(['added', 'watched', 'title', 'titleDesc', 'newest', 'oldest', 'genre', 'tmdb', 'tmdbAsc', 'rating', 'runtime']);
  });
  it('sorts by name, year, genre and rating, with custom and unrated titles last', () => {
    expect(run('title')).toEqual(['Alpha', 'Beta', 'Custom one', 'The Zed']);
    expect(run('titleDesc')).toEqual(['The Zed', 'Custom one', 'Beta', 'Alpha']);
    expect(run('newest')).toEqual(['Beta', 'The Zed', 'Alpha', 'Custom one']);
    expect(run('oldest')).toEqual(['Alpha', 'The Zed', 'Beta', 'Custom one']);
    expect(run('genre')).toEqual(['Beta', 'Alpha', 'The Zed', 'Custom one']);
    expect(run('tmdb')).toEqual(['Alpha', 'The Zed', 'Beta', 'Custom one']);
    expect(run('tmdbAsc')).toEqual(['The Zed', 'Alpha', 'Beta', 'Custom one']);
  });
  it('leaves the default order alone', () => {
    expect(run('added')).toEqual(['Beta', 'Custom one', 'Alpha', 'The Zed']);
  });
});

describe('remembered page sort', () => {
  beforeEach(() => localStorage.clear());
  it('falls back to the default for nothing or junk', () => {
    expect(loadPageSort('browse')).toBe('default');
    localStorage.setItem('mm.sort.browse', 'bogus');
    expect(loadPageSort('browse')).toBe('default');
    localStorage.setItem('mm.sort.browse', 'genre');
    expect(loadPageSort('browse')).toBe('genre');
  });
});
