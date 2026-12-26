# the desk

A Cloudflare Worker that runs every ten minutes and writes `desk.json`, which every visitor's page reads: a relay
password that lasts twenty minutes, and whether there is a download to be had. At 80% of a free monthly limit it
switches that part off. When it can't read the month's use, it switches both off. The page then works with what is left.

Nothing here is deployed by a push. It is set up once, by hand, by the account's owner.

## Set it up

In the Cloudflare dashboard:

1. **Realtime → TURN**: create a key. Keep its id and its token, shown once.
2. **R2**: create the bucket `wifi-files`, and give it the custom domain `wifi-files.vvhybe.app`.
3. **My profile → API tokens**: create a token with the one permission *Account Analytics: Read*.

Then, from this folder:

```sh
for i in 1 2 3 4; do
  head -c 26214400 /dev/urandom > /tmp/load-$i.bin
  pnpm dlx wrangler r2 object put wifi-files/load-$i.bin --file /tmp/load-$i.bin --cache-control no-store --remote
done
pnpm dlx wrangler r2 bucket cors set wifi-files --file cors.json

pnpm dlx wrangler deploy
pnpm dlx wrangler secret put ACCOUNT_ID
pnpm dlx wrangler secret put TURN_KEY_ID
pnpm dlx wrangler secret put TURN_KEY_API_TOKEN
pnpm dlx wrangler secret put ANALYTICS_TOKEN
```

Within ten minutes `https://wifi-files.vvhybe.app/desk.json` has a password in it. `"relay": null` means that the key,
the analytics token or the account's id is wrong, or that a limit is near.

To switch the relay off by hand, delete the key in the dashboard: the page goes on with the light watch alone.
