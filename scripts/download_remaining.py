"""Third pass for places that still have no photo: Wikipedia lead pictures, then Wikimedia Commons.
Do not run at the same time as the other photo scripts.
  python scripts/download_remaining.py"""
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
S.headers["User-Agent"] = "YuvaTourismPhotoFetcher/1.3 (student tourism project%s)" % ("; " + contact if contact else "")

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

# Wikipedia article titles and alternate spellings. Other places use their own name.
NAMES = {
    "Vikramshila": ["Vikramashila"],
    "Chitrakote Falls": ["Chitrakote Falls", "Chitrakot waterfall"],
    "Sirpur": ["Sirpur Group of Monuments", "Laxman Temple Sirpur"],
    "Barnawapara Sanctuary": ["Barnawapara Wildlife Sanctuary", "Barnawapara"],
    "Tirathgarh Falls": ["Tirathgarh Falls", "Teerathgarh waterfall"],
    "Baidyanath Temple": ["Baidyanath Temple", "Baba Baidyanath Dham Deoghar"],
    "Phawngpui Peak": ["Phawngpui", "Blue Mountain National Park Mizoram"],
    "Dzukou Valley": ["Dzüko Valley", "Dzukou"],
    "Bogatha Waterfalls": ["Bogatha Waterfall", "Bogatha"],
    "Santiniketan": ["Santiniketan", "Visva-Bharati Santiniketan"],
    "Ross Island": ["Netaji Subhas Chandra Bose Island", "Ross Island Andaman"],
    "Sundarbans": ["Sundarbans", "Sundarbans National Park"],
    "Vanganga Lake Garden": ["Vanganga Lake", "Vanganga Garden Silvassa"],
}
COMMONS = "https://commons.wikimedia.org/w/api.php"

def licensed(page):
    """Return photo details if this Commons file is a freely licensed JPEG or PNG."""
    info = page.get("imageinfo")
    if not info:
        return None
    i = info[0]
    m = i.get("extmetadata", {})
    lic = m.get("LicenseShortName", {}).get("value", "")
    title = page.get("title", "").lower()
    if not OK.match(lic) or i.get("mime") not in ("image/jpeg", "image/png") or i["width"] < 640:
        return None
    if re.search(r"\b(map|locator|logo|flag|seal|plan)\b", title.replace("_", " ")):
        return None
    return {"url": i["thumburl"], "page": i["descriptionurl"], "licence": lic,
            "licence_url": m.get("LicenseUrl", {}).get("value", ""),
            "author": clean(m.get("Artist", {}).get("value", "Unknown"))}

def commons(**params):
    r = get(COMMONS, params={"action": "query", "format": "json", "prop": "imageinfo",
                             "iiprop": "url|size|mime|extmetadata", "iiurlwidth": 1280, **params})
    pages = r.json().get("query", {}).get("pages", {}).values()
    for p in sorted(pages, key=lambda p: p.get("index", 0)):
        hit = licensed(p)
        if hit:
            return hit

def find(place, state):
    names = NAMES.get(place, [place])
    # 1. The lead picture of the Wikipedia article.
    r = get("https://en.wikipedia.org/w/api.php", params={
        "action": "query", "format": "json", "redirects": 1, "titles": names[0],
        "prop": "pageimages", "piprop": "name"})
    for p in r.json().get("query", {}).get("pages", {}).values():
        if p.get("pageimage"):
            hit = commons(titles="File:" + p["pageimage"])
            if hit:
                return hit
    # 2. A wider Wikimedia Commons search.
    for query in [f"{names[-1]}", f"{place} {state}", place]:
        hit = commons(generator="search", gsrsearch=query + " filetype:bitmap", gsrnamespace=6, gsrlimit=20)
        if hit:
            return hit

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
