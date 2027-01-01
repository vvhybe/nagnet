# Helping out

The most useful thing you can send isn't code. It's **a verdict that was wrong**.

This program tells people who is to blame. Each time it blames the wrong one, somebody restarts a router for nothing or
shouts at a provider who did no harm. You were there when it happened, and nobody else was.

The app is rude, but only to lines, routers and providers. [How we talk to each other](CODE_OF_CONDUCT.md) is another
matter.

## When it was wrong

Press `/` and type `why`: that is the console, near the end of the page. It prints every question the verdict was made
from. Then [open an issue](https://github.com/vvhybe/nagnet/issues/new?template=wrong-verdict.yml) with that text, what was
really wrong, and how you found out.

Paste `why`, not `report`. **The report has your public address in it**, and issues are public.

## Things only you can try

The [labs](docs/labs.md) break a lot of networks, but they are all Linux, and all on one desk. These have never been
tried on the real thing, and one honest report is worth more than another hundred tests:

- **Safari**, on a Mac or an iPhone. No machine tests it here. How does it fail when the router is gone?
- **Mobile data** with no signal, or with the month's data used up.
- **A real login page**, in a hotel, a train or an airport.
- **Apple's Private Relay**, switched on, and on a network that forbids it.
- **A line without IPv4**, or behind a shared address.
- **A screen reader, voice control or a switch.** What the page does for them, and where it falls short, is in
  [If the page is in your way](ACCESSIBILITY.md).

## Good first things to fix

- `pnpm knocks` fails. A company changed its status page, or stopped answering other sites. That happens all the time.
- A company is missing that people really depend on. [How to add one](#a-company).
- A game's servers moved. The cities are in [`src/games/servers.ts`](src/games/servers.ts), each with its source.
- A sentence that is hard to understand if English isn't your first language. Most readers are in that position.

## Before you write a lot of code

Open an issue first, unless it's small. These won't get in, however well they are made, and it would be a pity about
your weekend:

- **Accounts, cookies, ads, analytics.** The footer says nothing is collected. That is the whole deal.
- **A number that wasn't measured**, or a zero where it should say "not measured".
- **A verdict that hides its doubts.** If two faults look the same from here, name both.
- **Pixel fonts, green text on black, pretend terminals, emoji for icons.** It is about networks, not about a film from
  1995.
- **Changes to `src/frame/`.** That is the header and footer all vvhybe apps share. They come from a repository that isn't
  public, so tell us in an issue what is wrong with them.

## Getting started

You need the Node version in `.node-version`, and pnpm.

```sh
pnpm install
pnpm dev
```

[How the code hangs together](docs/inside.md) shows you around in ten minutes. If you work with an AI assistant, let it
read [`AGENTS.md`](AGENTS.md) first. What it writes is yours to answer for.

Before you send anything:

```sh
pnpm check && pnpm build && pnpm test
```

If you touched a verdict, run `pnpm trial:home` too. It breaks fifteen networks and takes a minute and a half.

A pull request does one thing, and says how you know that it works.

## What a commit says

In one line, what is true now that wasn't before: *"fix: a company is asked once a minute, whoever wants to know"*. The
word in front is from [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/):

| Kind | When |
| --- | --- |
| `feat` | it can do something it couldn't |
| `fix` | it did something wrong, and doesn't anymore |
| `docs` | only what people read about it changed |
| `test` | tests and labs |
| `perf`, `refactor`, `style` | it does the same, but faster, written better, or only laid out differently |
| `build`, `ci` | how it is built, and what runs on GitHub |
| `revert`, `chore` | an earlier commit is taken back; whatever is left |

`pnpm commit` asks you for all of it, question by question. If you'd rather write it yourself, do: a hook reads every
message and sends it back if something is missing. Another one lints and formats the files you are about to commit. Both
came with `pnpm install`, and pull requests are checked the same way.

**Only people sign.** Somebody who helped you gets a `Co-Authored-By` line. An assistant or a bot doesn't, and the hook
turns it away.

## Recipes

### A new cause

Say you found out that the wifi in trains does something the tree has no name for.

1. Give it a name and one plain sentence in [`causes.ts`](src/detective/causes.ts).
2. Describe it in `FAULTS` in [`verdicts.test.ts`](src/detective/verdicts.test.ts): what happens to each question when
   this is wrong. **Measure that, don't imagine it.** What a fault looks like is nearly always a surprise.
3. Run the test. It now tells you every verdict that fits your fault and doesn't mention it.
4. Teach [`tree.ts`](src/detective/tree.ts). Often another entry in somebody's `or` is enough. Only add a question if its
   answer changes what one should do.
5. If you can break a network that way, add it to [`lab/home.ts`](lab/home.ts).
6. A new question also goes into the drawing in [`docs/verdict.md`](docs/verdict.md). A test will remind you.

### A company

One entry in [`src/status/sources.ts`](src/status/sources.ts). Look whether its status page answers at
`/api/v2/summary.json`: most do, and then it is a single line.

```ts
one("Build", "Docker Hub", "https://hub.docker.com/favicon.ico", statuspage("www.dockerstatus.com")),
```

If it has a format of its own, write a reader in [`read.ts`](src/status/read.ts), with a real answer of theirs as the
test. It has to throw at what it doesn't understand. If other pages may not read the feed, it goes through
[`relay.ts`](src/status/relay.ts).

Then run `pnpm knocks`. Some companies forbid other sites to load even their icon, and would look dead forever.

### A page for a question

One entry in [`src/answers/answers.ts`](src/answers/answers.ts), and two rules. The app must really be able to find the
answer: "packet loss test" is typed by many, and has no page, because only a copy with a relay can count it. And the text
must be of use to somebody who never presses a button. Two pages that differ in a word or two are one page too many.

### An insult

They live in [`tongue.ts`](src/detective/tongue.ts), and they are harder to write than they look.

- He only mocks what was measured. The number is part of the joke.
- He goes for the line, the router, the provider and bad habits. Never for who somebody is.
- He is rude because he is right. A joke that isn't true is just noise.
- "Stop nagging" switches him off, so nothing that matters may be said by him alone.

When something breaks he knocks first: "Nag, nag. Who's there?", and then who it is. There is one of those for each place
the line can break, in `KNOCK`, so a new place needs one too. What he says as an outage drags on is in `NAGS`. He gives
times as "over an hour" and never to the minute, because his line stays where it is while the clock runs on.

### Somebody new to ask

If the page starts to ask anyone it didn't ask before, they get a line in [`src/app.ts`](src/app.ts), with when and why.
The privacy page is written from that list, and it has to stay true.

## Whose it is then

What you send is published under the project's licence, the [AGPL-3.0](LICENSE). It stays yours, and there is nothing to
sign.
