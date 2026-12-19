/**
 * Small helpers so optional features never break the app: every call that can fail or hang
 * is wrapped, and a failure becomes a quiet fallback value.
 */

/** Resolves with `fallback` if `p` hasn't finished after `ms`. (Doesn't cancel `p`.) */
export function withTimeout<T>(p: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([p, new Promise<T>((r) => setTimeout(() => r(fallback), ms))]);
}

/** Runs `fn`; any throw or rejection becomes `fallback`. Never rethrows. */
export async function quietly<T>(fn: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await fn();
  } catch {
    return fallback;
  }
}

/** An AbortSignal that aborts after `ms`, or when `outer` aborts. Call `done()` when finished to clear the timer. */
export function timeoutSignal(ms: number, outer?: AbortSignal): { signal: AbortSignal; done: () => void } {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  const onOuter = () => ctrl.abort();
  if (outer?.aborted) ctrl.abort();
  else outer?.addEventListener('abort', onOuter, { once: true });
  return {
    signal: ctrl.signal,
    done: () => {
      clearTimeout(timer);
      outer?.removeEventListener('abort', onOuter);
    },
  };
}

export type FetchJsonResult<T> = { ok: true; status: number; data: T } | { ok: false; status: number; error: 'network' | 'timeout' | 'http' | 'json' };

/** GET JSON from a non-TMDB host. Never throws, never retries. TMDB calls go through `tmdbGet` instead. */
export async function fetchJson<T>(url: string, opts: { timeoutMs: number; signal?: AbortSignal }): Promise<FetchJsonResult<T>> {
  const { signal, done } = timeoutSignal(opts.timeoutMs, opts.signal);
  try {
    const res = await fetch(url, { signal, headers: { accept: 'application/json' } });
    if (!res.ok) return { ok: false, status: res.status, error: 'http' };
    try {
      return { ok: true, status: res.status, data: (await res.json()) as T };
    } catch {
      return { ok: false, status: res.status, error: 'json' };
    }
  } catch {
    return { ok: false, status: 0, error: signal.aborted && !opts.signal?.aborted ? 'timeout' : 'network' };
  } finally {
    done();
  }
}

/** Like `Promise.all(list.map(fn))`, but runs at most `limit` calls at once. `fn` should not throw (wrap it in `quietly`). */
export async function mapLimit<T, R>(list: T[], limit: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(list.length);
  let next = 0;
  const worker = async () => {
    while (next < list.length) {
      const i = next++;
      out[i] = await fn(list[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(limit, list.length)) }, worker));
  return out;
}
