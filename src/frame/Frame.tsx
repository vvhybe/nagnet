import type { ReactNode } from "react";
import { monthLabel } from "./time";

/*
 * The frame every app on vvhybe.app wears: its icon and name, where its source is, whose it is, and the
 * original it grew from, if it grew from one. src/frame/ is copied as is between the apps' repos: it imports
 * nothing of one app's.
 */

export type AppInfo = {
  name: string;
  /** what it does, in a line */
  line: string;
  /** when the original was first built: "YYYY-MM" */
  built: string;
  /** its GitHub repository; the original is its `original` tag */
  repo: string;
  /** false for an app built new, with no original to link; the revived apps leave it out */
  original?: false;
  /** where it lives */
  url: string;
  /** its icon, served from public/ */
  icon: string;
  /** the licence of its code, by the short name everybody knows: "MIT", "AGPL-3.0" */
  licence: string;
  /**
   * What becomes of what people do in it. The footer then declares that nothing is collected, so it has to be true:
   * null for an app of which it isn't, or isn't sure yet.
   */
  privacy: Privacy | null;
};

export type Privacy = {
  /** where things stay instead, in a sentence */
  kept: string;
  /** who else gets to see something, and where all of them are listed; left out where there is nobody */
  asks?: { who: string; more: string };
};

const LINK = "underline-offset-2 hover:text-fg hover:underline";
const LINED = "underline decoration-fg/25 underline-offset-4 hover:text-fg hover:decoration-current";

type Props = {
  app: AppInfo;
  /** An app with several pages puts its way home here. Then each page has a heading of its own. */
  brand?: ReactNode;
  children: ReactNode;
};

export function Frame({ app, brand, children }: Props) {
  return (
    <div className="flex min-h-dvh flex-col font-sans text-sm">
      <header className="flex items-center gap-2.5 px-4 py-3 sm:px-6">
        <img src={app.icon} alt="" width={28} height={28} className="size-7 rounded-md" />
        {brand ?? <h1 className="text-base font-semibold">{app.name}</h1>}
        <a href={app.repo} target="_blank" rel="noopener noreferrer" className={`ml-auto text-dim ${LINK}`}>
          source ↗
        </a>
      </header>

      <main className="flex flex-1 flex-col items-center justify-center px-4 py-6">{children}</main>

      <footer className="flex flex-wrap justify-center gap-x-1.5 px-4 py-4 text-xs text-dim">
        {app.privacy && <Declaration app={app} {...app.privacy} />}
        <a href="https://vvhybe.com" className={LINK}>
          a vvhybe app
        </a>
        <span aria-hidden>·</span>
        <span>first built {monthLabel(app.built)}</span>
        {app.original !== false && (
          <>
            <span aria-hidden>·</span>
            <a href={`${app.repo}/tree/original`} target="_blank" rel="noopener noreferrer" className={LINK}>
              the original
            </a>
          </>
        )}
        <span aria-hidden>·</span>
        <a href={`${app.repo}/blob/main/LICENSE`} target="_blank" rel="noopener noreferrer" className={LINK}>
          {app.licence}
        </a>
      </footer>
    </div>
  );
}

function Declaration({ app, kept, asks }: { app: AppInfo } & Privacy) {
  return (
    <div className="mb-3 w-full space-y-1.5 text-center text-sm text-balance">
      <p className="mx-auto max-w-[76ch]">
        <strong className="font-medium text-fg">I collect none of this.</strong> No account, no cookies, no ads, no
        tracking. {kept}
      </p>
      <p className="mx-auto max-w-[76ch]">
        {asks && (
          <>
            {asks.who}{" "}
            <a href={asks.more} target="_blank" rel="noopener noreferrer" className={LINED}>
              Who is asked, and why
            </a>
            .{" "}
          </>
        )}
        Don't take my word for it,{" "}
        <a href={app.repo} target="_blank" rel="noopener noreferrer" className={LINED}>
          read the code
        </a>
        .
      </p>
    </div>
  );
}
