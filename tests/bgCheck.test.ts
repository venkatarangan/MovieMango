import { describe, expect, it, vi } from 'vitest';
import src from '../public/bg-check.js?raw';
import { addItems, applyRules, AUTO_READ_MS, INBOX_MAX, type InboxItem } from '../src/lib/inbox';
import { episodeItems } from '../src/reco/reminders';
import { upcomingFrom, type Upcoming } from '../src/lib/upcoming';

/** public/bg-check.js runs in the service worker; here its rule functions are loaded as plain code (no listeners attach outside a worker). */
interface Bg {
  INBOX_MAX: number;
  AUTO_READ_MS: number;
  MAX_SHOWS: number;
  upcomingFrom: typeof upcomingFrom;
  episodeItems: typeof episodeItems;
  addItems: typeof addItems;
  applyRules: typeof applyRules;
}
const MM_BG = new Function(`${src}\n;return MM_BG;`)() as Bg;

const DAY = 24 * 3600_000;
const NOW = Date.UTC(2026, 11, 19, 6, 0, 0);
const item = (n: number, ageMs = 0, extra: Partial<InboxItem> = {}): InboxItem => ({ id: `episode:${n}:s1e1`, kind: 'episode', title: `Show ${n}`, body: 'New episode today: S1 E1', to: `/title/tv/${n}`, createdAt: NOW - ageMs, ...extra });

