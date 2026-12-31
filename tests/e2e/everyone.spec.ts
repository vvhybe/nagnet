import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, headline, test } from "./internet";

/*
 * What ACCESSIBILITY.md says is checked on every change. axe finds the simple mistakes: a button without a name, letters
 * too faint to read. Whether the page makes sense to somebody who can't see it, no program can tell.
 */

/** Everything axe has to say against the page as it is now. */
async function wrong(page: Page) {
  // the rolling digits make axe give up on the letters of the whole page, without a word
  const { violations, passes } = await new AxeBuilder({ page }).exclude("number-flow-react").analyze();
  const read = passes.find((rule) => rule.id === "color-contrast")?.nodes.length ?? 0;
  expect(read, "texts that were found dark or light enough to read").toBeGreaterThan(5);
  return violations.flatMap((rule) => rule.nodes.map((n) => `${rule.help}: ${n.target.join(" ")}`));
}

for (const colorScheme of ["dark", "light"] as const)
  test.describe(`in ${colorScheme}`, () => {
    test.use({ colorScheme, contextOptions: { reducedMotion: "reduce" } });

    test("nothing is in anybody's way, page by page", async ({ page, net }) => {
      void net;
      for (const at of ["/", "/internet-monitor", "/router-security-check"]) {
        await page.goto(at);
        await expect(headline(page)).toContainText("The line is clear", { timeout: 15_000 });
        expect(await wrong(page), at).toEqual([]);
      }
      for (const at of ["/privacy", "/no-such-page"]) {
        await page.goto(at);
        expect(await wrong(page), at).toEqual([]);
      }
    });

    test("nor when the line is dead", async ({ home, net, context }) => {
      net.gone = true;
      await context.setOffline(true);
      await expect(home.getByRole("heading", { name: "What to do, in this order" })).toBeVisible({ timeout: 15_000 });
      expect(await wrong(home)).toEqual([]);
    });

    test("nor after a test, with everything opened", async ({ home }) => {
      test.setTimeout(60_000);
      await home.getByRole("button", { name: "save data" }).click();
      await home.getByRole("button", { name: "investigate" }).click();
      await expect(home.getByRole("button", { name: "investigate again" })).toBeVisible({ timeout: 50_000 });
      await home.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true)));
      expect(await wrong(home)).toEqual([]);
    });
  });

test("a keyboard gets through the whole page, and always shows where it is", async ({ home }) => {
  const unseen: string[] = [];
  let stops = 0;
  for (; stops < 200; stops++) {
    await home.keyboard.press("Tab");
    const at = await home.evaluate(() => {
      const e = document.activeElement;
      if (!e || e === document.body) return null;
      // a field has no ring: its own edge lights up, or that of the row it is in
      const probe = document.body.appendChild(document.createElement("i"));
      probe.style.color = "var(--signal)";
      const signal = getComputedStyle(probe).color;
      probe.remove();
      const edges = [e, e.closest("label")].map((x) => x && getComputedStyle(x).borderTopColor);
      const lit = getComputedStyle(e).outlineStyle !== "none" || edges.includes(signal);
      const { top, bottom } = e.getBoundingClientRect();
      return { name: e.textContent || e.id, seen: lit && bottom > 0 && top < innerHeight };
    });
    if (!at) break;
    if (!at.seen) unseen.push(at.name);
  }
  expect(unseen).toEqual([]);
  // past the last link and out of the page: nothing on the way held on to it
  expect(stops).toBeGreaterThan(50);
  expect(stops).toBeLessThan(200);
});

test("what a key opened, Escape closes, and the key is back where it was", async ({ home }) => {
  const jitter = home.getByRole("button", { name: "About Jitter" });
  await jitter.focus();
  await home.keyboard.press("Enter");
  await expect(home.getByRole("dialog")).toContainText("How much the delay changes");
  await home.keyboard.press("Escape");
  await expect(home.getByRole("dialog")).toHaveCount(0);
  await expect(jitter).toBeFocused();
});

test("at 400%, or on the narrowest phone, nothing runs over the edge", async ({ page, net }) => {
  void net;
  // 1280 by 1024 at 400%
  await page.setViewportSize({ width: 320, height: 256 });
  for (const at of ["/", "/privacy", "/wifi-connected-no-internet"]) {
    await page.goto(at);
    if (at !== "/privacy") await expect(headline(page)).toContainText("The line is clear", { timeout: 15_000 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth), at).toBeLessThanOrEqual(320);
  }
});
