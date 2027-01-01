# the desk

A Cloudflare Worker that runs every ten minutes and writes `desk.json`, which every visitor's page reads: a relay
password that lasts twenty minutes, and whether there is a download to be had. At 80% of a free monthly limit it
switches that part off. When it can't read the month's use, it switches both off. The page then works with what is left.

Nothing here is deployed by a push. It is set up once, by hand, by the account's owner.

## Set it up

All of it goes in the Cloudflare account that holds your domain. Wrangler uses whichever account it is signed in to, and
on a computer that is also used for work, that may be your employer's. So name yours first, in the terminal that you will
use for the rest:

```sh
export CLOUDFLARE_ACCOUNT_ID=your-own-account-id
pnpm dlx wrangler whoami
```

If `whoami` doesn't list that account, sign in to it with `pnpm dlx wrangler login`. Until you do, the commands below fail,
and nothing lands in the wrong place.

In that account's dashboard:

1. **Realtime → TURN Server**: create a key. Its token is shown once. "Serverless SFU", next to it, is something else, and
   the relay refuses its keys.
2. **R2**: create the bucket `nagnet-files`, and give it the custom domain `nagnet-files.vvhybe.app`.
3. **My profile → API tokens**: create a token that starts with an *account* policy, and has the one permission
   *Account Analytics: Read*.

From this folder, make a file for what you were given, and fill it in. Git ignores the copy:

```sh
cp .dev.vars.example .dev.vars
```

Then:

```sh
for i in 1 2 3 4; do
  head -c 26214400 /dev/urandom > /tmp/load-$i.bin
  pnpm dlx wrangler r2 object put nagnet-files/load-$i.bin --file /tmp/load-$i.bin --cache-control no-store --remote
done
pnpm dlx wrangler r2 bucket cors set nagnet-files --file cors.json

pnpm dlx wrangler deploy
pnpm dlx wrangler secret bulk .dev.vars
```

Within ten minutes `https://nagnet-files.vvhybe.app/desk.json` has a password in it. `"relay": null` means that the key,
the analytics token or the account's id is wrong, or that a limit is near.

The four secrets are the desk's alone, and the site never sees them. The site needs one variable, when it is built:
`NEXT_PUBLIC_FILES=https://nagnet-files.vvhybe.app`. Without it the page never reads the desk's file, and
[lost packets](../docs/hosting.md#counting-lost-packets) stay "not measured".

To switch the relay off by hand, delete the key in the dashboard: the page goes on with the light watch alone.
