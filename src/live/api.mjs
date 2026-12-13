// The same-origin Worker handles Supabase credentials and rotates HttpOnly session cookies.
export const signOutKey = "amora.signed-out";
export function makeApi({ origin = location.origin } = {}, fetcher = fetch) {
  const base = new URL(origin).origin;
  let expiry = 0;
  let refreshing;
  const sessionLock = fn => globalThis.navigator?.locks?.request
    ? navigator.locks.request("amora-session", fn)
    : fn();

  function clearSession() { expiry = 0; }

  function locallySignedOut() {
    try { return localStorage.getItem(signOutKey) === "1"; } catch { return false; }
  }

  async function refreshIfNeeded() {
    if (locallySignedOut()) throw Object.assign(new Error("Sign in again."), {status:401});
    if (expiry && Date.now() + 60000 < expiry) return;
    if (!refreshing) {
      const refresh = sessionLock(async () => {
        const record = await request("/session/refresh", {method:"POST",skipRefresh:true});
        expiry = record.expiresAt;
      });
      refreshing = refresh.finally(() => { refreshing = null; });
    }
    await refreshing;
  }

  async function restore() {
    if (locallySignedOut()) return null;
    try {
      const user = await auth("user", undefined, "GET");
      return user?.id && await rpc("portal_session_is_valid") === true ? user : null;
    } catch (error) {
      if ([400,401,403].includes(error.status)) { clearSession(); return null; }
      throw error;
    }
  }
  const uuid = value => /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);
  async function request(path, {method = "GET", body, authenticated = true, contentType = "application/json", headers = {}, skipRefresh = false, timeoutMs = 20000} = {}) {
    if (!/^\/(?:session\/|(?:auth|rest|storage|functions)\/v1\/)/.test(path)) throw new Error("Invalid backend route.");
    if (authenticated && !skipRefresh) await refreshIfNeeded();
    const options = {method, cache:"no-store", credentials:"same-origin", redirect:"error",
      headers:{"X-Amora-Request":"1", Accept:"application/json", ...headers}};
    if (!authenticated && !path.startsWith("/session/")) options.headers["X-Amora-Anonymous"] = "1";
    if (body !== undefined) {
      if (contentType) options.headers["Content-Type"] = contentType;
      options.body = contentType === "application/json" ? JSON.stringify(body) : body;
    }
    // A bounded request prevents indefinite loading when a mobile connection stalls.
    const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),timeoutMs);
    let response;
    try{response=await fetcher(base + "/api" + path,{...options,signal:controller.signal});}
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
  async function login(id, password) {
    const loginId=String(id).trim().toUpperCase();
    if (!/^AMR-[A-Z0-9]{4,20}$/.test(loginId)) throw new Error("Enter a valid AMORA ID.");
    return sessionLock(async () => {
      const data = await request("/functions/v1/issued-accounts", {
        method:"POST", body:{action:"login",id:loginId,password}, authenticated:false,
      });
      expiry = data.expiresAt;
      try { localStorage.removeItem(signOutKey); } catch {}
      return request("/auth/v1/user", {skipRefresh:true});
    });
  }
  const issueAccount = (body) => request("/functions/v1/issued-accounts", {method:"POST",body, authenticated:body.action!=="bootstrap"});
  const guestRequest = (body) => request("/functions/v1/guest-intake", {method:"POST",body,contentType:null,authenticated:false,timeoutMs:30000});
  const submitProof = (body) => request("/functions/v1/member-proof", {method:"POST",body,contentType:null,timeoutMs:45000});
  async function changePassword(id,current,password){
    if(typeof password!=="string"||password.length<12||new TextEncoder().encode(password).length>72)throw Error("Choose a password of at least 12 characters and at most 72 UTF-8 bytes.");
    if(!current||current===password)throw Error("Enter your current password and a different new password.");
    const result=await issueAccount({action:"change",id,current,password});
    if(result?.changed!==true)throw Error("Password change was not confirmed.");
    clearSession();return result;
  }
  async function changeId(id,next,current){const result=await issueAccount({action:"change_id",id,next,current});if(result?.changed!==true)throw Error("ID change was not confirmed.");clearSession();return result;}
  async function signOut() {
    try { localStorage.setItem(signOutKey, "1"); } catch {}
    return sessionLock(async () => {
      try { await request("/session/sign-out", {method:"POST",skipRefresh:true}); }
      finally { clearSession(); }
    });
  }
  async function enroll() {
    return auth("factors",{factor_type:"totp",friendly_name:"AMORA authenticator"});
  }
  async function mfaVerify(id,code) {
    if(!uuid(id)||!/^\d{6}$/.test(code)) throw new Error("Enter a valid authenticator code.");
    await refreshIfNeeded();
    return sessionLock(async () => {
      const challenge=await request("/auth/v1/factors/"+id+"/challenge",{method:"POST",body:{},skipRefresh:true});
      const result=await request("/auth/v1/factors/"+id+"/verify",{method:"POST",body:{challenge_id:challenge.id,code},skipRefresh:true});
      expiry=result.expiresAt;
      return request("/auth/v1/user", {skipRefresh:true});
    });
  }
  const encodePath = path => path.split("/").map(encodeURIComponent).join("/");
  const remove = (table,id) => { if(!uuid(id))throw Error("Invalid record identifier.");return request("/rest/v1/"+table+"?id=eq."+id,{method:"DELETE",headers:{Prefer:"return=representation"}}); };
  const removeObjects = (bucket,paths) => request("/storage/v1/object/"+bucket,{method:"DELETE",body:{prefixes:paths}});
   const upload = (bucket,path,file) => request("/storage/v1/object/"+bucket+"/"+encodePath(path),{method:"POST",body:file,contentType:file.type,headers:{"x-upsert":"false"}});
  async function signedUrl(bucket,path,authenticated=true) {
    const r=await request("/storage/v1/object/sign/"+bucket+"/"+encodePath(path),{method:"POST",body:{expiresIn:120},authenticated});
    if(typeof r?.signedURL!=="string") throw new Error("File access was denied.");
    const raw=r.signedURL;
    const mediaPath = raw.startsWith("/object/") ? "/storage/v1" + raw : raw.startsWith("object/") ? "/storage/v1/" + raw : raw;
    const u = new URL(mediaPath, base + "/");
    if (!u.pathname.startsWith("/storage/v1/object/sign/" + bucket + "/") || !u.searchParams.has("token")) throw new Error("Invalid file link.");
    return base + "/api" + u.pathname + u.search;
  }
  return {rpc,rows,insert,patch,remove,removeObjects,login,issueAccount,guestRequest,submitProof,changePassword,changeId,signOut,enroll,mfaVerify,upload,signedUrl,restore,clearSession};
}
