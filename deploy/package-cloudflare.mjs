import { cp, copyFile, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

// Package the already-tested dist directory using Cloudflare Build Output v1.
const root = ".cloudflare/output/v1";
const directory = join(root, "workers/default");
const index = await readFile("dist/index.html", "utf8");
if (index.includes("/src/main.ts") || !index.includes("/assets/")) {
  throw new Error("Run the production build before packaging the Worker.");
}
await rm(root, {recursive:true,force:true});
await mkdir(join(directory, "bundle"), {recursive:true});
await copyFile("deploy/worker.mjs", join(directory, "bundle/worker.mjs"));
await cp("dist", join(directory, "assets"), {
  recursive:true,
  filter:path => !path.includes("/.vite") && !path.endsWith("/amora-preview.html") && !path.endsWith("/sw.js"),
});
const write = (path, content) => writeFile(path, JSON.stringify(content, null, 2) + "\n");
await write(join(root, "config.json"), {
  buildContext:{isPreview:false,mode:"live"},
});
await write(join(directory,"worker.config.json"), {
  name:"amora-foundation",
  compatibilityDate:"2026-12-13",
  compatibilityFlags:["fetch_redirect_error"],
  workersDev:true,
  assets:{
    htmlHandling:"none",notFoundHandling:"none",
    runWorkerFirst:["/","/api/*","/member*","/admin*","/treasurer*","/staff*","/it*","/setup*","/events*","/guest*","/gallery*","/verify*","/guide*","/credits","/credits/"],
  },
  env:{
    ASSETS:{type:"assets"},
    SUPABASE_URL:{type:"text",value:"https://fitmzulpckjxwkrowccz.supabase.co"},
    SUPABASE_PUBLISHABLE_KEY:{type:"secret"},
    AMORA_SESSION_KEY:{type:"secret"},
  },
  manifest:{type:"complete",mainModule:"worker.mjs",modules:{"worker.mjs":{type:"esm"}}},
});
