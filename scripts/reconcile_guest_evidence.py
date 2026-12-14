"""List stale guest evidence safely. Deletion is opt-in and loopback-only."""
import argparse
import json
import os
import re
import urllib.error
import urllib.request
from urllib.parse import urlparse

PATH = re.compile(r"^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}/evidence$")

def reconcile(base, key, apply=False):
    parsed = urlparse(base)
    if parsed.hostname not in {"127.0.0.1", "localhost"} and apply:
        raise ValueError("Deletion is available only against an isolated loopback stack.")
    if parsed.scheme != "https" and parsed.hostname not in {"127.0.0.1", "localhost"}:
        raise ValueError("A remote report requires HTTPS.")
    if parsed.username or parsed.password or parsed.query or parsed.fragment:
        raise ValueError("Use a plain Supabase API origin.")
    def request(path, body, method="POST"):
        req = urllib.request.Request(base.rstrip("/") + path, data=json.dumps(body).encode(), method=method,
            headers={"apikey":key, "Authorization":"Bearer "+key, "Content-Type":"application/json"})
        with urllib.request.urlopen(req, timeout=20) as response:
            return json.loads(response.read() or b"null")
    candidates = request("/rest/v1/rpc/list_stale_guest_evidence", {})
    removed = 0
    for row in candidates:
        path = row["object_path"]
        if not PATH.fullmatch(path) or path != row["id"] + "/evidence":
            raise RuntimeError("Unexpected evidence path; no unrecognized path was deleted.")
        if apply:
            confirmed = request("/rest/v1/rpc/claim_stale_guest_evidence", {"p_id":row["id"]})
            if confirmed == path:
                request("/storage/v1/object/payment-evidence", {"prefixes":[path]}, "DELETE")
                removed += 1
    return {"mode":"apply" if apply else "report-only","candidates":len(candidates),"removed":removed}

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--apply",action="store_true",help="Retire and remove tracked stale evidence in a loopback test stack only.")
    args = parser.parse_args()
    print(json.dumps(reconcile(os.environ["SUPABASE_URL"],os.environ["SUPABASE_SERVICE_ROLE_KEY"],args.apply)))
