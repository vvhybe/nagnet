# If you find a hole

Please don't describe it in an issue. Use
[Report a vulnerability](https://github.com/vvhybe/speed-test/security/advisories/new) in this repository's Security tab:
only the maintainer sees it until it is fixed. If it checks out, you are named in the fix, unless you'd rather not be.

If GitHub doesn't offer you that form, open an issue that says you found a hole and nothing about what it is. You'll be
told there where to send the rest.

There is one version, the one on `main`, which is what runs on speed.vvhybe.app.

**What matters most here:**

- Anything that makes the page send something about its visitor to somebody who isn't on
  [the list](https://speed.vvhybe.app/privacy), or before it says so. The visitor's address going to Shodan or a blocklist
  without a press of the button would be such a thing.
- Text from outside that ends up as more than text. The page shows what forty companies, a few feeds and total strangers
  write.
- `functions/status/` fetching anything that isn't on its own list.
- The page reaching addresses in the home network beyond the one question to the router.
- The keys of [`desk/`](desk/README.md) showing up anywhere.

**What is known, and meant to be so:**

- The relay's password in `desk.json` is public. It lasts twenty minutes, and the desk switches the relay off before it
  costs anything.
- Everyone the page asks sees the visitor's address, as any site does. They are all named.
- What you ask about with "Down for everyone, or just you?" is public. Globalping publishes it, and the page says so
  before you type.
- The file in `public/` with a long name and the same content is a key for telling search engines about new pages. It
  proves nothing but that we can put files there.
