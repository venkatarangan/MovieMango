import { expect, test, type Page } from '@playwright/test';
import { compareNames } from '../src/lib/sortTitles';
import { mockApis, seedOnboarded, title } from './fixtures';

const shot = (name: string, project: string) => `test-results/screens/${project}-${name}.png`;

/** Titles and TMDB ids of the poster cards on the page, in the order shown. */
async function cards(page: Page) {
  return page.locator('a[href^="#/title/"]').evaluateAll((links) =>
    links.map((a) => {
      const name = [...a.querySelectorAll('p')].find((p) => !p.closest('[aria-hidden]'))?.textContent ?? '';
      const caption = a.querySelector('span')?.textContent ?? '';
      return { name, caption, id: Number(a.getAttribute('href')!.split('/').pop()) };
    }),
  );
}
const names = async (page: Page) => (await cards(page)).map((c) => c.name);
const fits = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);

async function pick(page: Page, option: string) {
  const sort = page.getByRole('combobox', { name: 'Sort' });
  await sort.click();
  await page.getByRole('option', { name: option, exact: true }).click();
  await expect(sort).toHaveText(option);
}

async function seedItems(page: Page, items: object[]) {
  await page.evaluate(
    (rows) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('moviemango');
        open.onsuccess = () => {
          const tx = open.result.transaction('items', 'readwrite');
          for (const r of rows) tx.objectStore('items').put(r);
          tx.oncomplete = () => (open.result.close(), resolve());
          tx.onerror = () => reject(tx.error);
        };
        open.onerror = () => reject(open.error);
      }),
    items,
  );
  await page.reload();
}

const saved = (id: number, name: string, extra: object, added: number) => ({ key: `movie:${id}`, tmdbId: id, type: 'movie', title: name, posterPath: `/poster${id}.jpg`, genreIds: [], lists: ['watchlist'], addedAt: added, updatedAt: added, ...extra });

test('Library: sort by name, year, genre and TMDB rating; remembered; missing data last', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await mockApis(page);
  await seedOnboarded(page);
  await seedItems(page, [
    saved(801, 'The Zebra Run', { year: 2001, genreIds: [18], voteAverage: 6.5, voteCount: 50 }, 1005),
    saved(802, 'Alpha Quest', { year: 1995, genreIds: [35], voteAverage: 8.1, voteCount: 900 }, 1004),
    saved(803, 'Beta Cut', { year: 2020, genreIds: [28], voteAverage: 0, voteCount: 0 }, 1003),
    saved(804, 'An Echo', {}, 1002),
    { key: 'movie:-7', tmdbId: -7, type: 'movie', title: 'Home Video', genreIds: [], lists: ['watchlist'], custom: {}, addedAt: 1001, updatedAt: 1001 },
  ]);
  await page.goto('/#/library');
  await expect(page.getByText('Home Video').first()).toBeVisible();
  // Default order is unchanged: recently added first.
  expect(await names(page)).toEqual(['The Zebra Run', 'Alpha Quest', 'Beta Cut', 'An Echo', 'Home Video']);
  await expect(page.getByRole('combobox', { name: 'Sort' })).toHaveText('Recently added');

  await pick(page, 'Name A–Z');
  expect(await names(page)).toEqual(['Alpha Quest', 'Beta Cut', 'An Echo', 'Home Video', 'The Zebra Run']);
  await pick(page, 'Name Z–A');
  expect(await names(page)).toEqual(['The Zebra Run', 'Home Video', 'An Echo', 'Beta Cut', 'Alpha Quest']);
  await pick(page, 'Year: newest first');
  expect((await names(page)).slice(0, 3)).toEqual(['Beta Cut', 'The Zebra Run', 'Alpha Quest']);
  await pick(page, 'Year: oldest first');
  expect(await names(page)).toEqual(['Alpha Quest', 'The Zebra Run', 'Beta Cut', 'An Echo', 'Home Video']);
  await pick(page, 'Genre');
  expect(await names(page)).toEqual(['Beta Cut', 'Alpha Quest', 'The Zebra Run', 'An Echo', 'Home Video']);
  // The TMDB rating is on every card whatever the sort; "Movie" is dropped beside it, unrated titles keep it.
  expect((await cards(page)).map((c) => c.caption)).toEqual(['2020 · Movie', '1995 · ★ 8.1', '2001 · ★ 6.5', 'Movie', 'Custom']); // the last is the custom title's chip
  await pick(page, 'TMDB rating: highest first');
  expect(await names(page)).toEqual(['Alpha Quest', 'The Zebra Run', 'Beta Cut', 'An Echo', 'Home Video']);
  expect((await cards(page)).map((c) => /★ ([\d.]+)/.exec(c.caption)?.[1] ?? null)).toEqual(['8.1', '6.5', null, null, null]);
  await pick(page, 'TMDB rating: lowest first');
  expect(await names(page)).toEqual(['The Zebra Run', 'Alpha Quest', 'Beta Cut', 'An Echo', 'Home Video']);
  await page.screenshot({ path: shot('70-library-sort', info.project.name) });

  // The choice is remembered for this list, on this device.
  await page.reload();
  await expect(page.getByRole('combobox', { name: 'Sort' })).toHaveText('TMDB rating: lowest first');
  expect(await names(page)).toEqual(['The Zebra Run', 'Alpha Quest', 'Beta Cut', 'An Echo', 'Home Video']);
  await fits(page);
  expect(errors).toEqual([]);
});

