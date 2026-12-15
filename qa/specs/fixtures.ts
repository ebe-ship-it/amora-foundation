import { test as base, expect } from '@playwright/test';

const event = {
  id: '00000000-0000-4000-8000-00000000d001',
  name: 'QA fixture community gathering',
  description: 'An isolated event for browser testing only.',
  starts_at: '2099-08-01T15:00:00Z',
  venue: 'Fixture venue',
  price_tzs: 2000,
  guests_allowed: true,
  status: 'published',
};

export const test = base.extend({
  context: async ({ context }, use) => {
    await context.route('**/*', async (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== 'http://127.0.0.1:3030') return route.abort('blockedbyclient');
      if (!url.pathname.startsWith('/api/')) return route.continue();
      if (url.pathname === '/api/session/refresh') return route.fulfill({ status: 401, json: { message: 'Synthetic signed-out user' } });
      if (url.pathname === '/api/rest/v1/rpc/intake_is_open') return route.fulfill({ json: false });
      if (url.pathname === '/api/functions/v1/guest-intake' && route.request().postData()?.includes('name="action"\r\n\r\noptions')) return route.fulfill({ json: { open: false, destination: null, events: [] } });
      if (route.request().method() !== 'GET') return route.fulfill({ status: 403, json: { message: 'No writes in this fixture' } });
      return route.fulfill({ json: url.pathname === '/api/rest/v1/events' ? [event] : [] });
    });
    await use(context);
  },
});
export { expect };
