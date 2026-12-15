(() => {
"use strict";
if(!/^\/guest\/?$/.test(location.pathname))return;
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;};
const btn=(label,fn,cls="section-link")=>{const b=el("button",label,cls);b.type="button";b.addEventListener("click",fn);return b;};
const label=(text,input)=>{const l=el("label",text);l.append(input);return l;};
const input=(type,name)=>{const n=el("input");n.type=type;n.name=name;return n;};
const normalize=x=>String(x||"").trim().replace(/[\s-]/g,"").toLowerCase();
const valid=x=>/^[a-f0-9]{64}$/.test(x);
const money=x=>new Intl.NumberFormat("en-TZ").format(Number(x))+" TSh";
async function request(action,fields={},file){
 const f=new FormData();f.append("action",action);for(const [k,v] of Object.entries(fields))f.append(k,String(v));if(file)f.append("evidence",file,file.name);
 const c=new AbortController(),timer=setTimeout(()=>c.abort(),40000);
 try{const r=await fetch("/api/functions/v1/guest-intake",{method:"POST",headers:{"X-Amora-Request":"1","X-Amora-Anonymous":"1","Accept":"application/json"},body:f,cache:"no-store",signal:c.signal});const d=await r.json();if(!r.ok)throw Error(d.message||"Request failed. Try again.");return d;}finally{clearTimeout(timer);}
}
function saveKey(key){const u=URL.createObjectURL(new Blob([key+"\n"],{type:"text/plain"}));const a=el("a");a.href=u;a.download="AMORA-private-access.txt";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),30000);}
async function copy(text,msg){try{await navigator.clipboard.writeText(text);msg.textContent="Copied.";}catch{msg.textContent="Select and copy the displayed text.";}}
function init(status){
 if(status.dataset.guestRelease)return;
 const original=status.querySelector("form"),oldInput=original?.querySelector('input[name="code"]'),result=status.querySelector(".guest-result"),hero=document.querySelector(".guest-hero");
 if(!original||!oldInput||!result||!hero)return;
 status.dataset.guestRelease="1";
 hero.querySelector("h1").textContent="Guest tickets";
 const eyebrow=hero.querySelector(".eyebrow");if(eyebrow)eyebrow.textContent="AMORA EVENTS";
 hero.querySelector("p").textContent="Pay, upload proof and save your access key. No account needed.";
 const actions=document.querySelector(".guest-actions");
 const payment=el("section","","card section amora-guest-flow");payment.id="guest-pay";
 payment.append(el("h2","Make a payment"),el("p","Choose an event and follow the steps.","muted"));
 status.parentNode.insertBefore(payment,status);
 const contact=document.getElementById("guest-contact");if(contact)status.after(contact);
 if(actions){actions.replaceChildren(btn("Make a payment",()=>payment.scrollIntoView({behavior:"smooth"}),"primary"),btn("Retrieve my ticket",()=>status.scrollIntoView({behavior:"smooth"})));}
 status.querySelector("h2").textContent="Retrieve your ticket";
 const help=status.querySelector("#guest-reference-help");if(help)help.textContent="Upload your saved key file or paste your private access key.";
 // Preserve the deployed receipt and ticket document renderer; only call it after approval.
 original.hidden=true;original.style.display="none";
 const lookup=el("form","","amora-guest-flow"),keyField=input("password","access_key");keyField.autocomplete="off";keyField.maxLength=100;keyField.required=true;
 const keyFile=input("file","key_file");keyFile.accept=".txt,text/plain";
 const check=el("button","Check status","primary");check.type="submit";
 lookup.append(label("Private access key",keyField),label("Or upload saved key file",keyFile),check);
 status.insertBefore(lookup,result);
 let seq=0;
 async function checkKey(){
 const key=normalize(keyField.value),attempt=++seq;
 result.replaceChildren(el("p","Checking…","muted"));check.disabled=true;
 try{
 if(!valid(key))throw Error("Enter the complete private access key.");
 const d=await request("status",{code:key});if(attempt!==seq)return;
 const title={pending:"Awaiting approval",verified:"Payment approved",rejected:"Payment denied",clarification:"More information needed",reversed:"Payment reversed"}[d.status]||"Payment status: "+d.status;
 if(d.status==="verified"){
   oldInput.value=key;original.requestSubmit();return;
 }
 result.replaceChildren(el("h3",title),el("p",[d.name,d.event,d.amount!=null?money(d.amount):""].filter(Boolean).join(" · ")));
 if(d.reason)result.append(el("p",d.reason,"notice"));
 if(d.status==="pending")result.append(el("p","Check again after the treasurer reviews your payment.","muted"));
 }catch(e){if(attempt===seq)result.replaceChildren(el("p",e.message+" If you already paid, do not pay again.","notice"));}
 finally{if(attempt===seq)check.disabled=false;}
 }
 lookup.addEventListener("submit",e=>{e.preventDefault();checkKey();});
 keyFile.addEventListener("change",async()=>{try{const f=keyFile.files?.[0];if(!f)return;if(f.size>256)throw Error("Choose your AMORA access key text file.");const k=normalize(await f.text());if(!valid(k))throw Error("This is not a valid AMORA access key file.");keyField.value=k;await checkKey();}catch(e){result.replaceChildren(el("p",e.message,"notice"));}finally{keyFile.value="";}});
 const observer=new MutationObserver(()=>{const h=result.querySelector("h3");if(h?.textContent==="Payment verified")h.textContent="Payment approved";for(const b of result.querySelectorAll("button"))if(/^(Receipt|Ticket) (PDF|PNG)$/.test(b.textContent))b.textContent="Download "+b.textContent.toLowerCase().replace(/(pdf|png)$/i,x=>x.toUpperCase());});observer.observe(result,{childList:true,subtree:true,characterData:true});
 const body=el("div","","amora-guest-flow");payment.append(body);
 body.append(el("p","Loading payment options…","muted"));
 request("options").then(options=>{
 body.replaceChildren();
 if(!options.open){body.append(el("p","Guest payments are currently closed.","notice"));return;}
 if(!options.events?.length){body.append(el("p","No events are available for guest payments right now.","notice"));return;}
 const destination=options.destination,events=options.events;
 const form=el("form","","amora-guest-flow"),event=el("select");event.required=true;const empty=el("option","Select event");empty.value="";event.append(empty);
 for(const ev of events){const o=el("option",ev.name+" · "+money(ev.price_tzs));o.value=ev.id;event.append(o);}
 const pay=el("div","","notice amora-guest-flow");
 const name=input("text","name");name.required=true;name.maxLength=150;name.autocomplete="name";
 const evidence=input("file","evidence");evidence.required=true;evidence.accept="image/png,image/jpeg,image/webp,application/pdf,.png,.jpg,.jpeg,.webp,.pdf";
 const submit=el("button","Submit payment","primary");submit.type="submit";submit.disabled=true;
 const feedback=el("p","","notice");feedback.hidden=true;feedback.setAttribute("role","status");
 const access=el("div","","card section amora-guest-flow");access.hidden=true;
 let key="",submitting=false,complete=false;
 function paint(){const ev=events.find(x=>x.id===event.value);pay.replaceChildren();submit.disabled=!ev||submitting||complete;if(!ev){pay.append(el("p","Choose an event to see where to pay."));return;}pay.append(el("h3","2. Pay through M-Pesa"),el("strong",money(ev.price_tzs)),el("p","Number: "+destination.number),el("p","Recipient: "+destination.recipient));if(destination.instructions)pay.append(el("p",destination.instructions));const msg=el("p","","muted");pay.append(btn("Copy payment number",()=>copy(destination.number,msg)),msg,el("p","Confirm the recipient and keep your transaction ID visible in the screenshot.","muted"));}
 event.addEventListener("change",paint);paint();
 form.append(label("1. Choose an event",event),pay,label("3. Your full name",name),label("4. Upload M-Pesa screenshot",evidence),el("p","PNG, JPEG, WebP or PDF · max 4 MB","muted"),submit,feedback);
 body.append(form,access);
 function displayKey(){access.hidden=false;access.replaceChildren(el("h3","Save your private access key"),el("p","Do not lose or share this key. Anyone with it can access your ticket.","notice"),el("p",key,"amora-guest-key"),btn("Download key file",()=>saveKey(key),"primary"));const msg=el("p","","muted");access.append(btn("Copy access key",()=>copy(key,msg)),msg,el("p","Keep the file on your phone. Upload it here later to check your payment.","muted"));keyField.value=key;}
 form.addEventListener("submit",async e=>{e.preventDefault();if(submitting||complete)return;const ev=events.find(x=>x.id===event.value),file=evidence.files?.[0];feedback.hidden=false;
 if(!ev||!name.value.trim()||!file||file.size<8||file.size>4194304){feedback.textContent="Choose an event and a receipt file up to 4 MB.";return;}
 if(!key){key=Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,"0")).join("");displayKey();}
 submitting=true;submit.disabled=true;feedback.textContent="Uploading payment proof…";
 try{const d=await request("payment",{code:key,event:ev.id,price:ev.price_tzs,name:name.value.trim(),number:destination.number,recipient:destination.recipient},file);if(d.submitted!==true)throw Error("Submission was not confirmed.");complete=true;form.hidden=true;form.style.display="none";access.prepend(el("h2","Payment submitted!"),el("p","Awaiting approval","notice"));access.append(btn("Check my payment",()=>{status.scrollIntoView({behavior:"smooth"});checkKey();}));access.scrollIntoView({behavior:"smooth",block:"nearest"});}
 catch(err){feedback.textContent=(err.message||"Submission not confirmed.")+" Save your key and check status before retrying. Do not pay again.";}
 finally{submitting=false;submit.disabled=complete;}
 });
 }).catch(()=>body.replaceChildren(el("p","Payment options are unavailable. Refresh or contact AMORA.","notice")));
}
function scan(){const s=document.getElementById("guest-status");if(s)init(s);}
new MutationObserver(scan).observe(document.documentElement,{subtree:true,childList:true});scan();
})();