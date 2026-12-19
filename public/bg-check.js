/*
 * MovieMango: optional background check for new episodes (Android installed app, Chrome Periodic Background Sync).
 * Loaded into the service worker with importScripts (see vite.config.ts). Plain JavaScript, no dependencies.
 *
 * What it does, at most once in a while (Chrome decides when), only if you switched it on in Settings → Reminders:
 *  - reads your settings, saved shows and TMDB key from this device's IndexedDB (read only);
 *  - asks TMDB about at most 10 shows you follow (your own key), stopping at the first 429 or 401;
 *  - adds "new episode" items to the on-device inbox (kv row "inbox"), updates the app badge, and shows ONE
 *    notification only if you allowed notifications.
 * It never touches the cache table or your settings, and it never sends anything anywhere except TMDB.
 *
 * upcomingFrom, episodeItems, addItems and applyRules below are COPIES of src/lib/upcoming.ts, src/reco/reminders.ts
 * and src/lib/inbox.ts. Keep them in step: tests/bgCheck.test.ts runs the same cases against both.
 */
const MM_BG = (() => {
  const DAY = 24 * 3600 * 1000;
  const INBOX_MAX = 20;
  const AUTO_READ_MS = 14 * DAY;
  const MAX_SHOWS = 10;
  const ISO = /^\d{4}-\d{2}-\d{2}$/;

  function addDaysIso(iso, days) {
    const p = iso.split('-').map(Number);
    return new Date(Date.UTC(p[0], p[1] - 1, p[2] + days)).toISOString().slice(0, 10);
  }
  function todayIso(d) {
    d = d || new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  const num = (n) => typeof n === 'number' && isFinite(n);

  // Copy of upcomingFrom in src/lib/upcoming.ts
  function upcomingFrom(show, item, today) {
    const out = [];
    const title = show.name || show.title || item.title;
    const base = { key: 'tv:' + show.id, tmdbId: show.id, title: title };
    const next = show.next_episode_to_air;
    if (next && ISO.test(next.air_date || '') && num(next.season_number) && num(next.episode_number)) {
      const date = next.air_date;
      if (date === today || (date > today && date <= addDaysIso(today, 7)))
        out.push(Object.assign({}, base, { season: next.season_number, episode: next.episode_number, name: next.name || undefined, airDate: date, kind: date === today ? 'today' : 'week' }));
    }
    const last = show.last_episode_to_air;
    if (last && ISO.test(last.air_date || '') && num(last.season_number) && num(last.episode_number)) {
      const date = last.air_date;
      const seen = !!(item.episodesSeen && item.episodesSeen[String(last.season_number)] && item.episodesSeen[String(last.season_number)].indexOf(last.episode_number) >= 0);
      const dup = out.some((u) => u.season === last.season_number && u.episode === last.episode_number);
      if (!seen && !dup && date <= today && date >= addDaysIso(today, -3))
        out.push(Object.assign({}, base, { season: last.season_number, episode: last.episode_number, name: last.name || undefined, airDate: date, kind: 'aired' }));
    }
    return out;
  }

  // Copy of episodeItems in src/reco/reminders.ts
  function episodeItems(list, now) {
    return list
      .filter((u) => u.kind === 'today' || u.kind === 'aired')
      .map((u) => ({
        id: 'episode:' + u.tmdbId + ':s' + u.season + 'e' + u.episode,
        kind: 'episode',
        title: u.title,
        body: u.kind === 'today' ? 'New episode today: S' + u.season + ' E' + u.episode : 'S' + u.season + ' E' + u.episode + ' is out',
        to: '/title/tv/' + u.tmdbId,
        createdAt: now,
      }));
  }

  // Copy of applyRules / addItems in src/lib/inbox.ts: unread for more than 14 days -> read; keep only the 20 newest.
  function applyRules(list, now) {
    return list
      .map((i) => (!i.readAt && now - i.createdAt > AUTO_READ_MS ? Object.assign({}, i, { readAt: now }) : i))
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, INBOX_MAX);
  }
  function addItems(list, incoming, now) {
    const have = new Set(list.map((i) => i.id));
    const fresh = [];
    for (const i of incoming) {
      if (have.has(i.id)) continue;
      have.add(i.id);
      fresh.push(i);
    }
    return applyRules(list.concat(fresh), now);
  }

  return { INBOX_MAX, AUTO_READ_MS, MAX_SHOWS, upcomingFrom, episodeItems, addItems, applyRules, todayIso };
})();

