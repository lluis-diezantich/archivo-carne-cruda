const { test, expect } = require("@playwright/test");
const AxeBuilder = require("@axe-core/playwright").default;

const total = page => page.locator("#summary strong");
const rows = page => page.locator("#list .row");

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(rows(page).first()).toBeVisible();
});

test("shows the first page of episodes", async ({ page }) => {
  await expect(rows(page)).toHaveCount(25);
  expect(Number((await total(page).textContent()).replace(/\D/g, ""))).toBeGreaterThan(2000);
});

test("marks an episode as listened and keeps it after reload", async ({ page }) => {
  const dot = rows(page).first().locator(".dot");
  await dot.click();
  await expect(rows(page).first()).toHaveClass(/heard/);
  await page.reload();
  await expect(dot).toHaveAttribute("aria-pressed", "true");
  await dot.click();
  await expect(rows(page).first()).not.toHaveClass(/heard/);
});

test("theme, subtheme, pill and reset filters", async ({ page, isMobile }) => {
  const all = await total(page).textContent();
  await page.locator('#chips [data-t="history"]').click();
  const theme = await total(page).textContent();
  expect(theme).not.toBe(all);

  if (isMobile) await page.locator("#xpand").click();
  await page.locator('#subs [data-s^="history."]').first().click();
  expect(await total(page).textContent()).not.toBe(theme);

  await page.locator("#summary .pill").first().click();
  await expect(total(page)).toHaveText(theme);

  await page.locator("#reset").click();
  await expect(total(page)).toHaveText(all);
});

test("search and empty state", async ({ page }) => {
  await page.locator("#q").fill("sahara");
  await expect(page.locator("#summary .pill")).toContainText("sahara");
  const n = Number((await total(page).textContent()).replace(/\D/g, ""));
  expect(n).toBeGreaterThan(0);
  expect(n).toBeLessThan(100);

  await page.locator("#q").fill("zzzxqqnotaword");
  await expect(page.locator(".empty")).toBeVisible();
});

test("show more loads another page", async ({ page }) => {
  await page.locator("#moreBtn").click();
  await expect(rows(page)).toHaveCount(50);
});

test("year filter", async ({ page, isMobile }) => {
  if (isMobile) await page.locator("#xpand").click();
  await page.locator('#years [data-y="2020"]').click();
  await expect(page.locator("#list time").first()).toHaveAttribute("datetime", /^2020-/);
});

test("remembers filters after reload", async ({ page, isMobile }) => {
  await page.locator('#chips [data-t="history"]').click();
  if (isMobile) await page.locator("#xpand").click();
  await page.locator('#years [data-y="2020"]').click();
  const before = await total(page).textContent();
  await page.reload();
  await expect(total(page)).toHaveText(before);
  await expect(page.locator("#list time").first()).toHaveAttribute("datetime", /^2020-/);
});

test("phone panel opens, locks the page and closes with Escape", async ({ page, isMobile }) => {
  test.skip(!isMobile, "phone only");
  const panel = page.locator("#panel");
  await page.locator("#xpand").click();
  await expect(panel).toHaveClass(/open/);
  await expect(page.locator("html")).toHaveClass(/lock/);
  await page.keyboard.press("Escape");
  await expect(panel).not.toHaveClass(/open/);
  await expect(page.locator("html")).not.toHaveClass(/lock/);
});

test("no horizontal overflow", async ({ page }) => {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test("typing before the data loads keeps the loading message", async ({ page }) => {
  let release;
  const gate = new Promise(r => (release = r));
  await page.route(/data\.json/, async route => {
    await gate;
    await route.continue();
  });
  await page.goto("/");
  await page.locator("#q").fill("sahara");
  await page.waitForTimeout(300);
  await expect(page.locator("#summary")).toHaveText("Cargando episodios…");
  release();
  await expect(page.locator("#summary .pill")).toContainText("sahara");
});

test("a failed load keeps the error message", async ({ page }) => {
  await page.route(/data\.json/, route => route.fulfill({ status: 500 }));
  await page.goto("/");
  await expect(page.locator("#summary")).toContainText("No se han podido cargar");
  await page.locator("#q").fill("x");
  await page.waitForTimeout(300);
  await expect(page.locator("#summary")).toContainText("No se han podido cargar");
});

test("search box has a readable name", async ({ page }) => {
  await expect(page.getByRole("searchbox", { name: "Buscar en títulos" })).toBeVisible();
});

test("show more keeps keyboard focus in the list", async ({ page }) => {
  await page.locator("#moreBtn").focus();
  await page.keyboard.press("Enter");
  await expect(rows(page)).toHaveCount(50);
  await expect(page.locator("#list .row").nth(25).locator("a.title")).toBeFocused();
});

async function summaryVisible(page) {
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          document.getElementById("summary").getBoundingClientRect().top -
          document.getElementById("panel").getBoundingClientRect().bottom,
      ),
    )
    .toBeGreaterThanOrEqual(0);
}

