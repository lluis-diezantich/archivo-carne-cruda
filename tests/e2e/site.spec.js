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

      await page.locator('#chips [data-t="world"]').click();
      if (isMobile) await page.locator("#xpand").click();
      await page.locator('#subs [data-s^="world."]').first().click();
      await page.locator('#years [data-y="2020"]').click();
      expect(await seriousViolations(page)).toEqual([]);
    });
  });
}
