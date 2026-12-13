"""Real Chromium checks for the packaged document writers and on-device OCR."""
import base64
import io
import json
import os
import re
import shutil
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright

ORIGIN = os.getenv("AMORA_BASE_URL", "http://127.0.0.1:3000").rstrip("/")
MANIFEST = json.loads(Path("dist/.vite/manifest.json").read_text())
DOCUMENTS = "/" + MANIFEST["src/live/documents.mjs"]["file"]
RECEIPT = "/" + MANIFEST["src/live/receipt-details.mjs"]["file"]
TOKEN = "00000000-0000-4000-8000-00000000a001"

image = Image.new("RGB", (1024, 340), "white")
font = ImageFont.load_default(size=39)
ImageDraw.Draw(image).multiline_text(
    (48, 36), "AMORA TEST RECEIPT\nAmount paid: TZS 25,000\nTransaction reference: ZQA48325\nDate: 13/12/2026",
    fill="black", font=font, spacing=12,
)
buffer = io.BytesIO()
image.save(buffer, format="PNG")
receipt = base64.b64encode(buffer.getvalue()).decode()

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv("CHROMIUM") or shutil.which("chromium"))
    page = browser.new_page()
    page.goto(ORIGIN + "/member")
    page.get_by_role("heading", name="Welcome to AMORA.").wait_for()

    ticket = {"kind":"ticket","title":"Fixture Gathering","name":"Fixture Guest","serial":"TEST", "token":TOKEN,
              "date":"13 Dec 2026","detail":"Fixture Hall"}
    with page.expect_download() as png:
        page.evaluate("async ([url, ticket]) => (await import(url)).documentDownload(ticket,'png')", [DOCUMENTS,ticket])
    png_bytes = Path(png.value.path()).read_bytes()
    assert png_bytes.startswith(b"\x89PNG")
    decoded = page.evaluate("""async data => {
      await new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = '/assets/jsqr.js';
        script.onload = resolve;
        script.onerror = reject;
        document.head.append(script);
      });
      const image = new Image();
      image.src = 'data:image/png;base64,' + data;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const context = canvas.getContext('2d');
      context.drawImage(image,0,0);
      return jsQR(context.getImageData(0,0,canvas.width,canvas.height).data,canvas.width,canvas.height)?.data;
    }""",base64.b64encode(png_bytes).decode())
    assert decoded == TOKEN, decoded
    with page.expect_download() as single:
        page.evaluate("async ([url,ticket]) => (await import(url)).documentDownload(ticket,'pdf')",[DOCUMENTS,ticket])
    assert Path(single.value.path()).read_bytes().startswith(b"%PDF")
    with page.expect_download() as report:
        page.evaluate("""async url => (await import(url)).reportDownload(
          'Fixture finance report', [['Member',2],['Purpose',1],['Amount (TZS)',1]],
          Array.from({length:32},(_,i)=>['A member with a deliberately long but readable name '+i,'Event','25,000 TZS'])
        )""",DOCUMENTS)
    pdf_bytes = Path(report.value.path()).read_bytes()
    assert pdf_bytes.startswith(b"%PDF") and int(re.search(rb"/Count (\d+)",pdf_bytes)[1]) > 1
    print("Chromium generated a decodable ticket PNG, a ticket PDF and a multi-page financial PDF.",flush=True)

    fields = page.evaluate("""async ([url,data]) => {
      const file = new File([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],'fixture.png',{type:'image/png'});
      return await Promise.race([
        (await import(url)).extractReceiptDetails(file),
        new Promise((_,reject)=>setTimeout(()=>reject(Error('Receipt OCR did not complete')),40000)),
      ]);
    }""",[RECEIPT,receipt])
    assert fields["amount"] == "25000", fields
    assert fields["reference"] == "ZQA48325", fields
    assert fields["date"] == "2026-12-13",fields
    print("Chromium extracted amount, reference and date from the fixture PNG using local OCR assets.",flush=True)
    browser.close()
