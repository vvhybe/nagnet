# Speed test

A detective for your network. It tests your speed, follows your connection stop by stop, and tells you what is wrong
with it. When the internet is gone it keeps working, and says why.

It is also rude. He has read your numbers. There is a "be nice" button.

## What it does

- **Speed.** Download, upload and latency, and the latency while the line is full, which is what ruins calls.
- **Offline.** It works out where the line breaks: this device, the wifi or cable, the router, the provider, the name
  lookup, or only some sites. Then it says what to do, in order. After one visit it opens without internet.
- **What a line is good for.** Streaming, gaming and calls, each held back by its weakest point, which is named. Calls
  are judged by UDP, the kind of NAT and how a voice would sound (the E-model of ITU-T G.107); games by the ping to the
  cities where they are hosted, jitter, UDP and freezes.
- **Long sessions.** One question a second for as long as the page is open, minute by minute, so that after a lost
  match you know whether it was the line.
- **What the internet runs on.** Cloudflare, AWS, Google Cloud, Azure, Akamai, Fastly and six more, from their own
  status pages. Trouble goes to a bar at the very top, as info, warning, alert or critical, until you have seen it.
- **Is it you, or is it them?** 29 daily services: whether each answers from where you are, beside what the company
  says of itself. GitHub and Cloudflare have a panel of their own.
- **How exposed you are.** Known holes in your browser and your router model, the ones attackers use at the moment,
  and what is open at your address when seen from outside.
- **Private Relay.** Whether you are behind Apple's, and whether this network lets it through.
- **A console.** Type `help`. `dig`, `ping`, `status github`, `alerts`, `report` and others.

## What it can't know

A page is not a program on your computer, and this one says so instead of guessing. What wasn't measured is shown as
"not measured", never as zero, and every finding says how sure it is and why.

- **Packet loss** needs a relay to bounce packets off. It is in [`desk/`](desk/README.md) and has to be set up first.
- **Your router's make** can't be seen from a page: you type it in.
- **Game servers** don't answer pages. The ping is to Amazon's data centre in or near the same city.
- **YouTube, Netflix, Spotify, Steam, TikTok, X and Telegram** publish no status that a page can read. For them you
  only get whether they answer.
- **Azure and Fastly** don't rate their incidents, so theirs count as an alert and a warning. Meta's status covers its
  business products only.
- **Private Relay** is recognised by the addresses its exits have published. It has not been tried on a real iPhone.

## What it asks, and when

Nothing is collected: there are no accounts, cookies, ads or analytics, and past results stay in your browser. The
footer says so. But a network test has to talk to the network, and everyone it asks sees your address, as any site you
open does.

| When | Who is asked | Why |
| --- | --- | --- |
| On opening | Cloudflare and Google, by number and by name | is the line up, and what is your address |
| On opening | the usual addresses of home routers | does the router answer |
| On opening | made-up names under netlify.app and github.io | does the name lookup work, and how fast is it |
| On opening, then every 5 minutes | the status pages, and each service's icon | who is in trouble |
| On opening | Google's or Mozilla's version list, NVD, CISA's list on GitHub | is this browser safe; what is being attacked |
| Every second | this site, or Cloudflare when you run it on your own computer | the watch |
| When you investigate | `speed.cloudflare.com` | the speed test, up to 450 MB, or 37 MB with "save data" |
| When you investigate | STUN servers of Cloudflare and Google, Amazon's data centres | UDP and NAT, distances |
| When you look up a router | NVD, with the model you typed | its known holes |
| Only when you press the button | Shodan's InternetDB, with your address | what is open to everyone |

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
pnpm trial:home    # ten broken homes: a pulled cable, a dead router, a choking line (Linux only, no root)
pnpm trial:phone   # the same line for a real phone in your network, spoiled by key press (needs Docker)
```

Run `pnpm knocks` now and then. Status pages change their format without telling anyone, and GitHub's record of the last
90 days comes from an address it doesn't document.

## Publish it

It is made for Cloudflare Pages: build with `pnpm build`, publish `dist`. `functions/status/` comes with it and fetches
the few statuses that pages may not read themselves (Apple, PlayStation, Microsoft 365, Azure, Fastly, AWS). On another
host these show no official status, and everything else works.

For packet loss, set up [`desk/`](desk/README.md) and build with `NEXT_PUBLIC_FILES` set to its address.

## Being found

People don't search for a name they have never heard. They type "why is my internet so slow", so each of those questions
has a page in `src/answers/answers.ts`: its own address, title and text, and the panel that answers it moved to the top.
Everything is in the HTML before any script runs. The sitemap, the links between pages and the tests follow the list.

To add a page, add an entry. Two rules: the app must really be able to find the answer, and the text must be of use to
someone who never presses a button. Pages that only differ in a word or two are what search engines punish.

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
| `src/detective/` | from clues to findings, scores and insults (`tongue.ts`) |
| `src/status/` | the companies, how each is read, and the alerts |
| `src/security/`, `src/games/`, `src/watch/` | known holes, game cities, long sessions |
| `src/ui/` | the page |
| `src/frame/` | the header and footer all vvhybe apps share. They are changed in the apps' template, and `pnpm frame` fetches them |

## Licence

[AGPL-3.0](LICENSE). Use it, learn from it, change it. If you run a changed copy for others, show them its source too.
The name, the icon and the vvhybe mark are not part of that: see [NOTICE](NOTICE), which also names what others made.
