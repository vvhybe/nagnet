# wifi: design

Status: 2026-12-26. Approved by the owner, after a review by an engineer who had not seen the conversation. The
measuring and the verdict are built; the look, the jokes, the card and the long watch are not.

Its name is `wifi` and its address `wifi.vvhybe.app`, chosen by the owner because it explains itself. GUILTY is a
verdict, not the name.

## What it is

A web page that watches your wifi for a minute, then delivers a sarcastic verdict you want to screenshot. After the
verdict it can keep watching for hours and write down every time the connection freezes.

A speed test is a policeman with a radar: one look, "your speed is fine". This is a detective on a stakeout. It catches
what one look misses, says it in plain words, and makes it funny.

## Why

- **For the visitor:** fast wifi can still be bad wifi. Speed tests say "fine" while calls freeze and games lag.
- **For the owner:** the verdict is free advertising. People share the card, their friends come to test their own.

Watching over time is not new: StabilityTest and others do it. The verdict and the card are what is ours.

## Who it is for

Anyone, anywhere, in English only (the owner's decision: it is international).

| Who | What they need | So |
| --- | --- | --- |
| Someone whose call just froze, on a phone | an answer now | one button, no account, no settings |
| A gamer who just lost | an alibi | a line about gaming, signed by the court |
| Someone who knows nothing about networks | words, not units | every charge is a sentence; one thing to try |
| Someone whose provider says "all fine" | proof | freezes with their times, and a report without jokes |
| Someone with good wifi | something to share too | a NOT GUILTY card as funny as the others |
| The friend who receives the card | to understand it alone | the card explains itself and carries the address |

## Goals

- A verdict after 60 watched seconds, from one tap.
- The minute is worth watching: crimes appear as they happen.
- **Every joke is true.** A line only appears if the measurements support it.
- It works on the bad wifi it is judging. Everything the verdict needs is loaded before the watch starts, so a
  connection that dies halfway still gets its verdict.
- Going viral costs nothing, and cannot touch the owner's other apps.

## Non-goals

Accounts, rankings, a page per result, a public count of cases, other languages, an app to install, upload tests, naming
or ranking providers.

## What makes it a failure

- A verdict that is wrong: a freeze that was the phone's fault, or a missing packet that was not missing.
- A joke that needs a native speaker, or one that laughs at the person and not at their wifi.
- A card that shows something private.
- Results in numbers nobody understands, like the others.

## Approaches

1. **Light watch only.** The page asks our site for a tiny file several times a second. Free, and works almost anywhere.
   Browsers hide lost packets, so it could never say how many went missing.
2. **Real packets only.** The kind of traffic calls and games use, bounced off a relay. The best evidence, but some
   networks block it and their visitors would get nothing.
3. **Both (chosen by the owner).** Real packets are the main witness and the light watch is the second. More to build
   and test.

## The minute

```
 START           "Is your wifi guilty?"   [ Watch my wifi ]
                 Takes a minute. Uses up to 100 MB.
                 On mobile data? Skip the heavy download
 0 to 25 s       quiet watch
 25 to 35 s      "Someone at home starts a download": 8 s of heavy download, 2 s to calm down
 35 to 60 s      quiet watch
 VERDICT
```

Before the clock starts, the page connects to the relay (5 seconds at most, else it goes on without it).

While it watches, the detective's notes come in, one short line per event, with the second it happened:

```
 00:07  Suspect looks normal. Too normal.
 00:12  FREEZE. 1.4 seconds. Nobody moved.
 00:26  Someone started a download. Watching how it reacts.
 00:29  Lag went from 18 to 640 ms. It panicked.
```

**Only watched time counts.** If the page is hidden or the phone sleeps, the clock stops. It goes on when the visitor
is back and the line answers again, 1 second later at the earliest and 5 at the latest: a phone's wifi wakes up after
its screen. A download cut short this way starts over. The page asks the phone to keep its screen on while it watches.

## The two witnesses

**Real packets.** Two WebRTC connections in the same page talk to each other through Cloudflare's TURN relay, on a data
channel that is unordered and never resends. One sends a small numbered packet 20 times a second, the other notes its
arrival: up and down the visitor's connection once, on one clock. A packet that is not back after 3 seconds is missing.

- Both connections are forced through the relay, and only its UDP addresses are used. Over TCP the losses are repaired
  out of sight and the count would be false.
- The relay needs short-lived passwords. A small scheduled job publishes them (see How it is built).

**Light watch.** A web worker asks for a tiny static file 4 times a second, never cached, and times each answer. The
first answers, which include opening the connection, are thrown away.

**When they disagree.** A freeze is charged only if every witness present saw it, and only for as long as all did. If only
the relay went silent, the packets of that stretch are left out of the count; if it happens twice, lasts more than 5
seconds, or the relay loses most of its packets while the light watch's answers are as fast as ever, real packets are
dismissed and the light watch finishes alone. Losses scattered through the minute do count: that is what hurts games.

**The light watch alone** judges freezing, ambush and panic only. A web request includes the server's own time: a good
wired line measured 38 to 58 ms this way against 27 ms by ping. So packets and mood swings are not judged, the card has
no line about them, and an ambush needs a jump of 200 ms.

**When the page itself stalls.** A busy phone must not be blamed on the wifi. A worker sends the page a steady signal;
whenever it arrives more than 30 ms late, the browser was busy, and lag measured in that moment is thrown away.

**The heavy download.** Several files of random bytes at once, stopped at 8 seconds or 100 MB, whichever comes first. A
visitor on mobile data can skip it: iPhones do not tell a page what connection they are on, so the page offers the
choice. It is 25 MB if the browser does report mobile data or data saving. The light watch asks 10 times a second during
it, on a connection of its own, so it does not queue behind the files.

- It is judged after half a second at full speed and 5 answers. Less than that, or skipped, and the panic charge is not
  judged.
- An answer that has not come after 3 seconds counts as 3 seconds of lag, so a line that collapses never looks better
  than one that slows down.
- A second or more with no answer at all is serious panic, even if not a byte of the download came. It is not also
  charged as freezing.
- It gives a rough speed, shown as the suspect's alibi. Skipped, there is no alibi line.

## The charges

Measured on the quiet stretches, except panic. Packets lost inside a freeze belong to the freeze, so nothing is charged
twice.

| Charge | What is measured | Minor | Serious |
| --- | --- | --- | --- |
| Freezing | stretches of 1 s or more with no answer | 1 | 3, or one of 5 s |
| Losing packets | share of packets that never came back | 1% | 5% |
| Ambush | sudden jumps of 100 ms or more over the usual lag, under 1 s; jumps within half a second are one | 3 | 10 |
| Mood swings | jitter: average change from one answer to the next | 20 ms | 50 ms |
| Panic under pressure | median lag during the download, less the usual lag | 50 ms | 200 ms |

**Distance is not a crime.** Someone far from Cloudflare's nearest place, or on a satellite, can have perfect wifi and
slow answers. So the usual lag is never a charge. From 100 ms it only changes the gaming line, which then says that
the servers are far away.

The limits for losing packets, and the minor limits of mood swings and panic, come from the scale Cloudflare published
for its own test ([AIM](https://blog.cloudflare.com/aim-database-for-internet-quality/)). The others are proposals.

**How strict the judge is**: fair. Wifi its owner is happy with comes out NOT GUILTY, or SUSPICIOUS at worst. GUILTY
is kept for what a person would have felt in a call or a game. Real connections are measured before launch and the
limits moved until this holds.

## The verdict

| Verdict | When |
| --- | --- |
| NOT GUILTY | no charge |
| SUSPICIOUS | one or two minor charges |
| GUILTY | one or two serious charges, or three or more minor ones |
| GUILTY ON ALL COUNTS | three or more serious charges, or 10 seconds frozen in total |
| MISTRIAL | no witness could work: no verdict, no card, "try again" |

Under it:

- **One joke**, about the worst charge.
- **The charges**, at most three, each with its number.
- **The alibi**: "Claims to be fast: about 94 Mbps."
- **Gaming, video calls, movies**: one line each, at three levels (fine, risky, hopeless). Gaming follows freezing,
  packets, ambush, panic and distance. Calls follow freezing, packets, mood swings and panic. Movies follow only
  long freezes (5 s) and a speed under 5 Mbps, since players load ahead.
- **One thing to try**, for the worst charge.
- **The evidence, explained**, closed at first: what each word means, and what this test cannot know.

## The jokes

A list in one file. Each line names the verdict, the charge and the condition that makes it true, and can hold the
measured numbers. The page picks among the lines that are true and does not repeat the last one it showed that visitor.

Rules: short, simple English, understood without knowing a country, a brand or an idiom. The joke is on the wifi, never
on the person, a provider or a nation. Nothing a family could not read.

The voice, with samples:

- Freezing: "It froze 3 times in one minute. Some fridges do less."
- Packets: "Some packets left home and never came back. We told their families."
- Ambush: "It behaves for ten seconds, then it attacks."
- Mood swings: "18 ms, then 640 ms. Cats are easier to predict."
- Far away (gaming line only): "It heard you. The answer is on a boat."
- Panic: "Works perfectly, as long as nobody uses it."
- Fast but serious: "Fast, like a Ferrari with no wheels."
- Not guilty: "We watched it for a minute. It did nothing wrong. We still don't trust it."
- Not guilty, gaming: "Don't look at the wifi. It was working."

At launch: at least 8 lines for each charge, 12 for NOT GUILTY, 4 for each level of gaming, calls and movies. The owner
reads every line before launch and has the last word on what is funny.

## The card

```
 ┌──────────────────────────────────┐
 │ CASE 2612-1059     watched 60 s  │
 │                                  │
 │            G U I L T Y           │
 │                                  │
 │  "Fast, like a Ferrari with      │
 │   no wheels."                    │
 │                                  │
 │  Froze 3 times                   │
 │  4% of packets missing           │
 │  Lag 18 → 640 ms under pressure  │
 │  Claims to be fast: 94 Mbps      │
 │                                  │
 │  Gaming       blame the wifi     │
 │  Video calls  you are a painting │
 │  Movies       fine               │
 │                                  │
 │  Is yours guilty?                │
 │  wifi.vvhybe.app                 │
 └──────────────────────────────────┘
```

- An image of 1080 × 1350, drawn in the browser. The verdict on screen says the same and fits one phone screen, because
  many people will simply take a screenshot.
- **Share** opens the phone's own share sheet with the image. Where that is missing: **Save the image** and **Copy the
  link**. The image is ready before the button is, since browsers only allow sharing straight from a tap.
- The case number is the day, month, hour and minute of the test: true, and nothing to store.
- Never on it: the IP address, the provider, the wifi's name, the place.

## After the verdict

**Test beside the router.** Offered when freezing, packets, ambush or mood swings are charged. A second minute, then
both side by side: clean beside the router means the distance or the walls are guilty; bad in both places points to the
router or the provider. It is a clue, and the page says so. Which test was beside the router is what the visitor tells
us.

**Keep watching.** Light watch only, twice a second, so it costs nothing however long it lasts. It counts freezes of 2
seconds or more, and lists each with its time and length. Time the browser did not let it watch is shown as not watched,
never as a freeze. On a phone it says that the screen must stay on.

Closing the case gives a new card ("watched 3 h 12 min") with the worse of the first verdict and this one. It shows the
charges of whichever was worse; if they are equal, of the long watch. The long watch is judged on its worst hour, any 60
minutes in a row:

| Freezes in the worst hour | Verdict |
| --- | --- |
| none in the whole watch | NOT GUILTY |
| 1 or 2 | SUSPICIOUS |
| 3 or more, or one of 30 s | GUILTY |
| 10 or more, or 5 minutes frozen in that hour | GUILTY ON ALL COUNTS |

**Copy the report without the jokes.** Plain text for a provider: date, time zone, time watched, each freeze, lag, jitter,
packets if judged, how it was measured and what it cannot tell.

The last case stays in the browser (local storage), so a reload loses nothing. It goes nowhere else.

## What it cannot know

The page says these plainly, under the evidence:

- Whether the wifi or the provider is at fault. The test beside the router is the nearest thing to an answer.
- The lag to a game's own server. It measures to Cloudflare's nearest place.
- What is on the connection: with a VPN it judges the VPN; on a cable or mobile data it judges those.

## How it is built

Like the other vvhybe apps: its own repository, Vite, React, TypeScript, Tailwind, pnpm, Cloudflare Pages, the shared
`src/frame/` (vvhybe-tv's copy, which knows an app with no original), night and paper, installable, MIT.

- `src/witness/`: real packets, light watch, download. They only produce a list of timed events.
- `src/court/`: events to measures, charges, verdict and lines. Pure functions, no browser, so every rule is tested.
- `src/card/`: draws a verdict. `src/watch/`: the long watch and its report.
- `desk/`: a small scheduled job on Cloudflare, the only server code. Every 10 minutes it asks for relay passwords
  that last 20 minutes and writes them to one public file, `desk.json`, with two switches: relay on or off, download on
  or off. The page reads that file. The relay's key is a secret of the job and never reaches the browser.

**Why a job and not a function for each visitor.** The free plan allows 100,000 function calls a day for the whole
account, and vvhybe tv asks its server for the time when it opens. A viral day here would keep new viewers out of the
channel there. The job uses 144 calls a day, however many people come.

**Where things live.** The page and the tiny file are static files on Pages: free and unlimited. The heavy files and
`desk.json` live in R2, Cloudflare's storage: sending them out is free, and it is what Cloudflare
[names](https://blog.cloudflare.com/updated-tos/) for serving large files. R2 allows 10 million free reads a month, about
2 million tests.

**Cost: nothing, by design.** The relay is free up to 1,000 GB a month; at an estimated half a megabyte a test, that is
about 2 million tests. Each time it runs, the job reads the month's use, and at 80% of a free limit it turns that part
off until the next month. Visitors still get a verdict: without the relay, from the light watch; without the download,
with no alibi.

**Abuse.** The relay passwords are public for as long as they live, and could be taken to carry someone else's traffic.
Their short life and the job's switch keep that small: it turns the relay off and cancels the passwords. A theft large
enough to pass the free limit within 10 minutes would still be billed, at $0.05 per GB.

**Weight.** The start button works after 150 KB compressed at most. No trackers. Reads well with a keyboard, a screen
reader and reduced motion.

## How we know it is right

1. **First, a trial of the real-packet witness**, before anything else is built, on a relay of our own in a container on
   the owner's PC, with a known fault put on its line (`tc netem`): 3% loss must read 2.5 to 3.5% on average over ten
   runs, a cut of 2 s must read as one freeze, a clean line must read clean. In Chrome and Firefox. If it cannot be
   trusted, we stop and talk. Then the same on an iPhone, over the home wifi to that PC, and on Cloudflare's own relay.
2. The court is tested on written events: each limit, each verdict, each joke's condition.
3. Browser tests play whole cases with made-up witnesses, available in development only.
4. Before launch: the same faults against the real site, and a dozen real connections, good and bad, to set the limits.

## Left to decide

- **The owner, later:** the look, from mockups of the card and the watch made before they are built; the jokes.
- **The owner, for the second half of the trial:** an iPhone for an hour, and a relay key made in Cloudflare.
- **The owner, for the launch:** R2 storage turned on, the address, the new repository. Cloudflare may ask for a payment
  card for the relay or the storage even when the use is free; this has not been checked.
- **The builder:** everything not written here, as long as every joke stays true.
