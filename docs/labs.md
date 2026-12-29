# Breaking things on purpose

A program that says "your provider is down" has to be right, and you can't wait for a provider to go down to find out
whether it is. So this project breaks networks itself, and checks what the page says about it.

There are five ways, from the cheapest to the most real.

| Way | What is broken | How long | Needs |
| --- | --- | --- | --- |
| [`pnpm test`](#every-fault-through-every-pair-of-eyes) | clues on paper, then an imitated internet in a browser | under a minute | `pnpm build` first |
| [`pnpm trial:home`](#fifteen-homes-in-trouble) | fifteen small homes, with real cables, routers and lines | a minute and a half | Linux, no root |
| [`pnpm trial`](#a-line-that-lies-to-order) | a line with an exact amount of loss, delay or silence | a minute and a half | Docker |
| [`pnpm trial:phone`](#your-own-phone-on-a-bad-line) | the same line, for the phone in your hand | as long as you like | Docker, a phone |
| [`pnpm knocks`](#the-real-world) | nothing. It asks the real services whether they have changed | seconds | the internet |

## Every fault, through every pair of eyes

[`verdicts.test.ts`](../src/detective/verdicts.test.ts) knows 37 faults, from "the router is frozen" to "the month's data
is used up" to "a school that refuses strange name servers", and what each one does to every question the page asks.

But a fault never reaches you directly. It is seen through a browser, and browsers differ: one lets the page knock on
the router and another doesn't, one says whether the device has an address and another keeps quiet, one is on its first
visit and another remembers your router from last week. There are 96 such pairs of eyes.

So every fault is looked at through all of them, and the rule is strict: **the true cause must be named every time**, as
the likeliest or among the others. And the eyes that see most must give each fault its own name. (Two combinations are
skipped, one that can't happen and one that nobody could know. The test says which, and why.)

Then it stops assuming that it knows all the faults. A second test goes through **every combination of clues a page
could possibly see**, more than 800,000 of them, sensible or not, and demands that no verdict contradicts what was seen.
It may not say that all is dead when something answered. It may not suspect a router that replied. It may not be
"certain" of a place it can't tell from another, draw the broken stop as working, name a cause twice, or leave a hole in
a sentence. All of it takes four seconds, so there is no excuse for not running it.

[`tests/e2e/`](../tests/e2e) then does it in a real browser against
[an internet of its own](../tests/e2e/internet.ts), so that no test depends on the real one or talks to it: a provider
that goes dark, an ad blocker, a tab in the background, a computer from 2020, a phone 320 pixels wide.

## Fifteen homes in trouble

```sh
pnpm build
pnpm trial:home            # all of them, five at a time
pnpm trial:home gate cable # or by name
```

This is the one to look at first. [`lab/home.ts`](../lab/home.ts) uses Linux network namespaces to build a home: a
device with a browser in it, a cable, a router with a name server, and [a small internet](../lab/internet.ts) at the
other end that has the addresses of the real one. The app runs exactly as it is built for the real site, and talks to
nobody outside.

The page is opened while all is well. Then something is broken for real, and three things are checked: that the page
finds it by itself, that a *new* page opened without internet finds it too, and that it notices when it is mended.

<p>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="pictures/four-faults-night.webp">
    <img src="pictures/four-faults-day.webp" width="100%" alt="Four phones, each showing the verdict for a different broken home: no cable, no address from the router, a dead name server and a login page">
  </picture>
</p>

Pictures and times are from runs on 29 December 2026:

| Trial | What is done to the home | What the page said | After |
| --- | --- | --- | --- |
| `cable` | the cable is pulled | This device isn't connected to any network | 2.8 s |
| `no-address-at-all` | the device loses every address | This device isn't connected to any network | 1.8 s |
| `address` | the router hands out no address | Connected, but the router gave this device no address | 6.4 s |
| `router` | the router goes silent | Your router stopped answering | 11.4 s |
| `provider` | everything behind the router vanishes | Your router answers. The internet behind it doesn't | 11.4 s |
| `provider-told` | the same, and the router knows it | Your router answers. The internet behind it doesn't | 11.4 s |
| `names` | the name server falls silent | The internet works. Looking up names doesn't | 10.6 s, when asked |
| `gate` | a login page answers for everybody, as in a hotel | Something turns every question away | 6.4 s |
| `door` | every question is refused | Something turns every question away | 5.9 s |
| `few` | only this site is let through | Only a few places answer | 10.5 s, when asked |
| `elsewhere` | the laptop is carried to a network whose line is dead | The break is at your router or beyond it | 5.4 s |
| `speed` | nothing: 50 Mbps down, 20 up | 48 and 19, and calm | |
| `slow` | nothing: 2 Mbps down, 0.5 up | 2 and 0.4, and *not* frozen | |
| `choke` | the router queues 400 ms of traffic | The line chokes | |
| `freeze` | the line is cut for 2 s in the middle of the test | The line froze during the test, once | |

Eleven seconds sound slow. Three questions have to go unanswered before anything is suspected, and then every question
has to be given its five seconds, because a slow answer is still an answer. A pulled cable is quicker, since there the
computer itself knows.

`elsewhere` is there because of a mistake. The page used to remember your router at home, and blamed it for a dead line
in the café.

It needs `ip`, `tc`, `openssl` and a system that lets ordinary users make namespaces. Some restrict that. If `unshare`
says *Operation not permitted* on Ubuntu, look for `kernel.apparmor_restrict_unprivileged_userns`. Nothing is left
behind but the pictures of each home, in `test-results/home/`.

## A line that lies to order

```sh
pnpm trial
```

Is 3% loss read as 3%? For that you need a line that loses exactly 3%. [`lab/lab.ts`](../lab/lab.ts) starts a container
that holds everything the page talks to, and Linux spoils its outgoing side with `tc netem`. A packet crosses that side
once, so the loss that is set is the loss that a perfect witness would read.

Chromium and Firefox both have to read it right. In the run of 29 December 2026:

| The line | Chromium | Firefox |
| --- | --- | --- |
| loses 3%, ten runs | 3.09% | 2.89% |
| adds 100 ms | 101.0 ms | 101.0 ms |
| is cut for 2 s | one silence, 2.10 s | one silence, 2.11 s |
| is perfect | 0% | 0% |

And two that matter more than they look: a page kept busy on purpose is never taken for a silent line, and an answer
that isn't ours, as from a hotel's login page, counts as no answer.

## Your own phone on a bad line

```sh
pnpm trial:phone
```

It prints an address for the phone's browser, and then takes orders from the keyboard: `l` loses 8% of the packets, `x`
cuts the line twice, `c` makes it clean again. The phone and the computer have to be in the same wifi, and everybody in
that wifi can reach it while it runs. Stop it with `q`.

## The real world

```sh
pnpm knocks
```

Everything above is imitated, and the real world changes without telling anyone. This asks the real services one
question each, from a real browser: does every company on the list still answer a page, and do the ones who know about
routes, names and places still answer in the shape that is read here? It isn't part of `pnpm test`, because a test that
fails when somebody else has a bad day teaches you to ignore it.

One of them was never promised to anybody: GitHub's record of the last 90 days comes from an address that GitHub doesn't
document, and may be gone one morning.

If it fails, that is a good first thing to fix. See [CONTRIBUTING](../CONTRIBUTING.md).
