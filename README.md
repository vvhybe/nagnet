# Speed test

A detective for your network. It tests your speed, follows your connection stop by stop, and tells you what is wrong
with it. When the internet is gone it keeps working, and says why.

It is also rude. He has read your numbers. There is a "be nice" button.

## What it does

- **Speed.** Download, upload and latency, and the latency while the line is full, which is what ruins calls.
- **Offline.** It works out where the line breaks: this device, the wifi or cable, the router, the provider, the name
  lookup, or only some sites; or that nothing broke, and a login page, a blocker or a wrong clock is in the way. Then
  it says what to do, in order. After one visit it opens without internet.
- **What a line is good for.** Streaming, gaming and calls, each held back by its weakest point, which is named. Calls
  are judged by UDP, the kind of NAT and how a voice would sound (the E-model of ITU-T G.107); games by the ping to the
  cities where they are hosted, jitter, UDP and freezes.
- **Internet monitor.** One question a second for as long as the page is open, also in a tab nobody is looking at. It
  judges every minute, and logs each outage with its start, its length and where the line broke, so that after a lost
  match, or for a call to your provider, you know whether it was the line.
- **Is it you, or is it them?** Some forty companies by what they are for: internet providers, data centres, AI, work,
  play. Each is one row, however many apps and status pages it has: whether it answers from where you are, beside what
  it says of itself. What fails on the spot was blocked in your own browser or network, and accuses nobody.
- **Down for everyone, or just you?** Type any site. It is asked from this browser, from your provider's network and your
  country if somebody there helps, and from three continents (Globalping). If only you can't reach it, it says whether
  that is your device, a blocker or your provider.
