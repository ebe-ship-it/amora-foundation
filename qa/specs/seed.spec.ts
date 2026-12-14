import { test, expect } from './fixtures';

test('AMORA loopback seed, public visitor only', async ({ page, baseURL }) => {
  const url = new URL(baseURL ?? '');
  expect(url.origin).toBe('http://127.0.0.1:3030');
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.locator('.amora-home-hero').getByRole('link', { name: 'Explore events' })).toBeVisible();
});
