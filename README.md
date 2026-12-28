# vvhybe app template

What every new app on vvhybe.app starts from: Next.js as a static site, with the shared header and footer, search and
sharing set up, tests, CI and a licence. It decides what surrounds an app, not what the app looks like.

## Start an app

1. On GitHub press **Use this template**, or run

   ```sh
   gh repo create vvhybe/qr --template vvhybe/app-template --public --clone && cd qr
   ```

2. Make it that app. The first word is the subdomain, the second the name:

   ```sh
   pnpm install
   pnpm new qr "qr code"
   ```

3. Fill in what only you know:
   - `src/app.ts`: what it does, what people type to find it, and whether the footer's promise is true of it
   - `public/icon.svg`, then `pnpm pictures` for the other sizes and the picture that shared links show
   - `src/app/page.tsx`: the app
4. On Cloudflare Pages connect the repository, with `pnpm build` as the build command and `dist` as the output folder,
   and give it `qr.vvhybe.app`.

## What is in it

| Where | What |
| --- | --- |
| `src/app.ts` | all that the frame, the search results and the pictures say about the app |
| `src/frame/` | the header, the footer, night and paper. The same in every app: change it here, not there |
| `src/app/layout.tsx` | puts the frame around every page, so a page only brings what goes in between |
| `src/app/seo.tsx`, `sitemap.ts`, `robots.ts`, `manifest.ts` | what machines read |
| `scripts/` | `new`, `pictures`, `frame`, and a small server for `pnpm preview` |
| `tests/e2e/frame.spec.ts` | what every app keeps to: the frame, the promise, search, phones |

```sh
pnpm dev        # while working on it
pnpm build      # a static site in dist/
pnpm check      # lint, types, format
pnpm test       # in a browser, against dist/
```

## The footer's promise

It says "I collect none of this". That is a claim about the app, so `privacy` in `src/app.ts` has to be filled in on
purpose:

- `{ kept: "..." }` when nothing leaves the browser. A test then fails if a page asks any other server for something.
- add `asks: { who, more }` when it does ask others: they see the visitor's address, and the footer has to name them.
- `null` when the app does collect something. Then the footer promises nothing.

## When the header or footer changes

A copy doesn't follow its template by itself. Change `src/frame/` here, push, and in each app run

```sh
pnpm frame      # fetches src/frame/ from this repository
pnpm check      # says what src/app.ts is missing, if the frame asks for something new
```

## Licence

[AGPL-3.0](LICENSE) for the code: whoever runs a changed copy for others has to show them its source. The name, the icon
and the vvhybe mark are not part of that: see [NOTICE](NOTICE). For an app that others may do anything with, put the
MIT text in `LICENSE`, and `MIT` in `src/app.ts`, `package.json` and `NOTICE`.
