<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Rules for whoever works on this, people and assistants

- **`src/frame/` is not this app's.** It is the same in every vvhybe app. Change it in `vvhybe/app-template` and fetch it
  with `pnpm frame`.
- **The frame dresses the app, it doesn't transform it.** Header, footer, night and paper are vvhybe's. What is in between
  has a look and a mood of its own, fitting what the app does.
- **Refined, never sloppy.** No pixel or 8-bit look, no pretend terminal, no emoji as icons. It works on a phone of
  320 px, with a keyboard, and in both light and dark.
- **The footer's promise must be true.** Before adding anything that asks another server, or stores something, read
  "What it asks, and when" in the README, and correct the list in `src/app.ts`: the privacy page is written from it.
- **Every page** has one `h1`, a title and description of its own (`metaOf`), and a line in `src/app/sitemap.ts`. The
  text is there without scripts. A question that people type gets its page in `src/answers/answers.ts`.
- **No private details** in code, pictures or commit messages: the repositories are public.
- **Not measured is never shown as zero,** and the jokes never touch the facts.
- **The docs are part of the change.** `docs/verdict.md` draws the tree and `docs/numbers.md` lists the limits of the
  scores. `src/docs.test.ts` checks links, commands and the tree's questions, and no more than that.
- **`ACCESSIBILITY.md` must be true.** It says what the page does for people who can't see it, press it or bear it moving,
  and where it falls short. `tests/e2e/everyone.spec.ts` checks a part of that.
- **Before a commit:** `pnpm check && pnpm build && pnpm test`.
- **Commit messages** are conventional ("fix: what is true now"), and only people sign them: no `Co-Authored-By` line for
  an assistant, and none in a pull request. `commitlint.config.js` turns them away.
