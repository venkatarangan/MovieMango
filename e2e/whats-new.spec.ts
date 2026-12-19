import { expect, test, type Page } from '@playwright/test';
import { failRoute, mockApis, seedItems, seedOnboarded, title, watchErrors, type FailMode } from './fixtures';

const shot = (name: string, project: string) => `test-results/screens/${project}-${name}.png`;
const saved = (id: number, i: number) => ({ key: `movie:${id}`, tmdbId: id, type: 'movie', title: title(id).title, year: 2005, posterPath: `/poster${id}.jpg`, genreIds: [18], lists: ['watchlist'], addedAt: 1000 + i, updatedAt: 1000 + i });
/** Today in India (the tests run in Asia/Kolkata). */
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

/** Scrolls down so the lazy rows (they load when near the screen) mount. */
async function scrollThrough(page: Page) {
  for (let i = 0; i < 6; i++) {
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(150);
  }
}

test('Home: "New on your services" and "In theatres now", after the watchlist row', async ({ page }, info) => {
  const errors = watchErrors(page);
  const discoverCalls: URL[] = [];
  const providerChecks: number[] = [];
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (u.pathname.includes('/discover/movie') && u.searchParams.has('with_release_type')) discoverCalls.push(u);
    const m = u.pathname.match(/\/movie\/(\d+)\/watch\/providers/);
    if (m && (Number(m[1]) >= 700 || Number(m[1]) === 901 || Number(m[1]) === 902)) providerChecks.push(Number(m[1]));
  });
  await mockApis(page);
  await seedOnboarded(page);
  await seedItems(page, [saved(102, 0)]);

  await page.goto('/#/');
  await scrollThrough(page);
  const newRow = page.getByRole('heading', { name: /New on your services/ });
  const theatres = page.getByRole('heading', { name: /In theatres now/ });
  await expect(newRow).toBeVisible();
  await expect(theatres).toBeVisible();
  await expect(page.getByText('Came to streaming in India in the last 30 days, on your services.')).toBeVisible();
  await expect(page.getByText(/Released in Indian cinemas in the last 8 weeks/)).toBeVisible();

  // Order: the watchlist row, then New on your services, then In theatres, then Movies for you.
  const order = await page.getByRole('heading', { level: 2 }).allTextContents();
  const at = (re: RegExp) => order.findIndex((t) => re.test(t));
  expect(at(/From your watchlist/)).toBeGreaterThanOrEqual(0);
  expect(at(/New on your services/)).toBeGreaterThan(at(/From your watchlist/));
  expect(at(/In theatres now/)).toBeGreaterThan(at(/New on your services/));
  expect(at(/Movies for you/)).toBeGreaterThan(at(/In theatres now/));
  expect(at(/Continue watching/)).toBeLessThan(at(/New on your services/));

  // New on your services keeps only films on Netflix / Prime / JioHotstar: 700-709 yes, 901 (nowhere) and 902 (ZEE5) no.
  const section = newRow.locator('xpath=ancestor::section[1]');
  await expect(section.getByRole('link')).toHaveCount(10);
  await expect(section.locator('a[href$="/title/movie/901"], a[href$="/title/movie/902"]')).toHaveCount(0);
  await expect(section.locator('a[href$="/title/movie/700"]')).toHaveCount(1);
  const theatreSection = theatres.locator('xpath=ancestor::section[1]');
  await expect(theatreSection.locator('a[href*="/title/movie/72"]').first()).toBeVisible();

  // Both discover calls: region IN, both date bounds, the last one ending today, no future date.
  expect(discoverCalls.length).toBeGreaterThanOrEqual(2);
  const types = discoverCalls.map((u) => u.searchParams.get('with_release_type')).sort();
  expect(types).toContain('4');
  expect(types).toContain('2|3');
  for (const u of discoverCalls) {
    expect(u.searchParams.get('region')).toBe('IN');
    expect(u.searchParams.get('release_date.lte')).toBe(today());
    expect(u.searchParams.get('release_date.gte')! < u.searchParams.get('release_date.lte')!).toBe(true);
  }
  expect(providerChecks.filter((id) => id < 720 || id > 731).length).toBeLessThanOrEqual(12);

  await newRow.scrollIntoViewIfNeeded();
  await page.screenshot({ path: shot('whats-new', info.project.name) });
  await theatreSection.evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 90));
  await page.waitForTimeout(1200); // logos appear once a poster has been on screen a moment
  await page.screenshot({ path: shot('whats-new-theatres', info.project.name) });
  await page.screenshot({ path: shot('whats-new-full', info.project.name), fullPage: true });
  expect(errors).toEqual([]);
});

