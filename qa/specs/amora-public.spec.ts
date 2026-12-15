import { test, expect } from './fixtures';

test('public event routes preserve keyboard focus and payable destinations are not shown', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  const menu = page.getByRole('button', { name: 'Open navigation menu' });
  await menu.focus();
  await page.keyboard.press('Enter');
  const nav = page.locator('#workspace-navigation');
  await expect(nav.getByRole('link', { name: 'Member sign in', exact: true })).toHaveAttribute('href', '/member');
  await expect(nav.getByRole('link', { name: 'Administration', exact: true })).toHaveAttribute('href', '/admin');
  await page.keyboard.press('Escape');
  await expect(menu).toBeFocused();
  await menu.click();
  await expect(nav.getByRole('link')).toHaveCount(5);
  await expect(nav.getByRole('link', { name: 'Treasurer', exact: true })).toHaveAttribute('href', '/treasurer');
  await expect(nav.getByRole('link', { name: 'Guest access', exact: true })).toHaveAttribute('href', '/guest');
  await expect(nav.getByRole('link', { name: 'Help & instructions', exact: true })).toHaveAttribute('href', '/guide');
  await page.keyboard.press('Escape');
  await expect(page.locator('#home-gallery')).toBeVisible();
  await expect(page.getByRole('link', { name: 'amorafoundation.tz@gmail.com' })).toHaveAttribute('href', 'mailto:amorafoundation.tz@gmail.com');
  await page.getByRole('link', { name: 'View all events', exact: true }).click();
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

test('guest private access remains available while intake is closed', async ({ page }) => {
  await page.goto('/guest');
  await page.getByRole('button', { name: 'Retrieve my ticket', exact: true }).click();
  await expect(page.getByLabel('Private access key')).toBeFocused();
  await expect(page.getByRole('button', { name: 'Send to AMORA', exact: true })).toHaveCount(0);
  await expect(page.locator('#guest-proof')).toHaveCount(0);
  await expect(page.getByLabel('Or upload saved key file')).toBeVisible();
  await expect(page.locator('#guest-contact')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(() => innerWidth + 1));
});
