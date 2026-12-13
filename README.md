# Archivo Carne Cruda

A browsable archive of every [Carne Cruda](https://www.eldiario.es/carnecruda/) episode published on iVoox (2013–2026), filterable by theme, subtheme, year and title search.

Live at <https://lluis-diezantich.github.io/archivo-carne-cruda/>.

Unofficial fan project. Not for profit, no relation to the show. All episodes link to their page on iVoox.

## Run it locally

```sh
python3 build.py                      # writes site/
python3 -m http.server -d site 8000   # open http://localhost:8000
```

The page loads `data.json`, so it needs a local server; opening `site/index.html` directly will not work.

## Files

- `episodes.tsv`: date, title and iVoox link per episode, scraped from the iVoox feed
- `taxonomy.json`: 14 themes and 79 subthemes, with Spanish labels
- `tags.json`: 1–4 subthemes per episode, keyed by iVoox link; tagged by Claude from the titles
- `sections.json`: the show's recurring sections (Puto Mikel, Derroteros…) with title patterns; `build.py` finds them in each title, so new episodes get them automatically
- `guests.json`: guests per episode, keyed by iVoox link; picked out of the titles by Claude, so new episodes need adding by hand
- `src/`: the page (`index.html`, `app.css`, `app.js`); `build.py` copies it to `site/` and writes `site/data.json`
- `build.py`: checks the data and builds the site; `--stats` prints episodes per subtheme and lists untagged episodes
- `update.py`: adds new episodes from iVoox to `episodes.tsv`

## Development

```sh
python3 -m venv .venv && .venv/bin/pip install -r requirements-dev.txt
npm ci && npx playwright install chromium
.venv/bin/pre-commit install

.venv/bin/pytest          # Python tests
npx playwright test       # browser tests, desktop and phone, including accessibility checks
```

Pushing to `main` runs the Python tests and deploys to GitHub Pages (`pages.yml`).

`ci.yml` (lint, formatting, Python and browser tests) and `update.yml` (fetch new episodes and open a pull request with them) are disabled for now. Run their checks locally, and run `python3 update.py` by hand to add new episodes. New episodes have no tags until they are added to `tags.json`.

To turn them back on, run `gh workflow enable ci.yml` and `gh workflow enable update.yml`. `update.yml` then runs every Monday. GitHub does not run CI on pull requests opened by a workflow, so close and reopen that pull request to trigger the checks.

See [CONTRIBUTING.md](CONTRIBUTING.md) to fix a tag and [CHANGELOG.md](CHANGELOG.md) for releases.

## Limits

Tags come from titles only, so episodes named after a guest are sometimes a guess.
