# Archivo Carne Cruda

A browsable archive of every [Carne Cruda](https://www.eldiario.es/carnecruda/) episode published on iVoox (2013–2026), filterable by theme, subtheme, year and title search.

Unofficial fan project. Not for profit, no relation to the show. All episodes link to their page on iVoox.

```sh
python3 build.py           # writes site/index.html
python3 build.py --stats   # episode count per subtheme
python3 update.py          # adds new episodes from iVoox to episodes.tsv
```

- `episodes.tsv` — date, title and iVoox link per episode, scraped from the iVoox feed
- `taxonomy.json` — 13 themes and 68 subthemes, with Spanish labels
- `tags.json` — 1–3 subthemes per episode, keyed by iVoox link; tagged by Claude from the titles
- `template.html` — the page; `build.py` fills in the data

To fix a tag, edit `tags.json` and rebuild. Pushing to `main` builds and deploys the site to GitHub Pages. Every Monday the workflow also runs `update.py`, commits any new episodes and redeploys. New episodes have no tags until they are added to `tags.json`; `build.py --stats` shows how many are untagged.

Status: prototype (v0.1.0). Tags come from titles only, so episodes named after a guest are sometimes a guess. New episodes are not fetched automatically yet.
