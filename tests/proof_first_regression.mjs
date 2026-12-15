import {exercise} from "./workspace_fixture.mjs";
import {readFileSync} from "node:fs";
const source=readFileSync(new URL("../src/live/portal.mjs",import.meta.url),"utf8");
let passed=0;
function check(x,m){if(!x)throw Error(m);passed++;}
for(const empty of [true,false])for(const desktop of [true,false]){
const member=await exercise(source,"/member",{empty,desktop,memberPayments:!empty,long:true,clarify:true,roles:["treasurer","staff","it"]});
check(member.main().textContent.includes("Your updates"),"home notifications");
await member.go("Giving");check(member.main().textContent.includes(empty?"Submissions closed":"How to pay with M-Pesa"),"payment flow");
check(!member.main().querySelectorAll("input").some(x=>["reference","amount","paid"].includes(x.name)),"no manual details");
check(member.main().querySelectorAll("input").some(x=>x.name==="evidence")===!empty,"intake gate");
check(member.main().textContent.includes("Payment submissions"),"status");
if(!empty)check(member.main().textContent.includes("Reply to treasurer"),"reply");
await member.control.chooseWorkspace("Treasurer");check(member.main().textContent.includes("awaiting verification"),"treasury overview");
await member.go("Payment queue");check(member.main().textContent.includes("Receipts"),"new queue");
if(!empty)check(member.main().textContent.includes("Needs another treasurer"),"own proof cannot be reviewed");
if(!empty)check(member.main().textContent.includes("Send ticket")&&member.main().textContent.includes("Fixture Named Guest"),"verified group handoff");
for(const page of ["Ledger","Finance history","Expenses"]){await member.go(page);check(!member.main().textContent.includes("Unable to load"),page);}
await member.control.chooseWorkspace("Home");
for(const page of ["Membership","Member events","Tickets","Certificates","Tasks","Updates","Gallery","Account"]){await member.go(page);check(!member.main().textContent.includes("Unable to load"),page);}
const admin=await exercise(source,"/admin",{empty,desktop});for(const page of ["People","Events","Admin giving","Communications","Recognition","Manage gallery","Settings"]){await admin.go(page);check(!admin.main().textContent.includes("Unable to load"),page);}
const guest=await exercise(source,"/guest",{empty,desktop});check(!guest.main().querySelectorAll("input").some(x=>x.name==="id"),"guest has no login");
const publicHome=await exercise(source,"/",{empty,desktop});check(publicHome.main().textContent.includes("Together, for a kinder world."),"public homepage");
check(publicHome.main().textContent.includes("Moments worth keeping.")&&publicHome.main().textContent.includes("amorafoundation.tz@gmail.com"),"homepage gallery and contact");
}
console.log(passed+" fixture assertions passed. No real auth, file transport or live browser tested.");