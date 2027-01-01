# What the numbers mean

How each number on the page is measured, where its limits come from, and how close it gets to a line whose truth is
known. If two tests disagree about your line, the answer to why is usually on this page.

One rule comes before all others: **what wasn't measured is shown as "not measured", never as zero.** A test that
couldn't count lost packets and prints `0%` has lied to you.

- [Speed](#speed)
- [Delay](#delay)
- [Jitter](#jitter)
- [Freezes](#freezes)
- [Packet loss](#packet-loss)
- [The watch](#the-watch)
- [What a line is good for](#what-a-line-is-good-for)
- [UDP, NAT and distance](#udp-nat-and-distance)
- [How close it gets](#how-close-it-gets)
- [Why another test says something else](#why-another-test-says-something-else)

## Speed

The other end is `speed.cloudflare.com`, the servers behind Cloudflare's own test. The work is done in a
[worker](../src/speed/speed.worker.ts), so that drawing the chart never slows down what the chart is about.

1. Up to five connections fill the line one way, for up to 8 seconds or 300 MB, whichever comes first. The first starts
   alone. The others follow as soon as a piece of it comes through quickly, because on a very slow line more connections
   only wait for each other.
2. Five times a second, the page notes the average of the second before.
3. The headline is what the line held in its **best tenth** (the 90th percentile of those averages), the way Cloudflare's
   own test counts. A burst of a few milliseconds doesn't get in, and neither does the slow start.
4. The same again upwards, for up to 150 MB, with random data so that nothing on the way can squeeze it.

An upload is harder to time than a download. The browser says nothing about a parcel until all of it has arrived, so
the test ends where the first parcel still on its way *set off*. What was in the air is not counted, and not guessed.

A line that eats its whole ration in under two seconds may have had more to give. Its number says "at least".

With "save data" on, which is the default where the browser reports mobile data, it is 5 seconds and 37 MB for both ways
together, in place of 450.

## Delay

Also called ping or latency: the time a small question takes to be answered. It is a web request to the nearest
Cloudflare building, so it is a little more than a real ping. It is measured three times over.

- **At rest.** Three questions to warm up the connection, then up to 24 that count. The number is the middle one.
- **While downloading** and **while uploading.** The same question again and again while the line is full, starting after
  600 ms, once it really is.

The second kind is the one that ruins your evening. A router with a long queue lets one photo backup hold up every word
of a call, and a line that answers in 20 ms at rest and in 400 ms when busy feels broken at any speed. It is called
bufferbloat. The page complains from 60 ms of added delay, and loudly from 200.

A question that never comes back counts as the three seconds it was waited for. Leaving it out would make the worst line
look better than a bad one.

## Jitter

The average change from one answer to the next. Voices are sent in pieces of 20 ms, and it is the unevenness that breaks
them up, more than the delay.

The number on the page is the one at rest. The one of a full line is usually worse, and it goes into
[the score for calls](#what-a-line-is-good-for), where it belongs: that is when somebody else at home is uploading.

## Freezes

Four times a second a tiny file is asked for, beside the test. A second or more without any answer is a freeze, and the
page says how long the longest was. An average hides these, and nobody who was on a call forgives them.

Two things are kept from being mistaken for one:

- **A busy page.** A worker sends a steady tick to the page. When the tick is late, the page was held up and not the
  line, and that stretch is excused.
- **The test's own traffic.** On a slow line small questions drown in the download. The line only counts as frozen while
  the download stands still too.

## Packet loss

A browser repairs lost packets silently, so a page that wants to count them needs a channel that doesn't: a WebRTC data
channel that never resends and never waits. The page calls *itself* through a relay, sends a numbered packet twenty times
a second, and counts the numbers that never arrive.

That takes a relay, and a relay costs its owner something. The one for this project is in [`desk/`](../desk/README.md).
On nagnet.vvhybe.app it runs until 80% of what is free that month is used. From then on the page says **"not measured"**,
as it does in a copy without a relay and on a network that lets no UDP through. Everything else works without it.

"Sent again", next to it, is a different witness: the share of packets that Cloudflare's server had to send twice, as its
own system counted them. It needs a thousand packets before it says anything.

## The watch

One question a second, for as long as the page is open, also in a tab that nobody is looking at.
[An hour of it](../src/watch) costs about 3 MB.

- An **outage** starts with the first of three questions that nobody answered, and is written down with its start, its
  length, and where the line broke. The last 200 stay in your browser.
- Each **minute** is judged on its own. An answer is late when it takes twice as long as is usual for that minute, and at
  least 40 ms longer. One question lost or two late make a minute *shaky*. Two lost or four late make it *rough*: that is
  when a game stutters.
- The last twelve hours of minutes are kept until you close the page. A minute the computer slept through is left out,
  and so is one in which you ran the speed test, which fills the line on purpose.

## What a line is good for

Each use starts at five and is pulled down to its **weakest** point, which is named. An average would let 900 Mbps make
up for a strict router. It can't, and a score that can't say why is no use to anyone.

<p>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="pictures/findings-night.webp">
    <img src="pictures/findings-day.webp" alt="On the left what it found: the line chokes during an upload, with what to change in the router. On the right the scores: streaming good, held back by the download; gaming poor, held back by the delay that is added when the line is busy; calls held back by how a voice sounds while the line is busy.">
  </picture>
</p>

These are the limits for *great*, *good*, *OK* and *poor*. Past the last one it is *bad*.

**Streaming**

| | great | good | OK | poor |
| --- | --- | --- | --- | --- |
| download, at least | 50 Mbps | 25 | 8 | 4 |
| delay added when busy, at most | 200 ms | 400 | 800 | 1500 |
| longest freeze, at most | 5 s | 10 | 20 | 40 |

**Gaming**

| | great | good | OK | poor |
| --- | --- | --- | --- | --- |
| ping to the nearest game city | 40 ms | 70 | 110 | 180 |
| jitter | 8 ms | 20 | 40 | 80 |
| delay added when busy | 30 ms | 60 | 150 | 300 |
| packets lost | 0.5% | 1% | 2.5% | 5% |
| longest freeze | none | 0.5 s | 1.5 | 4 |
| unsteady minutes, from five watched | 2% | 6% | 15% | 30% |

UDP blocked is *bad*, because most games can't even connect. A strict NAT is at most *OK*.

**Calls**

| | great | good | OK | poor |
| --- | --- | --- | --- | --- |
| how a voice sounds, at rest and when busy | 4.3 | 4 | 3.6 | 3.1 |
| upload and download, at least | 5 Mbps | 3 | 1.5 | 0.7 |
| packets lost | 0.5% | 1% | 2.5% | 5% |
| longest freeze | none | 0.5 s | 1.5 | 4 |

UDP blocked is at most *poor*, and a strict NAT at most *good*: a call takes a detour, and still arrives.

The limits for delay, jitter and loss follow [the scale Cloudflare published](https://blog.cloudflare.com/aim-database-for-internet-quality/)
for its own test. How a voice sounds is the telephone industry's own scale, where 1 is noise and 4.4 is as good as a
call gets. It comes from the E-model (ITU-T G.107) in the short form of Cole and Rosenbluth, fed with delay, jitter and
loss, once as they are at rest and once as they are on a full line. The formula is in [`voice.ts`](../src/detective/voice.ts), which is shorter than this section.

## UDP, NAT and distance

- **UDP** is asked with a STUN question to Cloudflare and one to Google. No answer from either: it is blocked.
- **NAT** compares what the two saw. The same outside port for both means that others can reach in. A new port for each
  means they can't.
- **Game servers** don't answer web pages. The page times the way to Amazon's data centre in the same city, or within
  330 km, best of three. The cities are the ones each company names. Epic only names regions, and the page says so.

## How close it gets

Measured on 29 December 2026 with [the two labs](labs.md), on lines whose truth was set by hand. Run them yourself.

| The line | What the page read |
| --- | --- |
| 50 Mbps down, 20 up | 48 and 19 |
| 2 Mbps down, 0.5 up | 2 and 0.4 |
| 3% of packets lost, ten runs at once | 3.09% in Chromium, 2.89% in Firefox |
| nothing lost | 0% |
| 100 ms of delay | 101.0 ms in both |
| nothing gets through for 2 s | one freeze, of 2.1 s |

A single run of 50 seconds counts a 3% loss as anything between 1.9% and 4.1%. That isn't an error, it is what chance does
to a thousand packets. If one test tells you "2.4%", hear "two or three".

## Why another test says something else

- **It measures to somewhere else.** Many tests use a server inside your provider's own network. That tells you about
  the wire to your provider. This one measures to Cloudflare, where a good part of the web lives.
- **It counts differently.** The best tenth, the average and the peak of the same eight seconds are three numbers.
- **It is an app.** A program can open as many connections as it likes. A page gets six to one place, and this one leaves
  the sixth for the question about delay.
- **It was a minute ago.** Run the same one twice before you believe either.
