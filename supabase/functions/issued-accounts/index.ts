// No personal email addresses, no public registration, no service key in browser.
const origin = Deno.env.get("AMORA_ALLOWED_ORIGIN") || "https://amora-foundation.amorafoundation-tz.workers.dev";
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
  if(!base||!anon||!service)return reply({message:"Backend configuration unavailable"},503);
  let body:any;try{const raw=await req.text();if(raw.length>4096)return reply({message:"Request too large"},413);body=JSON.parse(raw);}catch{return reply({message:"Invalid request"},400);}
  if(body?.action==="bootstrap"){
    const code=typeof body.code==="string"?body.code.trim().toLowerCase():"";
    const id=typeof body.id==="string"?body.id.trim().toUpperCase():"";
    const name=typeof body.name==="string"?body.name.trim():"";
    const password=body.password;
    if(!/^[a-f0-9]{64}$/.test(code)||!/^AMR-[A-Z0-9]{4,20}$/.test(id)||name.length<1||name.length>150||typeof password!=="string"||password.length<14||new TextEncoder().encode(password).length>72)return reply({message:"Enter the activation code, a valid AMORA ID and a private password of at least 14 characters."},400);
    let uid:string|undefined;
    try{
      const claim=await rpc("claim_owner_setup",{p_code:code},service,service);
      if(!validId(claim))return reply({message:"Activation code is invalid, expired or already used."},403);
      const created=await call("/auth/v1/admin/users",service,service,"POST",{email:id.toLowerCase()+"@accounts.amora.invalid",password,email_confirm:true,app_metadata:{amora_issued:true}});
      uid=created?.id??created?.user?.id;
      if(!validId(uid))throw Error("Auth creation failed");
      await rpc("complete_owner_setup",{p_claim:claim,p_user:uid,p_login:id,p_name:name},service,service);
      return reply({created:true,id});
    }catch{
      if(uid&&validId(uid)){
        // Do not delete an account after a potentially successful profile commit.
        try{const profile=await call("/rest/v1/people?select=id&auth_id=eq."+uid,service,service);if(Array.isArray(profile)&&!profile.length)await call("/auth/v1/admin/users/"+uid,service,service,"DELETE");}catch{}
      }
      return reply({message:"Owner setup could not be confirmed. Try signing in with your chosen ID; if no account was created, generate a fresh activation code."},409);
    }
  }
  if(body?.action==="login"){
    const id=typeof body.id==="string"?body.id.trim().toUpperCase():"";
    if(!/^AMR-[A-Z0-9]{4,20}$/.test(id)||typeof body.password!=="string"||body.password.length>128)return reply({message:"Invalid ID or password"},401);
    try{
      const email=await rpc("resolve_issued_login",{p_login:id},service,service);
      if(typeof email!=="string")return reply({message:"Invalid ID or password, or temporarily rate limited"},401);
      const response=await fetch(base+"/auth/v1/token?grant_type=password",{method:"POST",headers:{apikey:anon,"Content-Type":"application/json"},body:JSON.stringify({email,password:body.password})});
      if(!response.ok)return reply({message:"Invalid ID or password, or temporarily rate limited"},401);
      const session=await response.json();
      return reply({access_token:session.access_token,refresh_token:session.refresh_token,expires_in:session.expires_in,expires_at:session.expires_at});
    }catch{return reply({message:"Sign-in unavailable"},503);}
  }
  if(!bearer)return reply({message:"Authentication required"},401);
  let actor:any,owner=false;
  try{
    actor=await call("/auth/v1/user",anon,bearer);
    if(!validId(actor?.id)||await rpc("portal_session_is_valid",{},anon,bearer)!==true)return reply({message:"Authentication required"},401);
  }catch{return reply({message:"Authentication required"},401);}
  if(body?.action==="payment_settings"){
    const { operation, current, open, number, recipient, instructions, reason } = body;
    if(!["destination","member","guest"].includes(operation) || typeof current!=="string" || current.length<1 || current.length>128)
      return reply({message:"Enter your current AMORA password."},400);
    try{
      if(await rpc("has_role",{wanted:"owner"},anon,bearer)!==true)
        return reply({message:"Only an authorized owner can change payment settings."},403);
      const proof=await fetch(base+"/auth/v1/token?grant_type=password",{
        method:"POST",headers:{apikey:anon,"Content-Type":"application/json"},
        body:JSON.stringify({email:actor.email,password:current})
      });
      if(!proof.ok)return reply({message:"Current password is incorrect or temporarily rate limited."},403);
      const session=await proof.json();
      if(session?.user?.id!==actor.id||typeof session.access_token!=="string")return reply({message:"Password verification failed."},403);
      await call("/auth/v1/logout?scope=local",anon,session.access_token,"POST",{});
      await rpc("owner_payment_settings",{p_actor:actor.id,p_operation:operation,p_open:open??null,
        p_number:number??null,p_recipient:recipient??null,p_instructions:instructions??null,p_reason:reason??null},service,service);
      return reply({updated:true});
    }catch{return reply({message:"Payment settings could not be saved. Check the details and current intake status."},409);}
  }
  if(body?.action==="change_id"){
    const old=typeof body.id==="string"?body.id.trim().toUpperCase():"",next=typeof body.next==="string"?body.next.trim().toUpperCase():"";
    if(!/^AMR-[A-Z0-9]{4,20}$/.test(next)||old===next||typeof body.current!=="string")return reply({message:"Choose a different valid AMORA ID"},400);
    try{
      const profiles=await call("/rest/v1/people?select=login_id,status,must_change_password&auth_id=eq."+actor.id,anon,bearer),profile=profiles?.[0];
      if(!profile||profile.login_id!==old||profile.must_change_password||profile.status!=="active")return reply({message:"Active issued account required"},403);
      const roles=await rpc("portal_roles",{},anon,bearer);
      if(Array.isArray(roles)&&roles.length){const checks=await Promise.all(roles.map((r:any)=>rpc("has_role",{wanted:typeof r==="string"?r:r.portal_roles},anon,bearer)));if(!checks.includes(true))return reply({message:"Your assigned role is unavailable"},403);}
      const proof=await fetch(base+"/auth/v1/token?grant_type=password",{method:"POST",headers:{apikey:anon,"Content-Type":"application/json"},body:JSON.stringify({email:actor.email,password:body.current})});
      if(!proof.ok)return reply({message:"Current password is incorrect or temporarily rate limited"},403);
      const session=await proof.json();
      if(session?.user?.id!==actor.id||typeof session.access_token!=="string")return reply({message:"Password verification failed"},403);
      await call("/auth/v1/logout?scope=local",anon,session.access_token,"POST",{});
      await rpc("change_issued_login",{p_user:actor.id,p_old:old,p_new:next},service,service);
      return reply({changed:true,id:next});
    }catch{return reply({message:"ID change not confirmed. The requested ID may already be in use."},409);}
  }
  if(body?.action==="change"){
    const login=typeof body.id==="string"?body.id.trim().toUpperCase():"";
    const current=body.current,password=body.password;
    if(!/^AMR-[A-Z0-9]{4,20}$/.test(login)||typeof current!=="string"||typeof password!=="string"||password.length<12||new TextEncoder().encode(password).length>72||current===password)return reply({message:"Choose a different password of at least 12 characters and at most 72 UTF-8 bytes."},400);
    try{
      const rows=await call("/rest/v1/people?select=login_id,status,must_change_password&auth_id=eq."+actor.id,anon,bearer);
      const profile=rows?.[0];
      if(!profile||profile.status!=="active"||profile.login_id!==login)return reply({message:"Active issued account required"},403);
      // Verify current operational access for privileged accounts.
      const roles=await rpc("portal_roles",{},anon,bearer);
      if(!profile.must_change_password&&Array.isArray(roles)&&roles.length){
        const checks=await Promise.all(roles.map((r:any)=>rpc("has_role",{wanted:typeof r==="string"?r:r.portal_roles},anon,bearer)));
        if(!checks.includes(true))return reply({message:"Your assigned role is unavailable."},403);
      }
      const proof=await fetch(base+"/auth/v1/token?grant_type=password",{method:"POST",headers:{apikey:anon,"Content-Type":"application/json"},body:JSON.stringify({email:actor.email,password:current})});
      if(!proof.ok)return reply({message:"Current password is incorrect or temporarily rate limited."},403);
      const session=await proof.json();
      if(session?.user?.id!==actor.id||typeof session?.access_token!=="string")return reply({message:"Password verification failed"},403);
      await call("/auth/v1/logout?scope=local",anon,session.access_token,"POST",{});
      await call("/auth/v1/admin/users/"+actor.id,service,service,"PUT",{password});
      await rpc("finish_issued_password_change",{p_user:actor.id,p_login:login},service,service);
      return reply({changed:true});
    }catch{return reply({message:"Password change could not be confirmed. If your old password no longer works, contact the administrator."},409);}
  }
  try{
    owner=await rpc("has_role",{wanted:"owner"},anon,bearer)===true;
    if(!owner&&await rpc("has_role",{wanted:"admin"},anon,bearer)!==true)return reply({message:"Administrator with MFA required"},403);
  }catch{return reply({message:"Administrator with MFA required"},403);}
  if(body?.action==="approve_guest"){
    if(!validId(body.application))return reply({message:"Valid application required"},400);
    const id="AMR-"+randomHex(6).toUpperCase(),initial=password();let uid:string|undefined;
    try{
      const created=await call("/auth/v1/admin/users",service,service,"POST",{email:id.toLowerCase()+"@accounts.amora.invalid",password:initial,email_confirm:true,app_metadata:{amora_issued:true}});
      uid=created?.id??created?.user?.id;
      if(!validId(uid))throw Error("Auth creation failed");
      await rpc("approve_guest_issued",{p_actor:actor.id,p_application:body.application,p_user:uid,p_login:id},service,service);
      return reply({id,password:initial});
    }catch{
      if(uid&&validId(uid))try{const profiles=await call("/rest/v1/people?select=id&auth_id=eq."+uid,service,service);if(Array.isArray(profiles)&&!profiles.length)await call("/auth/v1/admin/users/"+uid,service,service,"DELETE");}catch{}
      return reply({message:"Approval not confirmed. Check the application status before retrying."},409);
    }
  }
  if(body?.action==="create"){
    const name=typeof body.name==="string"?body.name.trim():"";
    const kind=body.kind,requested=body.roles??(body.role?[body.role]:[]);
    if(name.length<1||name.length>150||kind!=="member"||!Array.isArray(requested)||requested.length>4||requested.some(r=>typeof r!=="string"||!["admin","treasurer","staff","it"].includes(r)||(r==="admin"&&!owner)))return reply({message:"Invalid account or insufficient permission"},400);
    const assigned=[...new Set(requested)];
    const id="AMR-"+randomHex(6).toUpperCase(),initial=password();
    let uid:string|undefined;
    try{
      const created=await call("/auth/v1/admin/users",service,service,"POST",{email:id.toLowerCase()+"@accounts.amora.invalid",password:initial,email_confirm:true,app_metadata:{amora_issued:true}});
      uid=created?.id??created?.user?.id;
      if(!validId(uid))throw new Error("Auth creation failed");
      await rpc("provision_member_roles",{p_actor:actor.id,p_user:uid,p_login:id,p_name:name,p_roles:assigned},service,service);
      return reply({id,password:initial,name,kind,roles:assigned});
    }catch{
      // Delete only the identity this request just created, never an existing account.
      if(uid&&validId(uid))try{const profiles=await call("/rest/v1/people?select=id&auth_id=eq."+uid,service,service);if(Array.isArray(profiles)&&!profiles.length)await call("/auth/v1/admin/users/"+uid,service,service,"DELETE");}catch{}
      return reply({message:"Account creation failed. No credentials were issued; check the account list before retrying."},409);
    }
  }
  if(body?.action==="reset"){
    if(!validId(body.person))return reply({message:"Valid account required"},400);
    try{
      const targets=await rpc("prepare_issued_reset",{p_actor:actor.id,p_person:body.person},service,service),target=targets?.[0];
      if(!validId(target?.auth_id)||typeof target?.login_id!=="string")return reply({message:"Only ordinary active member or guest accounts can be reset here."},403);
      const initial=password();
      await call("/auth/v1/admin/users/"+target.auth_id,service,service,"PUT",{password:initial});
      await rpc("finish_issued_reset",{p_actor:actor.id,p_person:body.person},service,service);
      return reply({id:target.login_id,password:initial});
    }catch{return reply({message:"Password reset could not be confirmed. Contact the account owner."},409);}
  }
  return reply({message:"Unsupported operation"},400);
});