import { ratingOf } from './sortTitles';
import type { TitleSnapshot } from './types';

/**
 * The line under a poster: year, kind, language and so on, then TMDB's rating ("★ 7.4") if the title has votes.
 * To keep it on one line on narrow phone cards, a plain "Movie" is dropped beside a rating ("Series" stays, so a bare year means a film).
 */
export function caption(snap: Pick<TitleSnapshot, 'year' | 'type' | 'voteAverage' | 'voteCount'>, subtitle?: string): string {
  const rating = ratingOf(snap);
  const parts = (subtitle ?? [snap.year, snap.type === 'tv' ? 'Series' : 'Movie'].filter(Boolean).join(' · ')).split(' · ');
  return [...(rating ? parts.filter((p) => p !== 'Movie') : parts), rating ? `★ ${rating.toFixed(1)}` : ''].filter(Boolean).join(' · ');
}
