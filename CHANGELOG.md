# Changelog

## Unreleased

- Keyboard focus stays in place when toggling chips, year bars and pills; section chips keep a fixed order; the phone arrow shows a dot for section filters; removing a subtheme picked from search or a tag also clears its theme; the build rejects more than 4 subthemes per episode.
- Música is now its own theme, split by genre: rock/pop/indie, rap and urban, flamenco/copla/folk, singer-songwriters, Latin American and other.
- "Cine y televisión" is split into "Cine" and "Series y televisión"; "Libros y escritores" into "Novela y poesía" and "Ensayo y no ficción".
- New subthemes: "Coronavirus y pandemia" (48 episodes), "Educación y universidad" (17) and "Derechos humanos y genocidios" (15).
- New subtheme "Colonialismo actual y neocolonialismo" under Internacional (28 episodes: Sáhara, Palestina, extractivism, imperialism); the history subtheme is renamed "Historia colonial y esclavitud".
- Sections: 33 recurring sections (Puto Mikel, Derroteros, Tomo y Lomo…) found in the titles, as a filter in the panel and a tag on each episode.
- Search suggests matching themes, subthemes and sections as you type; picking one adds it as a filter.
- Search box has a proper name for screen readers; "Mostrar más" keeps keyboard focus in the list.
- After closing the phone panel or tapping a tag, the episode count is no longer hidden under the panel.
- Tapping a tag in the list only adds that filter, never removes it.
- "Cargando episodios…" while the data loads.
- Built files get a content hash in their links, so a deploy never mixes old and new files.
- `update.py` reports network errors clearly; `build.py` warns about tags for unknown episodes and `--stats` lists untagged episodes.
- The Pages workflow runs the Python tests before deploying.

## 0.3.0 (2026-12-12)

- Weekly update: `update.py` fetches new episodes from iVoox and a workflow opens a pull request with them.
- Reliability: the build checks the data and fails with a clear message; the page loads its data from `data.json`.
- Accessibility: keyboard-usable year bars, readable contrast in light and dark mode, Escape closes the panel, reduced-motion support.
- Tests and CI: Python tests, Playwright browser tests on desktop and phone with axe accessibility checks, ruff, prettier and pre-commit.

## 0.2.2 (2026-12-12)

- Satisfactory mobile version: pinned arrow, the open panel scrolls on its own and the page behind it stays still.

## 0.2.1 (2026-12-12)

- Mobile friendly layout.

## 0.1.0

- First prototype: 2,229 episodes, 13 themes and 68 subthemes, filters by theme, subtheme, year and title search.
