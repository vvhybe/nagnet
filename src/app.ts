import type { AppInfo } from "./frame/Frame";

/** What the frame says about this app. `pnpm new` fills in the name and the addresses; the rest is yours. */
export const APP: AppInfo = {
  name: "app template",
  line: "What every new vvhybe app starts from.",
  built: "2026-12",
  repo: "https://github.com/vvhybe/app-template",
  original: false,
  url: "https://app-template.vvhybe.app",
  icon: "/icon.svg",
  licence: "AGPL-3.0",
  // The footer then says that nothing is collected. If that isn't true of this app, write null here.
  // An app that asks other servers for something names them: asks: { who: "...", more: "address of the full list" }
  privacy: { kept: "What you do here stays in this browser." },
};

/** What a search engine lists the front page as. Write what people type, not what the app is called. */
export const SEARCH = {
  /** Up to about 50 letters: " | vvhybe" follows. */
  title: "Start a vvhybe app from here",
  /** One or two sentences, 110 to 160 letters. */
  description:
    "The template behind the apps on vvhybe.app: the shared header and footer, search and sharing set up, tests, and a licence. Copy it and build.",
};
