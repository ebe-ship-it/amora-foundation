import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { createInterface } from 'node:readline';

function connect(args) {
  const child=spawn(process.execPath,args,{stdio:['pipe','pipe','pipe'],env:process.env});
  let next=1,tail='';
  const pending=new Map();
  child.stderr.on('data',b=>{tail=(tail+b.toString()).slice(-850);});
  const lines=createInterface({input:child.stdout});
  lines.on('line',line=>{
    let m;try{m=JSON.parse(line);}catch{return;}
    if(!pending.has(m.id))return;
    const {resolve,reject,timer}=pending.get(m.id);pending.delete(m.id);clearTimeout(timer);
    if(m.error)reject(Error(m.error.message));else resolve(m.result);
  });
  child.on('exit',code=>{for(const p of pending.values()){clearTimeout(p.timer);p.reject(Error('MCP closed ('+code+'): '+tail));}pending.clear();});
  child.on('error',error=>{for(const p of pending.values()){clearTimeout(p.timer);p.reject(error);}pending.clear();});
  const send=(method,params)=>child.stdin.write(JSON.stringify({jsonrpc:'2.0',method,params})+'\n');
  const request=(method,params={})=>new Promise((resolve,reject)=>{
    const id=next++,timer=setTimeout(()=>{pending.delete(id);reject(Error('MCP timeout: '+method+' '+tail));},35_000);
    pending.set(id,{resolve,reject,timer});
    child.stdin.write(JSON.stringify({jsonrpc:'2.0',id,method,params})+'\n');
  });
  const init=async()=>{
    const reply=await request('initialize',{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'amora-qa-smoke',version:'1.0.0'}});
    send('notifications/initialized',{});
    return reply.serverInfo?.name;
  };
  const close=()=>{child.stdin.end();child.kill('SIGTERM');};
  return {init,close,request};
}
async function invoke(client,name,input={}){
  const result=await client.request('tools/call',{name,arguments:input});
  const data=result.content?.filter(c=>c.type==='text').map(c=>c.text).join('\n')??'';
  assert(!result.isError,name+': '+data.slice(0,300));
  return data;
}
const server=createServer((req,res)=>{
  if(req.url==='/activate.js'){
    res.setHeader('Content-Type','text/javascript');
    return res.end('document.querySelector("button").addEventListener("click",()=>{document.querySelector("[role=status]").textContent="AMORA fixture verified"})');
  }
  res.setHeader('Content-Type','text/html; charset=utf-8');
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'");
  res.end('<!doctype html><html lang=en><title>AMORA MCP fixture</title><h1>AMORA local fixture</h1><button>Check fixture</button><p role="status">Waiting</p><script src="/activate.js" defer></script></html>');
});
const playwright=connect(['node_modules/playwright/cli.js','run-test-mcp-server','--headless','--config','playwright.config.ts']);
const chrome=connect(['scripts/amora-devtools.mjs']);
try{
  await new Promise((resolve,reject)=>{server.on('error',reject);server.listen(0,'127.0.0.1',resolve);});
  await playwright.init();
  const registered=await playwright.request('tools/list');
  const pwNames=new Set(registered.tools.map(t=>t.name));
  for(const n of ['planner_setup_page','generator_setup_page','test_run'])assert(pwNames.has(n),'Missing Playwright agent tool '+n);
  const preview=await invoke(playwright,'planner_setup_page',{project:'chromium-desktop',seedFile:'qa/specs/seed.spec.ts'});
  const snapshot=await invoke(playwright,'browser_snapshot');
  assert((preview+snapshot).includes('There’s a place for you here.'),'Playwright seed did not render AMORA');
  console.log('Playwright MCP opened the AMORA loopback seed and exposes generator and healer tools.');
  await chrome.init();
  const list=await chrome.request('tools/list');
  for(const n of ['new_page','take_snapshot','click'])assert(list.tools.some(t=>t.name===n),'Missing DevTools tool '+n);
  const pages=await invoke(chrome,'new_page',{url:'http://127.0.0.1:'+server.address().port+'/'});
  const selected=pages.match(/^([0-9]+):.*\[selected\]/m);
  assert(selected,'No active DevTools fixture page');
  const pageId=Number(selected[1]);
  const before=await invoke(chrome,'take_snapshot',{pageId});
  assert(before.includes('AMORA local fixture'),'Real Chrome did not render the fixture');
  const match=before.match(/uid=([^\s]+)\s+button "Check fixture"/);
  assert(match,'The Chrome snapshot did not expose the fixture button');
  await invoke(chrome,'click',{uid:match[1],pageId});
  assert((await invoke(chrome,'take_snapshot',{pageId})).includes('AMORA fixture verified'));
  console.log('Chrome DevTools MCP navigated to loopback, inspected the page, clicked the button and verified the resulting DOM state.');
}finally{
  chrome.close();playwright.close();server.closeAllConnections();server.close();
}