test("tag in the list adds the filter and shows the count", async ({ page }) => {
  const tag = page.locator("#list .row").nth(10).locator(".tag").first();
  const id = await tag.getAttribute("data-s");
  await tag.click();
  await expect(page.locator(`#summary .pill[data-x="${id}"]`)).toBeVisible();
  await summaryVisible(page);
  await page.locator(`#list .tag[data-s="${id}"]`).first().click();
  await expect(page.locator(`#summary .pill[data-x="${id}"]`)).toBeVisible();
});

test("closing the phone panel shows the count", async ({ page, isMobile }) => {
  test.skip(!isMobile, "phone only");
  await page.mouse.wheel(0, 2000);
  await page.locator("#xpand").click();
  await page.locator("#done").click();
  await summaryVisible(page);
});

test("search suggests tags and sections", async ({ page }) => {
  await page.locator("#q").fill("colonial");
  const sug = page.locator('#suggest .sug[data-kind="s"]').first();
  await expect(sug).toBeVisible();
  const id = await sug.getAttribute("data-id");
  await sug.click();
  await expect(page.locator("#q")).toHaveValue("");
  await expect(page.locator(`#summary .pill[data-x="${id}"]`)).toBeVisible();

  await page.reload();
  await page.locator("#q").fill("mikel");
  await page.locator('#suggest .sug[data-kind="sec"]').first().click();
  await expect(page.locator('#summary .pill[data-x="sec:puto-mikel"]')).toBeVisible();
});

test("section filter", async ({ page, isMobile }) => {
  if (isMobile) await page.locator("#xpand").click();
  await page.locator("#secgroup summary").click();
  await page.locator('#secs [data-sec="puto-mikel"]').click();
  await expect(page.locator('#summary .pill[data-x="sec:puto-mikel"]')).toBeVisible();
  const titles = await page.locator("#list a.title").allTextContents();
  expect(titles.length).toBeGreaterThan(0);
  for (const t of titles) expect(t.toLowerCase().replace(/\s/g, "")).toContain("putomikel");
});

test("section tags in the list add filters", async ({ page }) => {
  await page.locator("#list .tag.sec").first().click();
  await expect(page.locator('#summary .pill[data-x^="sec:"]')).toBeVisible();
});

test("keyboard focus stays on chips, bars and pills", async ({ page, isMobile }) => {
  if (isMobile) await page.locator("#xpand").click();
  await page.locator('#chips [data-t="history"]').click();
  const sub = page.locator("#subs .chip").first();
  const id = await sub.getAttribute("data-s");
  await sub.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(`#subs [data-s="${id}"]`)).toBeFocused();

  await page.locator('#years [data-y="2020"]').focus();
  await page.keyboard.press("Enter");
  await expect(page.locator('#years [data-y="2020"]')).toBeFocused();

  const pills = page.locator("#summary .pill");
  const n = await pills.count();
  await page.locator('#summary .pill[data-x="year"]').focus();
  await page.keyboard.press("Enter");
  await expect(pills).toHaveCount(n - 1);
  await expect(pills.last()).toBeFocused();
});

test("section chips keep their order while filtering", async ({ page, isMobile }) => {
  if (isMobile) await page.locator("#xpand").click();
  await page.locator("#secgroup summary").click();
  const order = () => page.locator("#secs .chip").evaluateAll(b => b.map(x => x.dataset.sec).join());
  const before = await order();
  await page.locator('#years [data-y="2015"]').click();
  expect(await order()).toBe(before);
});

test("phone arrow shows a dot when only a section is selected", async ({ page, isMobile }) => {
  test.skip(!isMobile, "phone only");
  await page.locator("#xpand").click();
  await page.locator("#secgroup summary").click();
  await page.locator('#secs [data-sec="puto-mikel"]').click();
  await page.locator("#done").click();
  await expect(page.locator("#xpand")).toHaveClass(/dot/);
});

test("removing a subtheme picked from search clears its theme too", async ({ page }) => {
  const all = await total(page).textContent();
  await page.locator("#q").fill("colonial");
  const sug = page.locator('#suggest .sug[data-kind="s"]').first();
  const id = await sug.getAttribute("data-id");
  await sug.click();
  await page.locator(`#summary .pill[data-x="${id}"]`).click();
  await expect(page.locator("#summary .pill")).toHaveCount(0);
  await expect(total(page)).toHaveText(all);
});

async function seriousViolations(page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  return violations
    .filter(v => ["serious", "critical"].includes(v.impact))
    .flatMap(v => v.nodes.map(n => `${v.id}: ${n.target.join(" ")}`));
}

for (const colorScheme of ["light", "dark"]) {
  test.describe(`${colorScheme} mode`, () => {
    test.use({ colorScheme, reducedMotion: "reduce" });

    test("no serious accessibility problems", async ({ page, isMobile }) => {
      expect(await seriousViolations(page)).toEqual([]);

      if (isMobile) await page.locator("#xpand").click();
      await page.locator("#secgroup summary").click();
      await page.locator('#secs [data-sec="derroteros"]').click();
      await page.locator('#chips [data-t="world"]').click();
      await page.locator('#subs [data-s^="world."]').first().click();
      await page.locator('#years [data-y="2024"]').click();
      await page.locator("#q").fill("al");
      await expect(page.locator("#suggest .sug").first()).toBeVisible();
      expect(await seriousViolations(page)).toEqual([]);
    });
  });
}
