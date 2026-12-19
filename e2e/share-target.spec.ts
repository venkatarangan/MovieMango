import { expect, test } from '@playwright/test';
import { failRoute, mockApis, seedOnboarded, watchErrors, type FailMode } from './fixtures';

test.beforeEach(async ({ page }) => {
  await mockApis(page);
});

test('A shared IMDb page title opens a search without the "(2017) - IMDb" part', async ({ page }) => {
  const errors = watchErrors(page);
  await seedOnboarded(page);
  await page.goto('/?mm_share_title=Starfall%20(2017)%20-%20IMDb&mm_share_url=https%3A%2F%2Fexample.com');
  await expect(page).toHaveURL(/#\/search\?q=Starfall$/);
  await expect(page.getByText('Starfall').first()).toBeVisible();
  expect(errors).toEqual([]);
});

test('A shared TMDB link opens that title', async ({ page }) => {
  await seedOnboarded(page);
  await page.goto('/?mm_share_text=https%3A%2F%2Fwww.themoviedb.org%2Fmovie%2F105');
  await expect(page).toHaveURL(/#\/title\/movie\/105$/);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('A shared IMDb link is looked up on TMDB and opens the title', async ({ page }) => {
  await seedOnboarded(page);
  await page.goto('/?mm_share_url=https%3A%2F%2Fwww.imdb.com%2Ftitle%2Ftt0000001%2F');
  await expect(page).toHaveURL(/#\/title\/movie\/105$/);
});

for (const mode of [500, 429, 'abort', 'badjson', 'empty'] as FailMode[]) {
  test(`If the IMDb lookup fails (${mode}), it falls back to a search, or to Search with a note`, async ({ page }) => {
    const errors = watchErrors(page);
    await failRoute(page, /\/3\/find\//, mode, { movie_results: [], tv_results: [] });
    await seedOnboarded(page);
    await page.goto('/?mm_share_title=Starfall%20-%20IMDb&mm_share_url=https%3A%2F%2Fwww.imdb.com%2Ftitle%2Ftt0000002%2F');
    await expect(page).toHaveURL(/#\/search\?q=Starfall$/);
    await page.goto('/?mm_share_url=https%3A%2F%2Fwww.imdb.com%2Ftitle%2Ftt0000003%2F');
    await expect(page).toHaveURL(/#\/search$/);
    await expect(page.getByRole('textbox').first()).toBeVisible();
    expect(errors).toEqual([]);
  });
}

test('Nothing title-like shared: Search opens with a friendly note', async ({ page }) => {
  const errors = watchErrors(page);
  await seedOnboarded(page);
  await page.goto('/?mm_share_text=%7B%22a%22%3A1%7D');
  await expect(page).toHaveURL(/#\/search$/);
  await expect(page.getByText('Couldn’t find a title in what you shared. Try typing it.')).toBeVisible();
  expect(errors).toEqual([]);
});

test('Not set up yet: sharing leads to Welcome, as any link does', async ({ page }) => {
  await page.goto('/?mm_share_title=Dune');
  await expect(page).toHaveURL(/#\/welcome/);
});

test('Old ?q= search links still work', async ({ page }) => {
  await seedOnboarded(page);
  await page.goto('/?q=Starfall');
  await expect(page).toHaveURL(/#\/search\?q=Starfall$/);
});
