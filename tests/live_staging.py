"""Exercise the bundled Worker against a disposable Supabase project.

Requires the local CLI's status JSON, the live build, Docker and Playwright.
All writes are restricted to the local AMORA stack.
"""
import base64
import datetime
import io
import json
import os
import secrets
import uuid
import hashlib
import re
import subprocess
import time
import urllib.request
from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace
from urllib.parse import urlparse

from PIL import Image, ImageDraw
from playwright.sync_api import expect, sync_playwright

CONFIG = json.loads(Path(os.environ["AMORA_SUPABASE_STATUS"]).read_text())
API = CONFIG["API_URL"].rstrip("/")
SERVICE = CONFIG["SERVICE_ROLE_KEY"]
ANON = CONFIG.get("ANON_KEY") or CONFIG["PUBLISHABLE_KEY"]
DB = CONFIG["DB_URL"]
ORIGIN = "http://127.0.0.1:3000"
assert urlparse(API).hostname in {"127.0.0.1", "localhost"}
assert urlparse(DB).hostname in {"127.0.0.1", "localhost"}
PASSWORD = "Fixture!" + secrets.token_urlsafe(20)
FIXTURE_EVENT = "00000000-0000-4000-8000-00000000a001"


def create_identity(login, name, roles):
    profile = {"email": login.lower() + "@accounts.amora.invalid", "password": PASSWORD, "email_confirm": True,
               "app_metadata": {"amora_issued": True}}
    req = urllib.request.Request(API + "/auth/v1/admin/users", data=json.dumps(profile).encode(), headers={
        "Authorization": "Bearer " + SERVICE, "apikey": SERVICE, "Content-Type": "application/json",
    })
    with urllib.request.urlopen(req, timeout=10) as response:
        user = json.load(response)["id"]
    assert len(user) == 36 and all(c in "0123456789abcdef-" for c in user)
    sql = f"insert into public.people (auth_id,login_id,full_name,kind,status,must_change_password) values ('{user}','{login}','{name}','member','active',false);"
    for role in roles:
        sql += f"insert into public.user_roles (user_id,role) values ('{user}','{role}');"
    run_sql(sql)
    return user


def run_sql(sql):
    subprocess.run(["docker", "exec", "-i", "supabase_db_amora-redesign", "psql", "-q", "-U", "postgres",
                    "-d", "postgres", "-v", "ON_ERROR_STOP=1"], input=sql, text=True, check=True)


def browser_request(page, path, body=None):
    # Chromium allows Secure cookies on a trustworthy loopback origin.
    # Run these requests in the page so its cookie rules match the application.
    result = page.evaluate("""async ([path, body]) => {
      const response = await fetch(path, {
        method: body === null ? 'GET' : 'POST',
        headers: {'X-Amora-Request':'1','Content-Type':'application/json'},
        body: body === null ? undefined : JSON.stringify(body),
      });
      const text = await response.text();
      return {ok:response.ok,status:response.status,data:text ? JSON.parse(text) : null};
    }""", [path, body])
    return SimpleNamespace(ok=result["ok"], status=result["status"], json=lambda:result["data"])


def rpc(page, name, body=None):
    return browser_request(page, "/api/rest/v1/rpc/" + name, body or {})


def must_succeed(result, name):
    if not result.ok:
        data = result.json()
        message = data.get("message", "") if isinstance(data, dict) else ""
        raise AssertionError(f"{name} failed with HTTP {result.status} {message[:220]}")


def authenticate(browser, path, login):
    permissions = ["camera"] if path == "/staff" else []
    context = browser.new_context(viewport={"width": 1440, "height": 900}, reduced_motion="reduce", permissions=permissions)
    if path == "/staff":
        context.add_init_script("delete window.BarcodeDetector")
    page = context.new_page()
    page.on("dialog", lambda dialog: dialog.accept())
    page.goto(ORIGIN + path)
    page.get_by_label("AMORA membership ID", exact=True).fill(login)
    page.locator('input[name="password"]').fill(PASSWORD)
    page.get_by_role("button", name="Sign in", exact=True).click()
    expect(page.get_by_role("button", name="Sign out")).to_be_visible(timeout=15000)
    return context, page


def settings(page, operation, **details):
    return browser_request(page, "/api/functions/v1/issued-accounts", {
        "action": "payment_settings", "operation": operation, "current": PASSWORD, **details
    })


