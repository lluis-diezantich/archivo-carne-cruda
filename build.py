import hashlib
import json
import re
import shutil
import sys
import unicodedata
from collections import Counter, namedtuple
from pathlib import Path

HERE = Path(__file__).parent
DATE = re.compile(r"\d{4}-\d{2}-\d{2}")
Data = namedtuple("Data", "taxonomy sections eps orphans")


class BuildError(Exception):
    pass


def read_json(path):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError) as err:
        raise BuildError(f"{path.name}: {err}") from err


def check_taxonomy(taxonomy):
    if not isinstance(taxonomy, list) or not taxonomy:
        raise BuildError("taxonomy.json: expected a non-empty list of themes")
    seen = set()
    for t in taxonomy:
        if not t.get("id") or not t.get("label") or not t.get("subs"):
            raise BuildError(f"taxonomy.json: theme {t.get('id')!r} needs an id, a label and subthemes")
        ids = [t["id"]] + [s.get("id") for s in t["subs"]]
        for i, s in enumerate(t["subs"]):
            if not s.get("label"):
                raise BuildError(f"taxonomy.json: subtheme {ids[i + 1]!r} needs a label")
            if not str(s.get("id", "")).startswith(t["id"] + "."):
                raise BuildError(f"taxonomy.json: subtheme {s.get('id')!r} must start with {t['id'] + '.'!r}")
        for i in ids:
            if i in seen:
                raise BuildError(f"taxonomy.json: duplicate id {i!r}")
            seen.add(i)


def fold(text):
    text = unicodedata.normalize("NFD", text)
    return " ".join("".join(c for c in text if unicodedata.category(c) != "Mn").lower().split())


def check_sections(sections):
    if not isinstance(sections, list):
        raise BuildError("sections.json: expected a list")
    seen, compiled = set(), []
    for s in sections:
        if not s.get("id") or not s.get("label") or not s.get("match"):
            raise BuildError(f"sections.json: section {s.get('id')!r} needs an id, a label and patterns")
        if s["id"] in seen:
            raise BuildError(f"sections.json: duplicate id {s['id']!r}")
        seen.add(s["id"])
        try:
            compiled.append((s["id"], [re.compile(p) for p in s["match"]]))
        except re.error as err:
            raise BuildError(f"sections.json: bad pattern in {s['id']!r}: {err}") from err
    return compiled


def sections_of(title, compiled):
    folded = fold(title)
    return [sid for sid, patterns in compiled if any(p.search(folded) for p in patterns)]


def check_guests(guests):
    if not isinstance(guests, dict):
        raise BuildError("guests.json: expected an object of url -> names")
    for url, names in guests.items():
        if not isinstance(names, list) or not all(isinstance(n, str) and n.strip() for n in names):
            raise BuildError(f"guests.json {url}: expected a list of names")


def read_optional(path, default):
    return read_json(path) if path.exists() else default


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
    check_taxonomy(taxonomy)
    tags = read_json(root / "tags.json")
    try:
        tsv = (root / "episodes.tsv").read_text(encoding="utf-8")
    except OSError as err:
        raise BuildError(f"episodes.tsv: {err}") from err
    sections = read_optional(root / "sections.json", [])
    compiled = check_sections(sections)
    guests = read_optional(root / "guests.json", {})
    check_guests(guests)
    eps = parse_episodes(tsv, tags, valid_ids(taxonomy))
    for e in eps:
        e["sec"] = sections_of(e["t"], compiled)
        e["g"] = guests.get(e["u"], [])
    urls = {e["u"] for e in eps}
    orphans = sorted((set(tags) | set(guests)) - urls)
    return Data(taxonomy, sections, eps, orphans)


def version(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()[:10]


def stamp(out):
    data = version(out / "data.json")
    js = out / "app.js"
    js.write_text(
        js.read_text(encoding="utf-8").replace('"data.json"', f'"data.json?v={data}"'), encoding="utf-8"
    )
    page = out / "index.html"
    html = page.read_text(encoding="utf-8")
    for name in ("app.css", "app.js"):
        html = html.replace(f'"{name}"', f'"{name}?v={version(out / name)}"')
    page.write_text(html, encoding="utf-8")


def build(root=HERE, out=None):
    out = out or root / "site"
    taxonomy, sections, eps, orphans = load(root)
    if out.exists():
        shutil.rmtree(out)
    shutil.copytree(HERE / "src", out)
    data = {
        "taxonomy": taxonomy,
        "sections": [{"id": s["id"], "label": s["label"]} for s in sections],
        "episodes": eps,
    }
    (out / "data.json").write_text(
        json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
    )
    stamp(out)
    return eps, orphans


def stats():
    taxonomy, sections, eps, orphans = load()
    c = Counter(s for e in eps for s in e["s"])
    for t in taxonomy:
        print(t["label"])
        for s in t["subs"]:
            print(f"  {c[s['id']]:5}  {s['label']}")
    print("Secciones")
    sc = Counter(s for e in eps for s in e["sec"])
    for s in sections:
        print(f"  {sc[s['id']]:5}  {s['label']}")
    gc = Counter(g for e in eps for g in e["g"])
    print(f"guests: {len(gc)} people in {sum(1 for e in eps if e['g'])} episodes")
    untagged = [e for e in eps if not e["s"]]
    print(f"untagged: {len(untagged)}")
    for e in untagged:
        print(f"  {e['d']}  {e['t']}  {e['u']}")
    if orphans:
        print(f"tags for unknown episodes: {len(orphans)}")


def main():
    try:
        if "--stats" in sys.argv:
            stats()
        else:
            eps, orphans = build()
            print(f"wrote site/ with {len(eps)} episodes")
            for url in orphans:
                print(f"warning: tags or guests for an unknown episode: {url}", file=sys.stderr)
    except BuildError as err:
        sys.exit(f"build failed: {err}")


if __name__ == "__main__":
    main()