describe('public/bg-check.js (service-worker copy of the rules)', () => {
  it('uses the same limits as the app', () => {
    expect(MM_BG.INBOX_MAX).toBe(INBOX_MAX);
    expect(MM_BG.AUTO_READ_MS).toBe(AUTO_READ_MS);
    expect(MM_BG.MAX_SHOWS).toBeLessThanOrEqual(10);
  });

  it('keeps only the 20 newest', () => {
    const incoming = Array.from({ length: 25 }, (_, i) => item(i, i * 3600_000));
    const list = MM_BG.addItems([], incoming, NOW);
    expect(list).toHaveLength(20);
    expect(list[0].id).toBe('episode:0:s1e1');
    expect(list.map((i) => i.id)).not.toContain('episode:20:s1e1');
    expect(list.map((i) => i.id)).toContain('episode:19:s1e1');
    expect(list).toEqual(addItems([], incoming, NOW));
  });

  it('marks unread items read after 14 days (and not at 13 days)', () => {
    const list = MM_BG.applyRules([item(1, 15 * DAY), item(2, 13 * DAY), item(3, 14 * DAY), item(4, 30 * DAY, { readAt: NOW - 20 * DAY })], NOW);
    const by = Object.fromEntries(list.map((i) => [i.id, i]));
    expect(by['episode:1:s1e1'].readAt).toBe(NOW);
    expect(by['episode:2:s1e1'].readAt).toBeUndefined();
    expect(by['episode:3:s1e1'].readAt).toBeUndefined();
    expect(by['episode:4:s1e1'].readAt).toBe(NOW - 20 * DAY);
  });

  it('dedupes by id and keeps the existing item, like the app', () => {
    const first = MM_BG.addItems([], [item(1, 0, { readAt: NOW - 5 })], NOW);
    const again = MM_BG.addItems(first, [item(1, 0, { body: 'changed' })], NOW);
    expect(again).toEqual(addItems(first, [item(1, 0, { body: 'changed' })], NOW));
    expect(again[0].readAt).toBe(NOW - 5);
  });

  it('works out the same upcoming episodes as the app, for the same shows', () => {
    const today = '2026-12-19';
    const ep = (season: number, episode: number, air_date: string | null) => ({ season_number: season, episode_number: episode, air_date, name: `E${episode}` });
    const cases: [object, object][] = [
      [{ id: 1, name: 'A', next_episode_to_air: ep(2, 5, today), last_episode_to_air: ep(2, 4, '2026-12-12') }, {}],
      [{ id: 2, name: 'B', next_episode_to_air: ep(1, 2, '2026-12-26'), last_episode_to_air: ep(1, 1, '2026-12-18') }, {}],
      [{ id: 3, name: 'C', next_episode_to_air: ep(1, 2, '2026-12-27'), last_episode_to_air: ep(1, 1, '2026-12-16') }, { episodesSeen: { '1': [1] } }],
      [{ id: 4, name: 'D', next_episode_to_air: null, last_episode_to_air: ep(3, 8, '2026-12-16') }, {}],
      [{ id: 5, next_episode_to_air: ep(1, 1, null), last_episode_to_air: null }, {}],
      [{ id: 6, name: 'F', next_episode_to_air: ep(4, 1, today), last_episode_to_air: ep(4, 1, today) }, {}],
    ];
    for (const [show, extra] of cases) {
      const it = { title: 'Fallback', ...extra };
      expect(MM_BG.upcomingFrom(show as never, it as never, today)).toEqual(upcomingFrom(show as never, it as never, today));
    }
  });

  it('files the same inbox items as the app', () => {
    const list: Upcoming[] = [
      { key: 'tv:1', tmdbId: 1, title: 'A', season: 2, episode: 5, airDate: '2026-12-19', kind: 'today' },
      { key: 'tv:1', tmdbId: 1, title: 'A', season: 2, episode: 4, airDate: '2026-12-18', kind: 'aired' },
      { key: 'tv:1', tmdbId: 1, title: 'A', season: 2, episode: 6, airDate: '2026-12-22', kind: 'week' },
    ];
    expect(MM_BG.episodeItems(list, NOW)).toEqual(episodeItems(list, NOW));
    expect(MM_BG.episodeItems(list, NOW)).toHaveLength(2);
  });

  it('only listens inside a service worker, only asks TMDB for the show, and never touches settings or the cache table', () => {
    expect(src).toContain("typeof self.registration !== 'undefined'");
    expect(src).toContain("e.tag === 'mm-episodes'");
    expect(src).not.toMatch(/objectStore\('cache'\)|objectStore\('settings'\)/);
    expect(src).not.toMatch(/store\.put\(\{ key: 'settings'/);
    expect(src).not.toContain('requestPermission');
    expect([...src.matchAll(/https?:\/\/[a-z0-9.\-/]+/gi)].map((m) => m[0]).filter((u) => !u.includes('api.themoviedb.org'))).toEqual([]);
  });
});

/**
 * The worker half of public/bg-check.js, driven with a fake `self`, a fake IndexedDB and a fake `fetch`.
 * Whatever breaks, the periodicsync promise must resolve, and a bad answer must never reach the inbox.
 */
const pad = (n: number) => String(n).padStart(2, '0');
const localToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const TOKEN = `eyJ${'a'.repeat(80)}`;
const tvItem = (id: number) => ({ key: `tv:${id}`, type: 'tv', tmdbId: id, title: `Show ${id}`, lists: [], episodesSeen: { '1': [1] }, updatedAt: 1000 - id });
const airingToday = (id: number) => ({ id, name: `Show ${id}`, next_episode_to_air: { season_number: 2, episode_number: 3, air_date: localToday(), name: 'E3' }, last_episode_to_air: null });

interface FakeDb {
  kv: Map<string, unknown>;
  items: unknown[];
  writes: string[];
  failOpen?: boolean;
  failTransaction?: boolean;
}

function fakeIndexedDb(db: FakeDb) {
  const request = (fn: () => unknown) => {
    const r: { result?: unknown; error?: unknown; onsuccess?: () => void; onerror?: () => void } = {};
    setTimeout(() => {
      try {
        r.result = fn();
        r.onsuccess?.();
      } catch (e) {
        r.error = e;
        r.onerror?.();
      }
    }, 0);
    return r;
  };
  return {
    open() {
      const r: { result?: unknown; error?: unknown; onsuccess?: () => void; onerror?: () => void } = {};
      setTimeout(() => {
        if (db.failOpen) {
          r.error = new Error('open failed');
          r.onerror?.();
          return;
        }
        r.result = {
          close() {},
          transaction() {
            if (db.failTransaction) throw new Error('transaction failed');
            const tx: { oncomplete?: () => void; objectStore: (n: string) => unknown } = {
              objectStore: (name: string) => ({
                get: (k: string) => request(() => (name === 'kv' && db.kv.has(k) ? { key: k, value: db.kv.get(k) } : undefined)),
                getAll: () => request(() => (name === 'items' ? db.items : [])),
                put: (row: { key: string; value: unknown }) => {
                  db.writes.push(row.key);
                  db.kv.set(row.key, row.value);
                  setTimeout(() => tx.oncomplete?.(), 0);
                },
              }),
            };
            return tx;
          },
        };
        r.onsuccess?.();
      }, 0);
      return r;
    },
  };
}

interface Run {
  db: FakeDb;
  fetchCalls: string[];
  setAppBadge: ReturnType<typeof vi.fn>;
  showNotification: ReturnType<typeof vi.fn>;
  /** Fires the periodicsync event and returns the promise handed to waitUntil. */
  sync: () => Promise<unknown>;
}

function boot(opts: {
  settings?: Record<string, unknown> | null;
  items?: unknown[];
  fetch: (url: string, n: number) => Promise<unknown> | unknown;
  db?: Partial<FakeDb>;
  badge?: 'ok' | 'throws' | 'rejects' | 'missing';
  notify?: 'ok' | 'throws' | 'rejects';
  permission?: string;
}): Run {
  const db: FakeDb = { kv: new Map(), items: opts.items ?? [tvItem(1), tvItem(2), tvItem(3)], writes: [], ...opts.db };
  if (opts.settings !== null) db.kv.set('settings', opts.settings ?? { remindersBackground: true, tmdbToken: TOKEN });
  const fetchCalls: string[] = [];
  const fetchFn = async (url: string) => {
    fetchCalls.push(url);
    return opts.fetch(url, fetchCalls.length);
  };
  const setAppBadge = vi.fn(async () => {
    if (opts.badge === 'throws') throw new Error('badge');
    if (opts.badge === 'rejects') return Promise.reject(new Error('badge'));
  });
  const showNotification = vi.fn(async () => {
    if (opts.notify === 'throws') throw new Error('notify');
    if (opts.notify === 'rejects') return Promise.reject(new Error('notify'));
  });
  const listeners: Record<string, (e: unknown) => void> = {};
  const self = {
    registration: { showNotification },
    navigator: opts.badge === 'missing' ? {} : { setAppBadge },
    clients: {},
    addEventListener: (t: string, f: (e: unknown) => void) => void (listeners[t] = f),
  };
  const fastTimeout = (f: () => void, ms?: number) => setTimeout(f, (ms ?? 0) >= 1000 ? ms : 0);
  new Function('self', 'indexedDB', 'fetch', 'Notification', 'setTimeout', `${src}\n;return MM_BG;`)(self, fakeIndexedDb(db), fetchFn, { permission: opts.permission ?? 'granted' }, fastTimeout);
  return {
    db,
    fetchCalls,
    setAppBadge,
    showNotification,
    sync: () => {
      let p: Promise<unknown> = Promise.resolve();
      listeners.periodicsync({ tag: 'mm-episodes', waitUntil: (x: Promise<unknown>) => void (p = x) });
      return p;
    },
  };
}

const json = (body: unknown, status = 200) => ({ ok: status >= 200 && status < 300, status, json: async () => body });
const inboxItems = (run: Run) => ((run.db.kv.get('inbox') as { items?: unknown[] } | undefined)?.items ?? []) as { id: string }[];

describe('public/bg-check.js: the background check never fails loudly', () => {
  it('works end to end when everything answers (control)', async () => {
    const run = boot({ fetch: (_u, n) => json(airingToday(n)) });
    await expect(run.sync()).resolves.toBeUndefined();
    expect(run.fetchCalls).toHaveLength(3);
    expect(inboxItems(run)).toHaveLength(3);
    expect(run.setAppBadge).toHaveBeenCalledWith(3);
    expect(run.showNotification).toHaveBeenCalledTimes(1);
  });

  it('resolves and files nothing when fetch rejects', async () => {
    const run = boot({ fetch: () => Promise.reject(new TypeError('Failed to fetch')) });
    await expect(run.sync()).resolves.toBeUndefined();
    expect(run.fetchCalls).toHaveLength(3);
    expect(run.db.writes).toEqual([]);
    expect(run.setAppBadge).not.toHaveBeenCalled();
    expect(run.showNotification).not.toHaveBeenCalled();
  });

  for (const status of [429, 401]) {
    it(`stops at the first ${status}: no more calls, nothing filed`, async () => {
      const run = boot({ fetch: () => json({}, status) });
      await expect(run.sync()).resolves.toBeUndefined();
      expect(run.fetchCalls).toHaveLength(1);
      expect(run.db.writes).toEqual([]);
      expect(run.showNotification).not.toHaveBeenCalled();
    });
  }

  it('after good answers, a 429 stops the rest and files only what it already had', async () => {
    const run = boot({ fetch: (_u, n) => (n === 1 ? json(airingToday(1)) : json({}, 429)) });
    await expect(run.sync()).resolves.toBeUndefined();
    expect(run.fetchCalls).toHaveLength(2);
    expect(inboxItems(run).map((i) => i.id)).toEqual(['episode:1:s2e3']);
  });

  it('skips a show on a 500 and carries on with the next ones', async () => {
    const run = boot({ fetch: (_u, n) => (n === 1 ? json({}, 500) : json(airingToday(n))) });
    await expect(run.sync()).resolves.toBeUndefined();
    expect(run.fetchCalls).toHaveLength(3);
    expect(inboxItems(run).map((i) => i.id).sort()).toEqual(['episode:2:s2e3', 'episode:3:s2e3']);
  });

  it('files nothing on a 500 for every show', async () => {
    const run = boot({ fetch: () => json({}, 500) });
    await expect(run.sync()).resolves.toBeUndefined();
    expect(run.fetchCalls).toHaveLength(3);
    expect(run.db.writes).toEqual([]);
  });

  it('files nothing when the answer is malformed JSON', async () => {
    const run = boot({ fetch: () => ({ ok: true, status: 200, json: async () => JSON.parse('{not json') }) });
    await expect(run.sync()).resolves.toBeUndefined();
    expect(run.db.writes).toEqual([]);
  });

  it('files nothing for unexpected or empty shapes', async () => {
    const shapes: unknown[] = [null, undefined, 'text', 42, [], {}, { results: [] }, { next_episode_to_air: 'soon' }, { next_episode_to_air: { air_date: 5, season_number: 'x' } }, { next_episode_to_air: { air_date: '2026-13-99x', season_number: 1, episode_number: 1 } }];
    for (const body of shapes) {
      const run = boot({ fetch: () => json(body) });
      await expect(run.sync()).resolves.toBeUndefined();
      expect(run.db.writes).toEqual([]);
      expect(run.showNotification).not.toHaveBeenCalled();
    }
  });

  it('survives an answer that throws while it is read (upcomingFrom is guarded) and keeps the good shows', async () => {
    const poison = {
      get next_episode_to_air(): unknown {
        throw new Error('boom');
      },
    };
    const run = boot({ fetch: (_u, n) => json(n === 1 ? poison : airingToday(n)) });
    await expect(run.sync()).resolves.toBeUndefined();
    expect(inboxItems(run).map((i) => i.id).sort()).toEqual(['episode:2:s2e3', 'episode:3:s2e3']);
  });

  it('does nothing, and asks nothing, when settings are missing, off or have no key', async () => {
    for (const settings of [null, {}, { remindersBackground: false, tmdbToken: TOKEN }, { remindersBackground: true }, { remindersBackground: true, reminders: false, tmdbToken: TOKEN }]) {
      const run = boot({ settings, fetch: () => json(airingToday(1)) });
      await expect(run.sync()).resolves.toBeUndefined();
      expect(run.fetchCalls).toEqual([]);
      expect(run.db.writes).toEqual([]);
    }
  });

  it('resolves when the database cannot be opened or read', async () => {
    for (const db of [{ failOpen: true }, { failTransaction: true }]) {
      const run = boot({ db, fetch: () => json(airingToday(1)) });
      await expect(run.sync()).resolves.toBeUndefined();
      expect(run.fetchCalls).toEqual([]);
      expect(run.db.writes).toEqual([]);
    }
  });

  it('resolves when the saved shows are garbage', async () => {
    const run = boot({ items: [null, 5, 'x', { type: 'tv' }, { type: 'tv', tmdbId: 7, lists: 'no', episodesSeen: {} }], fetch: () => json(airingToday(1)) });
    await expect(run.sync()).resolves.toBeUndefined();
    expect(run.fetchCalls).toEqual([]);
    expect(run.db.writes).toEqual([]);
  });

  it('treats a garbled stored inbox as empty and does not keep the garbage', async () => {
    const run = boot({ fetch: (_u, n) => json(airingToday(n)) });
    run.db.kv.set('inbox', { items: [null, 5, { id: 1 }, { id: 'ok:1', createdAt: 5, kind: 'episode', title: 't', body: 'b', to: '/' }], updatedAt: 0 });
    await expect(run.sync()).resolves.toBeUndefined();
    const ids = inboxItems(run).map((i) => i.id);
    expect(ids).toContain('ok:1');
    expect(ids.filter((i) => i.startsWith('episode:'))).toHaveLength(3);
    expect(ids).toHaveLength(4);
  });

  for (const badge of ['throws', 'rejects', 'missing'] as const) {
    it(`still files the items and notifies when the badge ${badge}`, async () => {
      const run = boot({ badge, fetch: (_u, n) => json(airingToday(n)) });
      await expect(run.sync()).resolves.toBeUndefined();
      expect(inboxItems(run)).toHaveLength(3);
      expect(run.showNotification).toHaveBeenCalledTimes(1);
    });
  }

  for (const notify of ['throws', 'rejects'] as const) {
    it(`keeps the inbox and the badge when the notification ${notify}`, async () => {
      const run = boot({ notify, fetch: (_u, n) => json(airingToday(n)) });
      await expect(run.sync()).resolves.toBeUndefined();
      expect(inboxItems(run)).toHaveLength(3);
      expect(run.setAppBadge).toHaveBeenCalledWith(3);
      expect(run.showNotification).toHaveBeenCalledTimes(1);
    });
  }

  it('shows no notification unless it was allowed', async () => {
    const run = boot({ permission: 'default', fetch: (_u, n) => json(airingToday(n)) });
    await expect(run.sync()).resolves.toBeUndefined();
    expect(inboxItems(run)).toHaveLength(3);
    expect(run.showNotification).not.toHaveBeenCalled();
  });
});
