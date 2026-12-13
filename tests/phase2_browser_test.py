"""Phase 2 local Chromium coverage and optional screenshot capture."""
import io
import os
from pathlib import Path

from PIL import Image, ImageDraw
from playwright.sync_api import expect, sync_playwright

URL = os.getenv('AMORA_URL', 'http://127.0.0.1:3000/')
DEV = os.getenv('AMORA_DEV_URL', 'http://127.0.0.1:3001/')
SCREENSHOTS = os.getenv('AMORA_SCREENSHOTS')


def capture(page, name, locator=None):
    if not SCREENSHOTS:
        return
    directory = Path(SCREENSHOTS)
    directory.mkdir(parents=True, exist_ok=True)
    pixels = locator.screenshot(animations='disabled') if locator else page.screenshot(animations='disabled')
    Image.open(io.BytesIO(pixels)).save(directory / f'{name}.webp', quality=87, method=5)


def fixture(name, color):
    image = Image.new('RGB', (480, 340), color)
    draw = ImageDraw.Draw(image)
    draw.rectangle((50, 45, 430, 295), outline='white', width=8)
    draw.text((132, 156), 'TEST FIXTURE', fill='white', stroke_width=1)
    output = io.BytesIO()
    image.save(output, 'PNG')
    return {'name': name + '.png', 'mimeType': 'image/png', 'buffer': output.getvalue()}


def load(context):
    page = context.new_page()
    page.set_default_timeout(12000)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    assert page.goto(URL).ok
    expect(page.get_by_role('heading', name='Hey, Amina.')).to_be_visible()
    return page, errors


