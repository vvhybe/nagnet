<div align="center">

<p>
<a href="https://nagnet.vvhybe.app">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/pictures/banner-night.webp">
    <img src="docs/pictures/banner-day.webp" width="100%" alt="nagnet. Nag, nag. Who's there? Not your internet. Beside it, the app on a computer, following the line from this device to the internet, and on a phone that has lost its network.">
  </picture>
</a>
</p>

<p>
  <a href="https://nagnet.vvhybe.app"><b>Open the app</b></a> ·
  <a href="#what-it-finds-out">What it finds out</a> ·
  <a href="#it-shows-its-work">How it knows</a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#read-on">Docs</a> ·
  <a href="CONTRIBUTING.md">Help out</a>
</p>

<p>
  <a href="https://github.com/vvhybe/nagnet/actions/workflows/ci.yml"><img alt="Tests" src="https://img.shields.io/github/actions/workflow/status/vvhybe/nagnet/ci.yml?branch=main&style=flat-square&label=tests&labelColor=1b1b21&color=2ea05f"></a>
  <a href="https://nagnet.vvhybe.app"><img alt="Whether the site is up" src="https://img.shields.io/website?url=https%3A%2F%2Fnagnet.vvhybe.app&style=flat-square&label=nagnet.vvhybe.app&labelColor=1b1b21&up_color=2ea05f"></a>
  <a href="LICENSE"><img alt="Licence: AGPL-3.0" src="https://img.shields.io/github/license/vvhybe/nagnet?style=flat-square&label=licence&labelColor=1b1b21&color=4a7cff"></a>
  <a href="docs/inside.md#working-without-internet"><img alt="Works offline" src="https://img.shields.io/badge/works-offline-4a7cff?style=flat-square&labelColor=1b1b21"></a>
  <a href="#what-it-asks-and-when"><img alt="Trackers: none" src="https://img.shields.io/badge/trackers-none-4a7cff?style=flat-square&labelColor=1b1b21"></a>
  <a href="https://github.com/vvhybe/nagnet/issues/new?template=wrong-verdict.yml"><img alt="Wrong verdicts: wanted" src="https://img.shields.io/badge/wrong_verdicts-wanted-ff4b3e?style=flat-square&labelColor=1b1b21"></a>
</p>

</div>

Other speed tests tell you that you are offline. You knew that. Nagnet knocks on your line once a second, finds the place
where it breaks, and nags until you know whose fault it is. **Open it once, and it opens again with the cable out.**

There is nothing to install, no account, and nothing is collected. It is also rude. There is a button that says "stop
nagging".

<div align="center">
<br>
<a href="https://nagnet.vvhybe.app"><img src="docs/pictures/button.webp" width="196" alt="Test your line"></a>
<br><br>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/pictures/outage-night.webp">
  <img src="docs/pictures/outage-day.webp" width="100%" alt="A recording. All is well and the light behind the page is blue. Then the line goes silent, the light turns red, and the drawing of the line breaks off before the provider. The headline says: Your router answers. The internet behind it doesn't. When the line is mended, everything turns blue again.">
</picture>

<sub>A real outage, filmed. <a href="docs/labs.md#fifteen-homes-in-trouble">A lab in this repository</a> switched off
everything behind the router. The verdict took ten seconds, and that wait plays three times as fast here.</sub>

</div>

<details>
<summary><b>The same moment as a still picture, with what it advises</b></summary>
<br>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/pictures/dead-line-night.webp">
  <img src="docs/pictures/dead-line-day.webp" width="100%" alt="The page during an outage. The line drawn from this device through the wifi and the router stops before the provider, which is marked “Broken here”. Below it are five things to do, in order, and the questions the verdict was made from.">
</picture>
</details>

## What it finds out

