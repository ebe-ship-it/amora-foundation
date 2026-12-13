// AMORA live API. No privileged key and no browser-persisted credentials.
export function makeApi(config, fetcher = fetch) {
  const base = config.url?.replace(/\/$/, "");
  const key = config.key;
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(base || "") || typeof key !== "string" || !key.startsWith("sb_publishable_")) throw new Error("Missing public Supabase configuration.");
  let token = "";
  const uuid = value => /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);
  async function request(path, {method = "GET", body, authenticated = true, contentType = "application/json", headers = {}} = {}) {
    if (!/^\/(?:auth|rest|storage|functions)\/v1\//.test(path)) throw new Error("Invalid backend route.");
    const options = {method, cache:"no-store", credentials:"omit", redirect:"error", headers:{apikey:key, Accept:"application/json", ...headers}};
    if (authenticated && token) options.headers.Authorization = "Bearer " + token;
    if (body !== undefined) {
      options.headers["Content-Type"] = contentType;
      options.body = contentType === "application/json" ? JSON.stringify(body) : body;
    }
    const response = await fetcher(base + path, options);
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
    token = session.access_token;
  }
  async function login(id,password) {
    const loginId=String(id).trim().toUpperCase();
    if(!/^AMR-[A-Z0-9]{4,20}$/.test(loginId))throw new Error("Enter a valid AMORA ID.");
    const email=loginId.toLowerCase()+"@accounts.amora.invalid";
    const data=await auth("token?grant_type=password",{email,password},"POST",false);
    acceptSession(data);
    return auth("user",undefined,"GET");
  }
  const issueAccount = (body) => request("/functions/v1/issued-accounts",{method:"POST",body});
  async function changePassword(id,current,password){
    if(typeof password!=="string"||password.length<12||password.length>72)throw Error("Choose a password of 12 to 72 characters.");
    if(!current||current===password)throw Error("Enter your current password and a different new password.");
    const loginId=String(id).trim().toUpperCase();
    if(!/^AMR-[A-Z0-9]{4,20}$/.test(loginId))throw Error("Invalid account ID.");
    const own=await auth("user",undefined,"GET");
    const proof=await auth("token?grant_type=password",{email:loginId.toLowerCase()+"@accounts.amora.invalid",password:current},"POST",false);
    if(typeof proof?.access_token!=="string")throw Error("Password verification failed.");
    try{
      if(proof.user?.id!==own.id)throw Error("Password verification failed.");
    }finally{
      await request("/auth/v1/logout?scope=local",{method:"POST",body:{},authenticated:false,headers:{Authorization:"Bearer "+proof.access_token}});
    }
    return auth("user",{current_password:current,password},"PUT");
  }
  async function signOut() {
    try { if(token) await auth("logout?scope=local",{}); } finally { token=""; }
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
  return {rpc,rows,insert,patch,remove,removeObjects,login,issueAccount,changePassword,signOut,enroll,mfaVerify,upload,signedUrl,clearSession:()=>{token="";}};
}
