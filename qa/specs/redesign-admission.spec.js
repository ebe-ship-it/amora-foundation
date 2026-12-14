import {test,expect} from "@playwright/test";
import {readFileSync} from "node:fs";
const source=readFileSync(new URL("../../src/live/ui/admission-gate.mjs",import.meta.url),"utf8");
test("admission gate requires one explicit action on a current eligible result",async({page})=>{
 await page.setContent('<button id="verify">Verify ticket</button><button id="admit" disabled>Admit</button>');
 const result=await page.evaluate(async source=>{
  const url=URL.createObjectURL(new Blob([source],{type:"text/javascript"}));
  const {createAdmissionGate}=await import(url);URL.revokeObjectURL(url);
  const gate=createAdmissionGate();let checks=0,requests=[],id;
  const verify=document.querySelector("#verify"),admit=document.querySelector("#admit");
  const check=(x,label)=>{if(!x)throw Error(label);checks++;};
  verify.onclick=()=>{id=gate.begin();requests.push(false);gate.accept(id,"eligible");admit.disabled=false;};
  admit.onclick=()=>{if(gate.take(id))requests.push(true);admit.disabled=true;};
  check(admit.disabled,"initially disabled");check(!gate.take(0),"cannot admit without check");
  verify.click();check(requests.length===1&&requests[0]===false,"verification only");
  check(!admit.disabled,"eligible button");admit.click();check(requests.join(",")==="false,true","explicit admit");
  admit.click();check(requests.length===2,"no repeat click");check(!gate.take(id),"cannot reuse grant");
  check(!gate.accept(id,"eligible"),"late response cannot reopen used grant");
  const old=gate.begin(),next=gate.begin();check(!gate.accept(old,"eligible"),"stale result rejected");
  check(!gate.take(old),"stale admit rejected");check(!gate.take(next),"pending result not eligible");
  for(const state of ["invalid","wrong_event","already_used","revoked","unpaid","forbidden"]){
   const g=gate.begin();check(gate.accept(g,state),"current result");check(!gate.take(g),"declined "+state);
  }
  const g=gate.begin();gate.accept(g,"eligible");gate.clear();check(!gate.current(g),"event change invalidates");check(!gate.take(g),"no stale admit after clear");
  return {checks,requests};
 },source);
 expect(result).toEqual({checks:25,requests:[false,true]});
});
