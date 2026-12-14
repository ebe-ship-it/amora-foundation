// Guest submissions do not create Auth accounts. Service key stays in this function.
const origin=Deno.env.get("AMORA_ALLOWED_ORIGIN") || "https://amora-foundation.amorafoundation-tz.workers.dev";
const cors={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"apikey, content-type, authorization","Cache-Control":"no-store","Content-Type":"application/json","Vary":"Origin"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:cors});
const base=Deno.env.get("SUPABASE_URL")!,service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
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
  if(action==="payment")return reply({message:"Please message AMORA administration from the Guest page for new payments. Previously issued ticket codes still work."},409);
  return reply({message:"Unsupported operation"},400);
 }catch{return reply({message:"Request could not be completed. Check your entries and try again."},400);}
});