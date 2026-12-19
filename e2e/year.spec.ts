import { expect, test } from '@playwright/test';
import { mockApis, seedItems, seedOnboarded, watchErrors } from './fixtures';

const shot = (name: string, project: string) => `test-results/screens/${project}-${name}.png`;
const at = (m: number, d: number) => new Date(2026, m - 1, d, 12).getTime();
const row = (id: number, extra: Record<string, unknown> = {}) => ({
  key: `movie:${id}`, tmdbId: id, type: 'movie', title: `Film ${id}`, genreIds: [18], originalLanguage: 'ta', runtime: 120, posterPath: `/poster${id}.jpg`, lists: ['watched'], addedAt: 1, updatedAt: 1, ...extra,
});
/** Three real watches, a bulk run of six added a second apart (like an import), and one watched title with no date. */
const SEED = [
  row(101, { watchedAt: at(1, 10), rating: 'love', title: 'Starfall' }),
  row(102, { watchedAt: at(3, 5), genreIds: [35], originalLanguage: 'hi' }),
  row(103, { watchedAt: at(7, 21), rating: 'like', type: 'tv', runtime: 45 }),
  ...Array.from({ length: 6 }, (_, i) => row(300 + i, { watchedAt: at(2, 1) + i * 1000 })),
  row(400),
  ...[1, 2, 3, 4, 5, 6].map((i) => row(500 + i, { watchedAt: at(8, i * 4), rating: 'love', title: `A long loved title number ${i} that goes on and on and on for ever` })),
];

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-20T10:00:00+05:30'));
  await mockApis(page);
  await seedOnboarded(page);
});

test('Your year: numbers, bulk and undated notes, and the Include switch', async ({ page }, info) => {
  const errors = watchErrors(page);
  await seedItems(page, SEED);
  await page.goto('/#/year');
  await expect(page.getByRole('heading', { name: 'Your 2026 in films' })).toBeVisible();
  await expect(page.getByText('9', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('titles watched', { exact: true })).toBeVisible();
  await expect(page.getByText(/6 titles you added in bulk .* aren’t counted/)).toBeVisible();
  await expect(page.getByText(/1 watched title has no date/)).toBeVisible();
  await expect(page.getByText('Drama · 8')).toBeVisible();
  await expect(page.getByText('Tamil · 8')).toBeVisible();
  await expect(page.getByText('Loved it (7)')).toBeVisible();
  await page.screenshot({ path: shot('year', info.project.name), fullPage: true });

  await page.getByLabel('Include titles added in bulk').check();
  await expect(page.getByText('15', { exact: true }).first()).toBeVisible();
  await expect(page.getByText(/6 titles you added in bulk .* are included/)).toBeVisible();
  expect(errors).toEqual([]);
});

test('Your year: the image downloads and uses no TMDB images', async ({ page }, info) => {
  const errors = watchErrors(page);
  await page.addInitScript(() => {
    const w = window as unknown as { __drawn: string[] };
    w.__drawn = [];
    const orig = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function (this: CanvasRenderingContext2D, ...args: unknown[]) {
      const src = args[0] as { currentSrc?: string; src?: string };
      w.__drawn.push(String(src?.currentSrc ?? src?.src ?? 'other'));
      return (orig as (...a: unknown[]) => void).apply(this, args);
    } as typeof orig;
  });
  await seedItems(page, SEED);
  await page.goto('/#/year');
  await expect(page.getByRole('heading', { name: 'Your 2026 in films' })).toBeVisible();
  // Let the Loved poster finish loading, so any TMDB request after the click would be the picture's own.
  await page.getByText('Loved it (7)').scrollIntoViewIfNeeded();
  await page.waitForTimeout(600);
  const tmdbImages: string[] = [];
  page.on('request', (r) => r.url().includes('image.tmdb.org') && tmdbImages.push(r.url()));
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download image' }).click()]);
  expect(download.suggestedFilename()).toBe('MovieMango-2026.png');
  await download.saveAs(shot('year-card', info.project.name));
  await page.waitForTimeout(300);
  expect(tmdbImages).toEqual([]);
  const drawn = await page.evaluate(() => (window as unknown as { __drawn: string[] }).__drawn);
  expect(drawn.length).toBeGreaterThan(0);
  expect(drawn.every((s) => s.endsWith('/moviemango-logo.svg'))).toBe(true);
  expect(errors).toEqual([]);
});

test('Your year: if the picture can’t be made, a friendly note shows and nothing breaks', async ({ page }) => {
  const errors = watchErrors(page);
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.toBlob = function (cb: BlobCallback) {
      cb(null);
    };
  });
  await seedItems(page, SEED);
  await page.goto('/#/year');
  await page.getByRole('button', { name: 'Share as image' }).click();
  await expect(page.getByText('Couldn’t make the image on this device.')).toBeVisible();
  await expect(page.getByRole('alert').filter({ hasText: /error/i })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Your 2026 in films' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Share as image' })).toBeEnabled();
  expect(errors).toEqual([]);
});

test('Your year: a canvas that is missing entirely is handled too', async ({ page }) => {
  const errors = watchErrors(page);
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = function () {
      return null;
    } as typeof HTMLCanvasElement.prototype.getContext;
  });
  await seedItems(page, SEED);
  await page.goto('/#/year');
  await page.getByRole('button', { name: 'Download image' }).click();
  await expect(page.getByText('Couldn’t make the image on this device.')).toBeVisible();
  expect(errors).toEqual([]);
});

test('Your year: empty state, and ?y= is limited to sensible years', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/#/year');
  await expect(page.getByText('Nothing marked watched in 2026 yet')).toBeVisible();
  await page.goto('/#/year?y=1999');
  await expect(page.getByRole('heading', { name: 'Your 2026 in films' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('Home shows the year card in December, not in June', async ({ page }) => {
  await seedItems(page, SEED);
  await page.goto('/');
  await expect(page.getByText('Your 2026 in films: 9 titles')).toBeVisible();
  await page.getByText('Your 2026 in films: 9 titles').click();
  await expect(page).toHaveURL(/#\/year/);

  await page.clock.setFixedTime(new Date('2026-06-20T10:00:00+05:30'));
  await page.goto('/');
  await page.reload();
  await expect(page.getByRole('heading', { name: /Good|Burning/ })).toBeVisible();
  await expect(page.getByText(/Your 2026 in films:/)).toHaveCount(0);
});
