import type { ElementType, ReactNode } from "react";

/*
 * The frame every app on vvhybe.app wears: its icon and name, where its source is, and one quiet line at the end.
 * src/frame/ is copied as is between the apps' repos: it imports nothing of one app's.
 */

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
      <header className="flex items-center gap-2.5 px-4 py-3 sm:px-6">
        <img src={app.icon} alt="" width={28} height={28} className="size-7 rounded-md" />
        {Inside ? (
          <Inside href="/" className="py-1 text-base font-semibold">
            {app.name}
          </Inside>
        ) : (
          <h1 className="text-base font-semibold">{app.name}</h1>
        )}
        <a
          href={app.repo}
          target="_blank"
          rel="noopener noreferrer"
          className="ml-auto text-dim underline-offset-2 hover:text-fg hover:underline"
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
