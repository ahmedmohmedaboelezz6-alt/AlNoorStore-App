# Throttled cold-load measurement

`measure-throttled.py` loads the storefront in headless Chromium at 390x844 with
CDP network emulation (400 ms latency, 400 kbps down, cache disabled) and prints
first paint, DOM ready, load, time to usable and bytes transferred, broken down
by resource type with the heaviest requests listed.

Run: `python3 scripts/measure-throttled.py`
Requires: `pip install playwright && python3 -m playwright install chromium`

Baseline measured 2026-12-14 (before any image work):
  main store: FCP 1804 ms, DOM ready 12845 ms, usable 56085 ms, 1,885,211 bytes / 29 requests
  DOCEN:      FCP 1792 ms, DOM ready 13993 ms, usable 16866 ms,   705,287 bytes / 34 requests
Firestore JSON was 1,143,693 bytes of the main store (61%); each product document
carries a ~120-133 KB base64 `image` and a ~33-49 KB `imageThumb`.