def desktop(browser):
    context = browser.new_context(viewport={'width': 1440, 'height': 960}, accept_downloads=True)
    page, errors = load(context)
    nav = page.get_by_role('navigation', name='Main navigation')
    role = page.get_by_label('Preview role')
    coverflow = page.get_by_role('region', name='Upcoming events')
    expect(coverflow.get_by_role('heading', name='Garden Soirée')).to_be_visible()
    expect(coverflow.get_by_role('button', name='View pass')).to_be_visible()
    capture(page, '01-smoothui-member')
    role.select_option('guest')
    expect(coverflow.get_by_role('button', name='Submit contribution')).to_be_visible()
    coverflow.press('End')
    expect(coverflow.get_by_role('heading', name='Suggest an event')).to_be_visible()

    role.select_option('admin')
    page.get_by_role('button', name='Gallery Management').click()
    page.get_by_role('button', name='Create album').click()
    page.get_by_label('Album title').fill('Browser test tiles')
    page.get_by_label('Category').select_option('charity')
    page.get_by_label('Album date').fill('2026-03-15')
    page.get_by_label('Linked event').select_option('E1')
    page.get_by_label('Description').fill('Geometric fixtures for testing album workflows.')
    upload = page.get_by_label('Upload photographs')
    upload.set_input_files([fixture('green', '#165843'), fixture('brown', '#793d34'), fixture('blue', '#154462')])
    expect(page.get_by_label('Caption for photo 3')).to_be_visible()
    for i, caption in enumerate(['Green test tile', 'Brown test tile', 'Blue test tile'], 1):
        page.get_by_label(f'Caption for photo {i}').fill(caption)
    page.get_by_text('Featured', exact=True).first.click()
    expect(page.get_by_role('checkbox', name='Featured').first).to_be_checked()
    page.get_by_text('Allow download', exact=True).first.click()
    expect(page.get_by_role('checkbox', name='Allow download').first).to_be_checked()
    page.get_by_role('radio', name='Cover photo').nth(1).check()
    page.get_by_role('button', name='Move photo 2 up').click()
    expect(page.get_by_label('Caption for photo 1')).to_have_value('Brown test tile')
    page.get_by_role('button', name='Save draft', exact=True).click()
    expect(page.get_by_text('Draft saved on this device.')).to_be_visible()
    role.select_option('visitor')
    expect(page.get_by_text('No approved Amora photographs have been published on this device.')).to_be_visible()

    role.select_option('admin')
    page.get_by_role('button', name='Gallery Management').click()
    page.get_by_role('button', name='Browser test tiles · Draft').click()
    expect(page.get_by_role('checkbox', name='Featured').nth(1)).to_be_checked()
    expect(page.get_by_role('checkbox', name='Allow download').nth(1)).to_be_checked()
    page.get_by_role('switch', name='I confirm these photographs are approved for this demo album.').press('Space')
    page.get_by_role('button', name='Publish album', exact=True).click()
    expect(page.get_by_text('Album published on this device.')).to_be_visible()
    capture(page, '02-gallery-management')

    role.select_option('visitor')
    expect(page.get_by_role('heading', name='Featured photographs')).to_be_visible()
    expect(page.get_by_role('button', name='Profile')).to_have_count(0)
    page.get_by_label('Category').select_option('memory')
    expect(page.get_by_text('No albums match these filters.')).to_be_visible()
    page.get_by_label('Category').select_option('charity')
    page.get_by_label('Year').select_option('2026')
    page.get_by_role('combobox', name='Event', exact=True).select_option('E1')
    expect(page.get_by_role('img', name='Brown test tile')).to_be_visible()
    page.get_by_role('link', name='Open album').click()
    stack = page.get_by_role('region', name='Foundation photo stack')
    expect(stack.get_by_role('button', name='View photo: Brown test tile')).to_be_visible()
    page.get_by_role('button', name='Next stacked photo').click()
    expect(stack.get_by_role('button', name='View photo: Green test tile')).to_be_visible()
    stack.get_by_role('button', name='View photo: Green test tile').click()
    viewer = page.get_by_role('dialog', name='Full-screen photo viewer')
    expect(viewer).to_be_visible()
    with page.expect_download() as downloaded:
        viewer.get_by_role('link', name='Save photo').click()
    assert Path(downloaded.value.path()).read_bytes().startswith(b'\x89PNG')
    viewer.press('ArrowRight')
    expect(viewer.get_by_text('Blue test tile')).to_be_visible()
    expect(viewer.get_by_role('link', name='Save photo')).to_have_count(0)
    viewer.press('Escape')

    page.get_by_role('link', name='Open cinematic impact story').click()
    frame = page.frame_locator('iframe[title^="Codrops"]')
    expect(frame.locator('body')).not_to_have_class('loading')
    expect(frame.locator('.carousel__cell').first).to_be_visible()
    before = frame.locator('.carousel').first.evaluate('(ring) => ring.style.transform')
    frame.locator('body').evaluate('() => window.scrollTo(0, 365)')
    page.wait_for_timeout(1450)
    after = frame.locator('.carousel').first.evaluate('(ring) => ring.style.transform')
    assert before != after, (before, after)
    page.get_by_role('link', name='Back to album').click()
    page.get_by_role('link', name='Back to gallery').click()
    page.get_by_role('button', name='Open 3D gallery').click()
    expect(page.get_by_role('img', name='Rotating cylindrical image gallery')).to_be_visible()
    expect(page.get_by_role('status').filter(has_text='Loading the 3D gallery')).to_have_count(0)
    page.get_by_role('button', name='Pause rotation').click()
    expect(page.get_by_role('button', name='Resume rotation')).to_be_visible()

    role.select_option('admin')
    page.get_by_role('button', name='Gallery Management').click()
    page.get_by_role('button', name='Browser test tiles · Published').click()
    page.get_by_role('button', name='Remove photo 3').click()
    page.get_by_role('button', name='Unpublish and save draft').click()
    expect(page.get_by_text('Draft saved on this device.')).to_be_visible()
    role.select_option('visitor')
    expect(page.get_by_role('link', name='Open album')).to_have_count(0)
    page.get_by_role('button', name='Preview motion with vendor samples').click()
    expect(page.get_by_text('These are publisher demonstration images supplied with ThreeUI.', exact=False)).to_be_visible()
    capture(page, '03-gallery-sample', page.locator('#phase2'))
    page.get_by_role('button', name='Open 3D gallery').click()
    expect(page.get_by_role('status').filter(has_text='Loading the 3D gallery')).to_have_count(0)
    capture(page, '04-threeui-gallery', page.locator('.immersive-gallery'))
    capture(page, '05-aceternity-stack', page.get_by_role('region', name='Foundation photo stack'))
    page.get_by_role('button', name='Open sample recap').click()
    sample = page.frame_locator('iframe[title^="Codrops"]')
    expect(sample.locator('body')).not_to_have_class('loading')
    sample.locator('body').evaluate('() => window.scrollTo(0, 245)')
    page.wait_for_timeout(900)
    capture(page, '06-codrops-recap', page.locator('.recap-frame-wrap'))

    role.select_option('member')
    nav.get_by_role('button', name='Membership', exact=True).click()
    expect(page.get_by_role('region', name='Interactive membership card')).to_be_visible()
    capture(page, '07-membership')
    ordered = ['Rewards & achievements', 'Progress toward certificates', 'Earned certificates', 'Leadership recognition', 'Gifts']
    assert page.locator('.member-experience section > h2').all_text_contents() == ordered
    card = page.locator('.member-card-drag')
    card.scroll_into_view_if_needed()
    box = card.bounding_box()
    page.mouse.move(box['x'] + 100, box['y'] + 100)
    page.mouse.down()
    page.mouse.move(box['x'] + 170, box['y'] + 100, steps=6)
    page.mouse.up()
    page.get_by_role('button', name='Flip card').click()
    expect(page.get_by_role('button', name='Flip card')).to_have_attribute('aria-pressed', 'true')
    expect(page.get_by_text('Membership details')).to_be_visible()
    for label, signature in [('Save card PDF', b'%PDF'), ('Save card PNG', b'\x89PNG')]:
        with page.expect_download() as downloaded:
            page.get_by_role('button', name=label).click()
        assert Path(downloaded.value.path()).read_bytes().startswith(signature)
    page.get_by_role('button', name='Flip card').click()
    page.get_by_role('button', name='First Giving Unlocked').click()
    award = page.get_by_role('dialog', name='First Giving')
    expect(award.locator('[data-animation="award-badge"]')).to_have_attribute('data-animation-ready', 'true')
    capture(page, '08-award-reveal', award)
    award.get_by_role('button', name='Close').click()
    page.get_by_role('button', name='Reveal certificate').click()
    certificate = page.get_by_role('dialog', name='Consistent Giver')
    expect(certificate.locator('[data-animation="certificate"]')).to_have_attribute('data-animation-ready', 'true')
    with page.expect_download() as now:
        certificate.get_by_role('button', name='Download PNG').click()
    assert Path(now.value.path()).read_bytes().startswith(b'\x89PNG')
    certificate.get_by_role('button', name='Close').click()
    page.get_by_role('button', name='View Woven Cloth').click()
    woven = page.frame_locator('iframe[title^="Woven Cloth"]')
    expect(woven.locator('body')).to_have_attribute('data-threeui-ready', '')
    assert woven.locator('#cloth').evaluate('(canvas) => canvas.width > 300 && canvas.height > 150')
    woven.locator('#cloth').evaluate('(canvas) => canvas.getContext("webgl2") !== null')
    page.wait_for_timeout(650)
    capture(page, '09-woven-cloth', page.locator('.woven-frame'))
    assert not errors, errors
    context.close()
    print('PASS desktop gallery management, role visibility, filters, viewers, actual 3D rendering, original Codrops scroll transforms, membership drag/flip, awards, documents and Woven Cloth.')


