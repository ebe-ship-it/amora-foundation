import { test, expect } from './fixtures';

test('cinematic homepage keeps accessible actions and a shared footer', async ({ page }) => {
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/');
    const hero = page.locator('.amora-home-hero');
    await expect(hero.getByRole('heading', { name: 'There’s a place for you here.' })).toBeVisible();
    await expect(hero.getByRole('link', { name: 'Explore events' })).toBeVisible();
    await expect(hero.getByRole('link', { name: 'Guest access' })).toBeVisible();
    await expect(hero.locator('.amora-home-scene img')).toHaveAttribute('src', '/assets/dar-botanical-garden.webp');
    await expect(hero.locator('.am-photo-caption')).toBeVisible();
    expect(await hero.evaluate(node => node.getBoundingClientRect().bottom)).toBeGreaterThanOrEqual(842);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1);
    await expect(page.locator('.amora-home-cards article')).toHaveCount(4);
    await expect(page.locator('.amora-home-band')).toHaveCount(0);
    const menu = page.getByRole('button', { name: 'Open navigation menu' });
    await menu.click();
    const dialog = page.getByRole('dialog', { name: 'Explore AMORA' });
    await expect(dialog.getByRole('link', { name: 'Guest ticket lookup' })).toHaveAttribute('href', '/guest');
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(menu).toBeFocused();
    await page.getByRole('button', { name: 'Toggle light and dark appearance' }).click();
    await expect(hero.getByRole('heading', { name: 'There’s a place for you here.' })).toBeVisible();
  }
});

test('events use cards and guest access preserves private lookup', async ({ page }) => {
  await page.goto('/events');
  await expect(page.getByRole('heading', { name: 'Events', level: 1 })).toBeVisible();
  await expect(page.locator('.amora-home-footer').getByRole('link', { name: 'Photo & design credits' })).toHaveAttribute('href', '/credits');
  await expect(page.locator('.event-rail')).toHaveCount(0);
  await page.goto('/guest');
  await expect(page.getByLabel('AMORA ticket code')).toHaveAttribute('type', 'password');
  await expect(page.getByLabel('AMORA ticket code')).toHaveAttribute('maxlength', '64');
  await expect(page.getByRole('button', { name: 'Paste', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Check status', exact: true })).toBeVisible();
  await expect(page.locator('#guest-apply')).toContainText('Membership request submissions are currently closed.');
  await expect(page.locator('input[type=file]')).toHaveCount(0);
});
