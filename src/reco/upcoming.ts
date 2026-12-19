import { getDetails } from '../api/tmdb';
import { HOUR } from '../api/http';
import { todayIso } from '../lib/episodes';
import { mapLimit, quietly, withTimeout } from '../lib/guard';
import { ttlGet, ttlSet } from '../lib/ttlStore';
import { isCustom, type UserItem } from '../lib/types';
import { sortUpcoming, upcomingFrom, type Upcoming } from '../lib/upcoming';

/** At most this many shows are looked at. */
export const MAX_SHOWS = 20;
/** Shows are looked up this many at a time. */
export const CONCURRENCY = 3;
/** The result is reused for this long, so reopening Home costs no TMDB calls. */
export const UPCOMING_TTL_MS = 6 * HOUR;
export const UPCOMING_KEY = 'mm.upcoming';
const CALL_TIMEOUT_MS = 12_000;

interface Cached {
  sig: string;
  list: Upcoming[];
}

/** TV shows you follow: in progress, or on your watchlist; not custom, not 👎, not finished. Most recently updated first, at most 20. */
export function followedShows(items: UserItem[]): UserItem[] {
  return items
    .filter((i) => i.type === 'tv' && !isCustom(i) && i.rating !== 'dislike' && !i.lists.includes('watched'))
    .filter((i) => i.lists.includes('watchlist') || Object.values(i.episodesSeen ?? {}).some((eps) => eps.length > 0))
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, MAX_SHOWS);
}

const signature = (shows: UserItem[], today: string) => `${today}|${shows.map((s) => s.key).sort().join(',')}`;

/** What the last lookup found, if it's still fresh (no network). */
export function cachedUpcoming(): Upcoming[] | undefined {
  const c = ttlGet<Cached>(UPCOMING_KEY);
  return c && Array.isArray(c.list) ? c.list.filter((u) => u && typeof u.airDate === 'string') : undefined;
}

/** Drops "just aired" entries you've since marked seen. */
export function stillUnseen(list: Upcoming[], items: UserItem[]): Upcoming[] {
  const byKey = new Map(items.map((i) => [i.key, i]));
  return list.filter((u) => u.kind !== 'aired' || !byKey.get(u.key)?.episodesSeen?.[String(u.season)]?.includes(u.episode));
}

/**
 * The followed shows' episodes airing today or in the next 7 days, plus ones that aired in the last 3 days and are unseen.
 * Uses stored details (`getDetails`), three shows at a time; each failure just leaves that show out. Cached for 6 hours.
 */
export async function loadUpcoming(items: UserItem[], now = new Date()): Promise<Upcoming[]> {
  const today = todayIso(now);
  const shows = followedShows(items);
  const sig = signature(shows, today);
  const hit = ttlGet<Cached>(UPCOMING_KEY, now.getTime());
  if (hit && hit.sig === sig && Array.isArray(hit.list)) return hit.list;

  const found = await mapLimit(shows, CONCURRENCY, async (item) => {
    const d = await withTimeout(
      quietly(() => getDetails('tv', item.tmdbId), null),
      CALL_TIMEOUT_MS,
      null,
    );
    return d ? { ok: true, list: upcomingFrom(d, item, today) } : { ok: false, list: [] as Upcoming[] };
  });
  const list = sortUpcoming(found.flatMap((f) => f.list));
  // If every lookup failed (offline, rate limit), don't remember an empty answer.
  if (!shows.length || found.some((f) => f.ok)) ttlSet(UPCOMING_KEY, { sig, list } satisfies Cached, UPCOMING_TTL_MS, now.getTime());
  return list;
}