test('Home: changes on your services, from titles checked since your last visit', async ({ page }, info) => {
  const errors = watchErrors(page);
  await mockApis(page);
  await seedOnboarded(page);
  // 102 Netflix · 103 Prime + JioHotstar · 105 Netflix + Prime
  await seedItems(page, [102, 103, 105].map(saved));
  await page.goto('/#/');
  await expect(page.getByRole('heading', { name: 'From your watchlist, on your services' })).toBeVisible();
  // The first visit only remembers; nothing to report.
  await expect(page.getByTestId('stream-digest')).toHaveCount(0);

  // Pretend the last visit saw: 102 nowhere, 103 on Netflix + Prime, 105 nowhere.
  await page.evaluate(() => localStorage.setItem('mm.streamSnap', JSON.stringify({ 'movie:102': [], 'movie:103': ['netflix', 'prime'], 'movie:105': [] })));
  await page.reload();
  const digest = page.getByTestId('stream-digest');
  await expect(digest).toBeVisible();
  const lines = page.getByTestId('stream-digest-line');
  await expect(lines).toHaveCount(3); // the fourth sits behind "and 1 more"
  await expect(digest).toContainText('is now on Netflix');
  await expect(digest).toContainText('and 1 more');
  await expect(digest).toContainText('Based on titles MovieMango checked recently.');
  await digest.scrollIntoViewIfNeeded();
  await page.screenshot({ path: shot('digest', info.project.name) });
  await digest.getByRole('button', { name: /and 1 more/ }).click();
  await expect(page.getByRole('dialog').getByTestId('stream-digest-line')).toHaveCount(4);
  await page.keyboard.press('Escape');

  // It stays until dismissed; a dismissed digest doesn't come back.
  await page.reload();
  await expect(digest).toBeVisible();
  await digest.getByRole('button', { name: 'Dismiss' }).click();
  await expect(digest).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'From your watchlist, on your services' })).toBeVisible();
  await expect(digest).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('Home: a garbled stored snapshot is ignored quietly', async ({ page }) => {
  const errors = watchErrors(page);
  await mockApis(page);
  await seedOnboarded(page);
  await seedItems(page, [saved(102, 0)]);
  await page.goto('/#/');
  await page.evaluate(() => {
    localStorage.setItem('mm.streamSnap', '{not json');
    localStorage.setItem('mm.streamDigest', '[1,2');
  });
  await page.reload();
  await expect(page.getByRole('heading', { name: 'From your watchlist, on your services' })).toBeVisible();
  await expect(page.getByTestId('stream-digest')).toHaveCount(0);
  expect(errors).toEqual([]);
});

for (const mode of [500, 429, 'abort', 'badjson', 'empty'] as FailMode[]) {
  test(`Home: both new rows hide quietly when TMDB fails (${mode})`, async ({ page }) => {
    const errors = watchErrors(page);
    await mockApis(page);
    await failRoute(page, /\/3\/discover\/movie\?.*with_release_type/, mode, { page: 1, total_pages: 1, total_results: 0, results: [] });
    await seedOnboarded(page);
    await page.goto('/#/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const asked = page.waitForRequest((r) => r.url().includes('with_release_type')).catch(() => null);
    await scrollThrough(page);
    await asked;
    await page.waitForTimeout(800);
    await expect(page.getByRole('heading', { name: /New on your services/ })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: /In theatres now/ })).toHaveCount(0);
    // The rest of Home still works.
    await expect(page.getByRole('heading', { name: 'Movies for you' })).toBeVisible();
    await expect(page.getByRole('alert').filter({ hasText: /wrong|error|couldn/i })).toHaveCount(0);
    expect(errors).toEqual([]);
  });
}
