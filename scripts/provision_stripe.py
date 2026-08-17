import os, json, urllib.request

base = os.environ["INTEGRATION_PROXY_URL"]
job_id = "76a59b06-8a9e-481a-a8db-95c746659052"
key = "sk-emergent-4A9F94cF92f7eE59eE"
req = urllib.request.Request(
    base + "/stripe/sandboxes",
    data=json.dumps({"job_id": job_id}).encode(),
    headers={"Authorization": "Bearer " + key, "Content-Type": "application/json"},
    method="POST",
)
with urllib.request.urlopen(req) as r:
    sandbox = json.load(r)
print(json.dumps(sandbox, indent=2))
