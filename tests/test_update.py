import urllib.error
from pathlib import Path

import pytest

import update

PAGE = (Path(__file__).parent / "fixtures" / "ivoox_page.html").read_text(encoding="utf-8")
ROBOTS_OK = "User-agent: *\nDisallow: /player_e\n"
ROBOTS_BLOCKED = "User-agent: *\nDisallow: /\n"


def fake_get(pages, robots=ROBOTS_OK):
    def get(url):
        if url == update.ROBOTS:
            return robots
        for n, html in pages.items():
            if url == update.FEED.format(n):
                return html
        return "<html></html>"

    return get


def test_parse_page_reads_episodes():
    eps = update.parse_page(PAGE)
    assert len(eps) == 5
    date, title, url = eps[0]
    assert date == "2026-12-11"
    assert title.startswith("Derroteros")
    assert url.startswith("https://www.ivoox.com/")


def test_parse_page_ignores_bad_json_and_missing_fields():
    html = (
        '<script type="application/ld+json">{not json</script>'
        '<script type="application/ld+json">{"@graph":[{"associatedMedia":['
        '{"@type":"AudioObject","embedUrl":"https://x","datePublished":"bad","name":"a"},'
        '{"@type":"AudioObject","embedUrl":"","datePublished":"2020-01-01","name":"b"},'
        '{"@type":"AudioObject","embedUrl":"https://y","datePublished":"2020-01-01","name":" two  spaces "}'
        "]}]}</script>"
    )
    assert update.parse_page(html) == [("2020-01-01", "two spaces", "https://y")]


def test_update_appends_only_new_episodes(tmp_path):
    eps = update.parse_page(PAGE)
    tsv = tmp_path / "episodes.tsv"
    tsv.write_text("".join("\t".join(e) + "\n" for e in eps[2:]), encoding="utf-8")
    rows = update.update(tsv, fake_get({1: PAGE}), delay=0)
    assert [r[2] for r in rows] == [eps[1][2], eps[0][2]]
    assert len(tsv.read_text(encoding="utf-8").splitlines()) == 5
    assert update.update(tsv, fake_get({1: PAGE}), delay=0) == []


def test_update_fails_when_page_has_no_episodes(tmp_path):
    tsv = tmp_path / "episodes.tsv"
    tsv.write_text("", encoding="utf-8")
    with pytest.raises(update.UpdateError, match="layout"):
        update.update(tsv, fake_get({}), delay=0)


def test_update_respects_robots(tmp_path):
    tsv = tmp_path / "episodes.tsv"
    tsv.write_text("", encoding="utf-8")
    with pytest.raises(update.UpdateError, match="robots"):
        update.update(tsv, fake_get({1: PAGE}, ROBOTS_BLOCKED), delay=0)


def test_network_errors_become_update_errors(monkeypatch):
    def boom(*args, **kwargs):
        raise urllib.error.URLError("offline")

    monkeypatch.setattr(update.urllib.request, "urlopen", boom)
    with pytest.raises(update.UpdateError, match="could not fetch"):
        update.fetch(update.ROBOTS)
