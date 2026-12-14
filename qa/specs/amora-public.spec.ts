import { test, expect } from './fixtures';

test('public event routes preserve keyboard focus and payable destinations are not shown', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  const menu = page.getByRole('button', { name: 'Open navigation menu' });
  await menu.focus();
  await page.keyboard.press('Enter');
  const nav = page.locator('#workspace-navigation');
  await expect(nav.getByRole('link', { name: 'Member sign-in', exact: true })).toHaveAttribute('href', '/member');
  await expect(nav.getByRole('link', { name: 'Administrator', exact: true })).toHaveAttribute('href', '/admin');
  await page.keyboard.press('Escape');
  await expect(menu).toBeFocused();
  await page.locator('.amora-home-hero').getByRole('link', { name: 'Explore events' }).click();
  await expect(page).toHaveURL(/\/events$/);
  const event = page.getByRole('button', { name: 'Event details', exact: true });
  await event.click();
  const dialog = page.getByRole('dialog', { name: 'Event details' });
  await expect(dialog.getByText('Fixture venue', { exact: false })).toBeVisible();
  await expect(dialog.getByRole('link', { name: 'Guest access' })).toHaveAttribute('href', '/guest');
  await page.keyboard.press('Escape');
  await expect(event).toBeFocused();
  expect(errors).toEqual([]);
});

test('guest existing-ticket path is private and offers no payment or chat form', async ({ page }) => {
  await page.goto('/guest');
  await page.getByRole('button', { name: 'Check an existing ticket', exact: true }).click();
  await expect(page.getByLabel('AMORA ticket code')).toBeFocused();
  await expect(page.getByRole('button', { name: 'Send to AMORA', exact: true })).toHaveCount(0);
  await expect(page.locator('input[type=file]')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Contact AMORA administration' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(() => innerWidth + 1));
});
