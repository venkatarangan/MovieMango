import { expect, test, type Page } from '@playwright/test';
import { mockApis, seedOnboarded, watchErrors } from './fixtures';

const shot = (name: string, project: string) => `test-results/screens/${project}-${name}.png`;
const KEY = 'e2e-mdblist-key-0123456789';

const ratings = {
  title: 'Starfall',
  ids: { imdb: 'tt0000001', tmdb: 101 },
  ratings: [
    { source: 'imdb', value: 7.8, score: 78, votes: 1000, url: 233 },
    { source: 'metacritic', value: 67, score: 67, votes: 36, url: '/x' },
    { source: 'trakt', value: 87, score: 87, votes: 5, url: null },
    { source: 'tomatoes', value: 85, score: 85, votes: 250, url: '/m/starfall', fresh: 1 },
    { source: 'popcorn', value: 91, score: 91, votes: 2500, url: '/m/starfall' },
    { source: 'letterboxd', value: 3.9, score: 78, votes: 400, url: '/film/starfall/' },
    { source: 'rogerebert', value: null, score: null, votes: null, url: null },
  ],
};

/** Fakes api.mdblist.com and counts what it's asked. `onTitle` decides the answer for a title lookup. */
async function mockMdblist(page: Page, onTitle: (url: URL) => { status?: number; body?: string; json?: unknown; abort?: boolean; delay?: number } = () => ({ json: ratings })) {
  const calls: URL[] = [];
  await page.route('https://api.mdblist.com/**', async (route) => {
    const url = new URL(route.request().url());
    calls.push(url);
    if (url.pathname === '/user') return route.fulfill(url.searchParams.get('apikey') === KEY ? { json: { limits: {} } } : { status: 401, json: { error: 'Invalid API key' } });
    const r = onTitle(url);
    if (r.abort) return route.abort('failed');
    if (r.delay) await new Promise((res) => setTimeout(res, r.delay));
    if (r.body !== undefined) return route.fulfill({ status: r.status ?? 200, contentType: 'application/json', body: r.body });
    return route.fulfill({ status: r.status ?? 200, json: r.json ?? {} });
  });
  return calls;
}

test('Settings → MDBList key: the guide opens in place, the key is checked and saved, ratings show on the title page', async ({ page }, info) => {
  const errors = watchErrors(page);
  const external: string[] = [];
  await mockApis(page);
  const calls = await mockMdblist(page);
  await seedOnboarded(page);
  await page.goto('/#/settings');
  const section = page.locator('#mdblist');
  await expect(section.getByRole('heading', { name: /Ratings from IMDb, Rotten Tomatoes and Letterboxd/ })).toBeVisible();
  await section.scrollIntoViewIfNeeded();

  // The text guide: no images, no network.
  page.on('request', (r) => !r.url().startsWith('http://localhost') && !r.url().startsWith('data:') && !r.url().startsWith('blob:') && external.push(r.url()));
  await expect(section.getByText('Generate API Key')).toBeHidden();
  await section.getByRole('button', { name: 'How do I get a key?' }).click();
  await expect(section.getByText(/Click Generate API Key/)).toBeVisible();
  await expect(section.getByText('Preferences', { exact: false }).first()).toBeVisible();
  await expect(section.getByText(/1,000 requests a day/)).toBeVisible();
  await expect(section.getByRole('link', { name: /mdblist\.com/ }).first()).toHaveAttribute('href', 'https://mdblist.com');
  await expect(section.locator('img')).toHaveCount(0);
  await expect(section).not.toContainText(/trakt/i);
  await page.waitForTimeout(600); // let the panel finish opening
  await page.screenshot({ path: shot('mdblist-guide', info.project.name) });
  expect(external).toEqual([]);
  expect(calls).toHaveLength(0);

  // A wrong key is refused and not saved.
  await section.getByLabel('MDBList API key').fill('wrong-key-0123456789');
  await section.getByRole('button', { name: 'Verify & save' }).click();
  await expect(section.getByText('MDBList didn’t accept that key.')).toBeVisible();
  await expect(section.getByText('Your MDBList key is saved.')).toHaveCount(0);

  await section.getByLabel('MDBList API key').fill(KEY);
  await section.getByRole('button', { name: 'Verify & save' }).click();
  await expect(section.getByText(/Your MDBList key is saved/)).toBeVisible();

  await page.goto('/#/title/movie/101');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  const box = page.getByTestId('other-ratings');
  await expect(box).toBeVisible();
  await expect(box.getByText('IMDb 7.8')).toBeVisible();
  await expect(box.getByText('Rotten Tomatoes 85%')).toBeVisible();
  await expect(box.getByText('RT audience 91%')).toBeVisible();
  await expect(box.getByText('Letterboxd 3.9/5')).toBeVisible();
  await expect(box.getByText(/Metacritic|Trakt|Roger/i)).toHaveCount(0);
  await expect(box.getByRole('link', { name: 'Data via MDBList' })).toHaveAttribute('href', 'https://mdblist.com');
  await expect(box.getByRole('link', { name: 'IMDb 7.8' })).toHaveAttribute('href', 'https://www.imdb.com/title/tt0000001/');
  await expect(box.getByRole('link', { name: 'Rotten Tomatoes 85%' })).toHaveCount(0); // plain text, no link from MDBList's url field
  await expect(box.locator('img')).toHaveCount(0);
  await box.scrollIntoViewIfNeeded();
  await page.screenshot({ path: shot('mdblist-title', info.project.name) });

  const titleCalls = () => calls.filter((u) => u.pathname === '/tmdb/movie/101/');
  expect(titleCalls()).toHaveLength(1);
  expect(titleCalls()[0].searchParams.get('apikey')).toBe(KEY);
  await page.reload();
  await expect(page.getByTestId('other-ratings')).toBeVisible();
  expect(titleCalls()).toHaveLength(1); // kept for 7 days: no second request
  expect(errors).toEqual([]);
});

