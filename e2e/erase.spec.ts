import { expect, test } from '@playwright/test';
import { mockApis, seedItems, seedOnboarded, title, watchErrors } from './fixtures';

const saved = (id: number, i: number) => ({ key: `movie:${id}`, tmdbId: id, type: 'movie', title: title(id).title, year: 2005, posterPath: `/poster${id}.jpg`, genreIds: [18], lists: ['watchlist'], addedAt: 1000 + i, updatedAt: 1000 + i });
const OLD = 'Zed Erased Movie'; // only in the seeded caches, so the check is on the keys
const CACHES = ['mm.streamSnap', 'mm.streamSnapAt', 'mm.streamDigest', 'mm.upcoming', 'mm.whatsNew', 'mm.remindersAt', 'mm.inboxNewSeen', 'mm.inboxNewDay'];

test('Erase everything also clears the device caches that name library titles', async ({ page }) => {
  const errors = watchErrors(page);
  await mockApis(page);
  await seedOnboarded(page);
  await seedItems(page, [saved(102, 0), saved(103, 1)]);
  await page.goto('/#/');
  await expect(page.getByRole('heading', { name: 'From your watchlist, on your services' })).toBeVisible();

  // Seed what the app leaves on this device: a digest line, the last streaming snapshot, upcoming/new lists, reminder bookkeeping.
  await page.evaluate(
    ({ old }) => {
      const far = Date.now() + 3 * 24 * 3600_000;
      localStorage.setItem('mm.streamDigest', JSON.stringify({ v: [{ key: 'movie:102', title: old, kind: 'arrived', services: ['netflix'], at: Date.now() }], exp: far }));
      localStorage.setItem('mm.streamSnap', JSON.stringify({ 'movie:102': [] }));
      localStorage.setItem('mm.streamSnapAt', String(Date.now()));
      localStorage.setItem('mm.upcoming', JSON.stringify({ v: { sig: 'x', list: [{ key: 'tv:1', title: old }] }, exp: far }));
      localStorage.setItem('mm.whatsNew', JSON.stringify({ v: [{ key: 'movie:5', title: old }], exp: far }));
      localStorage.setItem('mm.remindersAt', String(Date.now()));
      localStorage.setItem('mm.inboxNewSeen', JSON.stringify(['movie:5']));
      localStorage.setItem('mm.inboxNewDay', JSON.stringify({ day: '2026-12-19', n: 1 }));
      // View preferences name no title: they stay.
      localStorage.setItem('mm.sort.library', 'year');
    },
    { old: OLD },
  );
  await page.reload();
  await expect(page.getByTestId('stream-digest')).toContainText(title(102).title); // built from the snapshot and the library

  await page.goto('/#/settings');
  await page.getByRole('button', { name: 'Erase everything' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('saved lookups');
  await dialog.getByRole('button', { name: 'Erase', exact: true }).click();
  await page.waitForURL(/#\/welcome/);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

  for (const k of CACHES) expect(await page.evaluate((key) => localStorage.getItem(key), k), k).toBeNull();
  expect(await page.evaluate(() => localStorage.getItem('mm.sort.library'))).toBe('year');

  // Starting over: Home shows none of the old library or its digest.
  await seedOnboarded(page);
  await page.goto('/#/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.waitForTimeout(800);
  await expect(page.getByTestId('stream-digest')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'From your watchlist, on your services' })).toHaveCount(0); // the library is empty
  expect(errors).toEqual([]);
});
