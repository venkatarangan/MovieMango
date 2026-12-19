import { db } from '../db';
import { diffSnap, snapFrom, type Snap } from '../lib/streamDiff';
import { lsGet, lsSet, ttlGet, ttlSet } from '../lib/ttlStore';
import type { UserItem } from '../lib/types';

export const SNAP_KEY = 'mm.streamSnap';
export const SNAP_AT_KEY = 'mm.streamSnapAt';
export const DIGEST_KEY = 'mm.streamDigest';
const DIGEST_TTL_MS = 7 * 24 * 3600_000;

export interface DigestLine {
  key: string;
  title: string;
  kind: 'arrived' | 'left';
  services: string[];
  /** When the change was noticed. */
  at?: number;
}

/**
 * What changed for your saved titles since the last time this ran (Home opening, or the reminders check). Built only from
 * streaming checks the app already made: no TMDB calls. Changes are kept (and shown) for a week, or until dismissed.
 */
export async function updateDigest(items: UserItem[], mine: string[]): Promise<DigestLine[]> {
  const rows = await db.streaming.toArray();
  const next = snapFrom(new Map(rows.map((r) => [r.key, r])), items);
  const prev = lsGet<Snap>(SNAP_KEY);
  const { arrived, left } = diffSnap(prev, next, mine);
  lsSet(SNAP_KEY, next);
  lsSet(SNAP_AT_KEY, Date.now());
  const titleOf = new Map(items.map((i) => [i.key, i.title]));
  const at = Date.now();
  const lines: DigestLine[] = [
    ...arrived.map((c) => ({ ...c, kind: 'arrived' as const, title: titleOf.get(c.key) ?? c.key, at })),
    ...left.map((c) => ({ ...c, kind: 'left' as const, title: titleOf.get(c.key) ?? c.key, at })),
  ];
  if (lines.length) ttlSet(DIGEST_KEY, lines, DIGEST_TTL_MS);
  return keptDigest();
}

/** The changes still being shown (no network, no writes). */
export function keptDigest(): DigestLine[] {
  const kept = ttlGet<DigestLine[]>(DIGEST_KEY);
  return Array.isArray(kept) ? kept.filter((l) => l && typeof l.key === 'string' && Array.isArray(l.services)) : [];
}
