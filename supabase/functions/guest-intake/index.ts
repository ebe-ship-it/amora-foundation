// Guest submissions do not create Auth accounts. Service key stays in this function.
const origin=Deno.env.get("AMORA_ALLOWED_ORIGIN") || "https://amora-foundation.amorafoundation-tz.workers.dev";
const cors={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"apikey, content-type, authorization","Cache-Control":"no-store","Content-Type":"application/json","Vary":"Origin"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:cors});
const base=Deno.env.get("SUPABASE_URL")!,service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const validId=(x:unknown)=>typeof x==="string"&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(x);
const hex=(b:Uint8Array)=>Array.from(b,n=>n.toString(16).padStart(2,"0")).join("");
const hash=async(code:string)=>hex(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(code))));
const rpc=async(name:string,body:unknown)=>{const r=await fetch(base+"/rest/v1/rpc/"+name,{method:"POST",headers:{apikey:service,Authorization:"Bearer "+service,"Content-Type":"application/json"},body:JSON.stringify(body)});if(!r.ok)throw Error("Request rejected");return r.json();};
const codeValid=(s:string)=>/^[a-f0-9]{64}$/.test(s);
Deno.serve(async req=>{
 if(req.headers.get("origin")!==origin)return reply({message:"Origin not allowed"},403);
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
 if(req.method!=="POST")return reply({message:"Method not allowed"},405);
 if(!base||!service)return reply({message:"Backend unavailable"},503);
 const length=Number(req.headers.get("content-length")||"0");if(length>4400000)return reply({message:"Request too large"},413);
 try{
  const f=await req.formData();const val=(k:string)=>String(f.get(k)||"").trim();const action=val("action"),code=val("code").toLowerCase();
  if(action==="status"){
   if(!codeValid(code))return reply({message:"Enter the private retrieval code"},400);
   const result=await rpc("guest_payment_status",{p_hash:await hash(code)});return result?reply(result):reply({message:"No matching guest record"},404);
  }
  if(await rpc("intake_is_open",{})!==true)return reply({message:"Guest submissions are not open yet."},403);
  const name=val("name");if(!name||name.length>150)return reply({message:"Enter your full name"},400);
  if(action==="application"){
   const reason=val("reason"),skills=val("skills");
   if(!reason||!skills||reason.length>2000||skills.length>2000||(code&&!codeValid(code)))return reply({message:"Complete all three questions"},400);
   const id=await rpc("guest_apply_membership",{p_name:name,p_reason:reason,p_skills:skills,p_hash:code?await hash(code):null});
   return reply({submitted:true,application:id});
  }
  if(action!=="payment")return reply({message:"Unsupported operation"},400);
  const event=val("event"),amount=Number(val("amount")),reference=val("reference"),date=val("paid"),file=f.get("evidence");
  if(!validId(event)||!Number.isSafeInteger(amount)||amount<1||amount>1000000000||!reference||reference.length>100||!Number.isFinite(Date.parse(date))||!(file instanceof File)||file.size<8||file.size>4194304||!["image/jpeg","image/png","image/webp","application/pdf"].includes(file.type))return reply({message:"Complete the event, payment information and evidence (up to 4 MB)."},400);
  // Validate the declared file type using its leading bytes.
  const h=new Uint8Array(await file.slice(0,12).arrayBuffer());const ascii=String.fromCharCode(...h);
  const matches=file.type==="image/jpeg"?h[0]===255&&h[1]===216&&h[2]===255:file.type==="image/png"?hex(h.slice(0,8))==="89504e470d0a1a0a":file.type==="image/webp"?ascii.startsWith("RIFF")&&ascii.slice(8,12)==="WEBP":ascii.startsWith("%PDF-");
  if(!matches)return reply({message:"File type does not match its contents"},400);
  // The browser generates the recovery code before submitting, so a lost response is recoverable.
  if(!codeValid(code))return reply({message:"A valid private retrieval code is required"},400);
  const guestHash=await hash(code);
  // A repeat of an already recorded submission does not need another evidence upload.
  if(await rpc("guest_payment_status",{p_hash:guestHash}))return reply({submitted:true});
  const digest=hex(new Uint8Array(await crypto.subtle.digest("SHA-256",await file.arrayBuffer())));
  const fingerprint=await hash(JSON.stringify([name,event,amount,reference,date,file.type,digest]));
  const payment=await rpc("reserve_guest_evidence",{p_hash:guestHash,p_payload:fingerprint});
  if(!validId(payment))return reply({message:"Evidence upload could not be reserved."},409);
  const upload=await fetch(base+"/storage/v1/object/payment-evidence/"+payment+"/evidence",{method:"POST",headers:{apikey:service,Authorization:"Bearer "+service,"Content-Type":file.type,"x-upsert":"false"},body:file});
  if(!upload.ok&&![400,409].includes(upload.status))return reply({message:"Evidence could not be uploaded"},409);
  try{await rpc("finish_guest_evidence",{p_name:name,p_amount:amount,p_reference:reference,p_paid_at:date,p_event:event,p_payment:payment,p_hash:guestHash,p_payload:fingerprint});}
  catch{
   // Treat a committed response lost in transit as success. Never blindly delete private evidence.
   try{if(await rpc("guest_payment_status",{p_hash:guestHash}))return reply({submitted:true});}catch{/* Status may be temporarily unavailable. */}
   return reply({message:"Submission could not be confirmed. Check your private code before retrying."},409);
  }
  return reply({submitted:true,payment});
 }catch{return reply({message:"Request could not be completed. Check your entries and try again."},400);}
});