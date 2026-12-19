import { expect, test, type Page } from '@playwright/test';
import { mockApis, seedItems, seedOnboarded, watchErrors } from './fixtures';

const shot = (name: string, project: string) => `test-results/screens/${project}-${name}.png`;
const DAY = 24 * 3600_000;

const entry = (n: number, ageMs: number, readAt?: number) => ({ id: `episode:${n}:s1e1`, kind: 'episode', title: `Show ${n}`, body: 'New episode today: S1 E1', to: `/title/tv/${200 + n}`, createdAt: Date.now() - ageMs, ...(readAt ? { readAt } : {}) });

/** Writes the stored inbox straight into IndexedDB (call after seedOnboarded), then reloads. */
async function seedInbox(page: Page, value: unknown) {
  await page.evaluate(
    (v) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('moviemango');
        open.onsuccess = () => {
          const tx = open.result.transaction('kv', 'readwrite');
          tx.objectStore('kv').put({ key: 'inbox', value: v });
          tx.oncomplete = () => (open.result.close(), resolve());
          tx.onerror = () => reject(tx.error);
        };
        open.onerror = () => reject(open.error);
      }),
    value,
  );
  await page.reload();
}

test('Inbox: the bell counts unread, the list holds the 20 newest, old unread items are read already', async ({ page }, info) => {
  const errors = watchErrors(page);
  await mockApis(page);
  await seedOnboarded(page);
  // 22 items: 3 newest are fresh; 4 are unread for 15 days (read automatically); the rest are 1-2 days old.
  const items = [
    ...Array.from({ length: 15 }, (_, i) => entry(i, (i + 1) * 3600_000)), // 15 fresh, unread
    ...Array.from({ length: 4 }, (_, i) => entry(100 + i, 15 * DAY + i * 1000)), // 15 days old, unread -> auto-read
    ...Array.from({ length: 3 }, (_, i) => entry(200 + i, 16 * DAY + i * 1000)), // 3 more: the oldest, over the cap
  ];
  await seedInbox(page, { items, updatedAt: 0 }); // stays on About: Home's rows would file new items of their own
  const bell = page.getByRole('button', { name: /Inbox/ });
  await expect(bell).toHaveAttribute('aria-label', 'Inbox, 15 unread');
  await bell.click();
  const rows = page.getByTestId('inbox-item');
  await expect(rows).toHaveCount(20);
  expect(await page.locator('[data-testid="inbox-item"][data-unread="yes"]').count()).toBe(15);
  await expect(page.getByText('Keeps your 20 newest. Unread items are marked read after 2 weeks.')).toBeVisible();
  await page.waitForTimeout(600); // let the drawer finish sliding in
  await page.screenshot({ path: shot('inbox', info.project.name) });
  await page.getByRole('button', { name: 'Mark all read' }).click();
  await expect(page.locator('[data-testid="inbox-item"][data-unread="yes"]')).toHaveCount(0);
  await page.locator('.MuiBackdrop-root').last().click({ position: { x: 5, y: 5 } });
  await expect(bell).toHaveAttribute('aria-label', 'Inbox');
  await expect(page.getByTestId('inbox-badge').locator('.MuiBadge-badge')).toHaveClass(/MuiBadge-invisible/);
  expect(errors).toEqual([]);
});

