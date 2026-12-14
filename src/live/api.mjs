// AMORA live API. Tab-scoped access session, never store passwords or service keys.
export function makeApi(config, fetcher = fetch) {
  const base = config.url?.replace(/\/$/, "");
  const key = config.key;
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(base || "") || typeof key !== "string" || !key.startsWith("sb_publishable_")) throw new Error("Missing public Supabase configuration.");
  let token="",refreshToken="",expiresAt=0,startedAt=0,refreshing=null;
  const sessionKey="amora.session.v3:"+base;
  const maxAge=12*60*60*1000;
  function clearSession(){token="";refreshToken="";expiresAt=0;startedAt=0;try{sessionStorage.removeItem(sessionKey);}catch{}}
  function remember(){try{if(token)sessionStorage.setItem(sessionKey,JSON.stringify({token,refreshToken,expiresAt,startedAt}));}catch{}}
  async function refreshIfNeeded(){
    if(!token)return;
    if(startedAt&&Date.now()-startedAt>=maxAge){clearSession();throw Object.assign(Error("Session expired. Sign in again."),{status:401});}
    if(!refreshToken||Date.now()+60000<expiresAt)return;
    if(!refreshing)refreshing=(async()=>{try{
      const current=refreshToken,session=await auth("token?grant_type=refresh_token",{refresh_token:current},"POST",false);
      if(refreshToken!==current)throw Error("Session changed.");
      acceptSession(session);
    }catch(error){if(error.status===400||error.status===401||error.status===403)clearSession();throw error;}finally{refreshing=null;}})();
    await refreshing;
  }
  async function restore(){
    try{const saved=JSON.parse(sessionStorage.getItem(sessionKey)||"null");if(!saved||typeof saved.token!=="string")return null;({token,refreshToken="",expiresAt=0,startedAt=0}=saved);}catch{clearSession();return null;}
    if(!token||token.split(".").length!==3||!startedAt||Date.now()-startedAt>=maxAge){clearSession();return null;}
    try{await refreshIfNeeded();const user=await auth("user",undefined,"GET");if(!user?.id||await rpc("portal_session_is_valid")!==true){clearSession();return null;}return user;}
    catch(error){if(error.status===400||error.status===401||error.status===403){clearSession();return null;}throw error;}
  }
  const uuid = value => /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);
  async function request(path, {method = "GET", body, authenticated = true, contentType = "application/json", headers = {}} = {}) {
    if (!/^\/(?:auth|rest|storage|functions)\/v1\//.test(path)) throw new Error("Invalid backend route.");
    if(authenticated&&token)await refreshIfNeeded();
    const options = {method, cache:"no-store", credentials:"omit", redirect:"error", headers:{apikey:key, Accept:"application/json", ...headers}};
    if (authenticated && token) options.headers.Authorization = "Bearer " + token;
    if (body !== undefined) {
      options.headers["Content-Type"] = contentType;
      options.body = contentType === "application/json" ? JSON.stringify(body) : body;
    }
    // A bounded request prevents indefinite loading when a mobile connection stalls.
    const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),20000);
    let response;
    try{response=await fetcher(base + path,{...options,signal:controller.signal});}
    catch(error){if(controller.signal.aborted)throw new Error("The connection timed out. Check your internet and try again.");throw error;}
    finally{clearTimeout(timeout);}
    let result = null;
    if (response.status !== 204 && response.headers.get("content-type")?.includes("json")) result = await response.json();
    if (!response.ok) {
      const error = new Error(typeof result?.message === "string" ? result.message : typeof result?.msg === "string" ? result.msg : "The backend rejected this request.");
      error.status = response.status;
      throw error;
    }
    return result;
  }
  const auth = (route, body, method="POST", authenticated=true) => request("/auth/v1/" + route, {method,body,authenticated});
  const rpc = (name, body = {}, authenticated = true) => {
    if (!/^[a-z][a-z_]*$/.test(name)) throw new Error("Invalid operation.");
    return request("/rest/v1/rpc/" + name,{method:"POST",body,authenticated});
  };
  const rows = (table, query={}, authenticated=true) => {
    if(!/^[a-z][a-z_]*$/.test(table)) throw new Error("Invalid table.");
    const search=Object.entries(query).map(([k,v])=>encodeURIComponent(k)+"="+encodeURIComponent(v)).join("&");
    return request("/rest/v1/" + table + "?" + search, {authenticated});
  };
  const insert = (table, body) => request("/rest/v1/" + table, {method:"POST",body,headers:{Prefer:"return=representation"}});
  const patch = (table,id,body) => {
    if(!uuid(id)) throw new Error("Invalid record identifier.");
    return request("/rest/v1/"+table+"?id=eq."+id,{method:"PATCH",body,headers:{Prefer:"return=representation"}}).then(rows=>{if(!Array.isArray(rows)||rows.length!==1)throw new Error("Record was not updated.");return rows;});
  };
  function acceptSession(session) {
    if(typeof session?.access_token !== "string" || session.access_token.split(".").length!==3) throw new Error("No valid sign-in session was returned.");
    token=session.access_token;refreshToken=typeof session.refresh_token==="string"?session.refresh_token:"";expiresAt=Number.isFinite(Number(session.expires_at))&&Number(session.expires_at)>0?Number(session.expires_at)*1000:Date.now()+Math.max(60,Number(session.expires_in)||3600)*1000;startedAt=startedAt||Date.now();remember();
  }
  async function login(id,password) {
    const loginId=String(id).trim().toUpperCase();
    if(!/^AMR-[A-Z0-9]{4,20}$/.test(loginId))throw new Error("Enter a valid AMORA ID.");
    const data=await request("/functions/v1/issued-accounts",{method:"POST",body:{action:"login",id:loginId,password},authenticated:false});
    clearSession();acceptSession(data);
    return auth("user",undefined,"GET");
  }
  const issueAccount = (body) => request("/functions/v1/issued-accounts",{method:"POST",body});
  async function guestRequest(data){const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),30000);try{const r=await fetcher(base+"/functions/v1/guest-intake",{method:"POST",headers:{apikey:key},body:data,signal:controller.signal,credentials:"omit",cache:"no-store"});const result=await r.json();if(!r.ok)throw Error(result.message||"Guest request failed.");return result;}finally{clearTimeout(timeout);}}
  async function submitProof(data){
    await refreshIfNeeded();if(!token)throw Error("Sign in again.");
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),45000);
    try{const r=await fetcher(base+"/functions/v1/member-proof",{method:"POST",headers:{apikey:key,Authorization:"Bearer "+token},body:data,signal:controller.signal,credentials:"omit",cache:"no-store"});const result=await r.json();if(!r.ok)throw Error(result.message||"Proof upload failed.");return result;}finally{clearTimeout(timer);}
  }
  async function changePassword(id,current,password){
    if(typeof password!=="string"||password.length<12||new TextEncoder().encode(password).length>72)throw Error("Choose a password of at least 12 characters and at most 72 UTF-8 bytes.");
    if(!current||current===password)throw Error("Enter your current password and a different new password.");
    const result=await issueAccount({action:"change",id,current,password});
    if(result?.changed!==true)throw Error("Password change was not confirmed.");
    clearSession();return result;
  }
  async function changeId(id,next,current){const result=await issueAccount({action:"change_id",id,next,current});if(result?.changed!==true)throw Error("ID change was not confirmed.");clearSession();return result;}
  async function signOut() {
    try { if(token) await auth("logout?scope=local",{}); } finally { clearSession(); }
  }
  async function enroll() {
    return auth("factors",{factor_type:"totp",friendly_name:"AMORA authenticator"});
  }
  async function mfaVerify(id,code) {
    if(!uuid(id)||!/^\d{6}$/.test(code)) throw new Error("Enter a valid authenticator code.");
    const challenge=await auth("factors/"+id+"/challenge",{});
    const result=await auth("factors/"+id+"/verify",{challenge_id:challenge.id,code});
    acceptSession(result);
    return auth("user",undefined,"GET");
  }
  const encodePath = path => path.split("/").map(encodeURIComponent).join("/");
  const remove = (table,id) => { if(!uuid(id))throw Error("Invalid record identifier.");return request("/rest/v1/"+table+"?id=eq."+id,{method:"DELETE",headers:{Prefer:"return=representation"}}); };
  const removeObjects = (bucket,paths) => request("/storage/v1/object/"+bucket,{method:"DELETE",body:{prefixes:paths}});
   const upload = (bucket,path,file) => request("/storage/v1/object/"+bucket+"/"+encodePath(path),{method:"POST",body:file,contentType:file.type,headers:{"x-upsert":"false"}});
  async function signedUrl(bucket,path,authenticated=true) {
    const r=await request("/storage/v1/object/sign/"+bucket+"/"+encodePath(path),{method:"POST",body:{expiresIn:120},authenticated});
    if(typeof r?.signedURL!=="string") throw new Error("File access was denied.");
    const raw=r.signedURL;
    const u=new URL(raw.startsWith("/object/")?"/storage/v1"+raw:raw.startsWith("object/")?"/storage/v1/"+raw:raw,base+"/");
    if(u.origin!==base||!u.pathname.startsWith("/storage/v1/object/sign/")) throw new Error("Invalid file link.");
    return u.href;
  }
  return {rpc,rows,insert,patch,remove,removeObjects,login,issueAccount,guestRequest,submitProof,changePassword,changeId,signOut,enroll,mfaVerify,upload,signedUrl,restore,clearSession};
}
