# Contributing

## Fix a tag

1. Find the episode's iVoox link in `episodes.tsv`.
2. In `tags.json`, change the list for that link. Use 1–3 subtheme ids from `taxonomy.json`.
3. Run `python3 build.py`. It fails if an id does not exist.
4. Open a pull request.

## Add or rename a subtheme

Edit `taxonomy.json`, then update any ids in `tags.json` that change. `python3 build.py --stats` shows how many episodes each subtheme has.

## Code changes

Set up the tools as described in the README, run `pytest` and `npx playwright test`, and open a pull request. Pre-commit formats Python with ruff and everything else with prettier.
