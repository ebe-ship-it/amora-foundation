// Intentionally read-only until the approved production portal has been recovered.
type PublicEvent = { name: string; description: string; venue: string | null; starts_at: string | null; price_tzs: number };
type PublicCampaign = { name: string; goal_tzs: number };
type Announcement = { title: string; message: string };

function element<K extends keyof HTMLElementTagNameMap>(tag: K, value = '', className = '') {
  const node = document.createElement(tag);
  node.textContent = value;
  if (className) node.className = className;
  return node;
}

export function mountLiveLaunch(host: HTMLElement) {
  const url = import.meta.env.VITE_SUPABASE_URL?.replace(/\/$/, '');
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  const valid = typeof url === 'string' && /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)
    && typeof key === 'string' && key.startsWith('sb_publishable_');
  const header = element('header', '', 'app-header');
  header.append(element('strong', 'AMORA Foundation', 'brand'));
  const main = element('main', '', 'wrap');
  const welcome = element('section', '', 'card');
  welcome.append(element('p', 'FOR THE YOUTH FOR FUTURE', 'eyebrow'), element('h1', 'Welcome to AMORA.'));
  welcome.append(element('p', 'The foundation is preparing its secure member and guest portal. Registration and contribution submissions are not available yet.'));
  main.append(welcome);
  const notice = element('p', 'Checking public foundation information…', 'notice section');
  notice.setAttribute('role', 'status');
  main.append(notice);
  const content = element('div', '', 'stack section');
  main.append(content);
  host.replaceChildren(header, main);

  async function request<T>(path: string, body?: Record<string, unknown>): Promise<T> {
    if (!valid) throw new Error('The public backend configuration is missing.');
    const response = await fetch(url + '/rest/v1/' + path, {
      method: body ? 'POST' : 'GET',
      headers: { apikey: key, Accept: 'application/json', ...(body ? {'Content-Type': 'application/json'} : {}) },
      ...(body ? {body: JSON.stringify(body)} : {}),
      cache: 'no-store', credentials: 'omit', redirect: 'error',
    });
    if (!response.ok) throw new Error('Public backend unavailable.');
    return response.json() as Promise<T>;
  }
  function section(title: string, empty: string, items: HTMLElement[]) {
    const node = element('section', '', 'card');
    node.append(element('h2', title));
    if (!items.length) node.append(element('p', empty, 'empty'));
    else items.forEach(item => node.append(item));
    return node;
  }
  const format = new Intl.NumberFormat('en-TZ', {maximumFractionDigits:0});
  const dateFormat = new Intl.DateTimeFormat('en-GB', {dateStyle:'medium', timeStyle:'short',timeZone:'Africa/Dar_es_Salaam'});
  async function load() {
    notice.textContent = 'Checking public foundation information…';
    try {
      const [events, campaigns, announcements, intake] = await Promise.all([
        request<PublicEvent[]>('events?select=name,description,venue,starts_at,price_tzs&status=eq.published&order=starts_at.asc.nullslast&limit=50'),
        request<PublicCampaign[]>('campaigns?select=name,goal_tzs&published=eq.true&limit=50'),
        request<Announcement[]>('announcements?select=title,message&published=eq.true&order=created_at.desc&limit=20'),
        request<boolean>('rpc/intake_is_open', {}),
      ]);
      const eventRows = events.map(event => {
        const row = element('article', '', 'line');
        const copy = element('div');
        copy.append(element('h3', event.name), element('p', event.description, 'muted'));
        if (event.venue) copy.append(element('p', event.venue, 'muted'));
        if (event.starts_at && !Number.isNaN(Date.parse(event.starts_at))) copy.append(element('p', dateFormat.format(new Date(event.starts_at)), 'muted'));
        row.append(copy, element('strong', event.price_tzs === 0 ? 'Free' : format.format(event.price_tzs) + ' TZS', 'green'));
        return row;
      });
      const campaignRows = campaigns.map(campaign => {
        const row = element('article', '', 'line');
        row.append(element('h3', campaign.name), element('strong', 'Goal: ' + format.format(campaign.goal_tzs) + ' TZS', 'green'));
        return row;
      });
      const announcementRows = announcements.map(item => {
        const row = element('article', '', 'section');
        row.append(element('h3', item.title), element('p', item.message));
        return row;
      });
      content.replaceChildren(section('Upcoming events', 'No events have been published yet.', eventRows), section('Fundraising campaigns', 'No campaigns have been published yet.', campaignRows), section('Announcements', 'No announcements have been published yet.', announcementRows));
      notice.textContent = intake === false ? 'Connected to the foundation database. Account intake is closed.' : 'Connected to the foundation database. This public page remains read-only.';
    } catch {
      content.replaceChildren();
      notice.textContent = 'Foundation information is currently unavailable. No demonstration data has been substituted.';
      const retry = element('button', 'Try again');
      retry.type = 'button';
      retry.addEventListener('click', () => { void load(); });
      content.append(retry);
    }
  }
  // Do not retain a previous demo worker or let its cache impersonate this site.
  if ('serviceWorker' in navigator) {
    void navigator.serviceWorker.getRegistrations().then(async registrations => {
      for (const registration of registrations) {
        if (registration.scope === new URL('./', location.href).href && registration.active?.scriptURL === new URL('./sw.js', location.href).href) await registration.unregister();
      }
    }).catch(() => {});
  }
  if ('caches' in window) void caches.keys().then(keys => Promise.all(keys.filter(name => name.startsWith('amora-demo-shell-')).map(name => caches.delete(name)))).catch(() => {});
  void load();
}