- **Can your line be fooled?** Whether your provider follows hijacked routes (the test of
  [isbgpsafeyet.com](https://isbgpsafeyet.com)) and has signed its own addresses, whether your name server believes
  forged names (DNSSEC), who it belongs to (the DNS leak test), and whether the names of the sites you open can be read
  on the way (ECH).
- **Your provider and your country**, measured from outside by Georgia Tech's IODA, since providers publish nothing a
  page could read.
- **An alarm.** Trouble goes to a bar at the very top, as info, warning, alert or critical, until you have seen it.
  GitHub and Cloudflare have a panel of their own.
- **How exposed you are.** Known holes in your browser and your router model, the ones attackers use at the moment, and
  what Cloudflare Radar saw happen to the internet. If you say so, also what is open at your address when seen from
  outside, and whether it is on a blocklist.
- **Private Relay.** Whether you are behind Apple's, and whether this network lets it through.
- **A console.** Type `help`. `dig`, `ping`, `trace`, `down`, `bgp`, `status github`, `alerts`, `report` and others.

- **A light that is your line.** The light behind the page is drawn from what was measured, and from nothing else. Blue:
  the line works. Amber: only in places. Red and short: cut. Grey: not known yet. In a test its dust is your data: it
  falls with the download and rises with the upload, faster on a faster line. Each answer of the watch runs down it once
  a second. It says nothing that isn't in words too, keeps still for who asked for less motion, and does less, or is
  only painted, on a computer that has better things to do.

## How it decides

What is wrong is decided by a tree of questions, in `src/detective/tree.ts`: does anything outside answer, does the
router, how did the others fail, was the provider going dark when it could last be asked. The page shows the way it
went, how sure it is, and everything else that would look the same from here, the likeliest first. `why` prints it.

It is held to that in three ways:

- `src/detective/verdicts.test.ts` makes every known fault, sees it through every kind of browser, and demands that the
  true cause is named. Then it goes through all combinations of what a page could see, over 800,000, and demands that
  no verdict contradicts what was seen.
- `pnpm trial:home` breaks real networks and reads what the page says.
- `tests/e2e/verdicts.spec.ts` does the same in a browser, for what can't be broken in a network.

To add a cause, add it to `causes.ts` and to the faults of that test, and see which verdicts have to learn of it.

## What it can't know

A page is not a program on your computer, and this one says so instead of guessing. What wasn't measured is shown as
"not measured", never as zero, and every finding says how sure it is and why.

- **Some faults look the same from a page.** A dead line and a frozen router do, where the browser lets no page knock on
  the router. The verdict then says both, and which is likelier.
- **Packet loss** needs a relay to bounce packets off. It is in [`desk/`](desk/README.md) and has to be set up first.
- **Who refused a hijacked route** can't be told apart: your provider, or the bigger one it buys from. Silence only counts
  as a refusal while the honest address beside it answers.
- **A traceroute from your device** is beyond a page. `trace` starts at the nearest helper of Globalping, and says where
  that is.
- **Your router's make** can't be seen from a page: you type it in.
- **Game servers** don't answer pages. The ping is to Amazon's data centre in or near the same city.
- **YouTube, Netflix, Spotify, Steam, TikTok, X and Telegram** publish no status that a page can read. For them you
  only get whether they answer.
- **Azure and Fastly** don't rate their incidents, so theirs count as an alert and a warning. Meta's status covers its
  business products only.
- **Private Relay** is recognised by the addresses its exits have published. It has not been tried on a real iPhone.

## What it asks, and when

Nothing is collected: there are no accounts, cookies, ads or analytics, and past results and your router's address stay
in your browser. But a network test has to talk to the network, and everyone it asks sees your address, as any site you
open does. All of them, with when and why, are on [the privacy page](https://speed.vvhybe.app/privacy). It is written
from the list in `src/app.ts`: whoever is asked for something new gets a line there.

Where the browser tells that you are on mobile data or saving it, the statuses, services and holes wait until you ask.

## Run it

You need the Node version in `.node-version`, and pnpm.

```sh
pnpm install
pnpm dev        # while working on it
pnpm build      # a static site in dist/, with the page's keeper for offline use
pnpm preview    # serves dist/ on port 4180, status function included
```

Working offline only shows with `build` and `preview`: `dev` has no keeper.

## Check it

```sh
pnpm check         # lint, types, format
pnpm test          # unit tests, then a browser against an imitated internet
pnpm knocks        # asks the real services and status pages: has any of them changed?
pnpm trial         # lines spoiled on purpose (needs Docker)
pnpm trial:home    # fifteen homes in trouble: a pulled cable, a login page, a choking line (Linux only, no root)
pnpm trial:phone   # the same line for a real phone in your network, spoiled by key press (needs Docker)
```

Run `pnpm knocks` now and then. Status pages change their format without telling anyone, and GitHub's record of the last
90 days comes from an address it doesn't document.

## Publish it

It is made for Cloudflare Pages: build with `pnpm build`, publish `dist`. `functions/status/` comes with it and fetches
what pages may not read themselves: a few statuses (Apple, PlayStation, Microsoft 365, Azure, Fastly, AWS and others)
and Cloudflare Radar's news. On another host these are missing, and everything else works.

For packet loss, set up [`desk/`](desk/README.md) and build with `NEXT_PUBLIC_FILES` set to its address.

## Being found

People don't search for a name they have never heard. They type "why is my internet so slow", so each of those questions
has a page in `src/answers/answers.ts`: its own address, title and text, and the panel that answers it moved to the top.
Everything is in the HTML before any script runs. The sitemap, the links between pages and the tests follow the list.

To add a page, add an entry. Two rules: the app must really be able to find the answer, and the text must be of use to
someone who never presses a button. Pages that only differ in a word or two are what search engines punish. What people
type is what a search box suggests; "packet loss test" is among it, and has no page, because this one can't count it.
In a text, `[words](/slug)` leads to another page: link where a reader would want to go next.

Once a new page is live, `pnpm announce` tells Bing and the others of indexnow.org. Google reads the sitemap, which has
to be handed in once at Search Console.

`pnpm card` draws the picture that shared links show, from `src/site.ts`. The address in there goes into every
canonical link and the sitemap, so it must be the one people visit.

## Find your way

| Where | What |
| --- | --- |
| `src/site.ts` | the name, address and description: rename it here, then run `pnpm card` |
| `src/answers/` | the text of the front page, and the questions that have a page of their own |
| `src/session.ts` | the open case: what is known, what is being done, what was said |
| `src/clues/` | small questions: router, names, address, UDP, Private Relay |
| `src/speed/`, `src/witness/`, `src/court/` | the speed test, and what watches the line meanwhile |
| `src/detective/` | from clues to verdicts (`tree.ts`), findings, scores and insults (`tongue.ts`) |
| `src/status/` | the companies, how each is read, and the alerts |
| `src/road/` | hijacked routes, forged names, and the same question asked from elsewhere |
| `src/security/`, `src/games/`, `src/watch/` | known holes, blocklists and Radar's news; game cities; long sessions |
| `src/ui/` | the page; `glow.ts` says what the light shows |
| `src/rays/` | how the light is drawn. It has a licence of its own |
| `src/frame/` | the header and footer all vvhybe apps share. They are changed in the apps' template, and `pnpm frame` fetches them |

## Licence

[AGPL-3.0](LICENSE). Use it, learn from it, change it. If you run a changed copy for others, show them its source too.
The name, the icon and the vvhybe mark are not part of that, and neither is `src/rays/`: see [NOTICE](NOTICE), which
also names what others made.
