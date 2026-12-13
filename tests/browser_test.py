"""Local Amora browser checks. Run with AMORA_URL pointing to npm run preview."""
import os
from pathlib import Path
from urllib.parse import urljoin

from playwright.sync_api import expect, sync_playwright


URL = os.environ.get('AMORA_URL', 'http://127.0.0.1:3000/')


def open_portal(context):
    page = context.new_page()
    page.set_default_timeout(6000)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    assert page.goto(URL).ok
    expect(page.get_by_role('heading', name='Hey, Amina.')).to_be_visible()
    return page, errors


def swipe_left(context, page):
    """Use a touch gesture against the active event card."""
    bounds = page.locator('.coverflow-stage').bounding_box()
    x = bounds['x'] + bounds['width'] * 0.75
    y = bounds['y'] + bounds['height'] * 0.42
    session = context.new_cdp_session(page)
    session.send('Input.dispatchTouchEvent', {
        'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y}],
    })
    for offset in range(20, 161, 20):
        session.send('Input.dispatchTouchEvent', {
            'type': 'touchMove', 'touchPoints': [{'x': x - offset, 'y': y}],
        })
    session.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
    session.detach()


def portal_workflows(browser, width, height, mobile):
    context = browser.new_context(
        viewport={'width': width, 'height': height},
        is_mobile=mobile, has_touch=mobile, accept_downloads=True,
    )
    page, errors = open_portal(context)
    nav = page.get_by_role('navigation', name='Mobile navigation' if mobile else 'Main navigation')
    role = page.get_by_label('Preview role')
    dialog = page.get_by_role('dialog')
    carousel = page.get_by_role('region', name='Upcoming events')
    next_event = carousel.get_by_role('button', name='Next event')
    previous_event = carousel.get_by_role('button', name='Previous event')

    expect(carousel.get_by_role('heading', name='Garden Soirée')).to_be_visible()
    expect(previous_event).to_be_disabled()
    if mobile:
        swipe_left(context, page)
    else:
        carousel.press('ArrowRight')
    expect(carousel.get_by_role('heading', name='Charity Visit')).to_be_visible()
    previous_event.click()
    expect(carousel.get_by_role('heading', name='Garden Soirée')).to_be_visible()
    carousel.get_by_role('button', name='View event').click()
    expect(dialog.get_by_role('heading', name='Garden Soirée')).to_be_visible()
    dialog.get_by_role('button', name='Close dialog').click()
    if mobile:
        next_event.click()
        next_event.click()
    else:
        carousel.press('End')
    expect(next_event).to_be_disabled()
    expect(carousel.get_by_role('heading', name='Suggest an event')).to_be_visible()
    expect(carousel.locator('[aria-hidden=true] button').first).to_have_attribute('data-act', 'event:E2')
    assert carousel.locator('[aria-hidden=true][inert]').count() == 1
    carousel.get_by_role('button', name='Share your idea').click()
    dialog.get_by_label('Event name').fill('Community clean-up')
    dialog.get_by_label('Your idea').fill('Organize a Saturday clean-up.')
    dialog.get_by_role('button', name='Submit idea').click()

    nav.get_by_role('button', name='Giving').click()
    expect(page.locator('.giving-balance')).to_contain_text('85,000')
    history = page.locator('#giving-history')
    giving_status = page.get_by_label('Status', exact=True)
    giving_status.select_option('pending')
    expect(history).to_contain_text('No payments found.')
    expect(page.locator('#giving-results')).to_have_text('0 contributions')
    giving_status.select_option('verified')
    expect(history.locator('.payment-line')).to_have_count(6)
    expect(nav.get_by_role('button', name='Giving')).to_have_attribute('aria-current', 'page')
    history.get_by_role('button', name='Receipt').first.click()
    expect(dialog).to_contain_text('Payment verified')
    expect(dialog.locator('[data-animation="verified-payment"]')).to_have_attribute('data-animation-ready', 'true')
    dialog.get_by_role('button', name='Close dialog').click()

    page.get_by_role('button', name='View pass').click()
    expect(dialog.locator('#passqr')).to_be_visible()
    expect(dialog).to_contain_text('Download and save')
    for label, header in [('PDF', b'%PDF-1.4'), ('PNG', b'\x89PNG')]:
        with page.expect_download() as downloaded:
            dialog.get_by_role('button', name=label).click()
        assert Path(downloaded.value.path()).read_bytes().startswith(header)
    dialog.get_by_role('button', name='Close dialog').click()

    page.get_by_role('button', name='Submit contribution').click()
    dialog.get_by_label('Amount (TZS)').fill('1000')
    dialog.get_by_label('Transaction reference').fill('DEMO0')
    dialog.get_by_role('button', name='Submit for review').click()
    expect(dialog.get_by_role('alert')).to_contain_text('already exists')
    dialog.get_by_label('Transaction reference').fill('TEST-UNIQUE')
    dialog.get_by_role('button', name='Submit for review').click()
    expect(page.locator('.giving-balance')).to_contain_text('85,000')
    assert page.locator('[data-animation="verified-payment"]').count() == 0
    giving_status.select_option('pending')
    expect(history.locator('.payment-line')).to_have_count(1)
    expect(history).to_contain_text('TZS 1,000')
    with page.expect_download() as downloaded:
        page.get_by_role('button', name='CSV').click()
    csv = Path(downloaded.value.path()).read_text()
    assert 'TEST-UNIQUE' in csv and 'DEMO-E1' in csv

    role.select_option('treasurer')
    page.locator('[data-act="review:P6"]').click()
    dialog.get_by_role('button', name='Verify payment').click()
    role.select_option('guest')
    nav.get_by_role('button', name='Giving').click()
    expect(page.locator('.giving-balance')).to_contain_text('25,000')
    expect(page.get_by_role('button', name='View pass')).to_have_count(1)
    nav.get_by_role('button', name='Join').click()
    page.locator('textarea[name=reason]').fill('Volunteer')
    page.locator('textarea[name=skills]').fill('Photography')
    page.get_by_role('button', name='Submit membership request').click()
    expect(page.locator('#content')).to_contain_text('Pending')

    role.select_option('admin')
    page.get_by_role('button', name='Applications').click()
    page.get_by_role('button', name='Approve', exact=True).click()
    page.get_by_role('button', name='Suggestions').click()
    expect(page.get_by_text('Community clean-up', exact=True)).to_be_visible()
    page.get_by_role('button', name='Mark reviewed').click()
    expect(page.locator('#content')).to_contain_text('Reviewed')
    role.select_option('converted member')
    nav.get_by_role('button', name='Giving').click()
    expect(page.locator('.giving-balance')).to_contain_text('25,000')

    role.select_option('staff')
    for first_use in [True, False]:
        page.locator('input[name=code]').fill('DEMO-TICKET-AMINA-001')
        page.get_by_role('button', name='Check ticket').click()
        if first_use:
            dialog.get_by_role('button', name='Confirm entry').click()
        else:
            expect(dialog).to_contain_text('already used')
            dialog.get_by_role('button', name='Close dialog').click()

    role.select_option('member')
    nav.get_by_role('button', name='Membership').click()
    expect(page.get_by_role('region', name='Interactive membership card')).to_be_visible()
    expect(page.get_by_role('heading', name='Rewards & achievements')).to_be_visible()
    page.get_by_role('switch', name='Dark mode').press('Space')
    expect(page.locator('html')).to_have_attribute('data-theme', 'dark')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')

    page.reload()
    expect(page.locator('html')).to_have_attribute('data-theme', 'dark')
    nav.get_by_role('button', name='Giving').click()
    giving_status.select_option('pending')
    expect(history).to_contain_text('TZS 1,000')
    page.get_by_role('button', name='Notifications (unread)').click()
    expect(page.get_by_role('heading', name='Notifications')).to_be_visible()
    assert not errors, errors
    context.close()
    print(f'PASS {width}×{height} — carousel, suggestion, Giving filters and CSV, receipts and passes, '
          'duplicate reference, treasurer verification, guest conversion, duplicate check-in, '
          'membership, and persisted theme and sample data.')


