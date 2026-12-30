# Running your own copy

You may, and it's simple: the app is a folder of files. A copy inside your company, on your club's server or on a box in
the cellar works the same way. This page is what you need to know before you put one where others can reach it.

## On your own computer

You need the Node version in [`.node-version`](../.node-version), and pnpm.

```sh
git clone https://github.com/vvhybe/nagnet.git
cd nagnet
pnpm install
pnpm build
pnpm preview    # http://localhost:4180
```

One thing differs there. A page that comes from your own computer can't use its own server as a sign of life, since that
one answers with the cable out. So the watch asks Cloudflare in its place.

## On Cloudflare Pages

It is made for this, and it is where nagnet.vvhybe.app lives. Connect the repository and set two fields:

| Field | Value |
| --- | --- |
| Build command | `pnpm build` |
| Output folder | `dist` |

`functions/status/` is picked up by itself. No keys, no variables, no database.

## Anywhere else

`dist/` can be served by anything that serves files, with four things to look after:

- **An address of its own**, like `speed.example.org`, and not a folder under another site. The service worker and every
  link begin at `/`.
- **HTTPS.** Browsers allow neither offline pages nor a knock on the router without it.
- **`/beat.txt` must never come from a cache**, not even one in between. The watch asks for it every second, and a cache
  that answers for a dead line is a liar. `/sw.js` must be checked for a newer one each time. Both rules are in
  [`public/_headers`](../public/_headers), in the form that Cloudflare Pages reads. Other servers need them in their own.
- **`/status/…` won't exist.** That is the one function, and it reads the status feeds that pages may not: Apple, AWS,
  Azure, Fastly, Microsoft 365, PlayStation, Mistral, Grok, DeepSeek and Cloudflare Radar's news. Those companies then
  show as "couldn't be read", and everything else works. To have them, run
  [`relay`](../src/status/relay.ts) behind that address. It is one function that takes a name and gives back a
  `Response`. Keep each answer for a minute, so that a busy day on your side isn't one on theirs.

## Counting lost packets

For this a page needs a relay. [`desk/`](../desk/README.md) sets one up on a Cloudflare account, and switches itself off
at 80% of what is free each month. Then build with its address:

```sh
NEXT_PUBLIC_FILES=https://files.example.org pnpm build
```

Without it, the page says "not measured".

## Making it yours

The code is under the AGPL, and that covers less than you may think. The name, the icon, the pictures for shared links
and the vvhybe mark aren't part of it, so a copy for others needs its own. Go through these once:

| What | Where |
| --- | --- |
| Name, address, description | [`src/site.ts`](../src/site.ts), and nowhere else |
| **The link to your source** | `repo` in the same file. The header shows it, and that is how you keep the licence's promise |
| Icon | [`src/mark.ts`](../src/mark.ts), a few paths. `pnpm card` draws every icon in `public/` from it |
| Picture for shared links | the same `pnpm card`, with the words from `src/site.ts` |
| Picture for links to the repository | `pnpm card` too, as [`repository.png`](pictures/repository.png). Its joke is in [`scripts/card.mjs`](../scripts/card.mjs). GitHub shows it once you upload it in the repository's settings, under Social preview |
| His manners | [`src/detective/tongue.ts`](../src/detective/tongue.ts). He says "nag" a lot, which makes less sense under another name |
| Header and footer | [`src/frame/`](../src/frame) says vvhybe, and its sponsor button pays vvhybe. Make your own, or take it out |
| The key for search engines | the file in `public/` that is named after its content. It is this site's, so delete it or make one |
| Whom the page asks | the list in [`src/app.ts`](../src/app.ts). The privacy page is written from it, so if you change who is asked, change it too |

The light behind the page, [`src/rays/`](../src/rays), isn't under the AGPL either, but MIT with the Commons Clause: use it
in your copy, and don't sell it by itself. You can also leave the folder out, and the painted light takes over.
[NOTICE](../NOTICE) has the exact words.

What the AGPL asks of you, in one sentence: if you change the code and let others use it over a network, let them have
your changes too.

## What it costs others

Your visitors' browsers ask the outside, not your server, and nobody involved wants a key. But the speed test runs on
Cloudflare's own servers, up to 450 MB a time, and the rest of [the list](https://nagnet.vvhybe.app/privacy) are people
who answer strangers for free. Don't run it in a loop.
