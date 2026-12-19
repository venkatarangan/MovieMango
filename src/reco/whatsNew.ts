import { discover, snapshotFromList } from '../api/tmdb';
import { checkStreaming } from '../db/streaming';
import type { Settings } from '../db/settings';
import { isoDaysAgo, todayIso } from '../lib/episodes';
import { quietly, withTimeout } from '../lib/guard';
import type { TitleSnapshot } from '../lib/types';

/** Most titles we ask TMDB "where does this stream?" about when building "New on your services". */
export const MAX_CHECKS = 12;
/** "New on your services" looks back this far (days), ending today. */
export const NEW_WINDOW_DAYS = 30;
/** "In theatres now" looks back this far (days), ending today: about 8 weeks. */
export const THEATRES_WINDOW_DAYS = 56;
const CALL_TIMEOUT_MS = 12_000;

/**
 * Both rows only ever ask about the past: the window ends today and always has both date bounds
 * (TMDB ignores the release type without them). TMDB's digital dates for upcoming Indian films are
 * mostly empty, so nothing here looks ahead.
 */
export function newOnServicesParams(settings: Pick<Settings, 'region' | 'languages'>, now = new Date()) {
  return {
    region: settings.region,
    with_release_type: 4,
    'release_date.gte': isoDaysAgo(NEW_WINDOW_DAYS, now),
    'release_date.lte': todayIso(now),
    with_original_language: settings.languages.join('|'),
    sort_by: 'popularity.desc',
    'vote_count.gte': 0,
    page: 1,
  };
}

export function theatresParams(settings: Pick<Settings, 'region' | 'languages'>, now = new Date()) {
  return {
    region: settings.region,
    with_release_type: '2|3',
    'release_date.gte': isoDaysAgo(THEATRES_WINDOW_DAYS, now),
    'release_date.lte': todayIso(now),
    with_original_language: settings.languages.join('|'),
    sort_by: 'popularity.desc',
    page: 1,
  };
}

async function candidates(params: Record<string, string | number | undefined>): Promise<TitleSnapshot[]> {
  const res = await withTimeout(
    quietly(() => discover('movie', params), null),
    CALL_TIMEOUT_MS,
    null,
  );
  const results = Array.isArray(res?.results) ? res.results : [];
  const seen = new Set<number>();
  return results.filter((r) => r && typeof r.id === 'number' && r.poster_path && !seen.has(r.id) && !!seen.add(r.id)).map((r) => snapshotFromList(r, 'movie'));
}

export interface OnYourServices {
  snap: TitleSnapshot;
  /** Keys of the user's services carrying it. */
  services: string[];
}

/**
 * Films that came to streaming in India in the last 30 days and are on one of the user's services.
 * One discover call, then at most MAX_CHECKS provider checks through the shared queue. Never throws:
 * any failure gives fewer titles, or none.
 */
export async function newOnYourServices(settings: Settings, hidden: Set<string>, opts: { now?: Date; signal?: AbortSignal } = {}): Promise<OnYourServices[]> {
  try {
    const list = (await candidates(newOnServicesParams(settings, opts.now)))
      .filter((s) => !hidden.has(`movie:${s.tmdbId}`))
      .slice(0, MAX_CHECKS);
    const rows = await Promise.all(list.map((s) => withTimeout(quietly(() => checkStreaming(s, { signal: opts.signal }), undefined), CALL_TIMEOUT_MS, undefined)));
    const out: OnYourServices[] = [];
    list.forEach((snap, i) => {
      const services = (rows[i]?.services ?? []).map((s) => s.key).filter((k) => settings.services.includes(k));
      if (services.length) out.push({ snap, services });
    });
    return out;
  } catch {
    return [];
  }
}

/** Films released in Indian cinemas in the last 8 weeks, most popular first. Never throws. */
export async function inTheatres(settings: Settings, opts: { now?: Date } = {}): Promise<TitleSnapshot[]> {
  try {
    return await candidates(theatresParams(settings, opts.now));
  } catch {
    return [];
  }
}
