import type { AppInfo } from "./frame/Frame";
import { SITE } from "./site";

/** What the shared frame says about this app. */
export const APP: AppInfo = {
  name: SITE.short,
  line: SITE.tagline,
  built: "2026-12",
  repo: SITE.repo,
  original: false,
  url: SITE.url,
  icon: "/icon.svg",
  licence: "AGPL-3.0",
  // it must stay true: tests/e2e/page.spec.ts looks for cookies, and the README lists everybody who is asked
  privacy: {
    kept: "Your results stay in this browser, and go when you clear its data.",
    asks: {
      who: "A test has to ask somebody, though: Cloudflare, Google and the services it checks see your address, as any site you open does.",
      more: `${SITE.repo}#what-it-asks-and-when`,
    },
  },
};
