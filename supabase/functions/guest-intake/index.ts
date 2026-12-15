// Guest submissions do not create Auth accounts. Service key stays in this function.
const origin=Deno.env.get("AMORA_ALLOWED_ORIGIN") || "https://amora-foundation.amorafoundation-tz.workers.dev";
const cors={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"apikey, content-type, authorization","Cache-Control":"no-store","Content-Type":"application/json","Vary":"Origin"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:cors});
const base=Deno.env.get("SUPABASE_URL")!,service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const hex=(b:Uint8Array)=>Array.from(b,n=>n.toString(16).padStart(2,"0")).join("");
const hash=async(code:string)=>hex(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(code))));
const rpc=async(name:string,body:unknown)=>{const r=await fetch(base+"/rest/v1/rpc/"+name,{method:"POST",headers:{apikey:service,Authorization:"Bearer "+service,"Content-Type":"application/json"},body:JSON.stringify(body)});if(!r.ok)throw Error("Request rejected");return r.json();};
const codeValid=(s:string)=>/^[a-f0-9]{64}$/.test(s);
const validId=(s:unknown)=>typeof s==="string"&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(s);
Deno.serve(async req=>{
 if(req.headers.get("origin")!==origin)return reply({message:"Origin not allowed"},403);
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
 if(req.method!=="POST")return reply({message:"Method not allowed"},405);
 if(!base||!service)return reply({message:"Backend unavailable"},503);
 const length=Number(req.headers.get("content-length")||"0");if(length>4400000)return reply({message:"Request too large"},413);
 try{
  const f=await req.formData();const val=(k:string)=>String(f.get(k)||"").trim();const action=val("action"),code=val("code").toLowerCase();
  if(action==="options")return reply(await rpc("guest_booking_options",{}));
  if(action==="status"){
   if(!codeValid(code))return reply({message:"Enter the private retrieval code"},400);
   const result=await rpc("guest_access_status",{p_hash:await hash(code)});return result?reply(result):reply({message:"No matching guest record"},404);
  }
  if(await rpc("intake_is_open",{})!==true)return reply({message:"Guest submissions are not open yet."},403);
  const name=val("name");if(!name||name.length>150)return reply({message:"Enter your full name"},400);
  if(action==="application"){
   const reason=val("reason"),skills=val("skills");
   if(!reason||!skills||reason.length>2000||skills.length>2000||(code&&!codeValid(code)))return reply({message:"Complete all three questions"},400);
   const id=await rpc("guest_apply_membership",{p_name:name,p_reason:reason,p_skills:skills,p_hash:code?await hash(code):null});
   return reply({submitted:true,application:id});
  }
  if(action==="payment"){
   const event=val("event"),price=Number(val("price")),file=f.get("evidence");
   if(!codeValid(code)||!validId(event)||!Number.isSafeInteger(price)||price<1||price>1000000000||!(file instanceof File)||file.size<8||file.size>4194304||!["image/jpeg","image/png","image/webp","application/pdf"].includes(file.type))return reply({message:"Choose an event and upload a valid receipt (up to 4 MB)."},400);
   const guestHash=await hash(code);
   if(await rpc("guest_access_status",{p_hash:guestHash}))return reply({submitted:true});
   const h=new Uint8Array(await file.slice(0,12).arrayBuffer()),ascii=String.fromCharCode(...h);
   const matches=file.type==="image/jpeg"?h[0]===255&&h[1]===216&&h[2]===255:file.type==="image/png"?hex(h.slice(0,8))==="89504e470d0a1a0a":file.type==="image/webp"?ascii.startsWith("RIFF")&&ascii.slice(8,12)==="WEBP":ascii.startsWith("%PDF-");
   if(!matches)return reply({message:"File type does not match its contents."},400);
   const options=await rpc("guest_booking_options",{});
   const selected=options?.events?.find((ev:{id:string;price_tzs:number})=>ev.id===event);
   if(!options?.open||!selected||Number(selected.price_tzs)!==price||val("number")!==options.destination.number||val("recipient")!==options.destination.recipient)return reply({message:"Event or payment instructions changed. Contact AMORA before paying again."},409);
   const destination=options.destination;
   const fingerprint=hex(new Uint8Array(await crypto.subtle.digest("SHA-256",await file.arrayBuffer())));
   const payload=await hash(JSON.stringify([name,event,price,destination,file.type,fingerprint]));
   const payment=await rpc("reserve_guest_booking",{p_hash:guestHash,p_payload:payload,p_event:event,p_fingerprint:fingerprint,p_destination:destination});
   if(!validId(payment))return reply({message:"Upload could not be reserved."},409);
   const upload=await fetch(base+"/storage/v1/object/payment-evidence/"+payment+"/evidence",{method:"POST",headers:{apikey:service,Authorization:"Bearer "+service,"Content-Type":file.type,"x-upsert":"false"},body:file});
   if(!upload.ok){
    // An existing object may be a retry. Verify bytes, not just an HTTP conflict.
    const existing=await fetch(base+"/storage/v1/object/payment-evidence/"+payment+"/evidence",{headers:{apikey:service,Authorization:"Bearer "+service}});
    if(!existing.ok||hex(new Uint8Array(await crypto.subtle.digest("SHA-256",await existing.arrayBuffer())))!==fingerprint)return reply({message:"Upload could not be confirmed. Keep your access code."},409);
   }
   try{await rpc("finish_guest_booking",{p_name:name,p_event:event,p_payment:payment,p_hash:guestHash,p_payload:payload,p_fingerprint:fingerprint,p_destination:destination,p_price:price});}
   catch{try{if(await rpc("guest_access_status",{p_hash:guestHash}))return reply({submitted:true});}catch{}return reply({message:"Submission not confirmed. Check status with your saved code before retrying."},409);}
   return reply({submitted:true});
  }
  return reply({message:"Unsupported operation"},400);
 }catch{return reply({message:"Request could not be completed. Check your entries and try again."},400);}
});