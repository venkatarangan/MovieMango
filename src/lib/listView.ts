import { matchesStream, type StreamFilter, type StreamingRow } from './streaming';
import { titleComparator, TITLE_SORTS, type TitleSortKey } from './sortTitles';
import type { MediaType, UserItem } from './types';

/** Sorting and filtering for list pages (src/components/ListView.tsx). */
export type SortKey = 'added' | 'watched' | 'rating' | 'runtime' | TitleSortKey;

/** The library's own sorts around the sorts every list shares (`src/lib/sortTitles.ts`). */
export const SORTS: { key: SortKey; label: string }[] = [
  { key: 'added', label: 'Recently added' },
  { key: 'watched', label: 'Recently watched' },
  ...TITLE_SORTS,
  { key: 'rating', label: 'Your rating' },
  { key: 'runtime', label: 'Shortest first' },
];

export interface ViewState {
  type: 'all' | MediaType;
  sort: SortKey;
  genre?: number;
  lang?: string;
  rating?: 'love' | 'like' | 'dislike' | 'none';
  decade?: number;
  /** Where it streams: on my services, one service key, or not streaming. */
  service?: StreamFilter;
}

/** Saved streaming info and the user's services, for the `service` filter. */
export interface StreamContext {
  rows: Map<string, StreamingRow>;
  mine: string[];
}

const RATING_RANK = { love: 3, like: 2, dislike: 0 } as const;
const rank = (i: UserItem) => (i.rating ? RATING_RANK[i.rating] : 1);
export const decadeOf = (year?: number) => (year ? Math.floor(year / 10) * 10 : undefined);

const COMPARE: Record<SortKey, (a: UserItem, b: UserItem) => number> = {
  added: (a, b) => b.addedAt - a.addedAt,
  watched: (a, b) => (b.watchedAt ?? 0) - (a.watchedAt ?? 0) || b.updatedAt - a.updatedAt,
  rating: (a, b) => rank(b) - rank(a) || (b.voteAverage ?? 0) - (a.voteAverage ?? 0),
  runtime: (a, b) => (a.runtime || 9999) - (b.runtime || 9999),
  // Name, year, genre and TMDB rating: shared with Browse, person pages and Search.
  title: titleComparator('title'),
  titleDesc: titleComparator('titleDesc'),
  newest: titleComparator('newest'),
  oldest: titleComparator('oldest'),
  genre: titleComparator('genre'),
  tmdb: titleComparator('tmdb'),
  tmdbAsc: titleComparator('tmdbAsc'),
};

/** Filters and sorts a list without changing it. Find matches titles, original titles and your notes. */
export function applyView(items: UserItem[], v: ViewState, text = '', stream?: StreamContext): UserItem[] {
  const q = text.trim().toLowerCase();
  return items
    .filter(
      (i) =>
        (v.type === 'all' || i.type === v.type) &&
        (!v.genre || i.genreIds.includes(v.genre)) &&
        (!v.lang || i.originalLanguage === v.lang) &&
        (!v.rating || (v.rating === 'none' ? !i.rating : i.rating === v.rating)) &&
        (!v.decade || decadeOf(i.year) === v.decade) &&
        (!v.service || (!!stream && matchesStream(stream.rows.get(i.key), v.service, stream.mine) === true)) &&
        (!q || i.title.toLowerCase().includes(q) || !!i.custom?.originalTitle?.toLowerCase().includes(q) || !!i.notes?.toLowerCase().includes(q)),
    )
    .sort((a, b) => COMPARE[v.sort](a, b) || a.title.localeCompare(b.title));
}
