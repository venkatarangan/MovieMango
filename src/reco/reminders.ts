import { getSettings, type Settings } from '../db/settings';
import { addToInbox } from '../db/inbox';
import { quietly } from '../lib/guard';
import type { InboxItem } from '../lib/inbox';
import { ymd } from '../lib/inbox';
import { serviceNames } from '../lib/streamDiff';
import { lsGet, lsSet, ttlGet, ttlSet } from '../lib/ttlStore';
import type { UserItem } from '../lib/types';
import type { Upcoming } from '../lib/upcoming';
import { updateDigest, type DigestLine } from './digest';
import { stillUnseen, UPCOMING_KEY } from './upcoming';

/**
 * Turns what the app already found into inbox items. Nothing here calls TMDB: it reads the answers Home's rows and
 * the streaming checks left behind (device-local caches), and files them. Everything is guarded and quiet.
 */

const CHECK_EVERY_MS = 30 * 60_000;
export const RAN_KEY = 'mm.remindersAt';
export const WHATS_NEW_KEY = 'mm.whatsNew';
export const NEW_SEEN_KEY = 'mm.inboxNewSeen';
export const NEW_DAY_KEY = 'mm.inboxNewDay';
/** At most this many "new on your services" items are added per day. */
export const NEW_PER_DAY = 3;

/** Reminders are on (the default) once setup is done. */
async function enabled(): Promise<boolean> {
  try {
    const s = await getSettings();
    return !!s.onboarded && s.reminders !== false;
  } catch {
    return false;
  }
}

export function episodeItems(list: Upcoming[], now = Date.now()): InboxItem[] {
  return list
    .filter((u) => u.kind === 'today' || u.kind === 'aired')
    .map((u) => ({
      id: `episode:${u.tmdbId}:s${u.season}e${u.episode}`,
      kind: 'episode' as const,
      title: u.title,
      body: u.kind === 'today' ? `New episode today: S${u.season} E${u.episode}` : `S${u.season} E${u.episode} is out`,
      to: `/title/tv/${u.tmdbId}`,
      createdAt: now,
    }));
}

export function digestItems(lines: DigestLine[], now = Date.now()): InboxItem[] {
  return lines.flatMap((l) => {
    const [type, id] = l.key.split(':');
    if ((type !== 'movie' && type !== 'tv') || !/^\d+$/.test(id ?? '')) return [];
    const at = typeof l.at === 'number' ? l.at : now;
    return l.services.map((service) => ({
      id: `${l.kind}:${l.key}:${service}:${ymd(at)}`,
      kind: l.kind,
      title: l.title,
      body: `${l.kind === 'arrived' ? 'Now on' : 'Left'} ${serviceNames([service])}`,
      to: `/title/${type}/${id}`,
      createdAt: at,
    }));
  });
}

export interface NewTitle {
  key: string;
  title: string;
  services: string[];
}

export function newItems(list: NewTitle[], now = Date.now()): InboxItem[] {
  return list.map((n) => {
    const [type, id] = n.key.split(':');
    return { id: `new:${n.key}`, kind: 'new' as const, title: n.title, body: `New on ${serviceNames(n.services)}`, to: `/title/${type}/${id}`, createdAt: now };
  });
}

const safe = async (fn: () => Promise<unknown>) => {
  await quietly(async () => {
    if (await enabled()) await fn();
  }, undefined);
};

/** Today's and just-aired episodes of the shows you follow. */
export async function ingestUpcoming(list: Upcoming[]) {
  await safe(() => addToInbox(episodeItems(list)));
}

/** Titles that arrived on or left your services. */
export async function ingestDigest(lines: DigestLine[]) {
  await safe(() => addToInbox(digestItems(lines)));
}

/** New films on your services: at most 3 a day, never one that was offered before, never one you've sorted already. */
export async function ingestNew(list: NewTitle[], hidden?: Set<string>, now = Date.now()) {
  await safe(async () => {
    const day = ymd(now);
    const today = lsGet<{ day: string; n: number }>(NEW_DAY_KEY);
    let n = today?.day === day && Number.isFinite(today.n) ? today.n : 0;
    const seen = new Set(lsGet<string[]>(NEW_SEEN_KEY) ?? []);
    const pick: NewTitle[] = [];
    for (const t of list) {
      if (n + pick.length >= NEW_PER_DAY) break;
      if (!t || typeof t.key !== 'string' || seen.has(t.key) || hidden?.has(t.key) || !t.services?.length) continue;
      pick.push(t);
    }
    if (!pick.length) return;
    await addToInbox(newItems(pick, now), now);
    n += pick.length;
    lsSet(NEW_DAY_KEY, { day, n });
    lsSet(NEW_SEEN_KEY, [...seen, ...pick.map((p) => p.key)].slice(-200));
  });
}

/** Keeps Row A's answer for the reminders check (a day). */
export function rememberNew(list: NewTitle[]) {
  ttlSet(WHATS_NEW_KEY, list, 24 * 3600_000);
}

/**
 * Runs when the app opens or comes back to the front (at most every 30 minutes): files whatever the caches hold.
 * It never calls TMDB. The streaming diff is the one thing computed here, from rows the app already stored.
 */
export async function runReminders(items: UserItem[], settings: Pick<Settings, 'services' | 'reminders' | 'onboarded'>, now = Date.now()): Promise<boolean> {
  return quietly(async () => {
    if (!settings.onboarded || settings.reminders === false) return false;
    const last = lsGet<number>(RAN_KEY);
    if (typeof last === 'number' && now - last < CHECK_EVERY_MS && now >= last) return false;
    lsSet(RAN_KEY, now);
    const up = ttlGet<{ list?: Upcoming[] }>(UPCOMING_KEY, now)?.list;
    if (Array.isArray(up)) await ingestUpcoming(stillUnseen(up, items));
    await ingestDigest(await updateDigest(items, settings.services));
    const fresh = ttlGet<NewTitle[]>(WHATS_NEW_KEY, now);
    if (Array.isArray(fresh)) await ingestNew(fresh);
    return true;
  }, false);
}