def mobile(browser):
    context = browser.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, reduced_motion='reduce')
    page, errors = load(context)
    nav = page.get_by_role('navigation', name='Mobile navigation')
    nav.get_by_role('button', name='Gallery').click()
    page.get_by_role('button', name='Preview motion with vendor samples').click()
    expect(page.get_by_text('You can browse all photographs in the list below.')).to_be_visible()
    page.get_by_role('button', name='View photo: ThreeUI publisher sample 1').last.click()
    viewer = page.get_by_role('dialog', name='Full-screen photo viewer')
    figure = viewer.locator('figure').bounding_box()
    x, y = figure['x'] + figure['width'] * 0.75, figure['y'] + figure['height'] * 0.45
    touch = context.new_cdp_session(page)
    touch.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y}]})
    for offset in range(20, 121, 20):
        touch.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x - offset, 'y': y}]})
    touch.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
    touch.detach()
    expect(viewer.get_by_text('ThreeUI publisher sample 2')).to_be_visible()
    viewer.get_by_role('button', name='Close photo viewer').click()
    page.get_by_role('switch', name='Dark mode').press('Space')
    nav.get_by_role('button', name='Membership').click()
    expect(page.get_by_role('region', name='Interactive membership card')).to_be_visible()
    expect(page.get_by_role('button', name='View Woven Cloth')).to_have_count(0)
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    capture(page, '10-mobile-dark-membership')
    assert not errors, errors
    context.close()
    print('PASS mobile dark layout, reduced-motion gallery fallback and photo viewer swipe.')


