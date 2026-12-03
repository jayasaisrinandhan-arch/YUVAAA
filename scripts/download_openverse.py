"""Fill places that still have no photo, using openly licensed images from Openverse.
Run after (never at the same time as) download_photos.py:
  python scripts/download_openverse.py"""
import csv, html, io, json, os, re, sys, time
from pathlib import Path
import requests
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public/images/destinations"
CSV = ROOT / "ATTRIBUTION.csv"
MAP = ROOT / "src/data/imageMap.js"
FIELDS = ["place", "file", "author", "licence", "licence_url", "page", "url"]
PAUSE = 5  # seconds between requests
OK = re.compile(r"^(CC0|Public domain|CC BY(-SA)? [\d.]+)", re.I)
S = requests.Session()
contact = os.environ.get("YUVA_CONTACT", "").strip()
S.headers["User-Agent"] = "YuvaTourismPhotoFetcher/1.2 (student tourism project%s)" % ("; " + contact if contact else "")

class RateLimited(Exception):
    pass

def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")

def clean(s):
    return html.unescape(re.sub(r"<[^>]+>", "", s)).strip()

def get(url, **kw):
    for attempt in range(5):
        time.sleep(PAUSE)
        r = S.get(url, timeout=60, **kw)
        if r.status_code != 429:
            r.raise_for_status()
            return r
        if attempt == 4:
            break
        after = r.headers.get("Retry-After", "")
        wait = max(int(after) if after.isdigit() else 0, 60 * (attempt + 1))
        print(f"  Wikimedia asked us to slow down. Waiting {wait} seconds...", flush=True)
        time.sleep(wait)
    raise RateLimited()

def norm(s):
    return " " + re.sub(r"[^a-z0-9]+", " ", s.lower()).strip() + " "

def find(place, state):
    r = get("https://api.openverse.org/v1/images/", params={
        "q": f"{place} {state}", "license": "cc0,pdm,by,by-sa",
        "excluded_source": "wikimedia", "page_size": 20})
    for i in r.json().get("results", []):
        title = i.get("title") or ""
        tags = " ".join(t.get("name", "") for t in i.get("tags") or [])
        w, h = i.get("width") or 0, i.get("height") or 0
        # Only accept a photo whose title or tags name the place.
        if norm(place) not in norm(title) + norm(tags) or w < 1000 or w <= h:
            continue
        lic = i["license"].lower()
        label = {"cc0": "CC0", "pdm": "Public domain"}.get(lic, f"CC {lic.upper()} {i.get('license_version') or ''}".strip())
        return {"url": i["url"], "page": i.get("foreign_landing_url") or i["url"], "licence": label,
                "licence_url": i.get("license_url") or "", "author": i.get("creator") or "Unknown"}

def save(rows):
    images, credits = {}, {}
    for name, r in sorted(rows.items()):
        key = name[:-5]
        images[key] = "/images/destinations/" + name
        credits[key] = {k: r[k] for k in ("author", "licence", "page")}
    MAP.write_text("export const imageMap = " + json.dumps(images, indent=2) +
                   ";\nexport const imageCredits = " + json.dumps(credits, indent=2) + ";\n", encoding="utf-8")
    with open(CSV, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, FIELDS)
        w.writeheader()
        w.writerows(rows.values())

OUT.mkdir(parents=True, exist_ok=True)
MAP.parent.mkdir(parents=True, exist_ok=True)
rows = {}
if CSV.exists():
    with open(CSV, newline="", encoding="utf-8") as f:
        rows = {r["file"]: r for r in csv.DictReader(f) if (OUT / r["file"]).exists()}
todo = []
for state in json.loads((ROOT / "scripts/places.json").read_text(encoding="utf-8")):
    for place in state["p"]:
        name = slug(f"{place} {state['n']}") + ".webp"
        if name not in rows:
            todo.append((place, state["n"], name))
print(f"Already have {len(rows)} photos. {len(todo)} to get.", flush=True)

missing = []
for n, (place, state, name) in enumerate(todo, 1):
    try:
        hit = find(place, state)
        if not hit:
            missing.append(place)
            print(f"[{n}/{len(todo)}] none    {place}", flush=True)
            continue
        data = get(hit["url"])
        img = Image.open(io.BytesIO(data.content)).convert("RGB")
        img.thumbnail((1280, 1280))
        img.save(OUT / name, "WEBP", quality=80)
        rows[name] = {"place": place, "file": name, **hit}
        save(rows)
        print(f"[{n}/{len(todo)}] ok      {place}", flush=True)
    except RateLimited:
        save(rows)
        print(f"\nStill rate limited. {len(rows)} photos are saved. Wait an hour, then run the same command again.")
        sys.exit(1)
    except Exception as e:
        missing.append(place)
        print(f"[{n}/{len(todo)}] failed  {place}: {e}", flush=True)

save(rows)
print(f"\nYou now have {len(rows)} photos. Still missing {len(missing)}: {', '.join(missing) or 'none'}")
