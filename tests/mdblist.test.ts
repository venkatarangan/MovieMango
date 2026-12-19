import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getOtherRatings, mdblistCacheKey, mdblistKeyRejected, msUntilLocalMidnight, resetMdblist, validateMdblistKey } from '../src/api/mdblist';
import { clearMemoryCache } from '../src/api/http';
import { db } from '../src/db';
import { DEFAULT_SETTINGS, resetSettingsCache, saveSettings, SECRET_SETTINGS } from '../src/db/settings';
import { createBackup } from '../src/lib/backup';
import { parseRatings } from '../src/lib/mdblist';
import { mergePayloads, type SyncPayload } from '../src/sync/merge';

const KEY = 'SECRETKEY1234567890';

// The part of a real response (Fight Club) that matters, as the owner's own call returned it.
const fightClub = {
  title: 'Fight Club',
  ids: { imdb: 'tt0137523', tmdb: 550 },
  ratings: [
    { source: 'imdb', value: 8.8, score: 88, votes: 2693164, url: 233 },
    { source: 'metacritic', value: 67, score: 67, votes: 36, url: '/fight-club' },
    { source: 'metacriticuser', value: null, score: null, votes: null, url: null },
    { source: 'trakt', value: 87, score: 87, votes: 59175, url: null },
    { source: 'tomatoes', value: 81, score: 81, votes: 250, url: '/m/fight_club', fresh: 1 },
    { source: 'popcorn', value: 96, score: 96, votes: 250000, url: '/m/fight_club' },
    { source: 'tmdb', value: 84, score: 84, votes: 33604, url: null },
    { source: 'letterboxd', value: 4.3, score: 86, votes: 6454848, url: '/film/fight-club/' },
    { source: 'rogerebert', value: 2.0, score: null, votes: null, url: 'fight-club-1999' },
    { source: 'myanimelist', value: null, score: null, votes: null, url: null },
  ],
};

describe('parseRatings', () => {
  it('shows only IMDb, Rotten Tomatoes, RT audience and Letterboxd, in that order, as text', () => {
    const r = parseRatings(fightClub);
    expect(r.map((x) => `${x.label} ${x.display}`)).toEqual(['IMDb 8.8', 'Rotten Tomatoes 81%', 'RT audience 96%', 'Letterboxd 4.3/5']);
  });

  it('links IMDb from ids.imdb only, never from MDBList’s url field', () => {
    const r = parseRatings(fightClub);
    expect(r.find((x) => x.source === 'imdb')?.url).toBe('https://www.imdb.com/title/tt0137523/');
    expect(r.filter((x) => x.source !== 'imdb').every((x) => !x.url)).toBe(true);
    expect(parseRatings({ ...fightClub, ids: { imdb: 'javascript:alert(1)' } }).find((x) => x.source === 'imdb')?.url).toBeUndefined();
    expect(parseRatings({ ...fightClub, ids: {} }).find((x) => x.source === 'imdb')?.url).toBeUndefined();
    expect(parseRatings({ ratings: [{ source: 'imdb', value: 7, url: 'javascript:alert(1)' }] })[0].url).toBeUndefined();
  });

  it('drops null, zero, negative, NaN and out-of-range values, and string numbers', () => {
    const r = parseRatings({
      ratings: [
        { source: 'imdb', value: null },
        { source: 'tomatoes', value: 0 },
        { source: 'popcorn', value: -5 },
        { source: 'letterboxd', value: 9.5 },
        { source: 'imdb', value: Number.NaN },
        { source: 'imdb', value: '8.1' },
      ],
    });
    expect(r).toEqual([]);
    expect(parseRatings({ ratings: [{ source: 'imdb', value: 11 }, { source: 'tomatoes', value: 101 }] })).toEqual([]);
  });

  it('keeps the valid ones from a partial response, and the first of a repeated source', () => {
    const r = parseRatings({ ratings: [{ source: 'tomatoes', value: 85 }, { source: 'IMDB', value: 7.8 }, { source: 'imdb', value: 3 }] });
    expect(r.map((x) => x.display)).toEqual(['7.8', '85%']);
  });

  it('gives [] for garbage, a non-array ratings, and odd source names', () => {
    for (const bad of [null, undefined, 5, 'x', [], {}, { ratings: 'x' }, { ratings: { imdb: 8 } }, { ratings: [null, 3, 'a', { source: 4 }, { source: '__proto__', value: 5 }, { source: 'constructor', value: 5 }] }]) expect(parseRatings(bad)).toEqual([]);
  });
});

const ok = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

