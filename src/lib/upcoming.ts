import type { TmdbDetails } from '../api/tmdb';
import type { UserItem } from './types';

/** An episode of a followed show that airs soon (or just aired and isn't marked seen). Dates are TMDB air dates (no time of day). */
export interface Upcoming {
  key: string;
  tmdbId: number;
  title: string;
  season: number;
  episode: number;
  name?: string;
  /** YYYY-MM-DD */
  airDate: string;
  kind: 'today' | 'week' | 'aired';
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;

/** `iso` plus `days` (can be negative), as YYYY-MM-DD, with no time-zone surprises. */
export function addDaysIso(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Fri 26 Dec": the date only, never a time. */
export function airLabel(iso: string): string {
  if (!ISO.test(iso)) return iso;
  const [y, m, d] = iso.split('-').map(Number);
  return `${DAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]} ${d} ${MONTHS[m - 1]}`;
}

type ShowInfo = Pick<TmdbDetails, 'id' | 'next_episode_to_air' | 'last_episode_to_air'> & { name?: string; title?: string };

const num = (n: unknown) => typeof n === 'number' && Number.isFinite(n);

/**
 * Episodes worth a heads-up for one show:
 *  - the next episode, if it airs today ('today') or in the next 7 days ('week');
 *  - the last aired episode, if it came out in the last 3 days and isn't marked seen ('aired').
 */
export function upcomingFrom(show: ShowInfo, item: Pick<UserItem, 'episodesSeen' | 'title'>, today: string): Upcoming[] {
  const out: Upcoming[] = [];
  const title = show.name ?? show.title ?? item.title;
  const base = { key: `tv:${show.id}`, tmdbId: show.id, title };
  const next = show.next_episode_to_air;
  if (next && ISO.test(next.air_date ?? '') && num(next.season_number) && num(next.episode_number)) {
    const date = next.air_date!;
    if (date === today || (date > today && date <= addDaysIso(today, 7)))
      out.push({ ...base, season: next.season_number, episode: next.episode_number, name: next.name || undefined, airDate: date, kind: date === today ? 'today' : 'week' });
  }
  const last = show.last_episode_to_air;
  if (last && ISO.test(last.air_date ?? '') && num(last.season_number) && num(last.episode_number)) {
    const date = last.air_date!;
    const seen = !!item.episodesSeen?.[String(last.season_number)]?.includes(last.episode_number);
    const dup = out.some((u) => u.season === last.season_number && u.episode === last.episode_number);
    if (!seen && !dup && date <= today && date >= addDaysIso(today, -3)) out.push({ ...base, season: last.season_number, episode: last.episode_number, name: last.name || undefined, airDate: date, kind: 'aired' });
  }
  return out;
}

/** Just-aired episodes first, then by air date, then by title. */
export function sortUpcoming(list: Upcoming[]): Upcoming[] {
  const rank = (u: Upcoming) => (u.kind === 'aired' ? 0 : 1);
  return [...list].sort((a, b) => rank(a) - rank(b) || a.airDate.localeCompare(b.airDate) || a.title.localeCompare(b.title));
}
