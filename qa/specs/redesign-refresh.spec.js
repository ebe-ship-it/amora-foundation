import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
const source=readFileSync(new URL('../../src/live/ui/live-refresh.mjs',import.meta.url),'utf8');

test('refresh scheduler respects visibility, connectivity, idle, overlap and cleanup',async({page})=>{
 await page.setContent('<button>Refresh fixture</button>');
 const result=await page.evaluate(async source=>{
  const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));
  const {startLiveRefresh}=await import(url);URL.revokeObjectURL(url);
  let checks=0,now=0,visible=true,online=true,serial=0,calls=0,active=0,maxActive=0,resolve,blocking=false;
  const queue=new Map();
  function check(x,label){if(!x)throw Error(label);checks++;}
  const original={now:Date.now,st:setTimeout,ct:clearTimeout};
  Date.now=()=>now;
  window.setTimeout=(fn,delay)=>{const id=++serial;queue.set(id,{fn,at:now+delay});return id;};
  window.clearTimeout=id=>queue.delete(id);
  Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>visible?'visible':'hidden'});
  Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>online});
  const flush=async()=>{for(let i=0;i<6;i++)await Promise.resolve();};
  const advance=async ms=>{now+=ms;for(const [id,task] of [...queue])if(task.at<=now){queue.delete(id);task.fn();}await flush();};
  const delay=()=>Math.min(...[...queue.values()].map(x=>x.at-now));
  const stop=startLiveRefresh(async()=>{calls++;active++;maxActive=Math.max(active,maxActive);if(blocking)await new Promise(r=>resolve=r);active--;});
  try{
   check(delay()===20000,'initial 20s');await advance(19999);check(calls===0,'not early');await advance(1);check(calls===1,'scheduled refresh');
   visible=false;document.dispatchEvent(new Event('visibilitychange'));check(queue.size===0,'hidden stops timer');await advance(60000);check(calls===1,'hidden no request');
   visible=true;document.dispatchEvent(new Event('visibilitychange'));await flush();check(calls===2,'visibility wakes');
   online=false;window.dispatchEvent(new Event('offline'));await advance(60000);check(calls===2&&queue.size===0,'offline no request');
   online=true;window.dispatchEvent(new Event('online'));await flush();check(calls===3,'online wakes');
   await advance(300000);check(calls===4&&delay()===60000,'idle cadence');document.dispatchEvent(new Event('click'));check(delay()===20000,'interaction restores cadence');
   blocking=true;await advance(20000);check(active===1,'in-flight request');window.dispatchEvent(new Event('online'));document.dispatchEvent(new Event('visibilitychange'));check(maxActive===1,'no overlap');
   blocking=false;resolve();await flush();check(active===0&&maxActive===1&&calls===6,'one queued wake');
   stop();check(queue.size===0,'cleanup timers');window.dispatchEvent(new Event('online'));await advance(120000);check(calls===6,'cleanup listeners');
   return {checks,calls,maxActive};
  }finally{stop();Date.now=original.now;window.setTimeout=original.st;window.clearTimeout=original.ct;delete document.visibilityState;delete navigator.onLine;}
 },source);
 expect(result).toEqual({checks:15,calls:6,maxActive:1});
});
