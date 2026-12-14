import { readFileSync } from 'node:fs';
import { test, expect } from './fixtures';

test('payment review returns focus and keeps the independent transfer gate', async ({ page }, testInfo) => {
  const payer = { id: '00000000-0000-4000-8000-000000000001', full_name: 'Fixture Payer', kind: 'member', status: 'active' };
  const treasurer = { ...payer, id: '00000000-0000-4000-8000-000000000002', auth_id: 'treasury-fixture', login_id: 'AMR-FIXTURE', full_name: 'Fixture Treasurer' };
  const proof = {
    id: '00000000-0000-4000-8000-000000000003', person_id: payer.id, purpose: 'Fixture contribution',
    created_at: '2026-12-10T12:00:00Z', status: 'submitted', suggested_amount_tzs: 5000,
    suggested_date: '2026-12-10', suggested_reference: 'QA-TRANSFER',
  };
  const image = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4//8/AAX+Av4N70a4AAAAAElFTkSuQmCC', 'base64');
  const signedPath = '/storage/v1/object/sign/payment-evidence/' + proof.id + '/evidence';
  const approvals: Record<string, unknown>[] = [];
  const rpc: Record<string, unknown> = {
    portal_session_is_valid: true, portal_roles: ['treasurer'], has_role: true, intake_is_open: false,
    member_payments_open: false, treasurer_event_parties: [],
  };

  // Serve a synthetic session and only the approved operations needed by the fixture.
  await page.route('**/api/**', async route => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    if (path.endsWith('/session/refresh')) return route.fulfill({ json: { expiresAt: 4102444800000 } });
    if (path.endsWith('/auth/v1/user')) return route.fulfill({ json: { id: treasurer.auth_id, factors: [] } });
    if (path.endsWith('/rpc/review_payment_proof')) {
      approvals.push(request.postDataJSON());
      proof.status = 'verified';
      return route.fulfill({ json: true });
    }
    if (path.includes('/rpc/')) return route.fulfill({ json: rpc[path.split('/').at(-1)!] ?? [] });
    if (path.endsWith('/rest/v1/people')) return route.fulfill({ json: url.searchParams.has('auth_id') ? [treasurer] : [treasurer, payer] });
    if (path.endsWith('/rest/v1/payment_proofs')) return route.fulfill({ json: [proof] });
    if (path === '/api' + signedPath) {
      if (request.method() === 'POST') return route.fulfill({ json: { signedURL: signedPath + '?token=fixture' } });
      return route.fulfill({ contentType: 'image/png', body: image });
    }
    return route.fallback();
  });

  await page.goto('/member#Payment%20queue');
  const row = page.locator('.treasury-receipt-row').filter({ hasText: payer.full_name });
  await expect(row).toBeVisible();
  const isMobile = testInfo.project.name.includes('mobile');
  const detail = isMobile ? page.getByRole('dialog', { name: 'Payment review' }) : page.locator('.am-treasury-detail');
  if (isMobile) {
    await row.click();
    await detail.getByRole('button', { name: 'Back to payment list' }).click();
    await expect(detail).toHaveCount(0);
    await expect(row).toBeFocused();
    await page.keyboard.press('Enter');
  } else {
    const sidebar = await page.locator('#workspace-navigation').boundingBox();
    const toolbar = await page.locator('.am-shell-header').boundingBox();
    const heading = await page.getByRole('heading', { name: 'Payment verification', level: 1 }).boundingBox();
    expect(sidebar).not.toBeNull();
    expect(toolbar).not.toBeNull();
    expect(heading).not.toBeNull();
    expect(heading!.x).toBeGreaterThanOrEqual(sidebar!.x + sidebar!.width);
    expect(heading!.y).toBeGreaterThanOrEqual(toolbar!.y + toolbar!.height);
  }
  await expect(detail.getByRole('heading', { name: payer.full_name })).toBeVisible();

  const receipt = detail.getByRole('img', { name: 'Submitted payment evidence' });
  await expect(receipt).toBeVisible();
  await expect.poll(() => receipt.evaluate(img => (img as HTMLImageElement).naturalWidth)).toBe(1);
  const download = page.waitForEvent('download');
  await detail.getByRole('link', { name: 'Download receipt', exact: true }).click();
  expect(readFileSync((await (await download).path())!)).toEqual(image);

  const approve = detail.getByRole('button', { name: 'Approve', exact: true });
  await expect(approve).toBeDisabled();
  await detail.getByRole('checkbox', { name: 'I checked this payment in the M-Pesa records.' }).check();
  await expect(approve).toBeDisabled();
  expect(approvals).toHaveLength(0);
  await detail.getByLabel('Time (EAT)').fill('15:21');
  await expect(approve).toBeEnabled();
  await approve.click();
  await expect(detail.getByRole('heading', { name: 'Approved', exact: true })).toBeVisible();
  expect(approvals).toEqual([{
    p_id: proof.id, p_amount: 5000, p_reference: 'QA-TRANSFER', p_paid_at: '2026-12-10T12:21:00.000Z',
  }]);
});
