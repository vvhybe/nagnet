import type { ElementType, ReactNode } from "react";

/*
 * The frame every app on vvhybe.app wears: its icon and name, how to sponsor it, where its source is, and one quiet
 * line at the end.
 * src/frame/ is copied as is between the apps' repos: it imports nothing of one app's.
 */

/**
 * Where the sponsor button leads: an address of vvhybe's own, which sends people on. Who takes the money can then change
 * in one place, and no app has to.
 */
const SPONSOR = "https://vvhybe.com/sponsor";

export type AppInfo = {
  name: string;
  /** what it does, in a line */
  line: string;
  /** when it was first built, "YYYY-MM": the year in the footer */
  built: string;
  /** its GitHub repository; the original is its `original` tag */
  repo: string;
  /** false for an app built new, with no original to link; the revived apps leave it out */
  original?: false;
  /** where it lives */
  url: string;
  /** its icon, served from public/ */
  icon: string;
  /**
   * What becomes of what people do in it. The footer and the privacy page then say that nothing is collected, so it has
   * to be true. Null for an app of which it isn't: the footer says nothing, and the app writes its own privacy page.
   */
  privacy: Privacy | null;
};

export type Privacy = {
  /** where things stay instead, in a sentence */
  kept: string;
  /** everybody the app asks for something, and who therefore sees the visitor's address; left out if there is nobody */
  asks?: { who: string; when: string; why: string }[];
};

type Props = {
  app: AppInfo;
  /**
   * How an app with several pages gets from one to another: Next's Link. Each page then has a heading of its own.
   * Without it the links are plain ones, and the app's name is the heading of its only page.
   */
  link?: ElementType<{ href: string; className?: string; children?: ReactNode }>;
  children: ReactNode;
};

export function Frame({ app, link: Inside, children }: Props) {
  return (
    <div className="flex min-h-dvh flex-col font-sans text-sm">
      <header className="flex items-center gap-2.5 px-4 py-3 whitespace-nowrap sm:px-6">
        <img src={app.icon} alt="" width={28} height={28} className="size-7 rounded-md" />
        {Inside ? (
          <Inside href="/" className="py-1 text-base font-semibold">
            {app.name}
          </Inside>
        ) : (
          <h1 className="text-base font-semibold">{app.name}</h1>
        )}
        <a
          href={SPONSOR}
          target="_blank"
          rel="noopener noreferrer"
          // as low as the icon, so the header stays as it is; what a finger can hit is taller. The smallest phones have
          // no room for the word next to a long name: there it is the heart alone
          className="group relative ml-auto flex h-7 items-center gap-1.5 rounded-full border border-edge pr-3 pl-2.5 transition-colors duration-150 after:absolute after:-inset-x-1 after:-inset-y-2 hover:border-dim max-[360px]:px-1.75"
        >
          <svg
            viewBox="0 0 16 16"
            aria-hidden="true"
            className="size-3.5 fill-transparent stroke-current stroke-[1.5] transition-colors duration-150 group-hover:fill-current"
          >
            <path
              strokeLinejoin="round"
              d="M8 13.6 2.6 8.3a3.4 3.4 0 0 1 0-4.9 3.5 3.5 0 0 1 4.9 0l.5.5.5-.5a3.5 3.5 0 0 1 4.9 0 3.4 3.4 0 0 1 0 4.9z"
            />
          </svg>
          <span className="max-[360px]:sr-only">sponsor</span>
        </a>
        <a
          href={app.repo}
          target="_blank"
          rel="noopener noreferrer"
          className="ml-1.5 text-dim underline-offset-2 hover:text-fg hover:underline"
        >
          source ↗
        </a>
      </header>

      <main className="flex flex-1 flex-col items-center justify-center px-4 py-6">{children}</main>

      <Footer app={app} link={Inside ?? "a"} />
    </div>
  );
}

function Footer({ app, link: Inside }: Required<Pick<Props, "app" | "link">>) {
  const links: [name: string, href: string][] = [
    ["Home", "/"],
    ["About", "https://vvhybe.com"],
    ["Privacy", "/privacy"],
    ["License", `${app.repo}/blob/main/LICENSE`],
  ];
  if (app.original !== false) links.push(["Original", `${app.repo}/tree/original`]);
  return (
    <footer className="mx-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-4 border-t border-edge py-5 sm:mx-6">
      <p className="text-dim">
        © {app.built.slice(0, 4)} vvhybe{app.privacy && ". No data collected."}
      </p>
      <ul className="flex flex-wrap gap-y-5">
        {links.map(([name, href]) => {
          const Link = href.startsWith("/") ? Inside : "a";
          return (
            // the line between two links is as tall as the letters; what a finger can hit is taller
            <li
              key={name}
              className="flex h-3.5 items-center border-edge px-2 not-first:border-l first:pl-0 last:pr-0 sm:px-3"
            >
              <Link href={href} className="py-3 underline-offset-4 hover:underline">
                {name}
              </Link>
            </li>
          );
        })}
      </ul>
    </footer>
  );
}
