# Changelog

## 0.2.0 (2026-12-12)

- Mobile layout: swipeable theme row with a pinned arrow that opens all filters; the open panel scrolls on its own and the page behind it stays still.
- Weekly update: `update.py` fetches new episodes from iVoox and a workflow opens a pull request with them.
- Reliability: the build checks the data and fails with a clear message; the page loads its data from `data.json`.
- Accessibility: keyboard-usable year bars, readable contrast in light and dark mode, Escape closes the panel, reduced-motion support.
- Tests and CI: Python tests, Playwright browser tests on desktop and phone with axe accessibility checks, ruff, prettier and pre-commit.
- Social links moved to the footer, 25 episodes per page, reruns hidden.

## 0.1.0

- First prototype: 2,229 episodes, 13 themes and 68 subthemes, filters by theme, subtheme, year and title search.
