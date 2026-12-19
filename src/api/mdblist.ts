import { db } from '../db';
import { getSettings } from '../db/settings';
import { cached, clearMemoryCache, DAY, HttpError, isOffline } from './http';
import { fetchJson } from '../lib/guard';
import { parseRatings, type OtherRating } from '../lib/mdblist';
import { ttlGet, ttlSet } from '../lib/ttlStore';
import { isCustom, type MediaType } from '../lib/types';

/**
 * Optional ratings from MDBList (mdblist.com), only with the user's own key. One call per title when its page opens,
 * kept for 7 days (MDBList's own limit on local caching). The key is sent as `?apikey=` (their documented way) to
 * api.mdblist.com and nowhere else, and is never put in a cache key, a log line or an error message.
 */

const BASE = 'https://api.mdblist.com';
/** MDBList allows local caching for up to 7 days. */
export const MDBLIST_TTL_MS = 7 * DAY;
const TIMEOUT_MS = 10_000;
const BLOCKED_KEY = 'mm.mdblist.blocked';
const COOL_KEY = 'mm.mdblist.cool';
/** After a failed call, wait this long before asking again (so a bad connection doesn't hammer them). */
const COOL_MS = 60_000;
const GAP_MS = 1000;

export const mdblistCacheKey = (type: MediaType, tmdbId: number) => `mdblist:${type}:${tmdbId}`;

export function msUntilLocalMidnight(now = new Date()): number {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return Math.max(1000, next.getTime() - now.getTime());
}

let nextSlot = 0;
async function pace() {
  const now = Date.now();
  const slot = Math.max(now, nextSlot);
  nextSlot = slot + GAP_MS;
  if (slot > now) await new Promise((r) => setTimeout(r, slot - now));
}

// The key MDBList refused this session (compared by value, never stored or shown).
let rejectedKey = '';
let hintShown = false;
export const mdblistKeyRejected = (key: string) => !!key && key === rejectedKey;
/** The "didn't accept your key" hint is shown once per session; returns true the first time. */
export function takeKeyHint(): boolean {
  if (hintShown) return false;
  hintShown = true;
  return true;
}
/** Forget a rejected key (after the user saves a new one). */
export function resetMdblist() {
  rejectedKey = '';
  hintShown = false;
  nextSlot = 0;
}

/** Why a call didn't happen or failed: transient ones let `cached` serve an older copy. Messages never contain the key. */
const paused = () => new TypeError('MDBList paused');

async function load(type: MediaType, tmdbId: number, key: string): Promise<OtherRating[]> {
  if (ttlGet(BLOCKED_KEY) || ttlGet(COOL_KEY) || mdblistKeyRejected(key)) throw paused();
  await pace();
  const url = `${BASE}/tmdb/${type === 'tv' ? 'show' : 'movie'}/${tmdbId}/?apikey=${encodeURIComponent(key)}`;
  const res = await fetchJson<unknown>(url, { timeoutMs: TIMEOUT_MS });
  if (res.ok) return parseRatings(res.data);
  if (res.status === 404) return []; // MDBList doesn't know the title: remembered, so we don't ask again
  if (res.status === 429) {
    ttlSet(BLOCKED_KEY, 1, msUntilLocalMidnight()); // daily limit reached: no more calls today
    throw new HttpError(429, 'MDBList daily limit reached');
  }
  if (res.status === 401 || res.status === 403) {
    rejectedKey = key;
    throw new HttpError(res.status, 'MDBList did not accept the key');
  }
  ttlSet(COOL_KEY, 1, COOL_MS);
  throw res.error === 'json' ? new SyntaxError('MDBList sent something unreadable') : new TypeError('MDBList unavailable');
}

/** Ratings for a title, or null: no key, a custom title, offline, paused after a limit/failure, or anything went wrong. Never throws. */
export async function getOtherRatings(type: MediaType, tmdbId: number): Promise<OtherRating[] | null> {
  try {
    const key = (await getSettings()).mdblistKey?.trim();
    if (!key || isCustom({ tmdbId }) || !Number.isFinite(tmdbId)) return null;
    if (isOffline()) {
      // Offline still shows what's kept (if anything); it just never calls.
      const row = await db.cache.get(mdblistCacheKey(type, tmdbId)).catch(() => undefined);
      return Array.isArray(row?.value) ? (row.value as OtherRating[]) : null;
    }
    const list = await cached(mdblistCacheKey(type, tmdbId), MDBLIST_TTL_MS, () => load(type, tmdbId, key));
    return Array.isArray(list) ? list : null;
  } catch {
    return null;
  }
}

/** Checks a key with MDBList's "user" call. 'bad' only when they say so (401/403). */
export async function validateMdblistKey(key: string): Promise<'ok' | 'bad' | 'error'> {
  const res = await fetchJson<unknown>(`${BASE}/user?apikey=${encodeURIComponent(key.trim())}`, { timeoutMs: TIMEOUT_MS });
  if (res.ok || (res.error === 'json' && res.status === 200)) return 'ok';
  return res.status === 401 || res.status === 403 ? 'bad' : 'error';
}

/** Removes everything kept from MDBList (when the key is removed). */
export async function forgetMdblist() {
  resetMdblist();
  try {
    await db.cache.where('key').startsWith('mdblist:').delete();
    clearMemoryCache();
  } catch {
    /* nothing to forget */
  }
}