describe('getOtherRatings', () => {
  const fetchMock = vi.fn();
  beforeEach(async () => {
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
    await db.cache.clear();
    clearMemoryCache(); // the session layer is cleared on a timer after cache.clear(); don't wait for it
    localStorage.clear();
    resetSettingsCache();
    resetMdblist();
    await saveSettings({ ...DEFAULT_SETTINGS, mdblistKey: KEY });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('does nothing without a key: no request at all', async () => {
    await saveSettings({ mdblistKey: '' });
    expect(await getOtherRatings('movie', 550)).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('never asks about a custom title', async () => {
    expect(await getOtherRatings('movie', -1700000000001)).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('asks once per title: the key goes as ?apikey= to api.mdblist.com, and the answer is kept', async () => {
    fetchMock.mockResolvedValue(ok(fightClub));
    const r = await getOtherRatings('movie', 550);
    expect(r?.map((x) => x.display)).toEqual(['8.8', '81%', '96%', '4.3/5']);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`https://api.mdblist.com/tmdb/movie/550/?apikey=${KEY}`);
    expect(JSON.stringify(init?.headers ?? {})).not.toContain(KEY); // query parameter, not a header
    expect(await getOtherRatings('movie', 550)).toEqual(r);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('uses "show" for TV and keeps for 7 days, not longer', async () => {
    fetchMock.mockResolvedValue(ok(fightClub));
    await getOtherRatings('tv', 7);
    expect(String(fetchMock.mock.calls[0][0])).toContain('/tmdb/show/7/');
    const row = await db.cache.get(mdblistCacheKey('tv', 7));
    const days = (row!.expires - Date.now()) / 86_400_000;
    expect(days).toBeGreaterThan(6.99);
    expect(days).toBeLessThanOrEqual(7);
  });

  it('remembers "MDBList doesn’t know this title" (404) so it isn’t asked again', async () => {
    fetchMock.mockResolvedValue(ok({ error: 'Not found' }, 404));
    expect(await getOtherRatings('movie', 1)).toEqual([]);
    expect(await getOtherRatings('movie', 1)).toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('after a 429 makes no more requests today, for any title', async () => {
    fetchMock.mockResolvedValue(ok({}, 429));
    expect(await getOtherRatings('movie', 1)).toBeNull();
    expect(await getOtherRatings('movie', 2)).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const stamped = JSON.parse(localStorage.getItem('mm.mdblist.blocked')!);
    const ms = stamped.exp - Date.now();
    expect(ms).toBeGreaterThan(0);
    expect(ms).toBeLessThanOrEqual(msUntilLocalMidnight() + 50);
    expect(msUntilLocalMidnight(new Date(2026, 11, 19, 23, 0, 0))).toBe(3600_000);
  });

  it('still shows what it already kept while blocked', async () => {
    fetchMock.mockResolvedValueOnce(ok(fightClub));
    await getOtherRatings('movie', 550);
    fetchMock.mockResolvedValue(ok({}, 429));
    await getOtherRatings('movie', 2);
    expect((await getOtherRatings('movie', 550))?.length).toBe(4);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('a timeout, a network failure, a server error or broken JSON all give null, then pause a minute', async () => {
    fetchMock.mockRejectedValueOnce(Object.assign(new Error('aborted'), { name: 'AbortError' }));
    expect(await getOtherRatings('movie', 1)).toBeNull();
    expect(await getOtherRatings('movie', 2)).toBeNull(); // paused: no second request
    expect(fetchMock).toHaveBeenCalledTimes(1);
    localStorage.clear();
    resetMdblist();
    fetchMock.mockResolvedValueOnce(new Response('{not json', { status: 200 }));
    expect(await getOtherRatings('movie', 3)).toBeNull();
    localStorage.clear();
    resetMdblist();
    fetchMock.mockResolvedValueOnce(ok({}, 500));
    expect(await getOtherRatings('movie', 4)).toBeNull();
    localStorage.clear();
    resetMdblist();
    fetchMock.mockResolvedValueOnce(ok({ ratings: 'x' }));
    expect(await getOtherRatings('movie', 5)).toEqual([]);
  });

  it('a refused key (401) gives null, is remembered for the session, and stops further requests', async () => {
    fetchMock.mockResolvedValue(ok({ error: 'Invalid API key' }, 401));
    expect(await getOtherRatings('movie', 1)).toBeNull();
    expect(mdblistKeyRejected(KEY)).toBe(true);
    expect(await getOtherRatings('movie', 2)).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('the key is never in a cache key, a stored value or an error', async () => {
    fetchMock.mockResolvedValueOnce(ok(fightClub));
    await getOtherRatings('movie', 550);
    fetchMock.mockResolvedValueOnce(ok({}, 403));
    await getOtherRatings('movie', 551);
    const rows = await db.cache.toArray();
    expect(JSON.stringify(rows)).not.toContain(KEY);
    expect(JSON.stringify(Object.fromEntries(Object.entries(localStorage)))).not.toContain(KEY);
  });

  it('checking a key: 200 ok, 401/403 bad, anything else a connection problem', async () => {
    fetchMock.mockResolvedValueOnce(ok({ limits: {} }));
    expect(await validateMdblistKey(KEY)).toBe('ok');
    expect(String(fetchMock.mock.calls[0][0])).toBe(`https://api.mdblist.com/user?apikey=${KEY}`);
    fetchMock.mockResolvedValueOnce(ok({}, 401));
    expect(await validateMdblistKey(KEY)).toBe('bad');
    fetchMock.mockResolvedValueOnce(ok({}, 500));
    expect(await validateMdblistKey(KEY)).toBe('error');
    fetchMock.mockRejectedValueOnce(new TypeError('offline'));
    expect(await validateMdblistKey(KEY)).toBe('error');
  });
});

describe('the MDBList key stays private', () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
    resetSettingsCache();
  });

  it('is a secret setting, and createBackup has no mdblistKey', async () => {
    expect(SECRET_SETTINGS).toContain('mdblistKey');
    await saveSettings({ ...DEFAULT_SETTINGS, mdblistKey: KEY, tmdbToken: 'tmdb-token' });
    const file = await createBackup();
    expect('mdblistKey' in file.settings).toBe(false);
    expect(JSON.stringify(file)).not.toContain(KEY);
  });

  it('follows Drive sync like the Gemini key, and an empty copy never wipes a saved one', () => {
    const p = (settings: SyncPayload['settings'], at: number): SyncPayload => ({ app: 'MovieMango', version: 1, savedAt: 0, items: [], lists: [], settings, settingsUpdatedAt: at });
    const merged = mergePayloads(p({ mdblistKey: '' }, 50), p({ mdblistKey: KEY }, 20));
    expect(merged.settings.mdblistKey).toBe(KEY);
  });
});