def showcase(browser):
    context = browser.new_context(viewport={'width': 1440, 'height': 960}, service_workers='block')
    page = context.new_page()
    page.set_default_timeout(12000)
    page.goto(DEV + '?showcase')
    expect(page.get_by_role('heading', name='Amora component showcase')).to_be_visible()
    lottie_buttons = page.get_by_role('button', name='Play ', exact=False)
    assert lottie_buttons.count() == 15
    for button in lottie_buttons.all():
        name = button.inner_text().removeprefix('Play ')
        button.click()
        expect(page.locator(f'[data-animation="{name}"]')).to_have_attribute('data-animation-ready', 'true')
    capture(page, '11-lottie-states', lottie_buttons.nth(6).locator('..'))
    rive = page.locator('[data-rive]').filter(visible=True)
    for name in ['toggle', 'checkmark-box', 'kellia-button', 'ryuhei-button', 'download-progress', 'interactive-progress']:
        sample = page.locator('section').filter(has=page.get_by_role('heading', name=name, exact=True))
        control = sample.locator(f'[data-rive="{name}"]')
        control.scroll_into_view_if_needed()
        expect(control).to_have_attribute('data-rive-ready', 'true')
        if name == 'download-progress':
            sample.get_by_role('slider').fill('56')
            expect(control).to_have_attribute('data-rive-value', '56')
        else:
            sample.get_by_role('button').click()
            expect(control).to_have_attribute('data-rive-value', 'true')
    assert rive.count() >= 6
    capture(page, '12-rive-controls', page.locator('[data-rive="download-progress"]').last.locator('..'))
    for variant in ['cta', 'browse', 'save', 'approve', 'primary', 'member']:
        sample = page.get_by_role('button', name=f'Try {variant}')
        sample.click()
        expect(page.locator('section').filter(has=sample).get_by_text('Activated 1 time')).to_be_visible()
    for variant in ['check', 'menuCheck', 'approvalSwitch', 'pinkSwitch']:
        sample = page.get_by_label(f'Sample {variant}', exact=True)
        sample.press('Space')
        expect(sample).to_be_checked()
    assert page.locator('[data-universe]').count() >= 17
    context.close()
    print('PASS development showcase: all 15 dotLottie files rendered, all six Rive artboards loaded and changed inputs, all 17 Uiverse variants mounted with button/keyboard checks.')


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(
        executable_path=os.getenv('CHROMIUM', '/usr/bin/chromium'),
        args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
    )
    desktop(browser)
    mobile(browser)
    showcase(browser)
    browser.close()
