const origin=Deno.env.get("AMORA_ALLOWED_ORIGIN") || "https://amora-foundation.amorafoundation-tz.workers.dev";
const base=Deno.env.get("SUPABASE_URL")!,service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,anon=Deno.env.get("SUPABASE_ANON_KEY")!;
const headers={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"authorization, apikey, content-type","Cache-Control":"no-store","Content-Type":"application/json","Vary":"Origin"};
const reply=(value:unknown,status=200)=>new Response(JSON.stringify(value),{status,headers});
const uuid=(v:string)=>/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v);
const hex=(b:Uint8Array)=>Array.from(b,x=>x.toString(16).padStart(2,"0")).join("");
async function rpc(name:string,body:unknown,key:string,auth:string){
 const r=await fetch(base+"/rest/v1/rpc/"+name,{method:"POST",headers:{apikey:key,Authorization:auth,"Content-Type":"application/json"},body:JSON.stringify(body)});
 if(!r.ok){const payload=await r.json().catch(()=>null);throw Error(payload?.message||"Request rejected");}
 return r.status===204?null:r.json();
}
Deno.serve(async req=>{
 if(req.headers.get("origin")!==origin)return reply({message:"Origin not allowed"},403);
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(req.method!=="POST")return reply({message:"Method not allowed"},405);
 const bearer=req.headers.get("authorization");if(!bearer?.startsWith("Bearer ")||!base||!service||!anon)return reply({message:"Sign in again"},401);
 if(Number(req.headers.get("content-length")||0)>4400000)return reply({message:"File too large (4 MB maximum)"},413);
 try{
 const person=await rpc("my_person",{},anon,bearer);if(typeof person!=="string"||!uuid(person))return reply({message:"Active member account required"},403);
 if(await rpc("member_payments_open",{},anon,bearer)!==true)return reply({message:"Member payments are closed"},403);
 const f=await req.formData(),event=String(f.get("event")||""),campaign=String(f.get("campaign")||""),file=f.get("evidence");
 if((event&&!uuid(event))||(campaign&&!uuid(campaign))||(event&&campaign)||!(file instanceof File)||file.size<8||file.size>4194304||!["image/jpeg","image/png","image/webp","application/pdf"].includes(file.type))return reply({message:"Choose a purpose and a screenshot or PDF (up to 4 MB)."},400);
 const bytes=new Uint8Array(await file.arrayBuffer()),h=bytes.slice(0,12),ascii=String.fromCharCode(...h);
 const valid=file.type==="image/jpeg"?h[0]===255&&h[1]===216&&h[2]===255:file.type==="image/png"?hex(h.slice(0,8))==="89504e470d0a1a0a":file.type==="image/webp"?ascii.startsWith("RIFF")&&ascii.slice(8,12)==="WEBP":ascii.startsWith("%PDF-");
 if(!valid)return reply({message:"File type does not match its contents"},400);
 const digest=hex(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes))),serviceAuth="Bearer "+service;
 let record;
 if(event){
   let guests:unknown;
   try{guests=JSON.parse(String(f.get("party_guests")||"null"));}catch{return reply({message:"Enter one full name per guest."},409);}
   const expected=String(f.get("party_expected")||""),member=String(f.get("party_member")||"");
   if(!Array.isArray(guests)||guests.length>10||guests.some(x=>typeof x!=="string"||x.length>100)||!/^[1-9][0-9]{0,9}$/.test(expected)||Number(expected)>1000000000||!["yes","no"].includes(member)){
     return reply({message:"Refresh Giving to see your current ticket total. If you already paid, do not pay again."},409);
   }
   try{record=await rpc("reserve_member_event_party",{p_person:person,p_hash:digest,p_event:event,p_guests:guests,p_expected:Number(expected),p_include_member:member==="yes"},service,serviceAuth);}
   catch(error){
     const message=error instanceof Error?error.message:"";
     const safe=/^(Member payments are closed|This event is not taking|Guests are not enabled|Contact AMORA|The ticket total changed|Not enough tickets|A booking is already|One of these guests|This receipt is already|Enter a different full name|Each guest must|This proof has already|Submission limit reached)/;
     return reply({message:safe.test(message)?message:"This booking could not be confirmed. Check your submission history before paying again."},409);
   }
 }else record=await rpc("reserve_payment_proof",{p_person:person,p_hash:digest,p_event:null,p_campaign:campaign||null},service,serviceAuth);
 if(record?.status!=="uploading")return reply({id:record.id,status:record.status,existing:true});
 const r=await fetch(base+"/storage/v1/object/payment-evidence/"+record.id+"/evidence",{method:"POST",headers:{apikey:service,Authorization:serviceAuth,"Content-Type":file.type,"x-upsert":"false"},body:bytes});
 if(!r.ok&&r.status!==409&&r.status!==400)return reply({message:"Upload interrupted. Retry the same file."},503);
 // Finalization checks object existence; a retry of the same hash cannot create another record.
 const rawAmount=String(f.get("suggested_amount")||"");
 const rawReference=String(f.get("suggested_reference")||"").trim();
 const rawDate=String(f.get("suggested_date")||"");
 const suggestedAmount=/^\d{1,10}$/.test(rawAmount)&&Number(rawAmount)>0&&Number(rawAmount)<=1000000000?Number(rawAmount):null;
 const parsed=/^\d{4}-\d{2}-\d{2}$/.test(rawDate)?new Date(rawDate+"T00:00:00Z"):null;
 const suggestedDate=parsed&&!Number.isNaN(parsed.getTime())&&parsed.toISOString().slice(0,10)===rawDate?rawDate:null;
 const suggestedReference=rawReference.length<=100?rawReference||null:null;
 await rpc("finish_payment_proof_with_hints",{p_person:person,p_id:record.id,p_amount:suggestedAmount,p_reference:suggestedReference,p_date:suggestedDate},service,serviceAuth);
 return reply({id:record.id,status:"submitted"});
 }catch{return reply({message:"Submission could not be confirmed. Check your payment history or retry the same file. Duplicate proofs cannot be submitted."},409);}
});