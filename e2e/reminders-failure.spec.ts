import { expect, test } from '@playwright/test';
import { failRoute, mockApis, seedItems, seedOnboarded, title, watchErrors, type FailMode } from './fixtures';

const show = (id: number, seen: Record<string, number[]>, i = 0) => ({
  key: `tv:${id}`,
  tmdbId: id,
  type: 'tv',
  title: title(id).title,
  year: 2024,
  posterPath: `/poster${id}.jpg`,
  genreIds: [18],
  lists: [],
  episodesSeen: seen,
  addedAt: 1000 + i,
  updatedAt: 2000 + i,
});

/** Every TMDB lookup the inbox feeds on: show details (episodes/upcoming), What's new (discover) and streaming checks. */
const REMINDER_LOOKUPS = /api\.themoviedb\.org\/3\/(tv|movie|discover)\//;

for (const mode of [500, 429, 'abort', 'badjson', 'empty'] as FailMode[]) {
  test(`Reminders: the inbox stays quiet and empty when its TMDB lookups fail (${mode})`, async ({ page }) => {
    const errors = watchErrors(page);
    await page.addInitScript(() => {
      const w = window as unknown as { __badge: number[] };
      w.__badge = [];
      Object.defineProperty(navigator, 'setAppBadge', { value: (n: number) => (w.__badge.push(n), Promise.resolve()), configurable: true });
      Object.defineProperty(navigator, 'clearAppBadge', { value: () => (w.__badge.push(0), Promise.resolve()), configurable: true });
    });
    await mockApis(page);
    await failRoute(page, REMINDER_LOOKUPS, mode, {});
    await seedOnboarded(page); // reminders are on by default
    // 213 aired an episode yesterday and 211 airs one soon: with working lookups both would reach the inbox.
    await seedItems(page, [show(211, { '1': [1, 2, 3, 4, 5, 6], '2': [1, 2, 3, 4] }, 0), show(213, { '1': [1] }, 1)]);
    await page.goto('/#/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Continue watching' })).toBeVisible();
    await page.waitForTimeout(1000);

    const bell = page.getByRole('button', { name: 'Inbox' });
    await expect(bell).toBeVisible();
    await expect(bell).toHaveAttribute('aria-label', 'Inbox');
    await expect(page.getByTestId('inbox-badge').locator('.MuiBadge-badge')).toHaveClass(/MuiBadge-invisible/);
    await bell.click();
    await expect(page.getByTestId('inbox-empty')).toHaveText('Nothing new. MovieMango checks when you open the app.');
    await expect(page.getByTestId('inbox-item')).toHaveCount(0);
    await page.keyboard.press('Escape');

    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('.MuiAlert-colorError, [class*="MuiAlert-standardError"], [class*="MuiAlert-filledError"], [class*="MuiAlert-outlinedError"]')).toHaveCount(0);
    await expect(page.getByRole('alert').filter({ hasText: /wrong|error|couldn/i })).toHaveCount(0);

    const stored = await page.evaluate(
      () =>
        new Promise<{ items?: unknown[] } | null>((resolve) => {
          const open = indexedDB.open('moviemango');
          open.onsuccess = () => {
            const get = open.result.transaction('kv').objectStore('kv').get('inbox');
            get.onsuccess = () => (open.result.close(), resolve(get.result?.value ?? null));
          };
        }),
    );
    expect(stored?.items ?? []).toEqual([]);
    const badge = await page.evaluate(() => (window as unknown as { __badge: number[] }).__badge);
    expect(badge.filter((n) => n > 0)).toEqual([]);
    expect(errors).toEqual([]);
  });
}