def stage_camera_capture(qr_png, path):
    width, height = 960, 540
    with Image.open(io.BytesIO(qr_png)) as qr:
        qr = qr.convert("L").resize((384, 384), Image.Resampling.NEAREST)
        frame = Image.new("L", (width, height), "white")
        frame.paste(qr, ((width - qr.width) // 2, (height - qr.height) // 2))
    pixels = frame.tobytes() + bytes([128]) * (width * height // 2)
    header = f"YUV4MPEG2 W{width} H{height} F10:1 Ip A1:1 C420jpeg\n".encode()
    path.write_bytes(header + (b"FRAME\n" + pixels) * 4)


def upload_fixture(page, image):
    return page.evaluate("""async ([event,png]) => {
        const form = new FormData();
        form.set('event', event);
        form.set('evidence', new Blob([Uint8Array.from(atob(png), c => c.charCodeAt(0))], {type:'image/png'}), 'proof.png');
        const response = await fetch('/api/functions/v1/member-proof', {
            method:'POST', headers:{'X-Amora-Request':'1'}, body:form
        });
        return response.status;
    }""", [FIXTURE_EVENT, base64.b64encode(image).decode()])


def attendance(page, event):
    response = rpc(page, "event_attendance", {"p_event": event})
    must_succeed(response, "Read event attendance")
    return response.json()


def check_admission_race(browser, scanner, administrator, staff, paid_ticket):
    second = create_identity("AMR-GATETEST", "Fixture Gate Staff", ["staff"])
    event = "00000000-0000-4000-8000-00000000a002"
    token = "00000000-0000-4000-8000-00000000b001"
    revoked = "00000000-0000-4000-8000-00000000b002"
    run_sql(f"""
      insert into public.events (id,name,starts_at,price_tzs,capacity,status)
      values ('{event}','Free fixture',now()+interval '2 days',0,10,'published');
      insert into public.event_staff_assignments (event_id,user_id)
      values ('{event}','{staff}'),('{event}','{second}');
      insert into public.event_tickets (person_id,event_id,token)
      select id,'{event}','{token}' from public.people where login_id='AMR-PAYERTEST';
      insert into public.event_tickets (person_id,event_id,token,revoked_at)
      select id,'{event}','{revoked}',now() from public.people where login_id='AMR-OTHERTEST';
    """)
    scanner.reload()
    selector = scanner.get_by_label("Event",exact=True)
    selector.select_option(FIXTURE_EVENT)
    assert selector.evaluate("""node => Boolean(node.compareDocumentPosition(
      document.querySelector('.scanner-stage')) & Node.DOCUMENT_POSITION_FOLLOWING)""")
    scanner.get_by_text("Enter a code by hand",exact=True).click()
    token_input = scanner.get_by_label("QR ticket identifier")
    token_input.fill(paid_ticket)
    selector.select_option(event)
    expect(token_input).to_have_value("")
    expect(scanner.get_by_text("Event changed. Scan a ticket for the selected event.")).to_be_visible()
    gate_context, gate = authenticate(browser, "/staff", "AMR-GATETEST")
    assert not rpc(gate, "event_attendance", {"p_event": FIXTURE_EVENT}).ok
    assert not rpc(gate, "staff_scan", {"p_token": paid_ticket, "p_event": FIXTURE_EVENT, "p_admit": True}).ok
    for code, expected in [(paid_ticket, "wrong_event"), (revoked, "revoked"), (event, "invalid")]:
        check = rpc(gate, "staff_scan", {"p_token":code, "p_event":event, "p_admit":True})
        must_succeed(check, "Classify a rejected ticket")
        assert check.json()[0]["result"] == expected
    before = attendance(gate, event)
    assert before["admitted"] == 0 and before["revoked"] == 1 and before["valid"] == 1
    # Launch both requests in independently authenticated browser contexts on the same clock tick.
    start = int(time.time() * 1000) + 500
    for page in (scanner, gate):
        page.evaluate("""([start, event, token]) => {
            window.admissionResult = new Promise(resolve => setTimeout(resolve, start - Date.now()))
                .then(() => fetch('/api/rest/v1/rpc/staff_scan', {
                    method:'POST',headers:{'Content-Type':'application/json','X-Amora-Request':'1'},
                    body:JSON.stringify({p_event:event,p_token:token,p_admit:true})
                })).then(response => response.json()).then(data => data[0].result);
        }""", [start, event, token])
    attempts = [page.evaluate("window.admissionResult") for page in (scanner, gate)]
    assert sorted(attempts) == ["admitted", "already_used"], attempts
    gate.reload()
    expect(gate.get_by_role("button", name="Sign out")).to_be_visible()
    for page in (scanner, gate, administrator):
        totals = attendance(page, event)
        assert totals["admitted"] == 1 and totals["duplicates"] == 1 and totals["valid"] == 0
        assert totals["issued"] == 2 and totals["invalid"] == 3
        results = [entry["result"] for entry in totals["recent"]]
        assert sorted(results) == ["admitted", "already_used", "invalid", "revoked", "wrong_event"]
        if page is administrator:
            assert any(entry["attendee"] == "Fixture Payer" and entry["ticket_id"] for entry in totals["recent"])
        else:
            assert all(entry[field] is None for entry in totals["recent"]
                       for field in ("ticket_id","attendee","staff","admitted_at"))
    # An outstanding session must lose its operational permissions immediately on suspension.
    person = rpc(gate, "my_person").json()
    assert person
    must_succeed(rpc(administrator, "set_portal_account_status", {
        "p_person": person, "p_status": "suspended"
    }), "Suspend fixture gate operator")
    assert not rpc(gate, "event_attendance", {"p_event":event}).ok
    assert not rpc(gate, "staff_scan", {"p_event":event,"p_token":token,"p_admit":True}).ok
    gate_context.close()


def check_gallery_review(browser, administrator):
    # All fixtures come from the isolated server and use a synthetic image.
    administrator.locator("#workspace-navigation").get_by_role("button", name="Gallery", exact=True).click()
    administrator.get_by_role("button",name="Create album",exact=True).click()
    creation = administrator.locator("form").filter(has=administrator.get_by_role("heading", name="Create album", exact=True))
    creation.get_by_label("Album title").fill("Fixture photo album")
    creation.get_by_label("Linked event").select_option(FIXTURE_EVENT)
    creation.get_by_label("Photo date").fill("2026-12-14")
    creation.get_by_role("button", name="Create album", exact=True).click()
    album = administrator.locator("section").filter(has=administrator.get_by_role("heading", name="Fixture photo album", exact=True))
    expect(album).to_have_count(1)
    editor = administrator.get_by_role("dialog",name="Fixture photo album")
    def open_album():
        if not editor.count():
            album.get_by_role("button",name="Manage album",exact=True).click()
        expect(editor).to_be_visible()
        return editor
    photo = io.BytesIO()
    Image.new("RGB", (64, 64), "#2f6557").save(photo, format="PNG")

    def upload(caption):
        panel = open_album()
        panel.locator("summary").get_by_text("Upload photographs", exact=True).click()
        panel.get_by_label("Photographs", exact=False).set_input_files({
            "name":"fixture.png","mimeType":"image/png","buffer":photo.getvalue(),
        })
        panel.get_by_label("Photo caption 1").fill(caption)
        panel.get_by_role("button", name="Upload photos", exact=True).click()
        administrator.get_by_role("dialog",name="Confirm authorized upload").get_by_role("button",name="Upload photographs",exact=True).click()
        expect(editor).to_have_count(0)
        item = open_album().locator("article").filter(has_text=caption)
        expect(item.get_by_text("Unapproved draft")).to_be_visible()
        return caption

    def approve(caption):
        item = open_album().locator("article").filter(has_text=caption)
        item.locator("summary").click()
        item.get_by_role("button", name="Approve photograph", exact=True).click()
        administrator.get_by_role("dialog",name="Publish photograph?").get_by_role("button",name="Approve photograph",exact=True).click()
        expect(editor).to_have_count(0)
        expect(open_album().locator("article").filter(has_text=caption).get_by_text("Approved",exact=True)).to_be_visible()

    approve(upload("Fixture cover photo"))
    open_album().get_by_role("button", name="Publish album", exact=True).click()
    administrator.get_by_role("dialog",name="Publish album?").get_by_role("button",name="Publish album",exact=True).click()
    expect(editor).to_have_count(0)
    expect(open_album().get_by_role("button", name="Unpublish album", exact=True)).to_be_visible()
    draft = upload("Fixture second photo")
    visitor_context = browser.new_context(reduced_motion="reduce")
    try:
        visitor = visitor_context.new_page()
        visitor.goto(ORIGIN + "/gallery")
        tile = visitor.get_by_role("button", name=re.compile("Fixture photo album"))
        dialog = visitor.get_by_role("dialog", name="Fixture photo album")
        tile.click()
        expect(dialog.get_by_text("1 / 1", exact=True)).to_be_visible()
        approve(draft)
        visitor.reload()
        tile.click()
        expect(dialog.get_by_text("1 / 2", exact=True)).to_be_visible()
        dialog.get_by_role("button", name="Next", exact=True).click()
        expect(dialog.get_by_text("Fixture second photo", exact=True)).to_be_visible()
    finally:
        visitor_context.close()
        if editor.count():
            editor.get_by_role("button",name="Close",exact=True).click()


def check_guest_evidence_cleanup():
    fresh = "00000000-0000-4000-8000-00000000c001"
    abandoned = "00000000-0000-4000-8000-00000000c002"
    run_sql(f"""
      insert into amora_private.guest_uploads(id,reference_hash,payload_hash,touched_at)
      values ('{fresh}',repeat('1',64),repeat('3',64),now()),
             ('{abandoned}',repeat('2',64),repeat('3',64),now()-interval '25 hours');
      update amora_private.guest_uploads set touched_at=now()-interval '25 hours'
        where id in (select id from public.payments where reference='AMORA-GUEST-01');
    """)
    photo = io.BytesIO()
    Image.new("RGB",(10,10),"white").save(photo,format="PNG")
    for identity in (fresh, abandoned):
        req = urllib.request.Request(API + "/storage/v1/object/payment-evidence/" + identity + "/evidence",
            data=photo.getvalue(),headers={"apikey":SERVICE,"Authorization":"Bearer "+SERVICE,
            "Content-Type":"image/png","x-upsert":"false"},method="POST")
        with urllib.request.urlopen(req, timeout=20) as response:
            assert response.status == 200
    environment = dict(os.environ,SUPABASE_URL=API,SUPABASE_SERVICE_ROLE_KEY=SERVICE)
    command = ["python","scripts/reconcile_guest_evidence.py"]
    def reconcile(*args):
        return json.loads(subprocess.check_output(command+list(args),env=environment,text=True))
    assert reconcile() == {"mode":"report-only","candidates":1,"removed":0}
    assert reconcile() == {"mode":"report-only","candidates":1,"removed":0}
    assert reconcile("--apply") == {"mode":"apply","candidates":1,"removed":1}
    assert reconcile() == {"mode":"report-only","candidates":0,"removed":0}
    def storage_status(identity):
        request = urllib.request.Request(API+"/storage/v1/object/payment-evidence/"+identity+"/evidence",
            headers={"apikey":SERVICE,"Authorization":"Bearer "+SERVICE})
        try:
            with urllib.request.urlopen(request,timeout=20) as response:
                return response.status
        except urllib.error.HTTPError as error:
            return error.code
    request = urllib.request.Request(API+"/rest/v1/payments?select=id&reference=eq.AMORA-GUEST-01",
        headers={"apikey":SERVICE,"Authorization":"Bearer "+SERVICE})
    with urllib.request.urlopen(request,timeout=20) as response:
        linked = json.load(response)[0]["id"]
    assert storage_status(linked)==200
    assert storage_status(fresh)==200
    assert storage_status(abandoned) in (400,404)

 
def check_announcement_controls(browser, administrator, member):
    records=[("Update A","2026-12-01",True),("Update B","2026-12-02",True),("Update C","2026-12-03",True),("Draft D","2026-12-04",False)]
    ids={}
    for title,stamp,is_published in records:
        uid=str(uuid.uuid4());ids[title]=uid
        run_sql(f"insert into public.announcements(id,title,message,published,created_at) values('{uid}','{title}','Synthetic announcement {title}',{'true' if is_published else 'false'},'{stamp}');")
    administrator.goto(ORIGIN+"/admin#Communications")
    administrator.reload()
    panel=administrator.locator(".announcement-admin")
    filter_by=administrator.get_by_label("Announcement status")
    names=panel.locator(".dashboard-record-title")
    expect(names).to_have_text(["Update C","Update B","Update A","Draft D"])
    for width in (320,390,1440):
        administrator.set_viewport_size({"width":width,"height":850})
        administrator.get_by_label("Find an announcement").fill("Update B")
        expect(names).to_have_text(["Update B"])
        administrator.get_by_label("Find an announcement").fill("")
        assert administrator.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
    def choose(title,command):
        item=panel.get_by_role("listitem").filter(has=administrator.get_by_role("button",name=title,exact=True))
        item.locator("summary").click()
        item.get_by_role("button",name=command,exact=True).click()
    panel.get_by_role("button",name="Update B",exact=True).click()
    dialog=administrator.get_by_role("dialog",name="Update B")
    expect(dialog).to_contain_text("Synthetic announcement Update B")
    dialog.get_by_role("button",name="Close",exact=True).click()
    choose("Update A","Move up")
    expect(names).to_have_text(["Update C","Update A","Update B","Draft D"])
    member.reload()
    updates=member.get_by_role("list",name="Announcements",exact=True).get_by_role("heading")
    expect(updates).to_have_text(["Update C","Update A","Update B"])
    expect(member.get_by_role("button",name="Move up",exact=True)).to_have_count(0)
    choose("Update A","Move down")
    expect(names).to_have_text(["Update C","Update B","Update A","Draft D"])
    choose("Update C","Remove")
    administrator.get_by_role("dialog",name="Remove announcement?").get_by_role("button",name="Remove",exact=True).click()
    expect(names).to_have_text(["Update B","Update A","Draft D"])
    member.reload()
    expect(updates).to_have_text(["Update B","Update A"])
    guest_page=browser.new_page()
    guest_page.goto(ORIGIN+"/")
    expect(guest_page.locator(".amora-home-announcements")).to_contain_text("Update A")
    expect(guest_page.locator(".amora-home-announcements")).not_to_contain_text("Update C")
    filter_by.select_option("removed")
    expect(names).to_have_text(["Update C"])
    choose("Update C","Restore draft")
    expect(names).to_have_count(0)
    filter_by.select_option("draft")
    expect(names).to_have_text(["Draft D","Update C"])
    choose("Update C","Publish")
    expect(names).to_have_text(["Draft D"])
    member.reload()
    expect(updates).to_have_text(["Update B","Update A","Update C"])
    guest_page.reload()
    expect(guest_page.locator(".amora-home-announcements")).to_contain_text("Update C")
    guest_page.close()
    print("Verified the admin announcement list, adjacent reorder, archive and restore, and public/member ordering.")


def run():
    owner = create_identity("AMR-OWNERTEST", "Fixture Owner", ["owner"])
    assert owner
    create_identity("AMR-PAYERTEST", "Fixture Payer", [])
    create_identity("AMR-OTHERTEST", "Fixture Other Member", [])
    create_identity("AMR-TREASTEST", "Fixture Treasurer", ["treasurer"])
    staff = create_identity("AMR-STAFFTEST", "Fixture Event Staff", ["staff", "it"])
    run_sql(f"""
      insert into public.events (id,name,description,venue,starts_at,price_tzs,capacity,status,guests_allowed)
      values ('{FIXTURE_EVENT}','Fixture event','Published fixture','Fixture hall',now()+interval '10 days',25000,20,'published',true);
      insert into public.event_staff_assignments (event_id,user_id) values ('{FIXTURE_EVENT}','{staff}');
    """)
    env = dict(os.environ, SUPABASE_URL=API, SUPABASE_PUBLISHABLE_KEY=ANON, AMORA_SESSION_KEY=secrets.token_urlsafe(32))
    with TemporaryDirectory() as scratch, subprocess.Popen(["node", "deploy/preview.mjs"], env=env) as server:
        camera_path = Path(scratch) / "ticket-camera.y4m"
        try:
            for _ in range(50):
                try:
                    urllib.request.urlopen(ORIGIN + "/", timeout=1).close()
                    break
                except OSError:
                    time.sleep(.2)
            with sync_playwright() as pw:
                browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
                owner_context, administrator = authenticate(browser, "/admin", "AMR-OWNERTEST")
                tour = administrator.get_by_label("Getting started walkthrough")
                expect(tour.get_by_role("heading", name="Manage AMORA")).to_be_visible()
                expect(tour.get_by_role("button", name="Back", exact=True)).to_be_disabled()
                tour.get_by_role("button", name="Next", exact=True).click()
                expect(tour.get_by_role("heading", name="Add members and staff")).to_be_visible()
                tour.get_by_role("button", name="Back", exact=True).click()
                expect(tour.get_by_role("button", name="Back", exact=True)).to_be_disabled()
                tour.get_by_role("button", name="Skip tour").click()
                expect(tour).to_have_count(0)
                administrator.reload()
                expect(administrator.get_by_role("heading", name="Administration", exact=True)).to_be_visible()
                expect(tour).to_have_count(0)
                assert rpc(administrator, "member_payments_open").json() is False
                assert not rpc(administrator, "set_member_payments", {"p_open": True}).ok
                assert not settings(administrator, "member", open=True).ok
                assert not settings(administrator, "destination", current="incorrect", number="000001",
                                    recipient="Fixture recipient", reason="Fixture confirmation").ok
                start = administrator.locator(".admin-start")
                expect(start.get_by_role("heading",name="Needs attention",exact=True)).to_be_visible()
                expect(start.get_by_role("heading",name="Everyday tools",exact=True)).to_be_visible()
                expect(start.locator(".admin-everyday .workspace-tile")).to_have_count(3)
                nav_tools = administrator.locator("#workspace-navigation .admin-nav-drawer")
                expect(nav_tools.get_by_role("button",name="Settings",exact=True)).not_to_be_visible()
                nav_tools.locator("summary").click()
                nav_tools.get_by_role("button", name="Settings", exact=True).click()
                expect(administrator.get_by_text("This does not open public guest payments or restore guest chat.",exact=True)).to_be_visible()
                launch = administrator.get_by_role("button", name="Show me around", exact=True)
                launch.click()
                guide = administrator.get_by_role("dialog", name="Page tour")
                expect(guide.get_by_text("Manage settings", exact=False)).to_be_visible()
                expect(guide.get_by_role("button", name="Back", exact=True)).to_be_disabled()
                guide.get_by_role("button", name="Next", exact=True).click()
                expect(administrator.locator('[data-guide="official-destination"]')).to_have_class(
                    re.compile("page-guide-focus"))
                guide.get_by_role("button", name="Back", exact=True).click()
                for _ in range(3):
                    guide.get_by_role("button", name="Next", exact=True).click()
                guide.get_by_role("button", name="Finish", exact=True).click()
                replay = administrator.get_by_role("button", name="Replay page tour", exact=True)
                expect(replay).to_be_focused()
                administrator.reload()
                expect(replay).to_be_visible()
                replay.click()
                guide.get_by_role("button", name="Skip", exact=True).click()
                expect(guide).to_have_count(0)
                administrator.get_by_role("button",name="Confirm payment destination",exact=True).click(timeout=8000)
                administrator.get_by_label("M-Pesa Lipa number").fill("000001")
                administrator.get_by_label("Registered recipient").fill("Fixture recipient")
                administrator.get_by_label("Reason for confirmation or change").fill("Fixture confirmation")
                administrator.get_by_label("Current AMORA password", exact=True).fill(PASSWORD)
                with administrator.expect_response(lambda r: r.url.endswith("/api/functions/v1/issued-accounts") and r.request.method == "POST") as confirmed:
                    administrator.get_by_role("button", name="Confirm destination", exact=True).click()
                must_succeed(confirmed.value, "Confirm payment destination")
                expect(administrator.get_by_text("Fixture recipient",exact=True)).to_be_visible()
                must_succeed(settings(administrator, "member", open=True), "Open isolated member intake")
                must_succeed(settings(administrator, "guest", open=True), "Open isolated guest intake")
                guest_context = browser.new_context(viewport={"width":390,"height":844},reduced_motion="reduce")
                guest = guest_context.new_page()
                guest.goto(ORIGIN + "/guest")
                expect(guest.get_by_role("button",name="Contact AMORA administration",exact=True)).to_be_visible()
                expect(guest.locator("#guest-proof")).to_have_count(0)
                expect(guest.get_by_text("Fixture recipient",exact=True)).to_have_count(0)
                # Preserve old guest ticket tests by seeding a historical payment in the isolated stack.
                guest_code = secrets.token_hex(32)
                guest_hash = hashlib.sha256(guest_code.encode()).hexdigest()
                guest_payment = str(uuid.uuid4())
                guest_proof = io.BytesIO()
                Image.new("RGB",(120,80),"#f3f1ed").save(guest_proof,format="PDF")
                req = urllib.request.Request(API+"/storage/v1/object/payment-evidence/"+guest_payment+"/evidence",
                    data=guest_proof.getvalue(),headers={"apikey":SERVICE,"Authorization":"Bearer "+SERVICE,
                    "Content-Type":"application/pdf","x-upsert":"false"},method="POST")
                with urllib.request.urlopen(req,timeout=20) as response:
                    assert response.status == 200
                run_sql(f"""
                    insert into amora_private.guest_uploads(id,reference_hash,payload_hash)
                    values ('{guest_payment}','{guest_hash}',repeat('7',64));
                    select public.guest_submit_payment('Fixture Visitor',25000,'AMORA-GUEST-01',
                      now()-interval '5 minutes','{FIXTURE_EVENT}','{guest_payment}','{guest_hash}');
                """)
                guest.get_by_label("AMORA ticket code",exact=True).fill(guest_code)
                guest.get_by_role("button",name="Check status",exact=True).click()
                expect(guest.locator(".guest-result").get_by_text("Awaiting verification",exact=True)).to_be_visible()
                application = guest.locator("#guest-apply")
                application.get_by_label("What is your full name?").fill("Fixture Applicant")
                application.get_by_label("Why do you want to join AMORA?").fill("Synthetic fixture application.")
                application.get_by_label("What can you contribute apart from money?").fill("Synthetic volunteer offer.")
                application.get_by_role("button",name="Send membership request").click()
                expect(guest.locator("#content > [role=status]").get_by_text("Membership request sent to the administrator.",exact=False)).to_be_visible()
                must_succeed(settings(administrator, "guest", open=False), "Close isolated guest intake")
                assert rpc(administrator, "intake_is_open").json() is False

                # Chat is retired; administrators can still read historical records.
                guest.reload()
                expect(guest.get_by_role("button",name="Contact AMORA administration",exact=True)).to_be_visible()
                assert not guest.get_by_role("button",name="Send to AMORA",exact=True).count()
                contact_code=str(uuid.uuid4())
                payload={"p_reference":contact_code,"p_name":"Fixture archived guest","p_message":"A historical enquiry"}
                assert not rpc(guest,"guest_contact_start",payload).ok
                run_sql(f"select public.guest_contact_start('{contact_code}','Fixture archived guest','A historical enquiry');")
                assert not rpc(guest,"guest_contact_get",{"p_reference":contact_code}).ok
                assert not rpc(guest,"guest_contact_send",{"p_reference":contact_code,"p_request_id":str(uuid.uuid4()),"p_message":"New text"}).ok
                administrator.locator("#workspace-navigation").get_by_role("button",name="Guest message archive",exact=True).click()
                invite=administrator.get_by_role("row").filter(has_text="Fixture archived guest")
                invite.get_by_role("button",name="Open conversation",exact=True).click()
                expect(administrator.get_by_text("A historical enquiry",exact=True).last).to_be_visible()
                assert not administrator.get_by_role("button",name="Send reply",exact=True).count()
                assert not rpc(guest, "admin_guest_contact_list", {"p_status":"all"}).ok
                administrator.get_by_role("button",name="Overview",exact=True).first.click()

                payer_context, payer = authenticate(browser, "/member", "AMR-PAYERTEST")
                check_gallery_review(browser, administrator)
                administrator.get_by_role("button",name="Events",exact=True).first.click()
                for viewport in (320,390):
                    administrator.set_viewport_size({"width":viewport,"height":720})
                    event_row=administrator.get_by_role("row").filter(has_text="Fixture event")
                    expect(event_row).to_have_count(1)
                    event_menu=event_row.locator("summary")
                    if not event_row.get_by_role("button",name="Attendance",exact=True).is_visible():
                        event_menu.click()
                    expect(event_row.get_by_role("button",name="Attendance",exact=True)).to_have_count(1)
                    expect(administrator.get_by_role("button",name="Cancel event",exact=True)).not_to_be_visible()
                    event_row.get_by_role("button",name="Attendance",exact=True).click()
                    modal=administrator.get_by_role("dialog",name="Attendance for Fixture event")
                    expect(modal.locator(".attendance-stat-list > div")).to_have_count(3)
                    assert modal.evaluate("node => node.scrollWidth <= node.clientWidth + 1")
                    assert modal.locator("dd").evaluate_all("xs => Math.max(...xs.map(x=>x.getBoundingClientRect().right))-Math.min(...xs.map(x=>x.getBoundingClientRect().right)) <= 1")
                    administrator.keyboard.press("Escape")
                    expect(modal).to_have_count(0)
                administrator.set_viewport_size({"width":1440,"height":900})
                assert any(cookie["httpOnly"] and cookie["secure"] for cookie in payer_context.cookies() if cookie["name"]=="__Host-amora")
                payer.reload()
                expect(payer.get_by_role("heading", name="Welcome, Fixture Payer.")).to_be_visible()
                payer.get_by_role("button", name="Giving", exact=True).click()
                payer.get_by_role("button", name="Submit contribution", exact=True).click()
                expect(payer.get_by_role("heading",name="How to pay with M-Pesa",exact=True)).to_be_visible()
                expect(payer.get_by_role("heading",name="What happens next?",exact=True)).to_be_visible()
                assert payer.locator(".proof-payment-instructions").evaluate("node => node.getBoundingClientRect().width") > 150
                payer.locator('input[type="radio"][value="event:' + FIXTURE_EVENT + '"]').check()
                payer.get_by_role("button", name="Add a guest", exact=True).click()
                guests_input = payer.get_by_label("Guest full name", exact=True)
                expect(guests_input).to_be_visible()
                guests_input.fill("Fixture Sponsored Guest")
                expect(payer.locator(".event-party-fields [role=status]")).to_contain_text("50,000")
                image = Image.new("RGB", (750, 300), "white")
                ImageDraw.Draw(image).text((35, 30), "Fixture payment\nAmount paid: TZS 50,000\nTransaction reference: AMORA-TEST-01", fill="black")
                buffer = io.BytesIO()
                image.save(buffer, format="PNG")
                evidence = {"name":"fixture-proof.png","mimeType":"application/octet-stream","buffer":buffer.getvalue()}
                payer.get_by_label("Receipt file (up to 4 MB)").set_input_files(evidence)
                preview=payer.locator(".receipt-file-preview")
                expect(preview).to_contain_text("Not sent yet.")
                expect(preview.get_by_role("img",name="Selected receipt preview")).to_be_visible()
                hint = payer.locator('input[name="suggested_amount"]')
                expect(hint).to_have_attribute("type", "hidden")
                hint.evaluate("node => node.value = '0'")
                with payer.expect_response(lambda r: r.url.endswith("/api/functions/v1/member-proof") and r.request.method == "POST") as submitted:
                    payer.get_by_role("button",name="Submit proof").click()
                must_succeed(submitted.value, "Submit proof")
                try:
                    expect(payer.get_by_text("Proof submitted",exact=True)).to_be_visible()
                    expect(payer.locator(".proof-received")).to_contain_text("Waiting for treasurer approval.")
                except AssertionError as error:
                    feedback = payer.locator(".form-feedback:visible").all_text_contents()
                    raise AssertionError(f"Proof response was successful but the portal did not confirm it: {feedback}") from error
                proof_path = "/api/rest/v1/payment_proofs?select=id,status&event_id=eq." + FIXTURE_EVENT
                submitted_rows = browser_request(payer, proof_path)
                must_succeed(submitted_rows, "Read submitted proof")
                assert len(submitted_rows.json()) == 1 and submitted_rows.json()[0]["status"] == "submitted"
                proof = submitted_rows.json()[0]["id"]
                evidence_path = "/api/storage/v1/object/sign/payment-evidence/" + proof + "/evidence"
                must_succeed(browser_request(payer, evidence_path, {"expiresIn":60}), "Read own evidence")
                payer.get_by_role("button", name="Submit contribution", exact=True).click()
                payer.locator('input[type="radio"][value="event:' + FIXTURE_EVENT + '"]').check()
                expect(payer.locator(".event-party-fields [role=status]")).to_contain_text("A booking is already in progress")
                expect(payer.get_by_text("Do not send another transfer for this booking.",exact=True)).to_be_visible()
                assert not payer.locator(".proof-payment-instructions .instruction-number").count()
                payer.get_by_label("Receipt file (up to 4 MB)").set_input_files(evidence)
                with payer.expect_response(lambda r: r.url.endswith("/api/functions/v1/member-proof") and r.request.method == "POST") as duplicate:
                    payer.get_by_role("button",name="Submit proof").click()
                must_succeed(duplicate.value, "Retry proof")
                expect(payer.locator("#content > [role=status]").get_by_text("This proof is already in your submission history.",exact=True)).to_be_visible()
                assert browser_request(payer, proof_path).json() == submitted_rows.json()

                other_context, other = authenticate(browser, "/member", "AMR-OTHERTEST")
                denied = browser_request(other, "/api/rest/v1/payment_proofs?select=id&id=eq."+proof)
                assert denied.ok and denied.json() == []
                assert not browser_request(other, evidence_path, {"expiresIn":60}).ok
                assert not rpc(other, "event_attendance", {"p_event":FIXTURE_EVENT}).ok
                assert not rpc(other, "start_payment_proof_review", {"p_id":proof}).ok
                assert not rpc(other, "send_member_event_tickets", {"p_id":proof}).ok
                assert rpc(other, "my_sponsored_event_tickets").json() == []
                assert upload_fixture(other, buffer.getvalue()) == 409
                assert browser_request(other, proof_path).json() == []
                other_context.close()

                finance_context, finance = authenticate(browser, "/treasurer", "AMR-TREASTEST")
                assert not settings(finance, "member", open=False).ok
                assert not rpc(finance, "admin_guest_contact_list", {"p_status":"all"}).ok
                finance.get_by_role("button", name="Payment verification", exact=True).first.click()
                finance.get_by_role("tab",name=re.compile(r"Earlier submissions")).click()
                guest_row = finance.locator(".treasury-receipt-row").filter(has_text="AMORA-GUEST-01")
                guest_row.click()
                guest_panel = finance.locator(".am-treasury-detail:visible")
                guest_panel.get_by_role("button",name="View payment proof",exact=True).click()
                evidence_dialog = finance.get_by_role("dialog", name="Payment proof")
                expect(evidence_dialog.get_by_text("This proof is a PDF.",exact=False)).to_be_visible()
                expect(evidence_dialog.get_by_role("link",name="Open PDF in a new tab",exact=True)).to_be_visible()
                evidence_dialog.get_by_role("button",name="Close",exact=True).click()
                expect(guest_panel.get_by_role("button",name="Verify transfer",exact=True)).to_be_disabled()
                guest_panel.get_by_label("I checked this payment in the M-Pesa records.").check()
                guest_panel.get_by_role("button",name="Verify transfer",exact=True).click()
                expect(guest_row).to_have_count(0)
                guest.reload()
                expect(guest.get_by_role("button",name="Contact AMORA administration",exact=True)).to_be_visible()
                guest.get_by_label("AMORA ticket code",exact=True).fill(guest_code)
                guest.get_by_role("button",name="Check status",exact=True).click()
                expect(guest.locator(".guest-result").get_by_text("Payment verified",exact=True)).to_be_visible()
                for label in ("Receipt PDF","Ticket PDF"):
                    with guest.expect_download() as document:
                        guest.get_by_role("button",name=label,exact=True).click()
                    assert Path(document.value.path()).read_bytes().startswith(b"%PDF")
                guest_context.close()
                finance.get_by_role("tab",name=re.compile(r"To review")).click()
                party_review = finance.locator(".treasury-receipt-row").filter(has_text="Fixture Payer")
                expect(party_review).to_contain_text("50,000")
                for width in (320,390,1440):
                    finance.set_viewport_size({"width":width,"height":780})
                    party_review.click()
                    panel = finance.locator(".am-treasury-detail:visible")
                    panel.get_by_role("button",name="View receipt",exact=True).click()
                    receipt=finance.get_by_role("dialog",name="Payment receipt",exact=True)
                    picture=receipt.get_by_role("img",name="Submitted payment evidence")
                    expect(picture).to_be_visible()
                    assert receipt.evaluate("el=>el.getBoundingClientRect().width<=innerWidth")
                    assert picture.evaluate("el=>el.getBoundingClientRect().width<=el.parentElement.clientWidth+1")
                    receipt.get_by_role("button",name="Full size",exact=True).click()
                    expect(receipt.get_by_role("button",name="Full size",exact=True)).to_have_attribute("aria-pressed","true")
                    assert picture.evaluate("el=>Math.abs(el.getBoundingClientRect().width-el.naturalWidth)<2")
                    with finance.expect_download() as downloaded:
                        receipt.get_by_role("link",name="Download receipt",exact=True).click()
                    assert Path(downloaded.value.path()).read_bytes()==buffer.getvalue()
                    receipt.get_by_role("button",name="Fit to screen",exact=True).click()
                    finance.keyboard.press("Escape")
                    expect(receipt).to_have_count(0)
                    if width < 1024:
                        finance.get_by_role("dialog",name="Payment review").get_by_role("button",name="Back to payment list",exact=True).click()
                expect(panel).to_contain_text("Fixture Sponsored Guest")
                expect(panel.get_by_label("Amount received (TZS)")).to_have_value("50000")
                expect(panel.get_by_label("Amount received (TZS)")).to_have_attribute("readonly","")
                expect(panel.get_by_role("button",name="Approve",exact=True)).to_be_disabled()
                expect(panel.get_by_label("M-Pesa reference")).to_be_visible()
                assert not rpc(finance, "send_member_event_tickets", {"p_id":proof}).ok
                assert rpc(finance, "start_payment_proof_review", {"p_id":proof}).ok
                args = {"p_id":proof,"p_amount":50000,"p_reference":"AMORATEST01",
                        "p_paid_at":datetime.datetime.now(datetime.timezone.utc).isoformat()}
                assert not rpc(payer, "review_payment_proof", args).ok
                for amount in (0, -1, 1000000001, 25000, 60000):
                    assert not rpc(finance, "review_payment_proof", {**args,"p_amount":amount}).ok
                assert browser_request(payer, proof_path).json() == submitted_rows.json()
                approvals = finance.evaluate("""args => Promise.all([1,2].map(() => fetch('/api/rest/v1/rpc/review_payment_proof', {
                  method:'POST',headers:{'Content-Type':'application/json','X-Amora-Request':'1'},body:JSON.stringify(args)
                }).then(response => response.ok)))""", args)
                assert approvals.count(True) == 1, approvals
                payer.get_by_role("button",name="Tickets",exact=True).click()
                expect(payer.get_by_text("Payment verified, waiting for Treasury to send tickets",exact=False)).to_be_visible()
                expect(payer.locator(".cinema-ticket")).to_have_count(0)
                assert rpc(payer, "my_sponsored_event_tickets").json() == []
                finance.reload()
                finance.get_by_role("tab",name=re.compile(r"Ready to send")).click()
                finance.locator(".treasury-receipt-row").filter(has_text="Fixture Payer").click()
                send_card = finance.locator(".am-treasury-detail:visible")
                expect(send_card).to_contain_text("Fixture Sponsored Guest")
                send_card.get_by_role("button",name=re.compile(r"Send 2 ticket")).click()
                expect(finance.locator("#content > [role=status]").get_by_text("2 ticket(s) sent to the member’s My tickets.",exact=True)).to_be_visible()
                assert rpc(finance,"send_member_event_tickets",{"p_id":proof}).json()=={"count":2,"already_sent":True}
                payer.reload()
                expect(payer.get_by_text("Ticket issued",exact=True)).to_have_count(2,timeout=15000)
                member_card = payer.locator(".cinema-ticket").filter(has_text="Fixture Payer")
                guest_card = payer.locator(".cinema-ticket").filter(has_text="Fixture Sponsored Guest")
                for card in (member_card, guest_card):
                    card.get_by_text("More", exact=True).click()
                    card.get_by_text("Show private ticket code", exact=True).click()
                ticket = member_card.locator("code").inner_text()
                sponsored_ticket = guest_card.locator("code").inner_text()
                assert ticket != sponsored_ticket
                member_card.get_by_text("View issued ticket",exact=True).click()
                expect(member_card.locator(".approved-ticket-preview[width=\"1774\"]")).to_be_visible(timeout=15000)
                with payer.expect_download() as pdf:
                    member_card.get_by_role("button",name="Download PDF",exact=True).click()
                pdf_bytes=Path(pdf.value.path()).read_bytes()
                assert pdf_bytes.startswith(b"%PDF") and b"/MediaBox [0 0 595 298]" in pdf_bytes

                with payer.expect_download() as png:
                    member_card.get_by_role("button",name="Download PNG",exact=True).click()
                png_path=png.value.path()
                with Image.open(png_path) as issued_ticket:
                    assert issued_ticket.size == (1774,887), "Ticket should use approved reference artwork"
                finance.get_by_role("button",name="Reports",exact=True).click()
                finance.get_by_label("Report type").select_option("event")
                finance.get_by_role("combobox",name="Event",exact=True).select_option(FIXTURE_EVENT)
                finance.evaluate("""() => {
                    window.amoraReportWords = [];
                    const canvas = CanvasRenderingContext2D.prototype;
                    const fillText = canvas.fillText;
                    canvas.fillText = function (text, ...args) {
                        window.amoraReportWords.push(String(text));
                        return fillText.call(this, text, ...args);
                    };
                }""")
                finance.get_by_role("button",name="Preview",exact=True).click()
                expect(finance.locator(".am-report-preview")).to_contain_text("Verified total")
                with finance.expect_download() as report:
                    finance.get_by_role("button",name="Download PDF",exact=True).click()
                report_bytes = Path(report.value.path()).read_bytes()
                assert report_bytes.startswith(b"%PDF") and b"/Count 1" in report_bytes
                words = finance.evaluate("window.amoraReportWords")
                assert {"Fixture Payer","Fixture Visitor","Verified total"}.issubset(words), words
                assert any("75,000" in word for word in words), words

                qr_canvas = member_card.locator(".live-qr")
                assert qr_canvas.count() == 1
                qr_data = qr_canvas.evaluate("canvas => canvas.toDataURL('image/png').split(',')[1]")
                stage_camera_capture(base64.b64decode(qr_data), camera_path)
                executable = os.getenv("CHROMIUM")
                camera_browser = pw.chromium.launch(executable_path=executable, channel=None if executable else "chromium", args=[
                    "--use-fake-device-for-media-stream",
                    "--use-fake-ui-for-media-stream",
                    "--use-file-for-fake-video-capture=" + str(camera_path),
                ])
                staff_context, scanner = authenticate(camera_browser, "/staff", "AMR-STAFFTEST")
                scanner.get_by_label("Scan a saved QR image").set_input_files({
                    "name":"ticket.png","mimeType":"image/png","buffer":Path(png_path).read_bytes(),
                })
                field = scanner.get_by_label("QR ticket identifier")
                expect(field).to_have_value(ticket, timeout=15000)
                expect(scanner.get_by_role("heading",name="Valid ticket",exact=True)).to_be_visible()
                expect(scanner.locator(".admitted-total")).to_have_text("0")
                scanner.get_by_text("Enter a code by hand",exact=True).click()
                field.fill("")
                scanner.get_by_role("button",name="Start camera").click()
                try:
                    expect(field).to_have_value(ticket, timeout=15000)
                except AssertionError as error:
                    status = scanner.locator(".scanner-stage [role=status]").inner_text()
                    probe = scanner.evaluate("""async () => {
                        try {
                            const stream = await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}}});
                            const settings = stream.getVideoTracks()[0].getSettings();
                            stream.getTracks().forEach(track => track.stop());
                            return {width:settings.width,height:settings.height};
                        } catch (error) {
                            return {name:error.name,message:error.message};
                        }
                    }""")
                    raise AssertionError(f"Camera could not decode the test frame: {status} {probe}") from error
                expect(scanner.get_by_role("heading",name="Valid ticket",exact=True)).to_be_visible()
                expect(scanner.locator(".admitted-total")).to_have_text("0")
                scanner.get_by_role("button",name="Admit",exact=True).click()
                expect(scanner.get_by_role("heading",name="Admission confirmed",exact=True)).to_be_visible()
                expect(scanner.locator(".admitted-total")).to_have_text("1")
                scanner.get_by_role("button",name="Stop camera",exact=True).click()
                field.fill(ticket)
                scanner.get_by_role("button",name="Verify ticket",exact=True).click()
                expect(scanner.get_by_role("heading",name="Already admitted",exact=True)).to_be_visible(timeout=10000)
                expect(scanner.locator(".admitted-total")).to_have_text("1")
                totals = attendance(administrator, FIXTURE_EVENT)
                assert totals["admitted"] == 1 and totals["duplicates"] == 1
                args_guest={"p_event":FIXTURE_EVENT,"p_token":sponsored_ticket,"p_admit":True}
                first_guest=rpc(scanner,"staff_scan",args_guest).json()[0]
                assert first_guest["result"]=="admitted" and first_guest["attendee"]=="Fixture Sponsored Guest",first_guest
                assert rpc(scanner,"staff_scan",args_guest).json()[0]["result"]=="already_used"
                assert attendance(administrator,FIXTURE_EVENT)["admitted"] == 2
                check_admission_race(browser, scanner, administrator, staff, ticket)
                must_succeed(rpc(finance,"reverse_verified_payment",{"p_id":proof,"p_reason":"Synthetic reversal test"}),"Reverse paid party in isolation")
                for revoked_token in (ticket,sponsored_ticket):
                    assert rpc(scanner,"staff_scan",{"p_event":FIXTURE_EVENT,"p_token":revoked_token,"p_admit":True}).json()[0]["result"]=="revoked"
                finance.goto(ORIGIN + "/treasurer#Expenses")
                finance.get_by_role("button",name="Propose an expense",exact=True).click()
                finance.get_by_label("Expense amount (TZS)").fill("2468")
                finance.get_by_role("button",name="Send for approval",exact=True).click()
                expect(finance.locator("#content > [role=status]").get_by_text("Expense sent for approval.",exact=True)).to_be_visible()
                expense=finance.locator("tr").filter(has_text="Foundation expense").filter(has_text="2,468")
                expect(expense).to_contain_text("Pending")
                notices="/api/rest/v1/notifications?select=id,message&title=eq.Foundation%20expense%20approved"
                assert all("2468" not in n["message"] for n in browser_request(payer,notices).json())
                records=browser_request(finance,"/api/rest/v1/expenses?select=id&amount_tzs=eq.2468")
                must_succeed(records,"Read isolated expense")
                expense_id=records.json()[0]["id"]
                must_succeed(rpc(administrator,"review_expense",{"p_id":expense_id,"p_approve":True}),"Approve isolated expense")
                assert [n["message"] for n in browser_request(payer,notices).json()].count("AMORA recorded an approved expense of TZS 2468.")==1
                finance.reload()
                expect(finance.get_by_text("Approved expense total",exact=True)).to_be_visible()
                scanner.goto(ORIGIN + "/it")
                expect(scanner).to_have_url(re.compile(r"/member(?:#Home)?$"))
                expect(scanner.get_by_role("combobox",name="Switch workspace")).to_be_visible()
                expect(scanner.get_by_role("option", name="IT", exact=True)).to_have_count(0)

                must_succeed(settings(administrator, "member", open=False), "Close isolated member intake")
                assert upload_fixture(payer, buffer.getvalue()) == 403
                check_guest_evidence_cleanup()
                assert rpc(administrator, "intake_is_open").json() is False
                assert rpc(administrator, "member_payments_open").json() is False
                payer.get_by_role("button",name="Updates",exact=True).first.click()
                payer.get_by_role("button", name="Contact support", exact=True).click()
                payer.get_by_label("Subject",exact=True).fill("Fixture closed-intake support")
                payer.get_by_label("Message",exact=True).fill("Synthetic account support question.")
                payer.get_by_role("button",name="Send request",exact=True).click()
                expect(payer.locator("#content > [role=status]").get_by_text("Support request submitted.",exact=True)).to_be_visible()
                support_path = "/api/rest/v1/support_requests?select=id,subject&subject=eq.Fixture%20closed-intake%20support"
                member_requests = browser_request(payer, support_path)
                must_succeed(member_requests, "Read own support request")
                assert len(member_requests.json()) == 1
                unrelated_context, unrelated = authenticate(browser, "/member", "AMR-OTHERTEST")
                assert browser_request(unrelated, support_path).json() == []
                unrelated_context.close()
                must_succeed(rpc(administrator, "answer_support", {
                    "p_request":member_requests.json()[0]["id"], "p_response":"Synthetic administrator reply.",
                }), "Administrator replies while intake is closed")
                payer.reload()
                expect(payer.get_by_text("Synthetic administrator reply.",exact=True)).to_be_visible()
                check_announcement_controls(browser, administrator, payer)
                payer.get_by_role("button",name="Sign out",exact=True).click()
                expect(payer.get_by_role("button",name="Sign in",exact=True)).to_be_visible()
                assert browser_request(payer, "/api/auth/v1/user").status == 401
                assert browser_request(payer, "/api/functions/v1/member-proof", {}).status == 401
                payer.go_back()
                expect(payer.get_by_role("button",name="Sign in",exact=True)).to_be_visible()
                for context in (staff_context, finance_context, payer_context, owner_context):
                    context.close()
                camera_browser.close()
                browser.close()
            print("Isolated Supabase checks completed for issued login, password-confirmed settings, upload, duplicate prevention, RLS, verification, PDF, QR image and simulated camera input, legacy IT redirect and sign-out.")
            if os.getenv("AMORA_RUN_PUBLIC_MATRIX") == "1":
                subprocess.run(["python", "tests/live_public_audit.py"], env=dict(os.environ, AMORA_BASE_URL=ORIGIN), check=True)
        finally:
            server.terminate()


if __name__ == "__main__":
    run()
