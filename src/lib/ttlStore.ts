/** Small, device-local, derived values in localStorage. Every call is guarded: a full or blocked store just means "not saved". */

export function lsGet<T>(key: string): T | undefined {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return undefined;
    try {
      return JSON.parse(raw) as T;
    } catch {
      localStorage.removeItem(key);
      return undefined;
    }
  } catch {
    return undefined;
  }
}

export function lsSet(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function lsRemove(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

interface Stamped<T> {
  v: T;
  exp: number;
}

export function ttlGet<T>(key: string, now = Date.now()): T | undefined {
  const s = lsGet<Stamped<T>>(key);
  if (!s || typeof s !== 'object' || typeof s.exp !== 'number') return undefined;
  if (s.exp <= now) {
    try {
      localStorage.removeItem(key);
    } catch {
      /* ignore */
    }
    return undefined;
  }
  return s.v;
}

export function ttlSet(key: string, value: unknown, ttlMs: number, now = Date.now()): boolean {
  return lsSet(key, { v: value, exp: now + ttlMs } satisfies Stamped<unknown>);
}