def fallbacks(browser):
    context = browser.new_context(viewport={'width': 320, 'height': 720}, reduced_motion='reduce')
    page, errors = open_portal(context)
    carousel = page.get_by_role('region', name='Upcoming events')
    carousel.press('End')
    expect(carousel.get_by_role('heading', name='Suggest an event')).to_be_visible()
    expect(carousel.get_by_role('group')).to_have_count(1)
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.get_by_label('Preview role').select_option('guest')
    page.get_by_role('button', name='Notifications', exact=True).click()
    expect(page.get_by_text('You’re all caught up.')).to_be_visible()
    assert page.locator('[data-animation="empty-notifications"] canvas').count() == 0
    assert not errors, errors
    context.close()

    context = browser.new_context(service_workers='block', reduced_motion='reduce')
    context.route('**/assets/UpcomingEvents-*.js', lambda route: route.abort())
    page, errors = open_portal(context)
    page.locator('#eventsCarousel').get_by_role('button', name='Share your idea').click()
    expect(page.get_by_role('dialog')).to_have_accessible_name('Suggest an event')
    assert not errors, errors
    context.close()
    print('PASS 320px reduced motion and scroll-snap fallback with the animation chunk blocked.')


def optional_animations(browser):
    context = browser.new_context()
    page, errors = open_portal(context)
    page.get_by_label('Preview role').select_option('guest')
    page.get_by_role('button', name='Notifications', exact=True).click()
    expect(page.get_by_text('You’re all caught up.')).to_be_visible()
    expect(page.locator('[data-animation="empty-notifications"]')).to_have_attribute('data-animation-ready', 'true')
    assert not errors, errors
    context.close()
    print('PASS original dotLottie assets play locally on verified receipts and empty notifications.')


def offline_shell(browser):
    context = browser.new_context()
    page, errors = open_portal(context)
    page.evaluate('navigator.serviceWorker.ready')
    page.reload()
    page.wait_for_function('navigator.serviceWorker.controller !== null')
    context.set_offline(True)
    page.reload()
    expect(page.get_by_role('heading', name='Hey, Amina.')).to_be_visible()
    carousel = page.get_by_role('region', name='Upcoming events')
    carousel.press('End')
    expect(carousel.get_by_role('heading', name='Suggest an event')).to_be_visible()
    assert not errors, errors
    context.close()
    print('PASS application shell and upcoming events with the browser offline after first load.')


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(
        executable_path=os.environ.get('CHROMIUM', '/usr/bin/chromium'), args=['--no-sandbox'],
    )
    portal_workflows(browser, 1440, 960, mobile=False)
    portal_workflows(browser, 390, 844, mobile=True)
    fallbacks(browser)
    optional_animations(browser)
    offline_shell(browser)

    standalone = browser.new_page()
    assert standalone.goto(urljoin(URL, 'amora-preview.html')).ok
    expect(standalone.get_by_role('heading', name='Hey, Amina.')).to_be_visible()
    standalone.get_by_role('navigation', name='Main navigation').get_by_role('button', name='Giving').click()
    expect(standalone.locator('.balance')).to_contain_text('85,000')
    print('PASS original self-contained prototype served from the build.')
    browser.close()
