import { expect, test } from '@playwright/test';
import { failRoute, mockApis, seedItems, seedOnboarded, title, watchErrors, type FailMode } from './fixtures';

const shot = (name: string, project: string) => `test-results/screens/${project}-${name}.png`;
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

test('Home: "This week on your shows" lists new episodes and exports a calendar file', async ({ page }, info) => {
  const errors = watchErrors(page);
  const detailCalls: string[] = [];
  page.on('request', (r) => {
    const m = new URL(r.url()).pathname.match(/\/tv\/(21[13])$/);
    if (m) detailCalls.push(m[1]);
  });
  await mockApis(page);
  await seedOnboarded(page);
  // 211 airs S2 E5 in two days; 213's S2 E4 aired yesterday and is unseen; 205 has nothing coming up.
  await seedItems(page, [show(211, { '1': [1, 2, 3, 4, 5, 6], '2': [1, 2, 3, 4] }, 0), show(213, { '1': [1] }, 1), show(205, { '1': [1] }, 2)]);
  await page.goto('/#/');
  const heading = page.getByRole('heading', { name: /This week on your shows/ });
  await expect(heading).toBeVisible();
  const section = page.getByTestId('this-week');
  await expect(section.getByRole('link')).toHaveCount(2);
  await expect(section).toContainText('S2 E5');
  await expect(section).toContainText('New episode out');
  await expect(section.locator('a[href$="/title/tv/205"]')).toHaveCount(0);
  // Just after "Continue watching", before the streaming rows.
  const order = await page.getByRole('heading', { level: 2 }).allTextContents();
  expect(order.findIndex((t) => /This week on your shows/.test(t))).toBe(order.findIndex((t) => /Continue watching/.test(t)) + 1);

  await section.scrollIntoViewIfNeeded();
  await page.screenshot({ path: shot('this-week', info.project.name) });

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Add to calendar' }).click();
  expect((await download).suggestedFilename()).toBe('MovieMango-episodes.ics');

  // A second visit uses the saved answer: no new TMDB lookups for these shows.
  const before = detailCalls.length;
  expect(before).toBeGreaterThan(0);
  await page.reload();
  await expect(heading).toBeVisible();
  expect(detailCalls.length).toBe(before);
  expect(errors).toEqual([]);
});

test('Home: marking the just-aired episode seen removes it from the row', async ({ page }) => {
  const errors = watchErrors(page);
  await mockApis(page);
  await seedOnboarded(page);
  await seedItems(page, [show(213, { '1': [1] })]);
  await page.goto('/#/');
  const section = page.getByTestId('this-week');
  await expect(section).toContainText('New episode out');
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('moviemango');
        open.onsuccess = () => {
          const tx = open.result.transaction('items', 'readwrite');
          const store = tx.objectStore('items');
          const get = store.get('tv:213');
          get.onsuccess = () => store.put({ ...get.result, episodesSeen: { '1': [1], '2': [1, 2, 3, 4] }, updatedAt: Date.now() });
          tx.oncomplete = () => (open.result.close(), resolve());
          tx.onerror = () => reject(tx.error);
        };
      }),
  );
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Continue watching' })).toBeVisible();
  await expect(section).toHaveCount(0);
  expect(errors).toEqual([]);
});

for (const mode of [500, 429, 'abort', 'badjson', 'empty'] as FailMode[]) {
  test(`Home: the This week row hides quietly when TMDB fails (${mode})`, async ({ page }) => {
    const errors = watchErrors(page);
    await mockApis(page);
    await failRoute(page, /\/3\/tv\/211(\?|$)/, mode, {});
    await seedOnboarded(page);
    await seedItems(page, [show(211, { '1': [1, 2, 3, 4, 5, 6], '2': [1, 2, 3, 4] })]);
    await page.goto('/#/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Continue watching' })).toBeVisible();
    await page.waitForTimeout(800);
    await expect(page.getByTestId('this-week')).toHaveCount(0);
    await expect(page.getByRole('alert').filter({ hasText: /wrong|error|couldn/i })).toHaveCount(0);
    expect(errors).toEqual([]);
  });
}
