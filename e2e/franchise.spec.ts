import { expect, test } from '@playwright/test';
import { failRoute, mockApis, seedOnboarded, watchErrors, type FailMode } from './fixtures';

const shot = (name: string, project: string) => `test-results/screens/${project}-${name}.png`;

test('A film in a series shows its position and the series in release order', async ({ page }, info) => {
  const errors = watchErrors(page);
  const calls: string[] = [];
  page.on('request', (r) => r.url().includes('/collection/') && calls.push(r.url()));
  await mockApis(page);
  await seedOnboarded(page);

  await page.goto('/#/title/movie/101');
  await expect(page.getByRole('heading', { name: 'Starfall Collection: part 1 of 3' })).toBeVisible();
  const parts = page.getByTestId('franchise-part');
  await expect(parts).toHaveCount(3);
  // 101 (2015), 102 (2019), then 103 with no date.
  await expect(parts.nth(0)).toContainText('2015');
  await expect(parts.nth(1)).toContainText('2019');
  await expect(parts.nth(2)).toContainText('Date not announced');
  await expect(parts.nth(0)).toHaveAttribute('data-current', 'true');
  await page.getByTestId('franchise-part').first().scrollIntoViewIfNeeded();
  await page.screenshot({ path: shot('franchise', info.project.name), fullPage: true });

  // Second film: "part 2 of 3"; marking it watched shows on its own card. One collection call across both visits.
  await page.goto('/#/title/movie/102');
  await expect(page.getByRole('heading', { name: 'Starfall Collection: part 2 of 3' })).toBeVisible();
  await page.getByRole('button', { name: 'Watched', exact: true }).first().click();
  await expect(page.getByTestId('franchise-part').nth(1)).toContainText('✓ Watched');
  await page.goto('/#/title/movie/101');
  await expect(page.getByRole('heading', { name: 'Starfall Collection: part 1 of 3' })).toBeVisible();
  await expect(page.getByTestId('franchise-part').nth(1)).toContainText('✓ Watched');
  expect(calls).toHaveLength(1);
  expect(errors).toEqual([]);
});

test('A film that is not in a series has no franchise section', async ({ page }) => {
  await mockApis(page);
  await seedOnboarded(page);
  await page.goto('/#/title/movie/105');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByTestId('franchise-part')).toHaveCount(0);
});

for (const mode of [500, 429, 'abort', 'badjson', 'empty'] as FailMode[]) {
  test(`The title page is fine when the series lookup fails (${mode})`, async ({ page }) => {
    const errors = watchErrors(page);
    await mockApis(page);
    await failRoute(page, /\/3\/collection\/500/, mode, { id: 500, name: 'Starfall Collection', parts: [] });
    await seedOnboarded(page);
    await page.goto('/#/title/movie/101');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByText('Where to watch in India')).toBeVisible();
    await page.waitForTimeout(800);
    await expect(page.getByTestId('franchise-part')).toHaveCount(0);
    await expect(page.getByRole('alert').filter({ hasText: /wrong|error|couldn/i })).toHaveCount(0);
    expect(errors).toEqual([]);
  });
}
