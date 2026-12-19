import { expect, test, type Page } from '@playwright/test';
import { failRoute, mockApis, seedOnboarded, watchErrors, type FailMode } from './fixtures';

const shot = (name: string, project: string) => `test-results/screens/${project}-${name}.png`;
const GOOGLE_HOSTS = /youtube-nocookie\.com|youtube\.com|ytimg\.com|googlevideo\.com/;

/** Answers YouTube with a tiny page and records every request to YouTube or its image hosts. */
async function mockYouTube(page: Page) {
  const seen: string[] = [];
  page.on('request', (r) => GOOGLE_HOSTS.test(new URL(r.url()).host) && seen.push(r.url()));
  await page.route('https://www.youtube-nocookie.com/**', (route) => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>player</title><body style="margin:0;background:#222;color:#fff">player</body>' }));
  return seen;
}

test('Trailer: nothing from YouTube until you tap, then it plays right on the page', async ({ page }, info) => {
  const errors = watchErrors(page);
  await mockApis(page);
  const youtube = await mockYouTube(page);
  await seedOnboarded(page);

  await page.goto('/#/title/movie/101');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  const button = page.getByRole('button', { name: 'Watch trailer' });
  await expect(button).toBeVisible();
  await page.waitForTimeout(500);
  // Before the tap: no request to YouTube or its image hosts, and no YouTube address in the page.
  expect(youtube).toEqual([]);
  expect(await page.content()).not.toMatch(/youtube|ytimg/i);
  await expect(page.locator('iframe')).toHaveCount(0);
  await page.screenshot({ path: shot('trailer-button', info.project.name) });

  await button.click();
  const frame = page.locator('iframe[title="Trailer: Madras Nights 10"], iframe[title^="Trailer:"]');
  await expect(frame).toBeVisible();
  await expect(frame).toHaveAttribute('src', /^https:\/\/www\.youtube-nocookie\.com\/embed\/abcdef12345\?/);
  await expect(frame).toHaveAttribute('sandbox', /allow-scripts/);
  await expect.poll(() => youtube.length).toBeGreaterThan(0);
  expect(youtube.every((u) => u.startsWith('https://www.youtube-nocookie.com/embed/abcdef12345'))).toBe(true);
  await expect(page.getByRole('link', { name: /Open on YouTube/ })).toHaveAttribute('href', 'https://www.youtube.com/watch?v=abcdef12345');
  await expect(page.getByRole('link', { name: /Open on YouTube/ })).toHaveAttribute('rel', /noopener/);
  await frame.scrollIntoViewIfNeeded();
  await page.screenshot({ path: shot('trailer-open', info.project.name) });

  await page.getByRole('button', { name: 'Close trailer' }).click();
  await expect(page.locator('iframe')).toHaveCount(0);
  await expect(button).toBeVisible();
  expect(errors).toEqual([]);
});

test('Trailer: a title with no English trailer in its details looks for one in its own language', async ({ page }) => {
  const errors = watchErrors(page);
  const calls: string[] = [];
  page.on('request', (r) => r.url().includes('/104/videos') && calls.push(r.url()));
  await mockApis(page);
  const youtube = await mockYouTube(page);
  await seedOnboarded(page);
  await page.goto('/#/title/movie/104');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Watch trailer' })).toBeVisible();
  expect(calls).toHaveLength(1);
  expect(new URL(calls[0]).searchParams.get('include_video_language')).toMatch(/^en,null/);
  expect(youtube).toEqual([]);
  await page.getByRole('button', { name: 'Watch trailer' }).click();
  await expect(page.locator('iframe')).toHaveAttribute('src', /embed\/tamil123456/);
  // A title that already has a trailer makes no extra request.
  await page.goto('/#/title/movie/101');
  await expect(page.getByRole('button', { name: 'Watch trailer' })).toBeVisible();
  expect(calls).toHaveLength(1);
  expect(errors).toEqual([]);
});

test('Trailer: offline, the button is disabled', async ({ page, context }) => {
  await mockApis(page);
  await mockYouTube(page);
  await seedOnboarded(page);
  await page.goto('/#/title/movie/101');
  const button = page.getByRole('button', { name: 'Watch trailer' });
  await expect(button).toBeEnabled();
  await context.setOffline(true);
  await expect(button).toBeDisabled();
  await context.setOffline(false);
  await expect(button).toBeEnabled();
});

for (const mode of [500, 429, 'abort', 'badjson', 'empty'] as FailMode[]) {
  test(`Trailer: no button and no errors when the videos lookup fails (${mode})`, async ({ page }) => {
    const errors = watchErrors(page);
    await mockApis(page);
    await failRoute(page, /\/3\/movie\/104\/videos/, mode, { id: 104, results: [] });
    await mockYouTube(page);
    await seedOnboarded(page);
    await page.goto('/#/title/movie/104');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByText('Where to watch in India')).toBeVisible();
    await page.waitForTimeout(800);
    await expect(page.getByRole('button', { name: 'Watch trailer' })).toHaveCount(0);
    // The rest of the page still works.
    await expect(page.getByRole('button', { name: 'Share' })).toBeVisible();
    await expect(page.getByRole('alert').filter({ hasText: /wrong|error|couldn/i })).toHaveCount(0);
    expect(errors).toEqual([]);
  });
}