<table>
<tr>
<td width="50%" valign="top">
<h3><img src="docs/pictures/icons/break.svg" width="36" align="absmiddle" alt="">&nbsp; Where the line breaks</h3>
Your device, the wifi or cable, the router, the provider, the name lookup, or only some sites. Or nothing broke, and a
login page, a blocker or a wrong clock is in the way.
<br><br><a href="https://nagnet.vvhybe.app/wifi-connected-no-internet">Wifi connected, no internet?</a>
</td>
<td width="50%" valign="top">
<h3><img src="docs/pictures/icons/speed.svg" width="36" align="absmiddle" alt="">&nbsp; What happens when it's busy</h3>
Download, upload and delay, and the delay again while the line is full. That second one is what ruins your evening, and
it comes with the setting to change in your router.
<br><br><a href="https://nagnet.vvhybe.app/bufferbloat-test">Bufferbloat test</a>
</td>
</tr>
<tr>
<td valign="top">
<h3><img src="docs/pictures/icons/watch.svg" width="36" align="absmiddle" alt="">&nbsp; Whether it was the line, or you</h3>
It nags your line once a second for as long as the page is open. When the line dies, the magnet on its tab turns red. Each
outage is written down: when, how long, and where it broke. Your provider will ask.
<br><br><a href="https://nagnet.vvhybe.app/internet-monitor">Internet monitor</a>
</td>
<td valign="top">
<h3><img src="docs/pictures/icons/uses.svg" width="36" align="absmiddle" alt="">&nbsp; What the line is good for</h3>
Films, games and calls, each judged by its weakest point, which is named. Games by the way to the cities where they are
hosted, calls by how a voice would sound.
<br><br><a href="https://nagnet.vvhybe.app/ping-so-high">Why is my ping so high?</a>
</td>
</tr>
<tr>
<td valign="top">
<h3><img src="docs/pictures/icons/them.svg" width="36" align="absmiddle" alt="">&nbsp; Whether it's you, or them</h3>
More than forty companies, from Cloudflare and AWS to Steam and Spotify. What each says of itself, beside whether it
answers <i>you</i>. When a big one falls, a bar at the very top says so.
<br><br><a href="https://nagnet.vvhybe.app/is-my-internet-down">Is my internet down?</a>
</td>
<td valign="top">
<h3><img src="docs/pictures/icons/down.svg" width="36" align="absmiddle" alt="">&nbsp; Whether it's down for everyone</h3>
Name a site. It is asked from your browser, from your provider's network if somebody there helps, and from three
continents.
<br><br><a href="https://nagnet.vvhybe.app/is-it-down">Is it down?</a>
</td>
</tr>
<tr>
<td valign="top">
<h3><img src="docs/pictures/icons/fooled.svg" width="36" align="absmiddle" alt="">&nbsp; Whether your line can be fooled</h3>
Whether your provider follows hijacked routes, whether your name server believes forged names, who runs it, and whether
the names of the sites you open can be read on the way.
<br><br><a href="https://nagnet.vvhybe.app/dns-leak-test">DNS leak test</a> ·
<a href="https://nagnet.vvhybe.app/bgp-hijack-test">BGP hijack test</a>
</td>
<td valign="top">
<h3><img src="docs/pictures/icons/exposed.svg" width="36" align="absmiddle" alt="">&nbsp; How exposed you are</h3>
Known holes in your browser and your router model, and which of them attackers are using right now. If you press the
button for it, also what stands open at your address.
<br><br><a href="https://nagnet.vvhybe.app/router-security-check">Router security check</a>
</td>
</tr>
</table>

### 29 Mbps, and it falls apart as soon as somebody uses it

<p>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/pictures/choking-line-night.webp">
    <img src="docs/pictures/choking-line-day.webp" width="100%" alt="The page after a test: 29 Mbps down, almost 10 up, and a delay of about 24 ms at rest that grows to about 280 ms while uploading. The verdict says that the line chokes during an upload.">
  </picture>
</p>

Most tests would have congratulated you on this line. But when somebody at home sends a video, every answer takes more than
ten times as long, and your call turns into "can you hear me?".

<details>
<summary><b>What it found on that line, and what the line is still good for</b></summary>
<br>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/pictures/findings-night.webp">
  <img src="docs/pictures/findings-day.webp" width="100%" alt="On the left what it found: the line chokes during an upload, with what to change in the router. On the right the scores: streaming good, gaming poor, and calls held back by how a voice sounds while the line is busy.">
</picture>
</details>

## It shows its work

Type `why` into its console, and it prints every question the verdict was made from:

