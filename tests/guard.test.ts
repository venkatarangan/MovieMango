import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchJson, quietly, timeoutSignal, withTimeout } from '../src/lib/guard';
import { lsGet, lsRemove, lsSet, ttlGet, ttlSet } from '../src/lib/ttlStore';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('guard', () => {
  it('withTimeout gives the fallback when the promise is too slow', async () => {
    vi.useFakeTimers();
    const slow = new Promise<number>((r) => setTimeout(() => r(1), 5000));
    const p = withTimeout(slow, 100, 0);
    await vi.advanceTimersByTimeAsync(150);
    expect(await p).toBe(0);
  });

  it('withTimeout gives the value when fast', async () => {
    expect(await withTimeout(Promise.resolve(7), 1000, 0)).toBe(7);
  });

  it('quietly turns a throw or rejection into the fallback', async () => {
    expect(await quietly(async () => { throw new Error('x'); }, 'fb')).toBe('fb');
    expect(await quietly(() => Promise.reject(new Error('x')), 'fb')).toBe('fb');
    expect(await quietly(async () => 'ok', 'fb')).toBe('ok');
  });

  it('timeoutSignal aborts after the time, or when the outer signal aborts', () => {
    vi.useFakeTimers();
    const a = timeoutSignal(100);
    vi.advanceTimersByTime(101);
    expect(a.signal.aborted).toBe(true);
    const outer = new AbortController();
    const b = timeoutSignal(10_000, outer.signal);
    outer.abort();
    expect(b.signal.aborted).toBe(true);
    b.done();
  });

  it('fetchJson reports http, network and json failures without throwing', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 429 })));
    expect(await fetchJson('https://x.test/', { timeoutMs: 1000 })).toEqual({ ok: false, status: 429, error: 'http' });
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('offline'); }));
    expect(await fetchJson('https://x.test/', { timeoutMs: 1000 })).toEqual({ ok: false, status: 0, error: 'network' });
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{not json', { status: 200 })));
    expect(await fetchJson('https://x.test/', { timeoutMs: 1000 })).toEqual({ ok: false, status: 200, error: 'json' });
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{"a":1}', { status: 200 })));
    expect(await fetchJson<{ a: number }>('https://x.test/', { timeoutMs: 1000 })).toEqual({ ok: true, status: 200, data: { a: 1 } });
  });
});

describe('ttlStore', () => {
  it('removes corrupt values', () => {
    localStorage.setItem('mm.bad', '{oops');
    expect(lsGet('mm.bad')).toBeUndefined();
    expect(localStorage.getItem('mm.bad')).toBeNull();
  });

  it('expires values', () => {
    ttlSet('mm.t', { a: 1 }, 1000, 5000);
    expect(ttlGet('mm.t', 5500)).toEqual({ a: 1 });
    expect(ttlGet('mm.t', 6001)).toBeUndefined();
    expect(localStorage.getItem('mm.t')).toBeNull();
  });

  it('survives a full or blocked store', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    expect(lsSet('mm.q', 1)).toBe(false);
    expect(ttlSet('mm.q', 1, 1000)).toBe(false);
  });

  it('ignores values of the wrong shape', () => {
    localStorage.setItem('mm.s', JSON.stringify('plain'));
    expect(ttlGet('mm.s')).toBeUndefined();
  });
});

describe('lsRemove', () => {
  it('removes a value, and never throws when storage is blocked', () => {
    lsSet('mm.x', 1);
    lsRemove('mm.x');
    expect(lsGet('mm.x')).toBeUndefined();
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(() => lsRemove('mm.x')).not.toThrow();
  });
});

describe('mapLimit', () => {
  it('keeps order, runs at most `limit` at once, and handles an empty list', async () => {
    const { mapLimit } = await import('../src/lib/guard');
    let running = 0;
    let peak = 0;
    const out = await mapLimit([1, 2, 3, 4, 5, 6, 7], 3, async (n) => {
      running++;
      peak = Math.max(peak, running);
      await new Promise((r) => setTimeout(r, 5));
      running--;
      return n * 2;
    });
    expect(out).toEqual([2, 4, 6, 8, 10, 12, 14]);
    expect(peak).toBeLessThanOrEqual(3);
    expect(await mapLimit([], 3, async (n: number) => n)).toEqual([]);
  });
});
