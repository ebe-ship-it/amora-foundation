import assert from "node:assert/strict";
import {test} from "node:test";
import {readFileSync} from "node:fs";
import {exercise} from "./workspace_fixture.mjs";
import {approvalMissing} from "../src/live/ui/treasury-validation.mjs";
const source=readFileSync(new URL("../src/live/portal.mjs",import.meta.url),"utf8");
const select=async(x,tab)=>{const b=x.main().querySelectorAll("button").find(b=>b.getAttribute("role")==="tab"&&b.textContent.startsWith(tab));assert(b);await b.fire("click");await x.main().querySelector(".treasury-receipt-row").fire("click");return x.body.querySelector("dialog")||x.main();};
test("unchecked transfer cannot reach approval RPC; valid transfer preserves payload",async()=>{
 const x=await exercise(source,"/treasurer",{otherProof:true,mockTreasury:true});
 await x.go("Payment queue");const panel=await select(x,"To review"),form=panel.querySelector(".am-mpesa-check");
 const check=form.querySelectorAll("input").find(i=>i.type==="checkbox"),submit=form.querySelector('button[type="submit"]');
 assert.equal(submit.disabled,true);await form.fire("submit");assert.equal(x.writes.length,0);assert.equal(submit.disabled,true);
 check.checked=true;form.elements.namedItem("paid_time").value="14:32";await check.fire("change");assert.equal(submit.disabled,false);await form.fire("submit");
 assert.deepEqual(x.writes,[["review_payment_proof",{p_id:"fixture-proof",p_amount:5000,p_reference:"FIXTURE-PROOF",p_paid_at:"2026-12-10T11:32:00.000Z"}]]);
 assert(panel.textContent.includes("A receipt was issued to Jamie Sample."));
});
test("ready booking sends named passes without browser confirm",async()=>{
 const x=await exercise(source,"/treasurer",{otherProof:true,mockTreasury:true});await x.go("Payment queue");const panel=await select(x,"Ready to send");
 assert(panel.textContent.includes("Fixture Named Guest"));const send=panel.querySelectorAll("button").find(b=>b.textContent==="Send ticket");assert(send);await send.fire("click");
 assert.deepEqual(x.writes,[["send_member_event_tickets",{p_id:"fixture-party"}]]);assert(panel.textContent.includes("Sent. 2 ticket(s) delivered"));
});
test("own proof never exposes approval, denial or ticket send",async()=>{
 const x=await exercise(source,"/treasurer",{mockTreasury:true});await x.go("Payment queue");const panel=await select(x,"To review");assert(panel.textContent.includes("You can’t approve your own payment."));assert(!panel.querySelector(".am-mpesa-check"));assert.equal(x.writes.length,0);
});
test("finance reports open with preview before PDF",async()=>{
 const x=await exercise(source,"/treasurer");await x.go("Finance reports");assert(x.main().querySelector(".am-report-preview"));const download=x.main().querySelectorAll("button").find(b=>b.textContent==="Download PDF");assert(download.disabled);const form=x.main().querySelector("form");await form.fire("submit");assert(!download.disabled);assert(x.main().querySelector(".am-report-preview").textContent.includes("Verified total"));await form.fire("input");assert(download.disabled);
});
test("approval gate rejects incomplete and invalid input",()=>{
 const base={checked:true,time:"14:32",date:"2026-12-14",amount:"50000",reference:"TEST-1"};
 for(const [patch,want] of [[{},true],[{checked:false},false],[{waiting:true},false],[{time:""},false],[{amount:"0"},false],[{amount:"-1"},false],[{amount:"1.5"},false],[{amount:"1000000001"},false],[{amount:"1"},true],[{amount:"1000000000"},true],[{reference:"   "},false],[{reference:"x".repeat(101)},false],[{date:""},false],[{date:"not-a-date"},false],[{time:"99:99"},false]])assert.equal(!approvalMissing({...base,...patch}),want);
});
