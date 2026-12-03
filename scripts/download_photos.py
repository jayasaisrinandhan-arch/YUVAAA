"""Download one freely licensed Wikimedia Commons photo per place.
Run on a computer with internet, from the project folder:
  pip install requests pillow
  python scripts/download_photos.py
Then open each photo and delete any that does not show the right place."""
import csv, html, io, json, re, time
from pathlib import Path
import requests
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public/images/destinations"
OUT.mkdir(parents=True, exist_ok=True)
S = requests.Session()
S.headers["User-Agent"] = "YuvaTourismPhotoFetcher/1.0 (student tourism project)"
OK = re.compile(r"^(CC0|Public domain|CC BY(-SA)? [\d.]+)", re.I)
slug = lambda s: re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")
clean = lambda s: html.unescape(re.sub(r"<[^>]+>", "", s)).strip()

def find(query):
    r = S.get("https://commons.wikimedia.org/w/api.php", timeout=30, params={
        "action": "query", "format": "json", "generator": "search",
        "gsrsearch": query + " filetype:bitmap", "gsrnamespace": 6, "gsrlimit": 15,
        "prop": "imageinfo", "iiprop": "url|size|extmetadata", "iiurlwidth": 1600})
    r.raise_for_status()
    pages = r.json().get("query", {}).get("pages", {}).values()
    for p in sorted(pages, key=lambda p: p["index"]):
        i = p["imageinfo"][0]
        m = i.get("extmetadata", {})
        lic = m.get("LicenseShortName", {}).get("value", "")
        if OK.match(lic) and i["width"] >= 1200 and i["width"] > i["height"]:
            return {"url": i["thumburl"], "page": i["descriptionurl"], "licence": lic,
                    "licence_url": m.get("LicenseUrl", {}).get("value", ""),
                    "author": clean(m.get("Artist", {}).get("value", "Unknown"))}

rows, mapping, missing = [], {}, []
for state in json.loads((ROOT / "scripts/places.json").read_text()):
    for place in state["p"]:
        name = slug(f"{place} {state['n']}") + ".webp"
        try:
            hit = find(f"{place} {state['n']}") or find(place)
            if not hit:
                missing.append(place); continue
            data = S.get(hit["url"], timeout=60); data.raise_for_status()
            Image.open(io.BytesIO(data.content)).convert("RGB").save(OUT / name, "WEBP", quality=80)
            mapping[slug(f"{place} {state['n']}")] = "/images/destinations/" + name
            rows.append({"place": place, "file": name, **hit})
            print("ok     ", place)
        except Exception as e:
            missing.append(place); print("failed ", place, e)
        time.sleep(1)

(ROOT / "src/data").mkdir(parents=True, exist_ok=True)
(ROOT / "src/data/imageMap.js").write_text("export const imageMap = " + json.dumps(mapping, indent=2) + ";\nexport const imageCredits = " + json.dumps({slug(r["file"][:-5]): {"author": r["author"], "licence": r["licence"], "page": r["page"]} for r in rows}, indent=2) + ";\n")
with open(ROOT / "ATTRIBUTION.csv", "w", newline="", encoding="utf-8") as f:
    w = csv.DictWriter(f, ["place", "file", "author", "licence", "licence_url", "page", "url"])
    w.writeheader(); w.writerows(rows)
print(f"\nDownloaded {len(rows)}. Missing {len(missing)}: {', '.join(missing)}")
