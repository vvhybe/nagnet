## Rules for whoever works on this, people and assistants

- **`src/frame/` is not this app's.** It is the same in every vvhybe app. Change it in `vvhybe/app-template` and fetch it
  with `pnpm frame`.
- **The frame dresses the app, it doesn't transform it.** Header, footer, night and paper are vvhybe's. What is in between
  has a look and a mood of its own, fitting what the app does.
- **Refined, never sloppy.** No pixel or 8-bit look, no pretend terminal, no emoji as icons. It works on a phone of
  320 px, with a keyboard, and in both light and dark.
- **The footer's promise must be true.** Before adding anything that asks another server, or stores something, read
  "The footer's promise" in the README and correct `src/app.ts`.
- **Every page** has one `h1`, a title and description of its own (`metaOf`), and a line in `src/app/sitemap.ts`. The
  text is there without scripts.
- **No private details** in code, pictures or commit messages: the repositories are public.
- **Before a commit:** `pnpm check && pnpm build && pnpm test`.
