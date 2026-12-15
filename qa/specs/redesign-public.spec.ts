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
  await expect(page.getByLabel('Private access key', { exact: true })).toHaveAttribute('type', 'password');
  await expect(page.getByLabel('Private access key', { exact: true })).toHaveAttribute('maxlength', '100');
  await expect(page.getByLabel('Or upload saved key file')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Check status', exact: true })).toBeVisible();
  await expect(page.locator('#guest-apply')).toContainText('Membership request submissions are currently closed.');
  await expect(page.locator('#guest-pay')).toContainText('Guest payments are currently closed');
  await expect(page.locator('#guest-proof')).toHaveCount(0);
});

test('bundled homepage animation keeps the photograph covering the hero', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  await expect(page.locator('.amora-home.js-reveal .am-hero-word')).toHaveCount(6);
  const photo = page.locator('.amora-home-scene img');
  const hero = page.locator('.amora-home-hero');
  await hero.evaluate(node => window.scrollTo({ top: node.offsetTop + node.offsetHeight - 10, behavior: 'instant' }));
  const precise = await page.evaluate(() => matchMedia('(hover: hover) and (pointer: fine)').matches);
  if (precise) {
    await expect.poll(() => photo.evaluate(node => node.style.blockSize)).toBe('109%');
    await expect.poll(() => photo.evaluate(node => node.getBoundingClientRect().top - node.parentElement!.getBoundingClientRect().top)).toBeLessThan(-3);
  }
  await expect.poll(() => photo.evaluate(node => {
    const image = node.getBoundingClientRect();
    const scene = node.parentElement!.getBoundingClientRect();
    return image.top <= scene.top + 1 && image.bottom >= scene.bottom - 1;
  })).toBe(true);
  await page.goto('/events');
  await expect(page.getByRole('heading', { name: 'Events', level: 1 })).toBeVisible();
  await expect(page.locator('.js-reveal')).toHaveCount(0);
});

test('gallery category filters preserve keyboard focus and compose with year', async ({ page }) => {
  await page.route('**/api/rest/v1/gallery_albums?*', route => route.fulfill({ json: [
    { id: 'event', title: 'Fixture Event Album', category: 'event', photo_date: '2026-01-02' },
    { id: 'memory', title: 'Fixture Memory Album', category: 'memory', photo_date: '2025-01-02' },
  ] }));
  await page.route('**/api/rest/v1/gallery_photos?*', route => route.fulfill({ json: [
    { id: 'one', album_id: 'event', caption: 'Fixture event photo', preview_path: 'one.webp', is_cover: true },
    { id: 'two', album_id: 'memory', caption: 'Fixture memory photo', preview_path: 'two.webp', is_cover: true },
  ] }));
  await page.goto('/gallery');
  const categories = page.getByRole('group', { name: 'Album category' });
  const events = categories.getByRole('button', { name: 'Events', exact: true });
  await events.focus();
  await page.keyboard.press('Space');
  await expect(events).toBeFocused();
  await expect(events).toHaveAttribute('aria-pressed', 'true');
  const albums = page.locator('.am-public-album-grid');
  await expect(albums).toContainText('Fixture Event Album');
  await expect(albums).not.toContainText('Fixture Memory Album');
  const year = page.getByRole('combobox', { name: 'Filter albums by year' });
  await year.focus();
  await year.selectOption('2025');
  await expect(albums).toContainText('No matching albums');
  await expect(year).toBeFocused();
});
