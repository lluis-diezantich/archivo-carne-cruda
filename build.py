import json
import sys
from collections import Counter
from pathlib import Path

HERE = Path(__file__).parent


def load():
    tags = json.loads((HERE / "tags.json").read_text(encoding="utf-8"))
    eps = []
    for line in (HERE / "episodes.tsv").read_text(encoding="utf-8").splitlines():
        date, title, url = line.split("\t")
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
    taxonomy = json.loads((HERE / "taxonomy.json").read_text(encoding="utf-8"))
    eps = load()
    if "--stats" in sys.argv:
        c = Counter(s for e in eps for s in e["s"])
        for t in taxonomy:
            print(t["label"])
            for s in t["subs"]:
                print(f"  {c[s['id']]:5}  {s['label']}")
        print(f"untagged: {sum(1 for e in eps if not e['s'])}")
        return
    html = (HERE / "template.html").read_text(encoding="utf-8")
    html = html.replace("/*DATA*/[]", json.dumps(eps, ensure_ascii=False).replace("</", "<\\/"))
    html = html.replace("/*TAXONOMY*/[]", json.dumps(taxonomy, ensure_ascii=False))
    out = HERE / "site" / "index.html"
    out.parent.mkdir(exist_ok=True)
    out.write_text(html, encoding="utf-8")
    print(f"wrote {out.relative_to(HERE)} with {len(eps)} episodes")


if __name__ == "__main__":
    main()
