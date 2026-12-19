import type { TmdbListItem } from '../api/tmdb';
import { ratingInfo } from './ratings';
import type { UserItem } from './types';

/** The films of a collection in release order, undated ones last (TMDB's order kept among them). Returns a copy; the cached list is never touched. */
export function orderParts(parts: TmdbListItem[] | null | undefined): TmdbListItem[] {
  if (!Array.isArray(parts)) return [];
  const seen = new Set<number>();
  const unique = parts.filter((p) => p && typeof p.id === 'number' && !seen.has(p.id) && !!seen.add(p.id));
  const decorated = unique.map((p, i) => ({ p, i, d: p.release_date || '' }));
  decorated.sort((a, b) => (a.d && b.d ? (a.d < b.d ? -1 : a.d > b.d ? 1 : a.i - b.i) : a.d ? -1 : b.d ? 1 : a.i - b.i));
  return decorated.map((x) => x.p);
}

/** Where `id` sits in an ordered list (index from 0), or null if it isn't there. */
export function positionOf(parts: TmdbListItem[], id: number): { index: number; total: number } | null {
  const index = parts.findIndex((p) => p.id === id);
  return index < 0 ? null : { index, total: parts.length };
}

/** "2015 · ✓ Watched · ❤️", "Coming 2027" or "Date not announced": the line under a part's poster. */
export function partSubtitle(part: TmdbListItem, item: UserItem | undefined, today: string): string {
  const date = part.release_date || '';
  if (!date) return 'Date not announced';
  const year = date.slice(0, 4);
  if (date > today) return `Coming ${year}`;
  const bits = [year];
  if (item?.lists.includes('watched')) bits.push('✓ Watched');
  else if (item?.lists.includes('watchlist')) bits.push('On watchlist');
  if (item?.rating) bits.push(ratingInfo(item.rating).emoji);
  return bits.join(' · ');
}
