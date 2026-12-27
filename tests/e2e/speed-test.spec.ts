import { test, expect } from '@playwright/test';

test('speed test app launches and performs network test', async ({ page }) => {
  await page.goto('/');

  // Verify app title
  await expect(page).toHaveTitle(/Speed Test/);

  // Start test
  const startButton = page.getByRole('button', { name: /Start Speed Test/i });
  await startButton.click();

  // Verify watch state
  await expect(page.getByText(/Analyzing Network/i)).toBeVisible();

  // Verify graph container exists
  await expect(page.locator('.bg-bg\\/80')).toBeVisible();

  // Wait for verdict (adjust time as needed for the test)
  await page.waitForSelector('text=Try Again', { timeout: 70000 });
  await expect(page.getByRole('button', { name: /Try Again/i })).toBeVisible();
});