```text
Does anything outside answer? Nothing: not Cloudflare, not Google, not this site.
Is this device on a network? The browser says so.
Does the router answer? Yes, 192.168.1.1 did, in 4 ms.
How did the questions fail? They got lost. Nobody even said no.
Your router answers. The internet behind it doesn't [likely].
Most likely: The line outside or the provider is down.
Could also be: A login page waits for you, as in hotels, cafés and offices.
Could also be: A VPN or a firewall on this device lets nothing out.
```

This is harder than it looks. A browser never tells a page *why* something failed: a pulled cable, a dead provider and an
ad blocker all come back as `Failed to fetch`. What is left is who else failed, and **how long the "no" took**.

| It failed after | So it was |
| --- | --- |
| less than 15 ms | something on your side, like an ad blocker. No server is that near |
| less than 1.5 s | somebody on the way who said no: a login page, a firewall, a router that knows its line is down |
| about 3 s | your own computer, giving up on a router that is gone |
| 5 s, and nothing | nobody. The question got lost, which is what a dead line sounds like |

[How it finds where the line breaks](docs/verdict.md) has the rest, with the whole tree of questions drawn out.

## It is held to it

A program that blames people has to be right. So `pnpm trial:home` builds fifteen small homes inside your computer, each
with a router and a line of its own, spoils each in its own way, and checks what the page says:

| What is broken | What it says | After |
| --- | --- | --- |
| the cable is pulled | This device isn't connected to any network | 2.8&nbsp;s |
| the router hands out no address | Connected, but the router gave this device no address | 7.9&nbsp;s |
| a login page answers for everybody, as in a hotel | Something turns every question away | 6.4&nbsp;s |
| the name server falls silent | The internet works. Looking up names doesn't | 10.5&nbsp;s |
| everything behind the router vanishes | Your router answers. The internet behind it doesn't | 11.5&nbsp;s |

<p>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/pictures/four-faults-night.webp">
    <img src="docs/pictures/four-faults-day.webp" width="100%" alt="Four phones, each showing the verdict for a different broken home: no cable, no address from the router, a dead name server and a login page">
  </picture>
</p>

On top of that, 37 kinds of trouble are looked at through 96 kinds of browser and visit, and more than 800,000 made-up
cases may not lead to a single verdict that contradicts what was seen. [Breaking things on purpose](docs/labs.md) shows how
to run all of it yourself.

## Nag, nag. Who's there?

That is the name, and also how it works: it knocks, once a second, and says who came to the door. The facts are polite. The
detective isn't.

| What broke | Nag, nag. Who's there? |
| --- | --- |
| the wifi is off | *Nobody. You're not connected to anything.* |
| the line behind the router | *Just your router. Your provider couldn't make it.* |
| a login page | *Somebody with a list, and you're not on it.* |
| your own ad blocker | *The bouncer you hired. He doesn't know you either.* |
| only the name server | *No idea, and your name server doesn't know either.* |
| nothing | *Your internet. This time.* |

An outage that lasts gets him going. After five minutes he asks about step one on the list. After half an hour: *I'm still
knocking. One of us has to have standards.* When the line comes back, he hasn't forgotten: *Gone for 12 min, and not one
word of apology.*

And he has read your results:

| He measured | He said |
| --- | --- |
| 3.2 Mbps down | *I've seen glaciers with more ambition.* |
| 180 ms before anything answers | *I've had shorter waits for a kidney.* |
| the third outage in seven days | *Once is bad luck. This is a habit.* |

He goes for the line, the router and the provider, and never for who you are. Press "stop nagging", and he is quiet.

## What it can't know

> [!NOTE]
> A page isn't a program on your computer. Where it can't see, it says so. What wasn't measured is "not measured" and never
> zero, and every verdict says how sure it is.

- **A dead line and a frozen router look the same** in a browser that lets no page knock on the router. Chrome lets it if
  you allow it, and there the two can be told apart. Elsewhere it names both, the likelier first.
- **Lost packets** can only be counted with a relay, and somebody has to run one. nagnet.vvhybe.app does, with
  [`desk/`](desk/README.md), until most of what is free that month is used up. Then it says "not measured", as it does in
  a copy without a relay.
- **YouTube, Netflix, Spotify, Steam, TikTok, X and Telegram** publish no status that a page could read. You only learn
  whether they answer.
