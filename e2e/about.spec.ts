import { expect, test } from '@playwright/test';
import { mockApis, watchErrors } from './fixtures';

const shot = (name: string, project: string) => `test-results/screens/${project}-${name}.png`;

test('About: the What’s new box shows the current version, older releases fold open, no sideways scroll', async ({ page }, info) => {
  const errors = watchErrors(page);
  await mockApis(page);
  await page.goto('/#/about');
  const box = page.getByTestId('whats-new');
  await expect(box).toBeVisible();
  await expect(box.getByRole('heading', { name: /What’s new/ })).toBeVisible();
  // The chip must show the app's real version (the footer reads it from package.json; tests/releaseNotes.test.ts ties the notes to it).
  await expect(page.getByTestId('whats-new-version')).toHaveText(/^v\d+\.\d+\.\d+$/);
  const version = (await page.getByTestId('whats-new-version').innerText()).trim();
  await expect(page.getByText(`${version} · MIT`)).toBeVisible();
  expect(await box.locator('li').count()).toBeGreaterThanOrEqual(3);

  await page.screenshot({ path: shot('about-whats-new', info.project.name) });

  // The previous two releases start collapsed.
  const older = box.locator('.MuiAccordion-root');
  await expect(older).toHaveCount(2);
  const first = older.first();
  await expect(first.getByRole('button')).toHaveAttribute('aria-expanded', 'false');
  await first.getByRole('button').click();
  await expect(first.getByRole('button')).toHaveAttribute('aria-expanded', 'true');
  await expect(first.locator('li').first()).toBeVisible();
  await page.waitForTimeout(500); // let the accordion finish opening

  // Nothing pushes the page wider than the screen (412 px on the mobile project).
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  const boxRight = await box.evaluate((el) => el.getBoundingClientRect().right);
  expect(boxRight).toBeLessThanOrEqual(page.viewportSize()!.width);

  await page.screenshot({ path: shot('about-whats-new-open', info.project.name) });
  expect(errors).toEqual([]);
});
