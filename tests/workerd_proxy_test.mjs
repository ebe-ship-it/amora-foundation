import { spawnSync } from "node:child_process";
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const bundle = ".cloudflare/output/v1/workers/default";
const config = JSON.parse(readFileSync(join(bundle, "worker.config.json"), "utf8"));
const directory = mkdtempSync(join(tmpdir(), "amora-workerd-"));

try {
  copyFileSync(join(bundle, "bundle/worker.mjs"), join(directory, "worker.mjs"));
  writeFileSync(join(directory, "proxy-test.mjs"), `
import app from "./worker.mjs";

export default {
  async test(_controller, env) {
    const origin = "https://fixture.example";
    const headers = { Origin: origin, "X-Amora-Request": "1", "X-Amora-Anonymous": "1", "Content-Type": "application/json" };
    const requests = [
      ["/api/rest/v1/events", { headers }, 200, []],
      ["/api/rest/v1/rpc/intake_is_open", { method: "POST", headers, body: "{}" }, 200, false],
      ["/api/rest/v1/announcements", { headers }, 503, { message: "AMORA could not connect. Please try again." }],
    ];
    for (const [path, options, status, body] of requests) {
      const response = await app.fetch(new Request(origin + path, options), env);
      const data = await response.json();
      if (response.status !== status || JSON.stringify(data) !== JSON.stringify(body)) {
        throw new Error(path + " responded with " + response.status + " " + JSON.stringify(data));
      }
    }
  },
};
`);
  writeFileSync(join(directory, "upstream.mjs"), `
export default {
  async fetch(request) {
    const { pathname } = new URL(request.url);
    if (pathname.endsWith("/events") && request.method === "GET") return Response.json([]);
    if (pathname.endsWith("/intake_is_open") && request.method === "POST" && await request.text() === "{}") {
      return Response.json(false);
    }
    if (pathname.endsWith("/announcements")) return Response.redirect("https://other.example/records", 307);
    return Response.json({ message: "Unexpected upstream request" }, { status: 400 });
  },
};
`);
  const flags = (config.compatibilityFlags ?? []).map(flag => JSON.stringify(flag)).join(", ");
  writeFileSync(join(directory, "test.capnp"), `
using Workerd = import "/workerd/workerd.capnp";
const config :Workerd.Config = (services = [
  (name = "amora", worker = (
    modules = [(name = "proxy-test.mjs", esModule = embed "proxy-test.mjs"), (name = "worker.mjs", esModule = embed "worker.mjs")],
    compatibilityDate = ${JSON.stringify(config.compatibilityDate)},
    compatibilityFlags = [${flags}],
    globalOutbound = "upstream",
    bindings = [
      (name = "SUPABASE_URL", text = "https://fixture.supabase.co"),
      (name = "SUPABASE_PUBLISHABLE_KEY", text = "local-fixture")
    ]
  )),
  (name = "upstream", worker = (modules = [(name = "upstream.mjs", esModule = embed "upstream.mjs")], compatibilityDate = "2026-12-08"))
]);
`);
  const result = spawnSync("workerd", ["test", join(directory, "test.capnp")], { stdio: "inherit" });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
} finally {
  rmSync(directory, { recursive: true, force: true });
}
