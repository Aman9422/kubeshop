"""Send steady traffic to the API Service and report which version answers.

Used during rollout drills: run it inside the cluster, change the Deployment,
and read the output. "pre-version" means a 0.1.0 pod (no version field).
Every 5 seconds it prints what answered in that window; at the end it prints
a total and the number of failed requests, with the reason for each kind.
"""
import json
import sys
import time
import urllib.error
import urllib.request
from collections import Counter

URL = "http://api.kubeshop.svc.cluster.local:8000/api/v1/healthz"
DURATION = float(sys.argv[1]) if len(sys.argv) > 1 else 90
INTERVAL = 0.2
WINDOW = 5

total = Counter()
window = Counter()
errors = 0
start = time.time()
window_start = start
while time.time() - start < DURATION:
    try:
        with urllib.request.urlopen(URL, timeout=2) as response:
            label = json.load(response).get("version", "pre-version")
    except urllib.error.HTTPError as exc:
        label = "error: HTTP " + str(exc.code)
        errors += 1
    except Exception as exc:
        reason = getattr(exc, "reason", exc)
        label = "error: " + type(reason).__name__
        errors += 1
    total[label] += 1
    window[label] += 1
    if time.time() - window_start >= WINDOW:
        print(time.strftime("%H:%M:%S"), "last 5s:", dict(window), flush=True)
        window = Counter()
        window_start = time.time()
    time.sleep(INTERVAL)
print("TOTAL:", dict(total), "| failed requests:", errors, flush=True)