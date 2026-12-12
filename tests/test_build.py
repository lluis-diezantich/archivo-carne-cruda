import json

import pytest

import build

TAXONOMY = [{"id": "history", "label": "Historia", "subs": [{"id": "history.memory", "label": "Memoria"}]}]
URL = "https://www.ivoox.com/a_1.html"


def parse(tsv, tags=None):
    return build.parse_episodes(tsv, tags or {}, build.valid_ids(TAXONOMY))


def test_parse_sorts_newest_first_and_marks_reruns():
    eps = parse(f"2020-01-01\tOld\t{URL}\n2021-01-01\t[REP] New\thttps://www.ivoox.com/b.html\n")
    assert [e["d"] for e in eps] == ["2021-01-01", "2020-01-01"]
    assert eps[0]["rep"] and not eps[1]["rep"]


@pytest.mark.parametrize(
    "tsv, message",
    [
        (f"2020-01-01\t{URL}\n", "3 columns"),
        (f"01/01/2020\tT\t{URL}\n", "bad date"),
        ("2020-01-01\tT\thttp://x\n", "bad url"),
        (f"2020-01-01\tA\t{URL}\n2020-01-02\tB\t{URL}\n", "duplicate"),
        ("\n", "no episodes"),
    ],
)
def test_parse_rejects_bad_rows(tsv, message):
    with pytest.raises(build.BuildError, match=message):
        parse(tsv)


def test_parse_rejects_unknown_tag():
    with pytest.raises(build.BuildError, match="unknown ids"):
        parse(f"2020-01-01\tT\t{URL}\n", {URL: ["history.nope"]})


def test_build_writes_site(tmp_path):
    (tmp_path / "taxonomy.json").write_text(json.dumps(TAXONOMY), encoding="utf-8")
    (tmp_path / "tags.json").write_text(json.dumps({URL: ["history.memory"]}), encoding="utf-8")
    (tmp_path / "episodes.tsv").write_text(f"2020-01-01\tT\t{URL}\n", encoding="utf-8")
    out = tmp_path / "site"
    _, orphans = build.build(tmp_path, out)
    assert orphans == []
    data = json.loads((out / "data.json").read_text(encoding="utf-8"))
    assert data["episodes"][0]["s"] == ["history.memory"]
    html = (out / "index.html").read_text(encoding="utf-8")
    assert '"app.css?v=' in html and '"app.js?v=' in html
    assert '"data.json?v=' in (out / "app.js").read_text(encoding="utf-8")


def test_load_reports_orphan_tags(tmp_path):
    (tmp_path / "taxonomy.json").write_text(json.dumps(TAXONOMY), encoding="utf-8")
    gone = "https://www.ivoox.com/gone.html"
    (tmp_path / "tags.json").write_text(json.dumps({URL: [], gone: ["history.memory"]}), encoding="utf-8")
    (tmp_path / "episodes.tsv").write_text(f"2020-01-01\tT\t{URL}\n", encoding="utf-8")
    assert build.load(tmp_path).orphans == [gone]


def test_missing_file_is_a_build_error(tmp_path):
    with pytest.raises(build.BuildError, match="taxonomy.json"):
        build.load(tmp_path)


def test_real_data_is_valid():
    eps = build.load().eps
    assert len(eps) > 2000


@pytest.mark.parametrize(
    "taxonomy, message",
    [
        ([], "non-empty"),
        ([{"id": "a", "label": "A", "subs": []}], "needs an id"),
        ([{"id": "a", "label": "A", "subs": [{"id": "b.x", "label": "X"}]}], "must start with 'a.'"),
        ([{"id": "a", "label": "A", "subs": [{"id": "a.x"}]}], "needs a label"),
        (
            [
                {"id": "a", "label": "A", "subs": [{"id": "a.x", "label": "X"}]},
                {"id": "a", "label": "B", "subs": [{"id": "a.y", "label": "Y"}]},
            ],
            "duplicate id 'a'",
        ),
    ],
)
def test_bad_taxonomy_is_rejected(taxonomy, message):
    with pytest.raises(build.BuildError, match=message):
        build.check_taxonomy(taxonomy)


SECTIONS = [{"id": "mikel", "label": "Puto Mikel", "match": ["\\bputo ?mikel\\b"]}]


def test_sections_match_folded_titles():
    compiled = build.check_sections(SECTIONS)
    assert build.sections_of("Cazatesoros (PUTOMIKEL - CARNE CRUDA #1)", compiled) == ["mikel"]
    assert build.sections_of("Puto  Mikel: Hérstoricas", compiled) == ["mikel"]
    assert build.sections_of("Otra cosa", compiled) == []


@pytest.mark.parametrize(
    "sections, message",
    [
        ({}, "expected a list"),
        ([{"id": "a", "label": "A"}], "needs an id"),
        ([{"id": "a", "label": "A", "match": ["("]}], "bad pattern"),
        ([{"id": "a", "label": "A", "match": ["x"]}, {"id": "a", "label": "B", "match": ["y"]}], "duplicate"),
    ],
)
def test_bad_sections_are_rejected(sections, message):
    with pytest.raises(build.BuildError, match=message):
        build.check_sections(sections)


@pytest.mark.parametrize("guests", [[], {URL: "Ana"}, {URL: [""]}, {URL: [1]}])
def test_bad_guests_are_rejected(guests):
    with pytest.raises(build.BuildError, match="guests.json"):
        build.check_guests(guests)


def test_build_adds_sections_and_guests(tmp_path):
    (tmp_path / "taxonomy.json").write_text(json.dumps(TAXONOMY), encoding="utf-8")
    (tmp_path / "tags.json").write_text("{}", encoding="utf-8")
    (tmp_path / "sections.json").write_text(json.dumps(SECTIONS), encoding="utf-8")
    (tmp_path / "guests.json").write_text(json.dumps({URL: ["Ana Pérez"]}), encoding="utf-8")
    (tmp_path / "episodes.tsv").write_text(f"2020-01-01\tAlgo (PUTO MIKEL)\t{URL}\n", encoding="utf-8")
    out = tmp_path / "site"
    build.build(tmp_path, out)
    data = json.loads((out / "data.json").read_text(encoding="utf-8"))
    assert data["sections"] == [{"id": "mikel", "label": "Puto Mikel"}]
    assert data["episodes"][0]["sec"] == ["mikel"]
    assert data["episodes"][0]["g"] == ["Ana Pérez"]


def test_real_sections_and_guests_load():
    data = build.load()
    assert sum(1 for e in data.eps if e["sec"]) > 500
    assert sum(1 for e in data.eps if e["g"]) > 500
