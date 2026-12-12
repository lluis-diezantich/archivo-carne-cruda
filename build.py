import json
import re
import sys
from collections import Counter
from pathlib import Path

HERE = Path(__file__).parent
DATE = re.compile(r"\d{4}-\d{2}-\d{2}")


def fail(msg):
    sys.exit(f"build failed: {msg}")


def read_json(name):
    try:
        return json.loads((HERE / name).read_text(encoding="utf-8"))
    except (OSError, ValueError) as err:
        fail(f"{name}: {err}")


def load(valid):
    tags = read_json("tags.json")
    eps, seen = [], set()
    for n, line in enumerate((HERE / "episodes.tsv").read_text(encoding="utf-8").splitlines(), 1):
        if not line.strip():
            continue
        parts = line.split("\t")
        if len(parts) != 3:
            fail(f"episodes.tsv line {n}: expected 3 columns, got {len(parts)}")
        date, title, url = parts
        if not DATE.fullmatch(date):
            fail(f"episodes.tsv line {n}: bad date {date!r}")
        if not url.startswith("https://"):
            fail(f"episodes.tsv line {n}: bad url {url!r}")
        if url in seen:
            fail(f"episodes.tsv line {n}: duplicate url {url}")
        seen.add(url)
        bad = [s for s in tags.get(url, []) if s not in valid]
        if bad:
            fail(f"tags.json {url}: unknown ids {bad}")
        eps.append({
            "d": date,
            "t": title.strip(),
            "u": url,
            "s": tags.get(url, []),
            "rep": title.lstrip().startswith("[REP]"),
        })
    eps.sort(key=lambda e: e["d"], reverse=True)
    return eps


def main():
    taxonomy = read_json("taxonomy.json")
    valid = {s["id"] for t in taxonomy for s in t["subs"]}
    eps = load(valid)
    if not eps:
        fail("no episodes")
    if "--stats" in sys.argv:
        c = Counter(s for e in eps for s in e["s"])
        for t in taxonomy:
            print(t["label"])
            for s in t["subs"]:
                print(f"  {c[s['id']]:5}  {s['label']}")
        print(f"untagged: {sum(1 for e in eps if not e['s'])}")
        return
    html = (HERE / "template.html").read_text(encoding="utf-8")
    for mark in ("/*DATA*/[]", "/*TAXONOMY*/[]"):
        if html.count(mark) != 1:
            fail(f"template.html must contain {mark} exactly once")
    html = html.replace("/*DATA*/[]", json.dumps(eps, ensure_ascii=False).replace("</", "<\\/"))
    html = html.replace("/*TAXONOMY*/[]", json.dumps(taxonomy, ensure_ascii=False).replace("</", "<\\/"))
    out = HERE / "site" / "index.html"
    out.parent.mkdir(exist_ok=True)
    out.write_text(html, encoding="utf-8")
    print(f"wrote {out.relative_to(HERE)} with {len(eps)} episodes")


if __name__ == "__main__":
    main()
