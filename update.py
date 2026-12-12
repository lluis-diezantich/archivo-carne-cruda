import json
import re
import sys
import time
import urllib.error
import urllib.request
import urllib.robotparser
from pathlib import Path

HERE = Path(__file__).parent
TSV = HERE / "episodes.tsv"
FEED = "https://www.ivoox.com/en/podcast-carne-cruda-programas_sq_f157350_{}.html"
ROBOTS = "https://www.ivoox.com/robots.txt"
USER_AGENT = "carne-cruda-archive/1.0 (+https://github.com/lluis-diezantich/archivo-carne-cruda)"
LDJSON = re.compile(r"<script[^>]*application/ld\+json[^>]*>(.*?)</script>", re.S)
DATE = re.compile(r"\d{4}-\d{2}-\d{2}")
MAX_PAGES = 10
DELAY = 1.0


class UpdateError(Exception):
    pass


def fetch(url):
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return r.read().decode("utf-8")
    except (urllib.error.URLError, TimeoutError, UnicodeDecodeError) as err:
        raise UpdateError(f"could not fetch {url}: {err}") from err


def allowed(url, robots_txt):
    rp = urllib.robotparser.RobotFileParser()
    rp.parse(robots_txt.splitlines())
    return rp.can_fetch(USER_AGENT, url)


def parse_page(html):
    out = []
    for block in LDJSON.findall(html):
        try:
            data = json.loads(block)
        except ValueError:
            continue
        nodes = data.get("@graph", [data]) if isinstance(data, dict) else data
        for node in nodes:
            if not isinstance(node, dict):
                continue
            for a in node.get("associatedMedia", []):
                if not isinstance(a, dict) or a.get("@type") != "AudioObject":
                    continue
                url = a.get("embedUrl", "")
                date = a.get("datePublished", "")[:10]
                name = " ".join(a.get("name", "").split())
                if url.startswith("https://") and DATE.fullmatch(date) and name:
                    out.append((date, name, url))
    return out


def find_new(known, get=fetch, delay=DELAY):
    first = FEED.format(1)
    if not allowed(first, get(ROBOTS)):
        raise UpdateError(f"robots.txt does not allow {first}")
    new = {}
    for page in range(1, MAX_PAGES + 1):
        found = parse_page(get(FEED.format(page)))
        if not found:
            if page == 1:
                raise UpdateError("no episodes on page 1; the iVoox page layout may have changed")
            break
        fresh = [e for e in found if e[2] not in known and e[2] not in new]
        new.update((e[2], e) for e in fresh)
        if len(fresh) < len(found):
            break
        time.sleep(delay)
    return sorted(new.values())


def update(tsv=TSV, get=fetch, delay=DELAY):
    lines = tsv.read_text(encoding="utf-8").splitlines()
    known = {line.split("\t")[2] for line in lines if line.count("\t") == 2}
    rows = find_new(known, get, delay)
    if rows:
        with tsv.open("a", encoding="utf-8") as f:
            f.writelines("\t".join(r) + "\n" for r in rows)
    return rows


def main():
    try:
        rows = update()
    except UpdateError as err:
        sys.exit(f"update failed: {err}")
    for r in rows:
        print("new:", r[0], r[1])
    print(f"{len(rows)} new episodes (untagged until tags.json is updated)")


if __name__ == "__main__":
    main()