test('without a key nothing is ever sent to MDBList, and nothing shows', async ({ page }) => {
  const errors = watchErrors(page);
  await mockApis(page);
  const calls = await mockMdblist(page);
  await seedOnboarded(page);
  await page.goto('/#/title/movie/101');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.waitForTimeout(800);
  await expect(page.getByTestId('other-ratings')).toHaveCount(0);
  await expect(page.getByText(/MDBList/)).toHaveCount(0);
  expect(calls).toHaveLength(0);
  expect(errors).toEqual([]);
});

const modes: [string, (url: URL) => { status?: number; body?: string; json?: unknown; abort?: boolean }][] = [
  ['500', () => ({ status: 500, json: {} })],
  ['429', () => ({ status: 429, json: {} })],
  ['abort', () => ({ abort: true })],
  ['badjson', () => ({ body: '{not json' })],
  ['ratings is not a list', () => ({ json: { ratings: 'x' } })],
  ['empty', () => ({ json: {} })],
  ['404', () => ({ status: 404, json: { error: 'Not found' } })],
];
for (const [name, answer] of modes) {
  test(`title page stays fine when MDBList fails (${name})`, async ({ page }) => {
    const errors = watchErrors(page);
    await mockApis(page);
    const calls = await mockMdblist(page, answer);
    await seedOnboarded(page, { mdblistKey: KEY });
    await page.goto('/#/title/movie/101');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect.poll(() => calls.length).toBeGreaterThan(0);
    await page.waitForTimeout(600);
    await expect(page.getByTestId('other-ratings')).toHaveCount(0);
    await expect(page.getByRole('alert')).toHaveCount(0);
    if (name === '429') {
      // The day's limit is reached: another title makes no request.
      await page.goto('/#/title/movie/102');
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await page.waitForTimeout(600);
      expect(calls).toHaveLength(1);
    }
    expect(errors).toEqual([]);
  });
}

test('a slow MDBList never delays the title page', async ({ page }) => {
  const errors = watchErrors(page);
  await mockApis(page);
  await mockMdblist(page, () => ({ json: ratings, delay: 2500 }));
  await seedOnboarded(page, { mdblistKey: KEY });
  await page.goto('/#/title/movie/101');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Where to watch in India' })).toBeVisible();
  await expect(page.getByTestId('other-ratings')).toHaveCount(0); // still waiting
  await expect(page.getByTestId('other-ratings')).toBeVisible({ timeout: 10_000 }); // then it appears by itself
  expect(errors).toEqual([]);
});

test('a refused key shows one gentle hint, once, and stops asking', async ({ page }) => {
  const errors = watchErrors(page);
  await mockApis(page);
  const calls = await mockMdblist(page, () => ({ status: 401, json: { error: 'Invalid API key' } }));
  await seedOnboarded(page, { mdblistKey: KEY });
  await page.goto('/#/title/movie/101');
  await expect(page.getByTestId('mdblist-hint')).toContainText('MDBList didn’t accept your key');
  await expect(page.getByRole('alert')).toHaveCount(0);
  await page.goto('/#/title/movie/102');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.waitForTimeout(600);
  await expect(page.getByTestId('mdblist-hint')).toHaveCount(0);
  expect(calls).toHaveLength(1);
  expect(errors).toEqual([]);
});
