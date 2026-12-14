import assert from "node:assert/strict";
import {test} from "node:test";
import {readFileSync} from "node:fs";
import {exercise} from "./workspace_fixture.mjs";
const source=readFileSync(new URL("../src/live/portal.mjs",import.meta.url),"utf8");
const nav=f=>f.host.querySelector("#workspace-navigation");
const bottom=f=>nav(f).querySelector(".am-shell-bottom");
const texts=n=>n.children.map(c=>c.textContent);
test("member, treasury and staff navigation retain role scope",async()=>{
 const m=await exercise(source,"/member",{roles:["treasurer","staff"],desktop:false});
 assert.deepEqual(texts(bottom(m)),["Home","Events","Tickets","Giving","More"]);
 await m.control.chooseWorkspace("Treasurer");
 assert.deepEqual(texts(bottom(m)),["Overview","Verify","History","Ledger","More"]);
 assert(!nav(m).textContent.includes("Administration"));
 await m.control.chooseWorkspace("Event staff");
 assert.equal(bottom(m).children.length,0);
 assert(nav(m).textContent.includes("Check-in"));
});
test("owner and ordinary member navigation differ",async()=>{
 const a=await exercise(source,"/admin",{desktop:true});
 assert.deepEqual(texts(bottom(a)),["Overview","People","Events","Gallery","More"]);
 assert(nav(a).querySelector(".admin-nav-drawer"));
 assert(nav(a).textContent.includes("Settings"));
 const m=await exercise(source,"/member",{roles:[],desktop:false});
 assert(!nav(m).textContent.includes("Payment verification"));
 assert(!nav(m).textContent.includes("Administration"));
 assert.equal(m.host.querySelector("header").querySelectorAll("select").length,0);
});
test("signed-in theme switches repeatedly; public sheet restores its opener",async()=>{
 const m=await exercise(source,"/member",{roles:[],desktop:false});
 const theme=m.host.querySelector("header").querySelector(".am-shell-theme");
 const initial=theme.getAttribute("aria-pressed");
 await theme.fire("click");assert.notEqual(theme.getAttribute("aria-pressed"),initial);
 await theme.fire("click");assert.equal(theme.getAttribute("aria-pressed"),initial);
 const p=await exercise(source,"/",{});const menu=p.host.querySelector(".am-public-menu");
 menu.focus();await menu.fire("click");const sheet=p.body.querySelector("dialog");
 assert(sheet?.open);assert(sheet.textContent.includes("Guest ticket lookup"));
 sheet.close();await Promise.resolve();await Promise.resolve();assert(!p.body.querySelector("dialog"));assert(nav(p)?.hidden);
});
