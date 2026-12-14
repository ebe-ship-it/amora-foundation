import {test,expect} from "@playwright/test";
import {readFileSync} from "node:fs";
const read=path=>readFileSync(new URL("../../"+path,import.meta.url),"utf8");
const ui=read("src/live/ui/ui.mjs"),gate=read("src/live/ui/confirmation-gate.mjs");
const tokens=read("src/live/ui/tokens.css"),css=read("src/live/ui/components.css");
for(const theme of ["light","dark"])for(const width of [320,360,390,430,768,1024,1440]){
 test("shared component matrix "+width+" "+theme,async({page})=>{
  await page.setViewportSize({width,height:844});await page.emulateMedia({reducedMotion:"reduce"});
  await page.setContent('<meta name="viewport" content="width=device-width,initial-scale=1"><main id="app"></main>');
  await page.addStyleTag({content:tokens+css+"body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 var(--font-ui)}#app{padding:16px;box-sizing:border-box;max-width:1100px;margin:auto}#app>*{margin-bottom:16px}"});
  await page.evaluate(async({ui,gate,theme})=>{
    document.documentElement.dataset.theme=theme;
    const blob=s=>URL.createObjectURL(new Blob([s],{type:"text/javascript"}));
    const g=blob(gate),u=blob(ui.replace("./confirmation-gate.mjs",g));
    const {createUI}=await import(u);URL.revokeObjectURL(u);URL.revokeObjectURL(g);
    const e=(tag,text="",cls="")=>{const n=document.createElement(tag);n.textContent=String(text??"");if(cls)n.className=cls;return n;};
    const app=document.querySelector("#app"),events=[],errors=[],components=createUI({e,reducedMotion:()=>true,onError:error=>errors.push(error.message)});
    const avatar=components.avatarMenu({name:"Synthetic member",id:"AMR-FIXTURE",items:[{label:"Profile & settings",run:()=>events.push("profile")}]});const toolbar=e("div");toolbar.style.display="flex";toolbar.style.justifyContent="flex-end";toolbar.append(avatar);app.append(toolbar);
    const confirm=e("button","Confirm fixture","am-ui-btn"),sheet=e("button","Open fixture sheet","am-ui-btn");
    confirm.onclick=async()=>events.push(await components.confirmDialog({title:"Exact ID check",reasonLabel:"Type AMR-FIXTURE",exactReason:"AMR-FIXTURE",confirmLabel:"Confirm",danger:true}));
    sheet.onclick=()=>{const label=e("label","Full name","am-ui-label");label.append(e("input"));components.sheet({title:"Synthetic sheet",content:label});};
    app.append(components.pageHeader({title:"Synthetic design system fixture",actions:[confirm,sheet]}));
    const stats=e("div","","stat-row");stats.append(components.statCard({label:"Verified giving",value:75000,isMoney:true,kind:"ok"}),components.statCard({label:"Pending",value:3}),components.statCard({label:"Admitted",value:24}));app.append(stats);
    const rows=[{name:"Fixture Alpha",amount:"9007199254740993",status:"verified",date:"2026-12-14T10:00:00Z"},{name:"Fixture Beta",amount:"5000",status:"pending",date:"2026-12-13T10:00:00Z"},{name:"Fixture Gamma",amount:"9007199254740992",status:"verified",date:"2026-12-12T10:00:00Z"}];
    const columns=[{key:"name",label:"Name",primary:true,sort:true,value:r=>r.name},{key:"amount",label:"Amount",type:"money",sort:true,value:r=>r.amount},{key:"date",label:"Date",type:"date",value:r=>r.date},{key:"status",label:"Status",type:"status",value:r=>r.status}];
    const table=components.dataTable({id:"fixture-table",caption:"Synthetic records",rows,columns,pageSize:2,search:{always:true,fields:["name"],placeholder:"Search records"},filters:[{key:"status",label:"Status",options:[["all","All"],["verified","Verified"],["pending","Pending"]]}],totals:{label:"Verified total",column:"amount",where:r=>r.status==="verified"},rowActions:r=>[{label:"Open",run:()=>events.push(r.name)}]});app.append(table);
    const host=e("div"),items=[{key:"review",label:"To review",count:3},{key:"ready",label:"Ready to send",count:2},{key:"waiting",label:"Waiting for member",count:1}];const draw=k=>host.replaceChildren(components.tabs(items,k,draw));draw("review");app.append(host,components.stepper(["Submitted","Approved","Sent"],1));
    app.append(components.fileDrop({accept:"image/png,application/pdf",maxBytes:4194304,onFile:f=>events.push(f.name),validate:f=>{if(!["image/png","application/pdf"].includes(f.type))throw Error("Unsupported file.");}}));
    window.fixture={components,table,rows,events,errors};
  },{ui,gate,theme});
  const table=page.locator("#fixture-table");
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  expect(await page.evaluate(()=>[...document.querySelectorAll(".am-ui-btn,.am-ui-avatar summary")].filter(x=>x.getClientRects().length&&getComputedStyle(x).visibility==="visible").every(x=>{const r=x.getBoundingClientRect();return r.width>=43.9&&r.height>=43.9}))).toBe(true);
  await expect(table).toContainText("Showing 2 of 3");await expect(table).toContainText("18,014,398,509,481,985");
  expect(await table.locator("table").evaluate(x=>getComputedStyle(x).display)).toBe(width<640?"block":"table");
  await page.getByRole("button",{name:"Show 2 more"}).click();await expect(table).toContainText("Showing 3 of 3");
  await page.getByRole("searchbox",{name:"Search records"}).fill("Beta");await expect(table).toContainText("Showing 1 of 1");
  await page.getByRole("button",{name:"Clear",exact:true}).click();await expect(page.getByRole("searchbox",{name:"Search records"})).toBeFocused();await page.evaluate(()=>fixture.table.setFilter("status","verified"));await expect(table).toContainText("Showing 2 of 2");await page.evaluate(()=>fixture.table.updateRows(fixture.rows));await expect(table).toContainText("Showing 2 of 2");
  if(width<640)await page.getByLabel("Sort by").selectOption("amount:0");else await table.locator("th").filter({hasText:"Amount"}).getByRole("button").click();
  await expect(table.locator("tbody tr").first()).toContainText("Gamma");await page.getByRole("button",{name:"Clear",exact:true}).click();
  await page.getByRole("tab",{name:"To review"}).focus();await page.keyboard.press("ArrowRight");await expect(page.getByRole("tab",{name:"Ready to send"})).toHaveAttribute("aria-selected","true");await expect(page.getByRole("tab",{name:"Ready to send"})).toBeFocused();
  await page.locator('summary[aria-label="Profile menu"]').click();await expect(page.locator('summary[aria-label="Profile menu"]')).toHaveAttribute("aria-expanded","true");await page.keyboard.press("Escape");expect(await page.locator(".am-ui-avatar").evaluate(x=>x.open)).toBe(false);
  await page.getByRole("button",{name:"Confirm fixture"}).click();const modal=page.getByRole("dialog",{name:"Exact ID check"}),ok=modal.getByRole("button",{name:"Confirm",exact:true});
  await expect(ok).toBeDisabled();await modal.getByLabel("Type AMR-FIXTURE").fill("amr-fixture");await expect(ok).toBeDisabled();await modal.getByLabel("Type AMR-FIXTURE").fill("AMR-FIXTURE");await ok.click();await expect(page.getByRole("button",{name:"Confirm fixture"})).toBeFocused();
  await page.getByRole("button",{name:"Open fixture sheet"}).click();const sheet=page.getByRole("dialog",{name:"Synthetic sheet"});expect(Math.abs((await sheet.boundingBox()).width-(width<1024?width:480))).toBeLessThanOrEqual(2);await sheet.getByLabel("Full name").fill("Synthetic name");await page.keyboard.press("Escape");await expect(page.getByRole("button",{name:"Open fixture sheet"})).toBeFocused();
  await page.evaluate(()=>{fixture.components.toast("Synthetic error",{kind:"bad"});});await expect(page.getByRole("alert").filter({hasText:"Synthetic error"})).toBeVisible();await page.getByRole("button",{name:"Dismiss"}).click();await expect(page.locator(".am-ui-toast")).toHaveCount(0);
  expect(await page.evaluate(()=>[...document.querySelectorAll(".money-cur")].every(e=>getComputedStyle(e).whiteSpace==="nowrap"))).toBe(true);
  const upload=page.locator("input[type=file]");await upload.setInputFiles({name:"invalid.txt",mimeType:"text/plain",buffer:Buffer.from("fixture")});await expect(page.locator(".am-ui-file-error")).toHaveText("Unsupported file.");await expect(page.locator(".receipt-file-preview")).toBeHidden();
  await upload.setInputFiles({name:"fixture.pdf",mimeType:"application/pdf",buffer:Buffer.from("%PDF-1.4 synthetic")});await expect(page.locator(".receipt-file-preview")).toBeVisible();await expect(page.locator(".receipt-file-preview")).toHaveText("fixture.pdf");
  await upload.setInputFiles({name:"large.pdf",mimeType:"application/pdf",buffer:Buffer.alloc(4194305)});await expect(page.locator(".am-ui-file-error")).toHaveText("File is too large.");expect(await page.evaluate(()=>fixture.events.includes("large.pdf"))).toBe(false);await upload.setInputFiles([]);await expect(page.locator(".receipt-file-preview")).toBeHidden();
  expect(await page.evaluate(()=>fixture.errors)).toEqual([]);
 });
}

