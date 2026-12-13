// No personal email addresses, no public registration, no service key in browser.
const origin = "https://amora-foundation.amorafoundation-tz.workers.dev";
const cors = {"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"authorization, apikey, content-type","Vary":"Origin","Cache-Control":"no-store","Content-Type":"application/json"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:cors});
const base=Deno.env.get("SUPABASE_URL")!;
const anon=Deno.env.get("SUPABASE_ANON_KEY")!;
const service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const validId=(s:unknown)=>typeof s==="string"&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(s);
const randomHex=(n:number)=>Array.from(crypto.getRandomValues(new Uint8Array(n)),b=>b.toString(16).padStart(2,"0")).join("");
const password=()=>"Am!"+randomHex(16)+"9";
async function call(path:string,key:string,bearer:string,method="GET",body?:unknown){
  const r=await fetch(base+path,{method,headers:{apikey:key,Authorization:"Bearer "+bearer,"Content-Type":"application/json"},...(body===undefined?{}:{body:JSON.stringify(body)})});
  if(!r.ok)throw new Error("Backend operation rejected");
  return r.status===204?null:await r.json();
}
const rpc=(name:string,body:unknown,key:string,bearer:string)=>call("/rest/v1/rpc/"+name,key,bearer,"POST",body);
Deno.serve(async req=>{
  if(req.headers.get("origin")&&req.headers.get("origin")!==origin)return reply({message:"Origin not allowed"},403);
  if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
  if(req.method!=="POST")return reply({message:"Method not allowed"},405);
  const bearer=req.headers.get("authorization")?.match(/^Bearer ([^ ]+)$/i)?.[1];
  if(!bearer||!base||!anon||!service)return reply({message:"Authentication required"},401);
  let actor:any,owner=false;
  try{
    actor=await call("/auth/v1/user",anon,bearer);
    if(!validId(actor?.id))return reply({message:"Authentication required"},401);
    owner=await rpc("has_role",{wanted:"owner"},anon,bearer)===true;
    if(!owner&&await rpc("has_role",{wanted:"admin"},anon,bearer)!==true)return reply({message:"Administrator with MFA required"},403);
  }catch{return reply({message:"Administrator with MFA required"},403);}
  let body:any;try{const raw=await req.text();if(raw.length>4096)return reply({message:"Request too large"},413);body=JSON.parse(raw);}catch{return reply({message:"Invalid request"},400);}
  if(body?.action==="create"){
    const name=typeof body.name==="string"?body.name.trim():"";
    const kind=body.kind,role=body.role||null;
    if(name.length<1||name.length>150||!["member","guest"].includes(kind)||(role!==null&&(!owner||kind!=="member"||!["admin","treasurer","staff","it"].includes(role))))return reply({message:"Invalid account or insufficient permission"},400);
    const id="AMR-"+randomHex(6).toUpperCase(),initial=password();
    let uid:string|undefined;
    try{
      const created=await call("/auth/v1/admin/users",service,service,"POST",{email:id.toLowerCase()+"@accounts.amora.invalid",password:initial,email_confirm:true,app_metadata:{amora_issued:true}});
      uid=created?.id??created?.user?.id;
      if(!validId(uid))throw new Error("Auth creation failed");
      await rpc("provision_issued_account",{p_actor:actor.id,p_user:uid,p_login:id,p_name:name,p_kind:kind,p_role:role},service,service);
      return reply({id,password:initial,name,kind,role});
    }catch{
      // Delete only the identity this request just created, never an existing account.
      if(uid&&validId(uid))try{await call("/auth/v1/admin/users/"+uid,service,service,"DELETE");}catch{}
      return reply({message:"Account creation failed. No credentials were issued; check the account list before retrying."},409);
    }
  }
  if(body?.action==="reset"){
    if(!owner||!validId(body.person))return reply({message:"Owner authorization required"},403);
    try{
      const targets=await rpc("issued_reset_target",{p_actor:actor.id,p_person:body.person},service,service),target=targets?.[0];
      if(!validId(target?.auth_id)||typeof target?.login_id!=="string")return reply({message:"Only ordinary active member or guest accounts can be reset here."},403);
      const initial=password();
      await call("/auth/v1/admin/users/"+target.auth_id,service,service,"PUT",{password:initial});
      await rpc("finish_issued_reset",{p_actor:actor.id,p_person:body.person},service,service);
      return reply({id:target.login_id,password:initial});
    }catch{return reply({message:"Password reset could not be confirmed. Contact the account owner."},409);}
  }
  return reply({message:"Unsupported operation"},400);
});