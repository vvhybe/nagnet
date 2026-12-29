# How it finds where the line breaks

A web page is the worst place to diagnose a network from. It can't ping, it can't read the wifi signal, it can't see
the router's lights, and when a request fails, the browser tells it nothing: a pulled cable, a dead provider and an ad
blocker all arrive as the same `TypeError: Failed to fetch`.

Two things are left. **Who** failed while somebody else didn't, and **how long** the failure took. This page is about
how far you can get with those two. The code is in [`src/clues/`](../src/clues) (asking) and
[`src/detective/tree.ts`](../src/detective/tree.ts) (deciding).

- [What it asks](#what-it-asks)
- [How long a "no" takes](#how-long-a-no-takes)
- [The tree](#the-tree)
- [How sure it is](#how-sure-it-is)
- [What the outside knows](#what-the-outside-knows)
- [When it looks again](#when-it-looks-again)
- [Faults that look the same](#faults-that-look-the-same)
- [Things the browser gets wrong](#things-the-browser-gets-wrong)

## What it asks

All at once, in one round. Every question exists because its silence means something the others' silence doesn't.

| Asked | How | What it settles |
| --- | --- | --- |
| Cloudflare and Google, by number | `1.1.1.1`, `8.8.8.8` | whether anything gets out at all, with no name lookup involved |
| the same two, by name | `cloudflare-dns.com`, `dns.google` | whether names work, or at least the ones the browser remembers |
| a name nobody has ever asked for | something random under `github.io` and `netlify.app` | whether the name server is alive *now*. No memory can answer this one |
| this site | `/beat.txt` | whether the one place you certainly wanted can be reached |
| Cloudflare over IPv6 | `[2606:4700:4700::1111]` | whether a line without IPv4 is alive |
| your router | fourteen addresses where routers usually live | whether the break is before or after it |
| the device itself | its clock, whether the browser reports a network, mobile data or not, and whether WebRTC finds an address | whether any of the above had a chance |

If both random names fail while something else answers, two more companies are tried (`vercel.app` and `web.app`): one
of them may be blocked, and that isn't a dead name server.

An answer has to look like the answer. A hotel's login page is happy to reply in Cloudflare's place, so what comes back
is checked, and a reply from a stranger counts as silence.

The router is a special case. Chrome and its relatives let a page reach the home network if you allow it. The page then
learns that *something* answers at `192.168.1.1`, and nothing else about it. Other browsers let no page ask, and the
tree has a branch for that.

## How long a "no" takes

A failed request carries no reason, but it does carry a time, and different culprits have different reflexes.

| It failed after | Then |
| --- | --- |
| under 15 ms | it never left. No server is that near: an extension, an app or a filter in the router said no |
| under 1.5 s | somebody on the way said no: a login page, a firewall, or a router that knows its line is down |
| about 3 s | the computer itself gave up on a router that is gone |
| 5 s, and nothing | the question got lost. That is what a dead line sounds like |

The 15 ms are harder to hear than they look. On a processor slowed down four times, and still busy opening the page, a
refusal on the spot arrived after 45 ms and passed for one from far away. So the first question now waits until the page
has caught its breath, and the same refusal is heard within 2 ms.

Failed *names* don't count when it is judged how questions failed. With a dead line, many routers say at once that they
can't look anything up, and that speed says nothing about the line.

## The tree

Drawn from the code. The first question splits the world in two.

**Something outside answers**, so the line works and the trouble is smaller:

```mermaid
flowchart TD
  Q1{"Does anything outside answer?"} -->|yes| Q2{"Are names found that nobody asked for before?"}
  Q1 -->|no| NEXT["the second half, below"]
  Q2 -->|yes| Q3{"Does everybody answer who is asked by name?"}
  Q2 -->|no| Q4{"Does anybody answer by number, without a name?"}
  Q3 -->|yes| CLEAR(["The line is clear, end to end"])
  Q3 -->|no| Q5{"How did the silent ones fail?"}
  Q5 -->|at once| BLOCKED(["Something near you blocks them"])
  Q5 -->|later| Q6{"Do they admit to trouble?"}
  Q6 -->|yes| THEIRS(["Your line works. Theirs doesn't"])
  Q6 -->|no| SOME(["Some places answer and others don't"])
  Q4 -->|yes| NAMES(["The internet works. Looking up names doesn't"])
  Q4 -->|no| Q7{"How did the silent ones fail?"}
  Q7 -->|at once| BLOCKED2(["Something near you blocks nearly everything"])
  Q7 -->|later| FEW(["Only a few places answer"])
```

**Nothing answers.** Now it is about how far the question got:

```mermaid
flowchart TD
  N1{"Is this device on a network?"} -->|no| NOLINK(["This device isn't connected to any network"])
  N1 -->|yes| N2{"Can its clock be right?"}
  N2 -->|no| CLOCK(["This device's clock is wrong"])
  N2 -->|yes| N3{"Is it on mobile data?"}
  N3 -->|yes| N4{"Is your provider in trouble, seen from outside?"}
  N4 -->|yes| DARK(["Your provider is going dark, and you with it"])
  N4 -->|no| MOBILE(["You are on mobile data, and it leads nowhere"])
  N3 -->|no| N5{"Does the router answer?"}
  N5 -->|yes| N6{"Is your provider in trouble, seen from outside?"}
  N6 -->|yes| DARK
  N6 -->|no| N7{"How did the questions fail?"}
  N7 -->|refused| AWAY(["Something turns every question away"])
  N7 -->|lost| PAST(["Your router answers. The internet behind it doesn't"])
  N5 -->|no| N8{"Does this device hold an address?"}
  N8 -->|no| NOADDR(["Connected, but the router gave this device no address"])
  N8 -->|yes| N9{"Has the router answered here before?"}
  N9 -->|yes, and now it is silent| N10{"How did the questions fail?"}
  N10 -->|refused| AWAY
  N10 -->|lost| SILENT(["Your router stopped answering"])
  N9 -->|no| N11{"Is your provider in trouble, seen from outside?"}
  N11 -->|yes| DARK
  N11 -->|no| N12{"How did the questions fail?"}
  N12 -->|refused| AWAY
  N12 -->|lost| EITHER(["The break is at your router or beyond it"])
```

It is an ordinary data structure: a question, a function that looks at the clues and names a branch, and where each
branch leads. TypeScript refuses a tree with a missing branch. The page keeps the way it went, so "How it knows" and the
console's `why` print the real path, with what was heard at each step. Nothing is explained after the fact.

Why a tree, and not something cleverer? Because it can be argued with. When a verdict is wrong, you can point at the
question that sent it the wrong way.

## How sure it is

Each verdict wears one of three words.

- **certain**: nothing else fits. No network at all, a clock from 2020, a line that is clear.
- **likely**: the best of several.
- **hunch**: worth checking first, and don't bet on it.

And each names every other cause that would look the same from here, the likeliest first. "Your router answers, the
internet behind it doesn't" is probably the line outside, but a login page that swallows everything looks exactly like
it, and so does a VPN that lost its way, so both are listed, and the advice has a step for each.

There are fifteen causes, in plain words, in [`causes.ts`](../src/detective/causes.ts). A verdict that fails to name one
that fits is a bug, and [the tests](labs.md#every-fault-through-every-pair-of-eyes) treat it as one.

## What the outside knows

A dead line can't ask anybody anything. But it could a few minutes ago, and what was heard then is still worth
something:

- Georgia Tech's [IODA](https://ioda.inetintel.cc.gatech.edu) measures whole providers from outside. If a good part of
  yours had just gone silent when your line died, that is hardly a coincidence, and the verdict says to leave the router
  alone.
- If Cloudflare or Google can't be reached while their own status page admits to an outage, they are to blame, and your
  line isn't.

This only counts for thirty minutes, and only for the network you are still on. Take the laptop to a café and all of it
is forgotten, including that the router at home ever answered.

## When it looks again

While the page is open it asks one tiny question a second. Three in a row without an answer, and it looks at the whole
line. While something is broken it looks again every four seconds, and as soon as an answer comes back it closes the
case and writes down how long it took.

One lost question can make a healthy line look odd for a moment. So "some places don't answer" is looked at again twice,
quickly, before it settles, and the list of possible causes says it out loud: *a question got lost, the next look will
tell*.

## Faults that look the same

Some things can't be told apart from a page, however long you think about it. These verdicts name all of them:

| What it could be | Why nobody can tell | What would tell |
| --- | --- | --- |
| a frozen router, or a dead line behind it | this browser lets no page knock on the router | another device on the same wifi, or Chrome |
| a dead line, or a login page that swallows everything | both are silent in the same way | opening `http://neverssl.com` |
| a dead line, or a VPN that lets nothing out | the same | turning the VPN off |
| a login page, or a clock that is years *ahead* | both refuse, and quickly | looking at the date. It is among the steps |
| a dead name server, or a school that allows five sites | what the browser remembers still opens in both | a site you haven't opened for weeks |

A clock that is years *behind* is the exception. The page knows roughly when it was written, and no certificate is valid
for more than 398 days, so a date from before that explains everything by itself.

## Things the browser gets wrong

Written down so that nobody has to find them twice. Most came out of
[breaking real networks](labs.md#fifteen-homes-in-trouble).

- **Chrome remembers an address it no longer has.** Ask WebRTC which addresses the device holds, take the address away,
  ask again: it still lists it. It goes by what the device had when the page first asked. A new, empty `<iframe>` starts
  afresh, so each look makes one and throws it away.
- **"Online" means a cable is in.** A device with no usable address, a dead router or a dead provider is `onLine` all the
  same. It is only believed when it says *no*, and not even then if the router answers.
- **Systems disagree about a router that is gone.** Linux calls for it for three seconds and then says no. Apple's
  systems, by design, say no at once and keep that up for some twenty seconds, which looks exactly like a firewall. So
  on those a quick no from everybody means "the router died", if it answered a moment ago. The Linux part was measured.
  The Apple part [still waits for somebody with a Mac](../CONTRIBUTING.md#things-only-you-can-try).
- **Open connections don't hear the news.** When a name server dies, the page's own connection stays up, and the watch
  hears nothing wrong. So "Investigate" always starts by following the line again, and so does `where` in the console.
- **A hidden tab falls asleep.** Browsers slow its timers down to one a minute. A watch that opens its eyes once a minute
  sleeps through a fifteen-second outage, so the ticking is done in a worker, which isn't slowed down.
- **A `failed` favicon means nothing.** Some companies forbid other sites to load anything from them, and the browser
  reports that the same way as a dead server. `pnpm knocks` checks that every service on the list can be heard at all.
