/**
 * "Share to MovieMango" (Android): the Share menu opens `/?mm_share_title=…&mm_share_text=…&mm_share_url=…`.
 * Everything here is pure; the text is only ever used for one TMDB search on this device and is never stored or sent to analytics.
 */
import { clipboardQuery } from './clipboard';
import { SERVICES } from './providers';
import type { MediaType } from './types';

export const SHARE_PARAMS = ['mm_share_title', 'mm_share_text', 'mm_share_url'] as const;
const MAX_PARAM = 2000;

export type SharedTarget =
  | { kind: 'title'; type: MediaType; id: number }
  | { kind: 'imdb'; id: string; q?: string }
  | { kind: 'search'; q: string }
  | { kind: 'none' };

const TMDB_LINK = /themoviedb\.org\/(movie|tv)\/(\d+)/i;
const IMDB_LINK = /imdb\.com\/title\/(tt\d{6,10})/i;
const LEADING = /^(?:watch|check out|have you seen|you should watch)\s+/i;
const SERVICE_NAMES = ['netflix', 'prime video', 'amazon prime video', 'prime', 'jiohotstar', 'hotstar', 'disney\\+ hotstar', 'jiocinema', ...SERVICES.map((s) => s.name.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))];
const TRAILING = new RegExp(`\\s+(?:on|in|at)\\s+(?:${[...new Set(SERVICE_NAMES)].join('|')})[\\s!.?]*$`, 'i');

/** A title-looking search text from one shared string, or null. */
function queryFrom(raw: string | null | undefined): string | null {
  const q = clipboardQuery(raw);
  if (!q) return null;
  const cleaned = q.replace(LEADING, '').replace(TRAILING, '').replace(/[\s!]+$/, '').trim();
  return cleaned.length >= 2 ? cleaned : null;
}

export function parseShared(p: { title?: string | null; text?: string | null; url?: string | null }): SharedTarget {
  const haystack = `${p.url ?? ''}\n${p.text ?? ''}\n${p.title ?? ''}`;
  const tmdb = haystack.match(TMDB_LINK);
  if (tmdb) return { kind: 'title', type: tmdb[1].toLowerCase() === 'tv' ? 'tv' : 'movie', id: Number(tmdb[2]) };
  const q = queryFrom(p.title) ?? queryFrom(p.text) ?? undefined;
  const imdb = haystack.match(IMDB_LINK);
  if (imdb) return { kind: 'imdb', id: imdb[1].toLowerCase(), q };
  return q ? { kind: 'search', q } : { kind: 'none' };
}

/**
 * The address to switch to when the page was opened by the Share menu or by a `/?q=` search link, or null when it wasn't.
 * Share parameters win; each is cut to 2000 characters. Never throws.
 */
export function incomingRoute(search: string, pathname: string): string | null {
  try {
    const sp = new URLSearchParams(search);
    if (SHARE_PARAMS.some((k) => sp.has(k))) {
      const keep = new URLSearchParams();
      for (const k of SHARE_PARAMS) {
        const v = sp.get(k);
        if (v) keep.set(k, v.slice(0, MAX_PARAM));
      }
      return `${pathname}#/shared?${keep.toString()}`;
    }
    const q = sp.get('q');
    return q !== null ? `${pathname}#/search?q=${encodeURIComponent(q)}` : null;
  } catch {
    return `${pathname}#/search`;
  }
}
