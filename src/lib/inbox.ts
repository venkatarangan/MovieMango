/**
 * The inbox: a short, device-local list of things worth a look (new episodes, titles arriving on or leaving your
 * services, new films on your services). Pure rules here; storage is in src/db/inbox.ts.
 * public/bg-check.js carries a copy of addItems/applyRules for the optional Android background check: keep them in step.
 */

export type InboxKind = 'episode' | 'arrived' | 'left' | 'new';

export interface InboxItem {
  /** Deterministic, so the same event is never added twice. */
  id: string;
  kind: InboxKind;
  title: string;
  body: string;
  /** In-app route to open, e.g. "/title/tv/211". */
  to: string;
  createdAt: number;
  readAt?: number;
}

/** Only this many items are kept: the newest ones. Older items are deleted on every write. */
export const INBOX_MAX = 20;
/** An item left unread for longer than this is marked read automatically. */
export const AUTO_READ_MS = 14 * 24 * 3600_000;

const KINDS: InboxKind[] = ['episode', 'arrived', 'left', 'new'];
const text = (x: unknown, max: number) => typeof x === 'string' && x.length > 0 && x.length <= max;
const stamp = (x: unknown) => typeof x === 'number' && Number.isFinite(x) && x >= 0;

/** Keeps only well-formed items from whatever was stored (a corrupt value gives []). */
export function cleanItems(raw: unknown): InboxItem[] {
  if (!Array.isArray(raw)) return [];
  const out: InboxItem[] = [];
  for (const r of raw) {
    if (!r || typeof r !== 'object') continue;
    const i = r as Record<string, unknown>;
    if (!text(i.id, 200) || !KINDS.includes(i.kind as InboxKind) || !text(i.title, 200) || typeof i.body !== 'string' || i.body.length > 400 || !text(i.to, 200) || !(i.to as string).startsWith('/') || !stamp(i.createdAt)) continue;
    out.push({ id: i.id as string, kind: i.kind as InboxKind, title: i.title as string, body: i.body, to: i.to as string, createdAt: i.createdAt as number, ...(stamp(i.readAt) ? { readAt: i.readAt as number } : {}) });
  }
  return out;
}

/** Marks unread items older than 14 days as read, then keeps only the 20 newest (newest first). Returns a new list. */
export function applyRules(list: InboxItem[], now: number): InboxItem[] {
  return list
    .map((i) => (!i.readAt && now - i.createdAt > AUTO_READ_MS ? { ...i, readAt: now } : i))
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, INBOX_MAX);
}

/** Adds new items (an id already there keeps the existing one, with its read state), then applies the rules. */
export function addItems(list: InboxItem[], incoming: InboxItem[], now: number): InboxItem[] {
  const have = new Set(list.map((i) => i.id));
  const fresh: InboxItem[] = [];
  for (const i of incoming) {
    if (have.has(i.id)) continue;
    have.add(i.id);
    fresh.push(i);
  }
  return applyRules([...list, ...fresh], now);
}

export const unreadCount = (list: InboxItem[]) => list.filter((i) => !i.readAt).length;

export const ymd = (t: number) => {
  const d = new Date(t);
  return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
};

/** "just now", "5 min ago", "3 h ago", "2 d ago". */
export function relativeTime(t: number, now = Date.now()): string {
  const m = Math.max(0, Math.floor((now - t) / 60_000));
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  return `${Math.round(h / 24)} d ago`;
}