test('Genre browse page: sort the titles on the page; "Show first" still picks which ones', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  let discovers = 0;
  page.on('request', (r) => {
    if (/\/3\/discover\//.test(r.url())) discovers++;
  });
  await mockApis(page);
  await seedOnboarded(page);
  await page.goto('/#/browse/movie?genre=18');
  await expect(page.getByRole('heading', { name: 'Drama films' })).toBeVisible();
  await expect(page.locator('a[href^="#/title/"]').first()).toBeVisible({ timeout: 30_000 });
  const original = await cards(page);
  expect(original.length).toBeGreaterThan(10);
  await expect(page.getByRole('combobox', { name: 'Show first' })).toHaveText('Newest first');
  await expect(page.getByRole('combobox', { name: 'Sort' })).toHaveText('As listed');
  const calls = discovers;

  await pick(page, 'Name A–Z');
  const byName = await cards(page);
  expect(byName.map((c) => c.name)).toEqual([...original.map((c) => c.name)].sort(compareNames));
  await expect(page.getByText(/Sort reorders the \d+ titles on this page/)).toBeVisible();

  await pick(page, 'Year: oldest first');
  const years = (await cards(page)).map((c) => Number(c.caption.slice(0, 4)));
  expect(years).toEqual([...years].sort((a, b) => a - b));
  await pick(page, 'Year: newest first');
  const newest = (await cards(page)).map((c) => Number(c.caption.slice(0, 4)));
  expect(newest).toEqual([...newest].sort((a, b) => b - a));

  await pick(page, 'TMDB rating: highest first');
  expect((await cards(page)).every((c) => /★ \d/.test(c.caption))).toBe(true);
  const rated = (await cards(page)).map((c) => title(c.id).vote_average);
  expect(rated).toEqual([...rated].sort((a, b) => b - a));
  await pick(page, 'TMDB rating: lowest first');
  const low = (await cards(page)).map((c) => title(c.id).vote_average);
  expect(low).toEqual([...low].sort((a, b) => a - b));

  await pick(page, 'Genre');
  expect((await cards(page)).length).toBe(original.length);
  await page.screenshot({ path: shot('71-browse-sort', info.project.name), fullPage: true });
  await fits(page);

  // Sorting is local: no new TMDB discover calls.
  expect(discovers).toBe(calls);
  // Back to the page's own order.
  await pick(page, 'As listed');
  expect(await names(page)).toEqual(original.map((c) => c.name));
  expect(errors).toEqual([]);
});

test('Person page: sort credits (default stays newest first); Search results sort too', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await mockApis(page);
  await seedOnboarded(page);
  await page.goto('/#/person/1336965');
  await expect(page.getByRole('heading', { name: 'Nayanthara' })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Acting (4)' })).toBeVisible();
  const original = await cards(page);
  expect(original.map((c) => c.id)).toEqual([104, 103, 102, 101]); // newest first
  await expect(page.getByRole('combobox', { name: 'Sort' })).toHaveText('Newest first (default)');

  await pick(page, 'Name A–Z');
  expect(await names(page)).toEqual(original.map((c) => c.name).sort(compareNames));
  await pick(page, 'TMDB rating: highest first');
  const ids = (await cards(page)).map((c) => c.id);
  expect(ids).toEqual([...ids].sort((a, b) => title(b).vote_average - title(a).vote_average));
  await pick(page, 'Year: oldest first');
  expect((await cards(page)).map((c) => c.id)).toEqual([101, 102, 103, 104]);
  await pick(page, 'Genre');
  await page.screenshot({ path: shot('72-person-sort', info.project.name), fullPage: true });
  await fits(page);

  // The Films/Shows chips keep working with a sort on.
  await page.getByRole('tab', { name: 'Directing (1)' }).click();
  await expect(page.getByRole('combobox', { name: 'Sort' })).toHaveText('Genre');
  await pick(page, 'Newest first (default)');
  expect((await cards(page)).map((c) => c.id)).toEqual([108]);

  // Search: trending titles can be sorted by name.
  await page.goto('/#/search');
  await expect(page.locator('a[href^="#/title/"]').first()).toBeVisible();
  const trending = await names(page);
  await expect(page.getByRole('combobox', { name: 'Sort' })).toHaveText('Trending (default)');
  await pick(page, 'Name Z–A');
  expect(await names(page)).toEqual([...trending].sort(compareNames).reverse());
  await page.screenshot({ path: shot('73-search-sort', info.project.name) });
  await fits(page);
  expect(errors).toEqual([]);
});
