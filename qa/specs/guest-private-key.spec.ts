import { readFile } from 'node:fs/promises';
import { test, expect } from './fixtures';

test('guest can submit evidence, save key, restore on another visit and read denial', async ({ page }) => {
  const id = '00000000-0000-4000-8000-00000000d001';
  let savedKey = '';
  let status = 'pending';
  await page.route('**/api/functions/v1/guest-intake', async route => {
    const body = route.request().postData() || '';
    const get = (name: string) => body.match(new RegExp('name="' + name + '"\\r\\n\\r\\n([^\\r\\n]+)'))?.[1];
    if (get('action') === 'options') return route.fulfill({ json: { open:true, destination:{number:'123456',recipient:'Fixture recipient',confirmed:true},events:[{id,name:'Fixture guest event',price_tzs:2000}] } });
    if (get('action') === 'payment') {
      savedKey = get('code') || '';
      expect(savedKey).toMatch(/^[a-f0-9]{64}$/);
      expect(get('event')).toBe(id);
      expect(get('name')).toBe('Fixture guest');
      return route.fulfill({json:{submitted:true}});
    }
    if (get('action') === 'status' && get('code') === savedKey) return route.fulfill({json:{name:'Fixture guest',event:'Fixture guest event',amount:2000,status,reason:status==='rejected'?'Transfer not found':null}});
    return route.fulfill({status:404,json:{message:'No matching guest record'}});
  });
  for (const width of [320,390,1440]) {
    await page.setViewportSize({width,height:844});
    await page.goto('/guest');
    await expect(page.locator('#guest-proof')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
  }
  await page.locator('#guest-proof select').selectOption(id);
  await expect(page.locator('#guest-pay')).toContainText('123456');
  await page.locator('#guest-proof input[name=name]').fill('Fixture guest');
  await page.locator('#guest-proof input[type=file]').setInputFiles({name:'fixture.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4\nfixture')});
  await page.getByRole('button',{name:'Submit payment',exact:true}).click();
  await expect(page.locator('.guest-access-key')).toContainText('Awaiting approval');
  const downloadPromise=page.waitForEvent('download');
  await page.getByRole('button',{name:'Download key file'}).click();
  const download=await downloadPromise;
  const path=await download.path();
  expect(path).toBeTruthy();
  expect((await readFile(path!,'utf8')).trim()).toBe(savedKey);
  await page.reload();
  await page.getByLabel('Or upload saved key file').setInputFiles(path!);
  await expect(page.locator('.guest-result')).toContainText('Awaiting approval');
  status='rejected';
  await page.getByRole('button',{name:'Check status',exact:true}).click();
  await expect(page.locator('.guest-result')).toContainText('Payment denied');
  await expect(page.locator('.guest-result')).toContainText('Transfer not found');
  await expect(page.locator('.guest-result').getByRole('button',{name:/Download ticket/})).toHaveCount(0);
});