test("existing finance PDF generator downloads valid multi-page files",async({page})=>{
 await page.setContent("<main>Synthetic report QA</main>");
 const source=read("src/live/documents.mjs");
 await page.evaluate(async source=>{const url=URL.createObjectURL(new Blob([source],{type:"text/javascript"}));window.reports=await import(url);URL.revokeObjectURL(url);},source);
 for(const [n,pages] of [[0,1],[1,1],[45,4]]){
  const ready=page.waitForEvent("download");await page.evaluate(async n=>{await reports.reportDownload("Synthetic QA report "+n,[["Name",2],["Purpose",2],["Amount",1]],Array.from({length:n},(_,i)=>["Fixture member "+(i+1),"Synthetic contribution","TZS 5,000"]));},n);
  const download=await ready,bytes=readFileSync(await download.path());expect(bytes.subarray(0,8).toString()).toBe("%PDF-1.4");expect(bytes.toString("latin1")).toContain("/Count "+pages+" >>");expect(download.suggestedFilename()).toBe("amora-synthetic-qa-report-"+n+".pdf");
 }
});

test("existing portal evidence validator checks size, magic bytes and MIME",async({page})=>{
 await page.setContent("<main>Synthetic evidence QA</main>");
 const portal=read("src/live/portal.mjs"),start=portal.indexOf("async function evidenceFile("),end=portal.indexOf("  const header=e(",start);expect(start).toBeGreaterThanOrEqual(0);expect(end).toBeGreaterThan(start);
 const results=await page.evaluate(async source=>{
  const url=URL.createObjectURL(new Blob([source,"\nexport {evidenceFile};"],{type:"text/javascript"}));const {evidenceFile}=await import(url);URL.revokeObjectURL(url);
  const c=document.createElement("canvas");c.width=c.height=16;c.getContext("2d").fillRect(0,0,16,16);const image=type=>new Promise(r=>c.toBlob(r,type));
  const png=await image("image/png"),jpg=await image("image/jpeg"),webp=await image("image/webp"),pdf=new Blob(["%PDF-1.4 synthetic"],{type:"application/pdf"});
  const fixtures=[[png,"image/png","image/png"],[jpg,"image/jpeg","image/jpeg"],[webp,"image/webp","image/webp"],[pdf,"application/pdf","application/pdf"],[png,"application/octet-stream","image/png"],[pdf,"","application/pdf"],[png,"application/pdf",null],[pdf,"image/png",null],[new Blob(["not a receipt"]),"text/plain",null],[new Blob(["x"]),"image/png",null],[new Blob([new Uint8Array(4194305)]),"application/pdf",null],[null,"",null]];
  const results=[];for(const [blob,mime,want] of fixtures){const f=new FormData();if(blob)f.set("evidence",new File([blob],"fixture",{type:mime}));let got=null;try{got=(await evidenceFile(f)).type}catch{}results.push(got===want)}return results;
 },portal.slice(start,end));
 expect(results).toEqual(Array(12).fill(true));
});
