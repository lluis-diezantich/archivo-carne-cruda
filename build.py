import json
import re
import shutil
import sys
from collections import Counter
from pathlib import Path

HERE = Path(__file__).parent
DATE = re.compile(r"\d{4}-\d{2}-\d{2}")


class BuildError(Exception):
    pass


def read_json(path):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError) as err:
        raise BuildError(f"{path.name}: {err}") from err


def valid_ids(taxonomy):
    return {s["id"] for t in taxonomy for s in t["subs"]}


def parse_episodes(tsv, tags, valid):
    eps, seen = [], set()
    for n, line in enumerate(tsv.splitlines(), 1):
        if not line.strip():
            continue
        parts = line.split("\t")
        if len(parts) != 3:
            raise BuildError(f"episodes.tsv line {n}: expected 3 columns, got {len(parts)}")
        date, title, url = parts
        if not DATE.fullmatch(date):
            raise BuildError(f"episodes.tsv line {n}: bad date {date!r}")
        if not url.startswith("https://"):
            raise BuildError(f"episodes.tsv line {n}: bad url {url!r}")
        if url in seen:
            raise BuildError(f"episodes.tsv line {n}: duplicate url {url}")
        seen.add(url)
        bad = [s for s in tags.get(url, []) if s not in valid]
        if bad:
            raise BuildError(f"tags.json {url}: unknown ids {bad}")
        eps.append(
            {
                "d": date,
                "t": title.strip(),
                "u": url,
                "s": tags.get(url, []),
                "rep": title.lstrip().startswith("[REP]"),
            }
        )
    if not eps:
        raise BuildError("no episodes")
    eps.sort(key=lambda e: e["d"], reverse=True)
    return eps


def load(root=HERE):
    taxonomy = read_json(root / "taxonomy.json")
    tags = read_json(root / "tags.json")
    try:
        tsv = (root / "episodes.tsv").read_text(encoding="utf-8")
    except OSError as err:
        raise BuildError(f"episodes.tsv: {err}") from err
    return taxonomy, parse_episodes(tsv, tags, valid_ids(taxonomy))


def build(root=HERE, out=None):
    out = out or root / "site"
    taxonomy, eps = load(root)
    if out.exists():
        shutil.rmtree(out)
    shutil.copytree(HERE / "src", out)
    data = {"taxonomy": taxonomy, "episodes": eps}
    (out / "data.json").write_text(
        json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
    )
    return eps


def stats():
    taxonomy, eps = load()
    c = Counter(s for e in eps for s in e["s"])
    for t in taxonomy:
        print(t["label"])
        for s in t["subs"]:
            print(f"  {c[s['id']]:5}  {s['label']}")
    print(f"untagged: {sum(1 for e in eps if not e['s'])}")


def main():
    try:
        if "--stats" in sys.argv:
            stats()
        else:
            eps = build()
            print(f"wrote site/ with {len(eps)} episodes")
    except BuildError as err:
        sys.exit(f"build failed: {err}")


if __name__ == "__main__":
    main()
