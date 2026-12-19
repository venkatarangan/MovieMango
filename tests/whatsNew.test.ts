import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Settings } from '../src/db/settings';
import { DEFAULT_SETTINGS } from '../src/db/settings';
import { checkStreaming } from '../src/db/streaming';
import { discover } from '../src/api/tmdb';
import { inTheatres, MAX_CHECKS, newOnServicesParams, newOnYourServices, theatresParams } from '../src/reco/whatsNew';

vi.mock('../src/api/tmdb', async (original) => ({ ...(await original<typeof import('../src/api/tmdb')>()), discover: vi.fn() }));
vi.mock('../src/db/streaming', () => ({ checkStreaming: vi.fn() }));

const settings: Settings = { ...DEFAULT_SETTINGS, onboarded: true, tmdbToken: 'x'.repeat(32), services: ['netflix', 'prime'], languages: ['ta', 'hi'] };
const NOW = new Date(2026, 11, 19, 10, 0, 0); // 19 Dec 2026, local
const film = (id: number, poster: string | null = '/p.jpg') => ({ id, title: `Film ${id}`, poster_path: poster, release_date: '2026-12-01', genre_ids: [] });
const page = (ids: number[]) => ({ page: 1, total_pages: 1, total_results: ids.length, results: ids.map((i) => film(i)) });
const rowFor = (services: string[]) => ({ key: 'x', services: services.map((k) => ({ key: k, since: 0 })), firstCheckedAt: 0, checkedAt: 0, updatedAt: 0 });

beforeEach(() => {
  vi.mocked(discover).mockReset();
  vi.mocked(checkStreaming).mockReset();
});

describe('What\'s new', () => {
  it('"New on your services" sends both date bounds (30 days, ending today) and release type 4', () => {
    const p = newOnServicesParams(settings, NOW);
    expect(p).toMatchObject({ region: 'IN', with_release_type: 4, 'release_date.gte': '2026-11-19', 'release_date.lte': '2026-12-19', with_original_language: 'ta|hi' });
  });

  it('"In theatres now" sends both date bounds (8 weeks, ending today) and release types 2|3', () => {
    const p = theatresParams(settings, NOW);
    expect(p).toMatchObject({ region: 'IN', with_release_type: '2|3', 'release_date.gte': '2026-10-24', 'release_date.lte': '2026-12-19' });
  });

  it('never sends a future date', async () => {
    vi.mocked(discover).mockResolvedValue(page([]) as never);
    await newOnYourServices(settings, new Set(), { now: NOW });
    await inTheatres(settings, { now: NOW });
    for (const [, params] of vi.mocked(discover).mock.calls) expect(String(params?.['release_date.lte'])).toBe('2026-12-19');
  });

  it('checks at most 12 titles, skips hidden ones first, and keeps only my services', async () => {
    const ids = Array.from({ length: 20 }, (_, i) => 700 + i);
    vi.mocked(discover).mockResolvedValue(page(ids) as never);
    vi.mocked(checkStreaming).mockImplementation(async (snap) => rowFor(snap.tmdbId % 2 ? ['netflix', 'zee5'] : ['sonyliv']) as never);
    const out = await newOnYourServices(settings, new Set(['movie:700', 'movie:701']), { now: NOW });
    expect(MAX_CHECKS).toBe(12);
    expect(vi.mocked(checkStreaming)).toHaveBeenCalledTimes(12);
    expect(vi.mocked(checkStreaming).mock.calls.map((c) => c[0].tmdbId)).toEqual(ids.slice(2, 14)); // hidden ones aren't checked
    expect(out.every((x) => x.services.length === 1 && x.services[0] === 'netflix')).toBe(true); // zee5 isn't mine
    expect(out.map((x) => x.snap.tmdbId)).toEqual([703, 705, 707, 709, 711, 713]);
  });

  it('drops titles without a poster and duplicates', async () => {
    vi.mocked(discover).mockResolvedValue({ ...page([1]), results: [film(1), film(1), film(2, null), film(3)] } as never);
    vi.mocked(checkStreaming).mockResolvedValue(rowFor(['prime']) as never);
    const out = await newOnYourServices(settings, new Set(), { now: NOW });
    expect(out.map((x) => x.snap.tmdbId)).toEqual([1, 3]);
  });

  it('a TMDB failure gives an empty list, never a throw', async () => {
    vi.mocked(discover).mockRejectedValue(new Error('HTTP 500'));
    await expect(newOnYourServices(settings, new Set(), { now: NOW })).resolves.toEqual([]);
    await expect(inTheatres(settings, { now: NOW })).resolves.toEqual([]);
  });

  it('garbage from TMDB, or a failing check, is survived', async () => {
    vi.mocked(discover).mockResolvedValue({ results: 'nope' } as never);
    await expect(newOnYourServices(settings, new Set(), { now: NOW })).resolves.toEqual([]);
    vi.mocked(discover).mockResolvedValue(page([1, 2]) as never);
    vi.mocked(checkStreaming).mockImplementation(async (s) => {
      if (s.tmdbId === 1) throw new Error('boom');
      return rowFor(['netflix']) as never;
    });
    const out = await newOnYourServices(settings, new Set(), { now: NOW });
    expect(out.map((x) => x.snap.tmdbId)).toEqual([2]);
  });
});
