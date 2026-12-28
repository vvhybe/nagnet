import type { Metadata, Viewport } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { APP, SEARCH } from "../app";
import { Frame } from "../frame/Frame";
import { metaOf } from "./seo";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(APP.url),
  applicationName: `vvhybe ${APP.name}`,
  ...metaOf({ ...SEARCH, path: "/" }),
  icons: { icon: [{ url: APP.icon, type: "image/svg+xml" }], apple: "/icon-192.png" },
};

export const viewport: Viewport = {
  colorScheme: "dark light",
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#070708" },
    { media: "(prefers-color-scheme: light)", color: "#efece4" },
  ],
};

/** The header and the footer are here, so every page has them and only brings what goes in between. */
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Frame
          app={APP}
          brand={
            <Link href="/" className="py-1 text-base font-semibold">
              {APP.name}
            </Link>
          }
        >
          {children}
        </Frame>
      </body>
    </html>
  );
}