if (typeof self !== 'undefined' && typeof self.registration !== 'undefined') {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const isBearer = (t) => t.indexOf('eyJ') === 0 || t.length > 60; // same rule as isBearerToken in src/api/tmdb.ts

  // Read-only open: if the database doesn't exist yet, abort the upgrade so nothing is created.
  function openDb() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open('moviemango');
      req.onupgradeneeded = () => {
        try {
          req.transaction.abort();
        } catch (e) {
          /* ignore */
        }
      };
      req.onsuccess = () => {
        req.result.onversionchange = () => req.result.close();
        resolve(req.result);
      };
      req.onerror = () => reject(req.error);
      req.onblocked = () => reject(new Error('blocked'));
    });
  }
  const done = (tx) => new Promise((resolve, reject) => ((tx.oncomplete = resolve), (tx.onerror = tx.onabort = () => reject(tx.error))));
  const ask = (req) => new Promise((resolve, reject) => ((req.onsuccess = () => resolve(req.result)), (req.onerror = () => reject(req.error))));

  async function fetchShow(id, token) {
    const url = new URL('https://api.themoviedb.org/3/tv/' + id);
    url.searchParams.set('language', 'en-US');
    const init = { headers: { accept: 'application/json' } };
    if (isBearer(token)) init.headers.Authorization = 'Bearer ' + token;
    else url.searchParams.set('api_key', token);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8000);
    try {
      const res = await fetch(url.toString(), Object.assign({ signal: ctrl.signal }, init));
      if (res.status === 429 || res.status === 401) return 'stop';
      if (!res.ok) return null;
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  }

  async function check() {
    const db = await openDb();
    try {
      const settings = ((await ask(db.transaction('kv').objectStore('kv').get('settings'))) || {}).value || {};
      if (!settings.remindersBackground || settings.reminders === false || !settings.tmdbToken) return;
      const all = await ask(db.transaction('items').objectStore('items').getAll());
      const shows = all
        .filter((i) => i && i.type === 'tv' && i.tmdbId > 0 && i.rating !== 'dislike' && Array.isArray(i.lists) && i.lists.indexOf('watched') < 0 && i.episodesSeen && Object.keys(i.episodesSeen).length > 0)
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .slice(0, MM_BG.MAX_SHOWS);
      if (!shows.length) return;
      const today = MM_BG.todayIso();
      const found = [];
      for (let n = 0; n < shows.length; n++) {
        if (n > 0) await wait(300);
        let d = null;
        try {
          d = await fetchShow(shows[n].tmdbId, settings.tmdbToken);
        } catch (e) {
          d = null;
        }
        if (d === 'stop') break;
        if (d && typeof d === 'object') {
          try {
            found.push.apply(found, MM_BG.upcomingFrom(d, shows[n], today));
          } catch (e) {
            /* an odd answer for one show: skip it */
          }
        }
      }
      const now = Date.now();
      const incoming = MM_BG.episodeItems(found, now);
      if (!incoming.length) return;
      // Merge into the inbox row (same shape the app writes: { items, updatedAt }).
      const tx = db.transaction('kv', 'readwrite');
      const store = tx.objectStore('kv');
      const row = await ask(store.get('inbox'));
      const stored = row && row.value && Array.isArray(row.value.items) ? row.value.items.filter((i) => i && typeof i.id === 'string' && typeof i.createdAt === 'number') : [];
      const before = new Set(stored.map((i) => i.id));
      const list = MM_BG.addItems(stored, incoming, now);
      store.put({ key: 'inbox', value: { items: list, updatedAt: now } });
      await done(tx);
      const fresh = incoming.filter((i) => !before.has(i.id) && list.some((l) => l.id === i.id));
      const unread = list.filter((i) => !i.readAt).length;
      try {
        if (self.navigator && typeof self.navigator.setAppBadge === 'function') await self.navigator.setAppBadge(unread);
      } catch (e) {
        /* badges are optional */
      }
      try {
        if (fresh.length && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          const names = fresh.map((i) => i.title).filter((t, i, a) => a.indexOf(t) === i).slice(0, 3).join(', ');
          await self.registration.showNotification('MovieMango', { body: 'New episodes: ' + names, icon: '/moviemango-logo-192.png', tag: 'mm-episodes', data: { url: '/#/' } });
        }
      } catch (e) {
        /* notifications are optional */
      }
    } finally {
      db.close();
    }
  }

  self.addEventListener('periodicsync', (e) => {
    if (e.tag === 'mm-episodes') e.waitUntil(check().catch(() => undefined));
  });

  self.addEventListener('notificationclick', (e) => {
    e.notification.close();
    const url = (e.notification.data && e.notification.data.url) || '/#/';
    e.waitUntil(
      self.clients
        .matchAll({ type: 'window', includeUncontrolled: true })
        .then((list) => {
          for (const c of list) if ('focus' in c) return c.focus();
          return self.clients.openWindow(url);
        })
        .catch(() => undefined),
    );
  });
}
