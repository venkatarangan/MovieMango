import { serviceByKey } from './providers';
import type { StreamingRow } from './streaming';
import { isCustom, isSaved, type UserItem } from './types';

/** For each library title, the sorted keys of every service that carried it when we last looked (itemKey → keys). */
export type Snap = Record<string, string[]>;

export interface StreamChange {
  key: string;
  /** Service keys (of the user's services) that arrived or left. */
  services: string[];
}

/** Library (saved, non-custom) titles that have a streaming row. Titles without a row are left out, so a missing check never looks like "left". */
export function snapFrom(rows: Map<string, StreamingRow>, items: UserItem[]): Snap {
  const out: Snap = {};
  for (const i of items) {
    if (isCustom(i) || !isSaved(i)) continue;
    const row = rows.get(i.key);
    if (row) out[i.key] = [...new Set(row.services.map((s) => s.key))].sort();
  }
  return out;
}

/**
 * What changed since `prev`, looking only at the user's services (`mine`), so editing your services in
 * Settings never reads as a change. Only titles in both snapshots count. First run (no `prev`) reports nothing.
 */
export function diffSnap(prev: Snap | undefined, next: Snap, mine: string[]): { arrived: StreamChange[]; left: StreamChange[] } {
  const arrived: StreamChange[] = [];
  const left: StreamChange[] = [];
  if (!prev || typeof prev !== 'object') return { arrived, left };
  for (const [key, was] of Object.entries(prev)) {
    const now = next[key];
    if (!Array.isArray(was) || !Array.isArray(now)) continue;
    const a = now.filter((k) => mine.includes(k) && !was.includes(k));
    const l = was.filter((k) => mine.includes(k) && !now.includes(k));
    if (a.length) arrived.push({ key, services: a });
    if (l.length) left.push({ key, services: l });
  }
  return { arrived, left };
}

export const serviceNames = (keys: string[]) => keys.map((k) => serviceByKey(k)?.name ?? k).join(' and ');
