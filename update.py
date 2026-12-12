import json
import re
import sys
import time
import urllib.request
from pathlib import Path

HERE = Path(__file__).parent
TSV = HERE / "episodes.tsv"
FEED = "https://www.ivoox.com/en/podcast-carne-cruda-programas_sq_f157350_{}.html"
LDJSON = re.compile(r'<script[^>]*application/ld\+json[^>]*>(.*?)</script>', re.S)
MAX_PAGES = 10


def fetch(page):
    req = urllib.request.Request(FEED.format(page), headers={"User-Agent": "Mozilla/5.0 (archive updater)"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read().decode("utf-8")


def episodes(html):
    out = []
    for block in LDJSON.findall(html):
        data = json.loads(block)
        nodes = data.get("@graph", [data]) if isinstance(data, dict) else data
        for node in nodes:
            for a in node.get("associatedMedia", []) if isinstance(node, dict) else []:
                if a.get("@type") != "AudioObject":
                    continue
                url, date, name = a.get("embedUrl", ""), a.get("datePublished", "")[:10], a.get("name", "")
                if url.startswith("https://") and re.fullmatch(r"\d{4}-\d{2}-\d{2}", date) and name:
                    out.append((date, " ".join(name.split()), url))
    return out


def main():
    known = {line.split("\t")[2] for line in TSV.read_text(encoding="utf-8").splitlines() if line.strip()}
    new = {}
    for page in range(1, MAX_PAGES + 1):
        found = episodes(fetch(page))
        if not found:
            if page == 1:
                sys.exit("update failed: no episodes on page 1, the iVoox page layout may have changed")
            break
        fresh = [e for e in found if e[2] not in known and e[2] not in new]
        new.update((e[2], e) for e in fresh)
        if len(fresh) < len(found):
            break
        time.sleep(1)
    rows = sorted(new.values())
    if rows:
        with TSV.open("a", encoding="utf-8") as f:
            f.writelines("\t".join(r) + "\n" for r in rows)
    for r in rows:
        print("new:", r[0], r[1])
    print(f"{len(rows)} new episodes (untagged until tags.json is updated)")


if __name__ == "__main__":
    main()