- **It has never met a real iPhone.** All its tests run on Linux. If you have a Mac or a phone,
  [there is something only you can do](CONTRIBUTING.md#things-only-you-can-try).

## What it asks, and when

No accounts, no cookies, no ads, no analytics. Your results stay in your browser. But a network test has to talk to the
network, and everyone it talks to sees your address, as any site you open does.

| When | Whom it asks |
| --- | --- |
| on opening | Cloudflare and Google, your router, the companies it lists, and those who know about your provider and your browser |
| every second | this site, to hear whether the line is still there |
| every five minutes | the companies again, and who watches your provider from outside |
| when you investigate | Cloudflare's test servers and its relay, two STUN servers, Amazon's data centres, and two who know about name servers |
| only when you ask for it | Globalping about a site, NVD about your router model, and Shodan's InternetDB and four blocklists about your address |

[The privacy page](https://nagnet.vvhybe.app/privacy) names every one of them, with the reason. It is made from
[a list in the code](src/app.ts), so you can compare the two.

## Quick start

To use it, [open it](https://nagnet.vvhybe.app). To have it on your own computer, you need the Node version in
[`.node-version`](.node-version), and pnpm:

```sh
git clone https://github.com/vvhybe/nagnet.git
cd nagnet
pnpm install
pnpm dev        # http://localhost:3000
```

> [!TIP]
> `pnpm dev` doesn't work offline. For that, run `pnpm build && pnpm preview`, open <http://localhost:4180> once, and stop
> the server.

<details>
<summary><b>All the commands</b></summary>
<br>

| Command | What it does |
| --- | --- |
| `pnpm dev` | runs it while you change it |
| `pnpm build` | makes the site, a folder of files in `dist/` |
| `pnpm preview` | serves that folder, as it is online |
| `pnpm check` | lint, types and format |
| `pnpm test` | unit tests, then a browser against an imitated internet. Build first |
| `pnpm commit` | asks what you changed, and writes the commit message with you |
| `pnpm trial:home` | fifteen homes in trouble. Linux only, no root |
| `pnpm trial` | a line that loses exactly 3%, in Docker |
| `pnpm trial:phone` | the same bad line, for the phone in your hand |
| `pnpm knocks` | asks the real services whether they have changed |

</details>

<details>
<summary><b>What you can type into its console</b></summary>
<br>

Press <kbd>/</kbd> on the page to get there, and <kbd>r</kbd> to investigate.

| Order | What it does |
| --- | --- |
| `why` | every question behind the verdict, and what else it could be |
| `where` | follows the line again and finds the break |
| `ping example.com` | asks a site four times how far it is |
| `dig example.com MX` | looks up a name, past your own name server |
| `down example.com` | asks from here and from elsewhere whether a site is up |
| `trace example.com` | every stop on the way, from a helper at your provider if there is one |
| `bgp` | hijacked routes, forged names, and who reads along |
| `status github` | what a company says of itself |
| `history` | past outages in this browser |
| `report` | the case in plain text, for your provider. Your address is in it |
| `nag` | one more word from the detective |

`help` lists the rest.

</details>

To run a copy for your company, your club or your cellar, see [Running your own copy](docs/hosting.md). It comes down to a
folder of files, with no database, no keys and nothing to look after.

### Built with

[![Next.js](https://img.shields.io/badge/Next.js_16-1b1b21?style=flat-square&logo=nextdotjs&logoColor=white)](https://nextjs.org)
[![React](https://img.shields.io/badge/React_19-1b1b21?style=flat-square&logo=react)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-1b1b21?style=flat-square&logo=typescript)](https://www.typescriptlang.org)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS_4-1b1b21?style=flat-square&logo=tailwindcss)](https://tailwindcss.com)
[![Vitest](https://img.shields.io/badge/Vitest-1b1b21?style=flat-square&logo=vitest)](https://vitest.dev)
[![Playwright](https://img.shields.io/badge/Playwright-1b1b21?style=flat-square)](https://playwright.dev)
[![Cloudflare Pages](https://img.shields.io/badge/Cloudflare_Pages-1b1b21?style=flat-square&logo=cloudflarepages)](https://pages.cloudflare.com)

## Read on

| Page | What is in it |
| --- | --- |
| [How it finds where the line breaks](docs/verdict.md) | what a browser gives away when a request fails, and the tree of questions |
| [What the numbers mean](docs/numbers.md) | how each is measured, the limits behind the scores, and how close it gets |
| [Breaking things on purpose](docs/labs.md) | fifteen homes in trouble, a line that loses exactly 3%, and 800,000 made-up cases |
| [How the code hangs together](docs/inside.md) | where things are, and what happens when you open the page |
| [Running your own copy](docs/hosting.md) | where it can live, and what has to be changed |

## Questions people ask

<details>
<summary><b>Why does Chrome ask whether the page may reach my home network?</b></summary>
<br>

Because it wants to knock on your router. It learns that something answered at an address like `192.168.1.1`, and nothing
else about it. Say no, and everything still works, but it can't tell a frozen router from a dead line anymore.

</details>

<details>
<summary><b>How much data does it use?</b></summary>
<br>

A full test takes up to 450 MB on a fast line, and up to 37 MB with "save data" on, which is how it starts where your
browser says that you are on mobile data. Watching the line costs about 3 MB an hour.

</details>

<details>
<summary><b>How can a website work without internet?</b></summary>
<br>

On your first visit the browser keeps the whole page, about 1.5 MB. After that it opens without asking anybody. What it
does then is to ask everybody it knows and listen to who is silent, and a dead line is no obstacle to that.

</details>

<details>
<summary><b>Why does another speed test show a different number?</b></summary>
<br>

It probably measures to a server inside your provider's own network, and this one measures to Cloudflare, where a good
part of the web lives. [There are three more reasons](docs/numbers.md#why-another-test-says-something-else).

</details>

<details>
<summary><b>It says "likely". Why not just say what it is?</b></summary>
<br>

Because some faults look exactly the same from inside a page, however long you think about it. Then it names all of them,
the likeliest first, and tells you what would settle it. [These are the ones](docs/verdict.md#faults-that-look-the-same).

</details>

## Helping out

The most useful thing you can send isn't code. It's **a verdict that was wrong**, because then you have something that no
test here has. [There is a form for it](https://github.com/vvhybe/nagnet/issues/new?template=wrong-verdict.yml), and
you don't have to know any code.

> [!IMPORTANT]
> Paste what `why` prints, and not the `report`. The report has your public address in it, and issues are public.

If you do write code, [CONTRIBUTING](CONTRIBUTING.md) has what is needed most, good first things to fix, and recipes for a
new company, a new cause, a new page or a new insult. For a hole in the security, there is [SECURITY](SECURITY.md).

If you can't see, reach or press something on the page, [ACCESSIBILITY](ACCESSIBILITY.md) says what it does, where it falls
short, and how to tell us. The app is rude to lines and providers. People are treated
[better than that](CODE_OF_CONDUCT.md).

## Who makes it possible

The verdicts are ours, but much of what they rest on is measured by others, who answer strangers for free.

| Who | What for |
| --- | --- |
| [Cloudflare](https://speed.cloudflare.com) | the other end of the speed test |
| [IODA](https://ioda.inetintel.cc.gatech.edu) at Georgia Tech | watches whole providers and countries go dark |
| [Globalping](https://globalping.io) | asks from elsewhere, through people who run its probes |
| [RIPE](https://stat.ripe.net), [isbgpsafeyet.com](https://isbgpsafeyet.com) | signed routes, and the test for hijacked ones |
| [dnscheck.tools](https://dnscheck.tools) | who looks up names for you, and what they believe |
| [NVD](https://nvd.nist.gov), [CISA](https://www.cisa.gov/known-exploited-vulnerabilities-catalog) | known holes, and which of them are being used |
| [React Bits](https://reactbits.dev), [Phosphor](https://phosphoricons.com) | the light behind the page, and the icons |

## Licence

[AGPL-3.0](LICENSE). Use it, take it apart, change it. If you run a changed copy for others, let them have its source
too. That is the whole price.

Three things aren't covered: the name Nagnet with its magnet and banner, the vvhybe mark, and the light in [`src/rays/`](src/rays),
which is under the MIT licence with the Commons Clause. [NOTICE](NOTICE) has the details.

<div align="center">
<br>
<a href="https://nagnet.vvhybe.app"><img src="public/icon.svg" width="44" alt="nagnet"></a>
<br><br>
<sub>One of the <a href="https://vvhybe.com">vvhybe</a> apps. If it saved you a call to your provider, leave it a star.</sub>
</div>
