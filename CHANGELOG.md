# Changelog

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
