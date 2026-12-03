"""Headless-Chrome Analysis regression probe (run: python src/test_analysis.py).

Loads src/analysis_probe.html and checks Q1 heatmap size + click linking,
Q3 group lines/legend, Q4 charts/table, and no horizontal overflow.
Needs Chrome; exits non-zero on any failure.
"""
import functools
import http.server
import json
import re
import shutil
import subprocess
import sys
import threading
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

CHROME_CANDIDATES = [
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
]


def find_chrome():
    import os
    env = os.environ.get("CHROME_PATH")
    if env:
        return env
    return shutil.which("chrome") or next((p for p in CHROME_CANDIDATES if Path(p).exists()), None)


def main() -> int:
    chrome = find_chrome()
    if not chrome:
        print("FAIL chrome not found (set CHROME_PATH)")
        return 1
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT))
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    url = "http://127.0.0.1:%d/src/analysis_probe.html" % server.server_address[1]
    try:
        proc = subprocess.run(
            [chrome, "--headless=new", "--disable-gpu", "--window-size=1366,768",
             "--virtual-time-budget=10000", "--dump-dom", url],
            capture_output=True, text=True, timeout=120)
    finally:
        server.shutdown()
    m = re.search(r"<title>(\{.*?\})</title>", proc.stdout)
    if not m:
        print("FAIL probe did not report measurements")
        print(proc.stdout[-500:], proc.stderr[-500:])
        return 1
    r = json.loads(m.group(1))
    checks = [
        ("Q1 heatmap cells", r["q1Cells"] == 19 * 88),
        ("Q1 click sets window", r["clickWindow"] == 0),
        ("Q1 click selects bank", r["clickBank"] == "BID"),
        ("Q3 has 3 group paths", r["q3Paths"] >= 3),
        ("Q3 legend pair counts", all(x in r["q3Legend"] for x in ["n=3", "n=120", "n=48"])),
        ("Q4A paths", r["q4aPaths"] >= 3),
        ("Q4B paths", r["q4bPaths"] >= 6),
        ("Q4C table rows", r["q4cRows"] == 3),
        ("V-17 update < 50 ms", r["maxUpdateMs"] < 50),
        ("no horizontal scroll", r["scrollW"] == r["clientW"]),
    ]
    fail = 0
    for name, ok in checks:
        print(("PASS " if ok else "FAIL ") + name)
        fail += 0 if ok else 1
    print(json.dumps(r))
    print("%d passed, %d failed" % (len(checks) - fail, fail))
    return 1 if fail else 0


if __name__ == "__main__":
    sys.exit(main())