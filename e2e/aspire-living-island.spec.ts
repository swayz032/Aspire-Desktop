import { expect, test } from '@playwright/test';

// Homepage-only visual preview. Clock/date are browser-local;
// sample weather and business activity are explicitly demo states.
test('Living Island rotates idle views and previews distinct activity colors', async ({ page }) => {
  await page.goto('/login', { waitUntil: 'domcontentloaded' });
  const island = page.getByTestId('aspire-island-trigger');
  await expect(island).toBeVisible({ timeout: 45_000 });
  await expect(island).toContainText('LOCAL TIME');
  await expect(island).toContainText(/\d{1,2}:\d{2}/);

  await expect(island).toContainText('TODAY', { timeout: 9_000 });
  await expect(island).toContainText('WEATHER · SAMPLE', { timeout: 9_000 });
  await expect(island).toContainText('72°F · Sunny');

  // The local-only auth-warning ribbon overlays the header in synthetic builds.
  // Dismiss its dedicated close button before testing real pointer interaction.
  const devBannerClose = page.getByRole('button', { name: 'Dismiss auth bypass banner' });
  if (await devBannerClose.isVisible()) await devBannerClose.click();
  await island.click();
  const chooser = page.getByTestId('aspire-island-preview-menu');
  await expect(chooser).toBeVisible();
  await chooser.getByRole('button', { name: 'Preview Phone call' }).click();
  await expect(island).toContainText('Silently ringing');
  await expect(island).toContainText('SILENT');
  await expect.poll(async () => island.evaluate(el => getComputedStyle(el).borderColor)).toMatch(/52, 199, 89/);

  await island.click();
  await chooser.getByRole('button', { name: 'Preview Flight disruption' }).click();
  await expect(island).toContainText('Flight schedule changed');
  await expect.poll(async () => island.evaluate(el => getComputedStyle(el).borderColor)).toMatch(/255, 59, 48/);

  await island.click();
  await chooser.getByRole('button', { name: 'Preview Flight status' }).click();
  await expect(island).toContainText('AA 1842');
  await expect.poll(async () => island.evaluate(el => getComputedStyle(el).borderColor)).toMatch(/59, 130, 246/);
});
