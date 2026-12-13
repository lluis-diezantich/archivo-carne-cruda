# Contributing

## Fix a tag

1. Find the episode's iVoox link in `episodes.tsv`.
2. In `tags.json`, change the list for that link. Use 1–4 subtheme ids from `taxonomy.json`.
3. Run `python3 build.py`. It fails if an id does not exist.
4. Open a pull request.

## Fix a guest

Edit the episode's list in `guests.json`. Use the same spelling as other episodes with that person, so they group together.

## Add a section

Add an entry to `sections.json` with an id, a label and one or more regular expressions in `match`. Titles are matched in lowercase without accents, so write `herstoricas`, not `Herstóricas`. Check the counts with `python3 build.py --stats`.

## Add or rename a subtheme

Edit `taxonomy.json`, then update any ids in `tags.json` that change. `python3 build.py --stats` shows how many episodes each subtheme has.

## Code changes

Set up the tools as described in the README, run `pytest` and `npx playwright test`, and open a pull request. Pre-commit formats Python with ruff and everything else with prettier.
