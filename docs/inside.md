# How the code hangs together

For whoever wants to change something and wonders where. It is one page, some fourteen thousand lines of TypeScript
without the tests, and no server worth the name.

- [The one idea](#the-one-idea)
- [Where things are](#where-things-are)
- [What happens when you open it](#what-happens-when-you-open-it)
- [Working without internet](#working-without-internet)
- [Who is in trouble](#who-is-in-trouble)
- [Pages for questions](#pages-for-questions)
- [The light](#the-light)
- [How it is written](#how-it-is-written)

## The one idea

Asking and concluding never happen in the same place.

```mermaid
flowchart LR
  subgraph ask ["They ask"]
    clues["clues/"]
    speed["speed/ and witness/"]
    status["status/"]
    road["road/"]
    security["security/"]
  end
  subgraph think ["They think"]
    detective["detective/"]
    court["court/"]
    watch["watch/"]
  end
  ask --> session["session.ts<br>the open case"]
  session <--> think
  session --> ui["ui/<br>draws it"]
  ui -- "a button" --> session
  terminal["terminal/"] -- "an order" --> session
```

Everything that is known goes into one plain object, the `Case` ([`case.ts`](../src/detective/case.ts)). What wasn't
found out is `null` in it. Everything the page concludes is a function from that object to words: where the line breaks,
what else is odd, what it is good for, what to be rude about. Those functions never fetch anything, so they can be tested
with 800,000 cases in four seconds, and so can yours.

[`session.ts`](../src/session.ts) is the only place that knows what is going on. It holds the state, runs the
investigation and the watch, and tells whoever listens. There is no state library: it is one object, one `set`, and
React's `useSyncExternalStore`. The console types its orders into the same functions that the buttons call, which is why
the two always tell the same story.

## Where things are

| Where | What |
| --- | --- |
| [`src/session.ts`](../src/session.ts) | the open case: what is known, what is being done, what was said |
| [`src/clues/`](../src/clues) | the small questions: router, names, address, UDP, Private Relay. `ask.ts` is the one way to ask |
| [`src/speed/`](../src/speed) | the speed test, in a worker |
| [`src/witness/`](../src/witness) | who watches the line meanwhile: a small question asked again and again, real packets, the page's own stalls |
| [`src/court/`](../src/court) | what the witnesses' evidence amounts to: freezes, losses, jitter |
| [`src/detective/`](../src/detective) | from a case to words: [the tree](verdict.md), findings, scores, the report. `tongue.ts` holds the insults, and how he nags |
| [`src/watch/`](../src/watch) | minutes, outages, and the history kept in the browser |
| [`src/status/`](../src/status) | the companies, how each is read, and the alarm at the top |
| [`src/road/`](../src/road) | hijacked routes, forged names, and the same question asked from elsewhere |
| [`src/security/`](../src/security) | known holes, blocklists, what attackers use now |
| [`src/games/`](../src/games), [`src/world/`](../src/world) | where games are hosted, and the map |
| [`src/terminal/`](../src/terminal) | the console's commands |
| [`src/ui/`](../src/ui) | the page. `App.tsx` lays out the panels, `Verdict.tsx` is the big one on top |
| [`src/rays/`](../src/rays) | how the light is drawn. [A licence of its own](../NOTICE) |
| [`src/answers/`](../src/answers) | the text of the front page, and the questions that have a page of their own |
| [`src/app.ts`](../src/app.ts), [`src/site.ts`](../src/site.ts) | whom the page asks and why, and what the app is called |
| [`src/mark.ts`](../src/mark.ts) | the magnet. Its tips flash with every answer and turn red when the line dies |
| [`src/frame/`](../src/frame) | the header and footer. Shared by all vvhybe apps, and not changed here |
| [`functions/status/`](../functions/status) | the one server function: status feeds that pages may not read |
| [`desk/`](../desk) | a small scheduled job for counting lost packets. Optional |
| [`lab/`](../lab), [`tests/`](../tests) | [broken networks](labs.md), and the tests that need a browser |

## What happens when you open it

1. **It looks.** The [round of questions](verdict.md#what-it-asks) leaves first and alone. Some thirty status pages asked
   in the same instant would crowd it out on a busy line, and a line that only answers late looks dead.
2. **0.4 s later, the companies.** What is wrong out there can't wait for the rest.
3. **If the line works:** who the internet thinks you are, whether your provider can be fooled about routes, the known
   holes in this browser. On mobile data or with "save data" on, all of that waits until you ask.
4. **The watch** starts, and asks one question a second until you leave.
5. **The page is kept** in the browser, for the day there is no internet.

"Investigate" looks again, then asks about UDP and Private Relay, runs the speed test with the witnesses beside it, and
at last times the way to 23 cities and knocks on every service. If the line dies in the middle, it says so and blames
nobody else for it.

## Working without internet

After a build, [`scripts/offline.mjs`](../scripts/offline.mjs) lists every file the page is made of in its service worker
([`sw.js`](../scripts/sw.js)), under a version made from their contents. The browser keeps them all on the first visit.

One file is left out on purpose: `beat.txt`, which the watch asks for every second. An answer from a cache would be a
false witness. The question pages are left out too, and without internet the front page opens in their place, since it
investigates just as well.

The app used to live at speed.vvhybe.app, and browsers still keep a copy from there. For them the same worker does the
opposite: once the new address answers, it throws the old copy away and takes the visitor along. That only works as long
as the old address still hands out `/sw.js` itself, so the redirect there has to leave that one file alone.

`pnpm dev` has no service worker. To see it work offline, use `pnpm build && pnpm preview`, open the page once, and stop
the server.

## Who is in trouble

[`sources.ts`](../src/status/sources.ts) lists more than forty companies. Each has *apps*, which are knocked on from your browser to
see whether they answer **you**, and *boards*, which are what the company says of itself. The two are shown side by side,
because the interesting cases are the ones where they disagree.

[`read.ts`](../src/status/read.ts) brings more than a dozen formats into one shape. Its one rule: **what it can't understand, it
throws at**. A status feed that changed its format must show up as "couldn't be read", and never as a company that is
fine.

Some feeds are public but closed to other pages. For those there is [`relay.ts`](../src/status/relay.ts), run by
`functions/status/`. It fetches from a fixed list and never from an address somebody gives it. However many visitors
ask, a company is asked once a minute. If it turns us away, its last word counts for ten minutes.

Not every company rates its incidents. Azure and Fastly don't, so theirs count as an alert and a warning. Meta only speaks
about its products for businesses. YouTube, Netflix, Spotify, Steam, TikTok, X and Telegram say nothing that a page could
read, and for them the knock is all there is.

A knock that fails in under 15 ms never left your computer, so an ad blocker makes nobody look down.

## Pages for questions

People don't search for a name they have never heard. They type "why is my internet so slow". Each question in
[`answers.ts`](../src/answers/answers.ts) gets its own address, title and text, with the panel that answers it moved to
the top. The sitemap, the links between pages and the tests follow that list. All of it is in the HTML before any script
runs.

Once a new page is live, `pnpm announce` tells the search engines of [indexnow.org](https://www.indexnow.org).
`pnpm card` draws the icons and the pictures that shared links show, for the site and for the repository.

## The light

The light behind the page is drawn from what was measured, and from nothing else ([`glow.ts`](../src/ui/glow.ts)). Blue:
the line works. Amber: only in places. Red and short: cut. Grey: not known yet. During a test its dust is your data: it
falls with the download, rises with the upload, and is faster on a faster line. Each answer of the watch runs down it
once a second.

It says nothing that isn't in words too. It stands still for whoever asked for less motion, and it does less, or is only
painted, on a computer that has better things to do.

## How it is written

You will notice that the code talks. That is on purpose.

- **Comments say why**, never what: which browser lies, what was measured, which odd line saves which odd case. If you
  had to find something out, write it down where the next person will trip over it.
- **Plain words for names.** `silentSince`, `knownUntil`, `metOnce`. If a name needs a comment, it needs another name.
- **Numbers have names and reasons.** `AT_ONCE_MS = 15`, and above it, why 15.
- **Tests are sentences.** *"one lost question doesn't leave a working line accused"*. You should be able to read the
  list and know what the app promises.
- **Prettier decides the rest.** `pnpm format`.
