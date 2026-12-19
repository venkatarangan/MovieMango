import { genreName } from './genres';
import type { TitleSnapshot } from './types';

/**
 * Sorting shared by every list of titles (Library, Browse, person pages, Search).
 * Works on the small slice of a title that lists already carry: no per-title TMDB calls.
 * A missing value (no year, no genre, no rating) always goes last, whichever way the sort runs.
 */
export type SortableTitle = Pick<TitleSnapshot, 'title' | 'year' | 'genreIds' | 'voteAverage' | 'voteCount'>;

export type TitleSortKey = 'title' | 'titleDesc' | 'newest' | 'oldest' | 'genre' | 'tmdb' | 'tmdbAsc';

/** The keys keep the names the Library already saved (`title`, `newest`, `oldest`, `tmdb`). */
export const TITLE_SORTS: { key: TitleSortKey; label: string }[] = [
  { key: 'title', label: 'Name A–Z' },
  { key: 'titleDesc', label: 'Name Z–A' },
  { key: 'newest', label: 'Year: newest first' },
  { key: 'oldest', label: 'Year: oldest first' },
  { key: 'genre', label: 'Genre' },
  { key: 'tmdb', label: 'TMDB rating: highest first' },
  { key: 'tmdbAsc', label: 'TMDB rating: lowest first' },
];

const collator = new Intl.Collator('en', { sensitivity: 'base', numeric: true });

/** Lower-case name without leading quotes or punctuation and without a leading "The", "A" or "An" (only when more words follow). */
export function sortName(title: string): string {
  const t = title.trim().replace(/^[^\p{L}\p{N}]+/u, '');
  const m = /^(the|an|a)\s+(\S.*)$/i.exec(t);
  return (m ? m[2] : t).toLowerCase();
}

export const compareNames = (a: string, b: string) => collator.compare(sortName(a), sortName(b)) || collator.compare(a, b);

/** First genre's name, or undefined when the title has no (known) genre. */
export function firstGenre(t: Pick<SortableTitle, 'genreIds'>): string | undefined {
  const id = t.genreIds?.[0];
  return id ? genreName(id) : undefined;
}

/** TMDB's average, or undefined for unrated titles (no votes, or a 0 placeholder). */
export function ratingOf(t: Pick<SortableTitle, 'voteAverage' | 'voteCount'>): number | undefined {
  const v = t.voteAverage;
  return typeof v === 'number' && Number.isFinite(v) && v > 0 && t.voteCount !== 0 ? v : undefined;
}

/** Orders two values, with missing ones after present ones in both directions. */
function byValue<V>(a: V | undefined, b: V | undefined, cmp: (x: V, y: V) => number, desc: boolean): number {
  if (a === undefined || b === undefined) return a === b ? 0 : a === undefined ? 1 : -1;
  return desc ? cmp(b, a) : cmp(a, b);
}

const num = (x: number, y: number) => x - y;

export function titleComparator<T extends SortableTitle>(key: TitleSortKey): (a: T, b: T) => number {
  switch (key) {
    case 'title':
      return (a, b) => compareNames(a.title, b.title);
    case 'titleDesc':
      return (a, b) => compareNames(b.title, a.title);
    case 'newest':
      return (a, b) => byValue(a.year || undefined, b.year || undefined, num, true) || compareNames(a.title, b.title);
    case 'oldest':
      return (a, b) => byValue(a.year || undefined, b.year || undefined, num, false) || compareNames(a.title, b.title);
    case 'genre':
      return (a, b) => byValue(firstGenre(a), firstGenre(b), (x, y) => collator.compare(x, y), false) || compareNames(a.title, b.title);
    case 'tmdb':
      return (a, b) => byValue(ratingOf(a), ratingOf(b), num, true) || compareNames(a.title, b.title);
    case 'tmdbAsc':
      return (a, b) => byValue(ratingOf(a), ratingOf(b), num, false) || compareNames(a.title, b.title);
  }
}

export const isTitleSort = (k: unknown): k is TitleSortKey => TITLE_SORTS.some((s) => s.key === k);

/** A sorted copy (cached TMDB objects are shared, so the input is never changed). With no key, the order is kept. */
export function sortTitles<T>(items: readonly T[], key: TitleSortKey | 'default' | undefined, get: (item: T) => SortableTitle): T[] {
  if (!key || key === 'default') return [...items];
  const cmp = titleComparator(key);
  return [...items].sort((a, b) => cmp(get(a), get(b)));
}
