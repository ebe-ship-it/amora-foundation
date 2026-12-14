import {exercise} from "./workspace_fixture.mjs";
import {readFileSync} from "node:fs";
const source=readFileSync(new URL("../src/live/portal.mjs",import.meta.url),"utf8");
let passed=0;
function check(x,m){if(!x)throw Error(m);passed++;}
for(const empty of [true,false])for(const desktop of [true,false]){
const member=await exercise(source,"/member",{empty,desktop,memberPayments:!empty,long:true,clarify:true,roles:["treasurer","staff","it"]});
check(member.main().textContent.includes("Latest updates"),"home notifications");
await member.go("Giving");
const submit=member.main().querySelectorAll("button").find(b=>b.textContent==="Submit contribution");check(!!submit&&submit.disabled===empty,"intake gate on open button");
if(!empty)await submit.fire("click");
const sheet=member.body.querySelector("dialog"),payment=empty?member.main():sheet;
check(!!payment&&payment.textContent.includes(empty?"Submissions closed":"How to pay with M-Pesa"),"payment flow");
check(!payment.querySelectorAll("input").some(x=>["reference","amount","paid"].includes(x.name)),"no manual details");
check(payment.querySelectorAll("input").some(x=>x.name==="evidence")===!empty,"intake gate");
if(sheet)sheet.close();
const submissions=member.main().querySelector("#member-submissions");check(!!submissions&&submissions.hidden===empty,"status");
if(!empty){const reply=submissions.querySelectorAll("button").find(b=>b.textContent==="Reply");check(!!reply,"reply");await reply.fire("click");const replySheet=member.body.querySelector("dialog");check(!!replySheet&&replySheet.textContent.includes("Reply to treasurer"),"reply sheet");replySheet.close();}
await member.control.chooseWorkspace("Treasurer");check(member.main().textContent.includes("awaiting verification"),"treasury overview");
await member.go("Payment queue");check(!!member.main().querySelector(".am-treasury-list"),"new queue");
if(!empty){const waiting=member.main().querySelectorAll("button").find(b=>b.getAttribute("role")==="tab"&&b.textContent.startsWith("Waiting for member"));await waiting.fire("click");check(member.main().textContent.includes("Needs another treasurer"),"own proof cannot be reviewed");}
if(!empty){const ready=member.main().querySelectorAll("button").find(b=>b.getAttribute("role")==="tab"&&b.textContent.startsWith("Ready to send"));check(!!ready,"ready tab");await ready.fire("click");const record=member.main().querySelector(".treasury-receipt-row");check(!!record,"verified group handoff");await record.fire("click");const panel=member.body.querySelector("dialog")||member.main();check(panel.textContent.includes("Fixture Named Guest"),"named guest preserved");check(!panel.querySelectorAll("button").some(b=>b.textContent==="Send ticket"),"own booking cannot be sent");member.body.querySelector("dialog")?.close();}
for(const page of ["Ledger","Finance history","Expenses"]){await member.go(page);check(!member.main().textContent.includes("We couldn’t load this page"),page);}
await member.control.chooseWorkspace("Home");
for(const page of ["Membership","Member events","Tickets","Certificates","Tasks","Updates","Gallery","Account"]){await member.go(page);check(!member.main().textContent.includes("We couldn’t load this page"),page);}
const admin=await exercise(source,"/admin",{empty,desktop});for(const page of ["People","Events","Admin giving","Communications","Recognition","Manage gallery","Settings"]){await admin.go(page);check(!admin.main().textContent.includes("We couldn’t load this page"),page);}
const guest=await exercise(source,"/guest",{empty,desktop});check(!guest.main().querySelectorAll("input").some(x=>x.name==="id"),"guest has no login");
const publicHome=await exercise(source,"/",{empty,desktop});check(publicHome.main().textContent.includes("There’s a place for you here."),"public homepage");
}
console.log(passed+" fixture assertions passed. No real auth, file transport or live browser tested.");