import { genreName } from './genres';
import { languageName } from './languages';
import type { UserItem } from './types';

/** Everything on the "Your year in films" page, worked out from saved titles alone (no TMDB calls). */
export interface YearRecap {
  year: number;
  /** Titles marked Watched in the year (bulk-added ones left out unless asked for). */
  count: number;
  movies: number;
  shows: number;
  /** Hours of films (movies with a known runtime only; TV is left out). */
  hours: number;
  topGenres: { id: number; name: string; count: number }[];
  topLanguages: { code: string; name: string; count: number }[];
  /** Counted titles you rated ❤️, oldest watch first. */
  loved: UserItem[];
  /** Counted titles you rated 👍. */
  liked: number;
  /** Counted titles per month, January first. */
  months: number[];
  /** Titles in the year left out because they were added in bulk (an import or setup). */
  bulkExcluded: number;
  /** Titles in the year that were added in bulk, whether or not they're counted. */
  bulkTotal: number;
  /** Watched titles with no date at all. */
  undated: number;
  firstAt?: number;
}

export const BULK_GAP_MS = 60_000;
export const BULK_MIN_RUN = 5;

const isWatched = (i: UserItem) => i.lists.includes('watched');

/**
 * Keys of titles that look added in bulk: a run of at least `minRun` watched titles where each `watchedAt`
 * is within `gapMs` of the previous one. Imports and "tap 10 you love" stamp the time you did that, not when you watched.
 */
export function bulkKeys(items: UserItem[], gapMs = BULK_GAP_MS, minRun = BULK_MIN_RUN): Set<string> {
  const dated = items.filter((i) => isWatched(i) && typeof i.watchedAt === 'number' && Number.isFinite(i.watchedAt)).sort((a, b) => a.watchedAt! - b.watchedAt!);
  const out = new Set<string>();
  let run: UserItem[] = [];
  const flush = () => {
    if (run.length >= minRun) for (const i of run) out.add(i.key);
    run = [];
  };
  for (const i of dated) {
    if (run.length && i.watchedAt! - run[run.length - 1].watchedAt! > gapMs) flush();
    run.push(i);
  }
  flush();
  return out;
}

function top<K extends string | number>(counts: Map<K, number>, name: (k: K) => string, n = 3): { key: K; name: string; count: number }[] {
  return [...counts.entries()]
    .map(([key, count]) => ({ key, name: name(key), count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, n);
}

export function buildRecap(items: UserItem[], year: number, opts: { includeBulk: boolean }): YearRecap {
  const start = new Date(year, 0, 1).getTime();
  const end = new Date(year + 1, 0, 1).getTime();
  const bulk = bulkKeys(items);
  const watched = items.filter(isWatched);
  const undated = watched.filter((i) => typeof i.watchedAt !== 'number' || !Number.isFinite(i.watchedAt)).length;
  const inYear = watched.filter((i) => typeof i.watchedAt === 'number' && i.watchedAt >= start && i.watchedAt < end);
  const bulkTotal = inYear.filter((i) => bulk.has(i.key)).length;
  const counted = opts.includeBulk ? inYear : inYear.filter((i) => !bulk.has(i.key));

  const genres = new Map<number, number>();
  const languages = new Map<string, number>();
  const months = Array<number>(12).fill(0);
  let minutes = 0;
  let movies = 0;
  let liked = 0;
  for (const i of counted) {
    if (i.type === 'movie') {
      movies++;
      if (i.runtime && i.runtime > 0) minutes += i.runtime;
    }
    if (i.rating === 'like') liked++;
    for (const g of (i.genreIds ?? []).slice(0, 3)) genres.set(g, (genres.get(g) ?? 0) + 1);
    if (i.originalLanguage) languages.set(i.originalLanguage, (languages.get(i.originalLanguage) ?? 0) + 1);
    months[new Date(i.watchedAt!).getMonth()]++;
  }
  const loved = counted.filter((i) => i.rating === 'love').sort((a, b) => a.watchedAt! - b.watchedAt!);
  return {
    year,
    count: counted.length,
    movies,
    shows: counted.length - movies,
    hours: Math.round(minutes / 60),
    topGenres: top(genres, genreName).map((g) => ({ id: g.key, name: g.name, count: g.count })),
    topLanguages: top(languages, languageName).map((l) => ({ code: l.key, name: l.name, count: l.count })),
    loved,
    liked,
    months,
    bulkExcluded: inYear.length - counted.length,
    bulkTotal,
    undated,
    firstAt: counted.length ? Math.min(...counted.map((i) => i.watchedAt!)) : undefined,
  };
}

/** The year to recap: this year, except in January, when it's the one that just ended. */
export function recapYear(now = new Date()): number {
  return now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
}

/** A `?y=` value if it's a sensible year (2020 up to this year), else the default. */
export function parseRecapYear(raw: string | null | undefined, now = new Date()): number {
  const y = Number(raw);
  return Number.isInteger(y) && y >= 2020 && y <= now.getFullYear() ? y : recapYear(now);
}

/** The recap shows on Home from 1 December to 31 January. */
export const recapSeason = (now = new Date()) => now.getMonth() === 11 || now.getMonth() === 0;
