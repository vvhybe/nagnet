import { expect, test } from "@playwright/test";
import { SERVICES } from "../../src/status/sources";

/*
 * `pnpm knocks`, on the real internet, so not part of `pnpm test`. A company can forbid other sites to see that its
 * server answers (cross-origin-resource-policy), and then a healthy service would be called silent. This finds out.
 */
test("every service can be heard from a page", async ({ page }) => {
  await page.goto("/");
  const deaf = await page.evaluate(
    (all) =>
      Promise.all(
        all.map(([name, url]) =>
          fetch(url, {
            mode: "no-cors",
            cache: "no-store",
            credentials: "omit",
            signal: AbortSignal.timeout(8000),
          }).then(
            () => null,
            () => name,
          ),
        ),
      ).then((names) => names.filter(Boolean)),
    SERVICES.map((s) => [s.name, s.knock]),
  );
  expect(deaf).toEqual([]);
});
