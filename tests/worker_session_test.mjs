import assert from "node:assert/strict";
import { test } from "node:test";
import worker from "../deploy/worker.mjs";
import { readReceiptFields } from "../src/live/receipt-details.mjs";

test("issued login, rotation, MFA, media and logout pass through the Worker without exposing session tokens", async () => {
  const origin = "https://test.amora.invalid";
  const env = {
    SUPABASE_URL: "https://staging-amora.supabase.co",
    SUPABASE_PUBLISHABLE_KEY: "unit-test-publishable",
    AMORA_SESSION_KEY: Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString("base64url"),
    ASSETS: { fetch: async request => new Response(new URL(request.url).pathname) },
  };
  const originalFetch = globalThis.fetch;
  const tokens = { access_token:"test.signed.access", refresh_token:"test-refresh-value", expires_in:30 };
  const captured = [];
  globalThis.fetch = async (url, options) => {
    captured.push({ url:new URL(url), options });
    const path = new URL(url).pathname;
    if (path === "/functions/v1/issued-accounts") return Response.json(tokens);
    if (path === "/auth/v1/token") return Response.json({...tokens,expires_in:3600});
    if (path === "/auth/v1/user") return Response.json({id:"test-member"});
    if (path.endsWith("/verify")) return Response.json({...tokens,expires_in:3600});
    if (path === "/auth/v1/logout") return new Response(null,{status:204});
    if (path.startsWith("/storage/v1/object/sign/")) return new Response("image", {headers:{"Content-Type":"image/png","Content-Length":"2"}});
    return Response.json([]);
  };
  const request = (path, {method="GET", cookie, payload, anonymous=false, from=origin}={}) =>
    worker.fetch(new Request(origin + path, {method, headers:{
      Origin:from, "X-Amora-Request":"1", "Content-Type":"application/json",
      ...(cookie?{Cookie:cookie}:{}), ...(anonymous?{"X-Amora-Anonymous":"1"}:{}),
    }, ...(payload?{body:JSON.stringify(payload)}:{})}),env);
  try {
    const login = await request("/api/functions/v1/issued-accounts",{method:"POST",anonymous:true,payload:{action:"login",id:"AMR-TEST",password:"fixture"}});
    assert.equal(login.status,200);
    const cookie = login.headers.get("set-cookie");
    assert.match(cookie,/^__Host-amora=.*Secure; HttpOnly; SameSite=Lax/);
    assert.doesNotMatch(cookie,/test-refresh-value|test\.signed\.access/);
    assert.deepEqual(Object.keys(await login.json()),["expiresAt"]);
    assert.equal(captured.at(-1).options.headers.has("Authorization"),false);

    const authenticated = cookie.split(";")[0];
    const refresh = await request("/api/session/refresh",{method:"POST",cookie:authenticated});
    assert.equal(refresh.status,200);
    const refreshedCookie = refresh.headers.get("set-cookie").split(";")[0];
    assert.equal(JSON.parse(captured.at(-1).options.body).refresh_token,tokens.refresh_token);
    assert.equal((await request("/api/auth/v1/user",{cookie:refreshedCookie})).status,200);
    assert.equal(captured.at(-1).options.headers.get("Authorization"),"Bearer "+tokens.access_token);

    const mfa = await request("/api/auth/v1/factors/12345678-1234-4234-8234-123456789000/verify",{method:"POST",cookie:refreshedCookie,payload:{code:"111111"}});
    assert.equal(mfa.status,200);
    const secured = mfa.headers.get("set-cookie").split(";")[0];
    assert.deepEqual(Object.keys(await mfa.json()),["expiresAt"]);

    const otherOrigin = await request("/api/session/sign-out",{method:"POST",cookie:secured,from:"https://outside.invalid"});
    assert.equal(otherOrigin.status,403);
    const media = await worker.fetch(new Request(origin+"/api/storage/v1/object/sign/amora-gallery/photo.png?token=temporary"),env);
    assert.equal(media.status,200);
    assert.equal(media.headers.get("cache-control"),"no-store");
    assert.equal(media.headers.get("content-length"),null);
    assert.equal(await media.text(),"image");
    assert.equal(captured.at(-1).options.headers.has("Authorization"),false);
    assert.equal((await request("/api/auth/v1/user",{cookie:secured + "bad"})).status,401);
    assert.equal((await request("/api/auth/v1/signup",{method:"POST",payload:{}})).status,404);

    const logout = await request("/api/session/sign-out",{method:"POST",cookie:secured});
    assert.equal(logout.status,200);
    assert.match(logout.headers.get("set-cookie"),/Max-Age=0/);
    assert.equal(captured.at(-1).url.pathname,"/auth/v1/logout");
    const workspace = await request("/it");
    assert.equal(workspace.status,308);
    assert.equal(new URL(workspace.headers.get("location")).pathname,"/member");
    assert.equal(workspace.headers.get("cache-control"),"no-store");
  } finally {
    globalThis.fetch=originalFetch;
  }
});

test("receipt suggestions leave ambiguous and invalid values blank", ()=>{
  assert.deepEqual(readReceiptFields("Amount paid: TZS 25,000.00\nTransaction reference: AXD8742\nDate: 13/12/2026"),
    {amount:"25000",reference:"AXD8742",date:"2026-12-13"});
  assert.deepEqual(readReceiptFields("Amount: TZS 5000\nAmount: TZS 15000\nDate: 31/02/2026"),
    {amount:"",reference:"",date:""});
});
