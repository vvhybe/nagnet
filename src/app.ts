import type { AppInfo } from "./frame/Frame";
import { SITE } from "./site";

/** What the shared frame says about this app. */
export const APP: AppInfo = {
  name: SITE.name.toLowerCase(),
  line: SITE.tagline,
  built: "2026-12",
  repo: SITE.repo,
  original: false,
  url: SITE.url,
  icon: "/icon.svg",
};