test('Inbox: tapping an item opens its page and marks it read', async ({ page }) => {
  const errors = watchErrors(page);
  await mockApis(page);
  await seedOnboarded(page);
  await seedInbox(page, { items: [entry(1, 3600_000), entry(2, 7200_000)], updatedAt: 0 });
  await page.getByRole('button', { name: /Inbox, 2 unread/ }).click();
  await page.getByTestId('inbox-item').first().click();
  await expect(page).toHaveURL(/#\/title\/tv\/201$/);
  await expect(page.getByRole('button', { name: 'Inbox, 1 unread' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('Inbox: empty state, and a garbled stored inbox is treated as empty', async ({ page }) => {
  const errors = watchErrors(page);
  await mockApis(page);
  await seedOnboarded(page);
  for (const bad of ['garbage', { items: 'x' }, { items: [null, 5, { id: 1 }] }]) {
    await seedInbox(page, bad);
    const bell = page.getByRole('button', { name: 'Inbox' });
    await expect(bell).toBeVisible();
    await bell.click();
    await expect(page.getByTestId('inbox-empty')).toHaveText('Nothing new. MovieMango checks when you open the app.');
    await page.keyboard.press('Escape');
  }
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  expect(errors).toEqual([]);
});

test('Inbox: a new episode today lands in the inbox by itself', async ({ page }) => {
  const errors = watchErrors(page);
  await mockApis(page);
  await seedOnboarded(page);
  // Show 211 airs in two days (not today), 213 aired yesterday: the inbox gets "S2 E4 is out".
  await seedItems(page, [213].map((id) => ({ key: `tv:${id}`, tmdbId: id, type: 'tv', title: 'Panchayat Days 21', year: 2024, posterPath: `/poster${id}.jpg`, genreIds: [18], lists: [], episodesSeen: { '1': [1] }, addedAt: 1, updatedAt: 2 })));
  await page.goto('/#/');
  await expect(page.getByTestId('this-week')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Inbox, 1 unread' })).toBeVisible();
  await page.getByRole('button', { name: /Inbox/ }).click();
  await expect(page.getByTestId('inbox-item')).toContainText(['S2 E4 is out']);
  expect(errors).toEqual([]);
});

test('Inbox: reminders off hides the bell and files nothing', async ({ page }) => {
  const errors = watchErrors(page);
  await mockApis(page);
  await seedOnboarded(page, { reminders: false });
  await seedItems(page, [{ key: 'tv:213', tmdbId: 213, type: 'tv', title: 'Panchayat Days 21', year: 2024, posterPath: '/poster213.jpg', genreIds: [18], lists: [], episodesSeen: { '1': [1] }, addedAt: 1, updatedAt: 2 }]);
  await page.goto('/#/');
  await expect(page.getByTestId('this-week')).toBeVisible();
  await expect(page.getByRole('button', { name: /Inbox/ })).toHaveCount(0);
  const stored = await page.evaluate(
    () =>
      new Promise((resolve) => {
        const open = indexedDB.open('moviemango');
        open.onsuccess = () => {
          const get = open.result.transaction('kv').objectStore('kv').get('inbox');
          get.onsuccess = () => (open.result.close(), resolve(get.result ?? null));
        };
      }),
  );
  expect(stored).toBeNull();
  expect(errors).toEqual([]);
});

test('Reminders: no permission prompt on load, and the app badge follows the unread count', async ({ page }) => {
  const errors = watchErrors(page);
  await page.addInitScript(() => {
    const w = window as unknown as { __perm: number; __badge: unknown[] };
    w.__perm = 0;
    w.__badge = [];
    if (typeof Notification !== 'undefined') {
      const original = Notification.requestPermission.bind(Notification);
      Notification.requestPermission = (...a: Parameters<typeof original>) => (w.__perm++, original(...a));
    }
    Object.defineProperty(navigator, 'setAppBadge', { value: (n: number) => (w.__badge.push(n), Promise.resolve()), configurable: true });
    Object.defineProperty(navigator, 'clearAppBadge', { value: () => (w.__badge.push(0), Promise.resolve()), configurable: true });
  });
  await mockApis(page);
  await seedOnboarded(page);
  await seedInbox(page, { items: [entry(1, 3600_000), entry(2, 7200_000), entry(3, 9000_000)], updatedAt: 0 });
  await expect(page.getByRole('button', { name: 'Inbox, 3 unread' })).toBeVisible();
  await page.goto('/#/title/movie/101');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.goto('/#/settings');
  await expect(page.getByRole('heading', { name: 'Reminders' })).toBeVisible();
  const w = () => page.evaluate(() => ({ perm: (window as unknown as { __perm: number }).__perm, badge: (window as unknown as { __badge: number[] }).__badge }));
  const got = await w();
  expect(got.perm).toBe(0);
  expect(got.badge).toContain(3);
  expect(errors).toEqual([]);
});

test('Reminders: a badge call that throws never breaks the app', async ({ page }) => {
  const errors = watchErrors(page);
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'setAppBadge', { value: () => Promise.reject(new Error('nope')), configurable: true });
    Object.defineProperty(navigator, 'clearAppBadge', { value: () => { throw new Error('nope'); }, configurable: true });
  });
  await mockApis(page);
  await seedOnboarded(page);
  await seedInbox(page, { items: [entry(1, 3600_000)], updatedAt: 0 });
  await expect(page.getByRole('button', { name: 'Inbox, 1 unread' })).toBeVisible();
  await page.getByRole('button', { name: /Inbox/ }).click();
  await page.getByRole('button', { name: 'Mark all read' }).click();
  await expect(page.getByRole('heading', { level: 1 }).or(page.getByRole('heading', { name: 'Inbox' }))).toBeVisible();
  expect(errors).toEqual([]);
});

test('Settings: the Reminders section, with a switch for the inbox', async ({ page }, info) => {
  const errors = watchErrors(page);
  await mockApis(page);
  await seedOnboarded(page);
  await page.goto('/#/settings');
  const section = page.locator('#reminders');
  await expect(section.getByRole('heading', { name: 'Reminders' })).toBeVisible();
  const sw = section.getByLabel(/inbox of new episodes/);
  await expect(sw).toBeChecked();
  await expect(section.getByText(/MovieMango has no server/)).toBeVisible();
  await section.scrollIntoViewIfNeeded();
  await page.screenshot({ path: shot('settings-reminders', info.project.name) });
  await sw.click();
  await expect(sw).not.toBeChecked();
  await expect(page.getByRole('button', { name: /Inbox/ })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('Settings: no background switch in a plain browser tab, just a short explanation', async ({ page }) => {
  const errors = watchErrors(page);
  await mockApis(page);
  await seedOnboarded(page);
  await page.goto('/#/settings');
  const section = page.locator('#reminders');
  await expect(section.getByText('Background checks aren’t available here; MovieMango checks when you open it.')).toBeVisible({ timeout: 10_000 });
  await expect(section.getByLabel(/in the background/)).toHaveCount(0);
  expect(errors).toEqual([]);
});

/** Pretends to be the installed Android app with Periodic Background Sync, and records what the switch does. */
async function fakeInstalledAndroid(page: Page, permission: 'granted' | 'denied') {
  await page.addInitScript((perm) => {
    const w = window as unknown as { __bg: { perm: number; registered: unknown[]; unregistered: string[] } };
    w.__bg = { perm: 0, registered: [], unregistered: [] };
    const mm = window.matchMedia.bind(window);
    window.matchMedia = (q: string) => (q.includes('display-mode: standalone') ? ({ matches: true, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} } as unknown as MediaQueryList) : mm(q));
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: { ready: Promise.resolve({ periodicSync: { register: async (tag: string, o: unknown) => void w.__bg.registered.push([tag, o]), unregister: async (tag: string) => void w.__bg.unregistered.push(tag) } }), register: async () => ({}), addEventListener() {}, getRegistration: async () => undefined },
    });
    Object.defineProperty(navigator, 'permissions', { configurable: true, value: { query: async () => ({ state: perm }) } });
    Object.defineProperty(window, 'Notification', { configurable: true, value: Object.assign(function () {}, { permission: 'default', requestPermission: async () => (w.__bg.perm++, 'granted') }) });
  }, permission);
}

test('Settings: in the installed Android app the background switch asks for notifications only when tapped, then registers the check', async ({ page }, info) => {
  const errors = watchErrors(page);
  await fakeInstalledAndroid(page, 'granted');
  await mockApis(page);
  await seedOnboarded(page);
  await page.goto('/#/settings');
  const sw = page.locator('#reminders').getByLabel(/Check for new episodes in the background/);
  await expect(sw).toBeVisible();
  await expect(sw).not.toBeChecked();
  const bg = () => page.evaluate(() => (window as unknown as { __bg: { perm: number; registered: unknown[]; unregistered: string[] } }).__bg);
  expect((await bg()).perm).toBe(0);
  await page.locator('#reminders').scrollIntoViewIfNeeded();
  await page.screenshot({ path: shot('settings-reminders-android', info.project.name) });
  await sw.click();
  await expect(sw).toBeChecked();
  const after = await bg();
  expect(after.perm).toBe(1);
  expect(after.registered).toEqual([['mm-episodes', { minInterval: 12 * 3600_000 }]]);
  await sw.click();
  await expect(sw).not.toBeChecked();
  expect((await bg()).unregistered).toContain('mm-episodes');
  expect(errors).toEqual([]);
});

test('Settings: if the phone refuses background checks, the switch goes back off with a friendly note', async ({ page }) => {
  const errors = watchErrors(page);
  await fakeInstalledAndroid(page, 'denied');
  await mockApis(page);
  await seedOnboarded(page);
  await page.goto('/#/settings');
  const sw = page.locator('#reminders').getByLabel(/Check for new episodes in the background/);
  await sw.click();
  await expect(page.getByText('This phone doesn’t allow background checks for MovieMango. The inbox still updates when you open it.')).toBeVisible();
  await expect(sw).not.toBeChecked();
  expect(errors).toEqual([]);
});
