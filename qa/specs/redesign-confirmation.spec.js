import {test,expect} from "@playwright/test";
import {readFileSync} from "node:fs";
const source=readFileSync(new URL("../../src/live/ui/confirmation-gate.mjs",import.meta.url),"utf8");
test("typed confirmation only accepts the exact account ID",async({page})=>{
 await page.setContent('<label>Confirm ID<input id="reason"></label><button id="confirm" disabled>Confirm</button>');
 const result=await page.evaluate(async source=>{
  const url=URL.createObjectURL(new Blob([source],{type:"text/javascript"}));
  const {confirmationReasonValid:valid}=await import(url);URL.revokeObjectURL(url);
  let checks=0,actions=0;const i=document.querySelector("#reason"),b=document.querySelector("#confirm"),id="AMR-OTHER";
  i.oninput=()=>b.disabled=!valid(i.value,id);b.onclick=()=>{if(valid(i.value,id))actions++};
  const check=(v,m)=>{if(!v)throw Error(m);checks++};
  for(const value of [""," ","amr-other","AMR-OTHE","AMR-OTHERX"," AMR-OTHER","AMR-OTHER ","AMR-OTHER\t","AMR-OTHER"]){i.value=value;i.dispatchEvent(new Event("input"));check(b.disabled===(i.value!==id),"button "+JSON.stringify(value));b.click();}
  check(actions===1,"exact ID only");
  for(const [value,want] of [["",false],["  ",false],["\n",false],[" valid ",true],[null,false],["reason",true]])check(valid(value)===want,"reason "+JSON.stringify(value));
  return {checks,actions};
 },source);
 expect(result).toEqual({checks:16,actions:1});
});
