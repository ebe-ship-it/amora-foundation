import assert from "node:assert/strict";
import {test} from "node:test";
import {readFileSync} from "node:fs";
import {exercise} from "./workspace_fixture.mjs";
import {createAdmissionGate} from "../src/live/ui/admission-gate.mjs";
const source=readFileSync(new URL("../src/live/portal.mjs",import.meta.url),"utf8");
const token="00000000-0000-4000-8000-000000000009";
const event="00000000-0000-4000-8000-000000000003";
const second="00000000-0000-4000-8000-000000000008";
const panel=x=>x.main().querySelector(".am-staff-result");
const form=x=>x.main().querySelector(".am-staff-form");
const fill=async(x,t)=>{const input=form(x).elements.namedItem("token");input.value=t;await input.fire("input");};
test("staff verify is read-only, explicit admit is one-shot, duplicate denied",async()=>{
 const x=await exercise(source,"/staff",{mockStaff:true});
 assert(form(x).elements.namedItem("event").parentElement.hidden);
 assert.equal(x.main().querySelector(".am-staff-manual").open,false);
 await fill(x,token);await form(x).fire("submit");
 assert.deepEqual(x.writes,[["staff_scan",{p_token:token,p_event:event,p_admit:false}]]);
 assert(panel(x).textContent.includes("Valid ticket"));
 assert.equal(x.main().querySelector(".admitted-total").textContent,"0");
 const admit=panel(x).querySelector(".am-admit");await admit.fire("click");await admit.fire("click");
 assert.equal(x.writes.length,2);assert.deepEqual(x.writes[1],["staff_scan",{p_token:token,p_event:event,p_admit:true}]);
 assert(panel(x).textContent.includes("Admission confirmed"));
 assert.equal(x.main().querySelector(".admitted-total").textContent,"1");
 await form(x).fire("submit");assert.equal(x.writes.length,3);assert.equal(x.writes[2][1].p_admit,false);
 assert(panel(x).textContent.includes("Already admitted"));assert(!panel(x).querySelector(".am-admit"));
 assert.equal(x.main().querySelector(".admitted-total").textContent,"1");
});
test("event selection clears prior eligibility; malformed and wrong-event tickets cannot admit",async()=>{
 const x=await exercise(source,"/staff",{mockStaff:true,staffTwoEvents:true});
 const choice=form(x).elements.namedItem("event");assert(!choice.parentElement.hidden);
 await fill(x,token);await form(x).fire("submit");const stale=panel(x).querySelector(".am-admit");
 choice.value=second;await choice.fire("change");assert.equal(form(x).elements.namedItem("token").value,"");assert(panel(x).hidden);
 await stale.fire("click");assert.equal(x.writes.length,1);
 await fill(x,"not-a-uuid");await form(x).fire("submit");assert.equal(x.writes.length,1);assert(form(x).querySelector(".form-feedback").textContent.includes("Invalid ticket identifier."));
 await fill(x,token);await form(x).fire("submit");assert(panel(x).textContent.includes("Wrong event"));assert(!panel(x).querySelector(".am-admit"));
});
test("unconfirmed scan never exposes admit; no assignment shows empty state",async()=>{
 const x=await exercise(source,"/staff",{mockStaff:true,scanError:true});await fill(x,token);await form(x).fire("submit");
 assert(panel(x).textContent.includes("Admission unconfirmed"));assert(!panel(x).querySelector(".am-admit"));
 assert.equal(x.writes[0][1].p_admit,false);
 const empty=await exercise(source,"/staff",{empty:true,mockStaff:true});assert(empty.main().textContent.includes("No assigned events"));assert(!empty.main().querySelector(".scanner-stage"));
});
test("gate rejects stale and reused grants",()=>{
 const g=createAdmissionGate(),first=g.begin();assert(!g.take(first));assert(g.accept(first,"eligible"));assert(g.take(first));assert(!g.take(first));assert(!g.accept(first,"eligible"));const next=g.begin();assert(!g.accept(first,"eligible"));assert(!g.take(next));g.accept(next,"wrong_event");assert(!g.take(next));
});
