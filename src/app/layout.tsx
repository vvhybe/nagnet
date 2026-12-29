import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { SITE } from "../site";
import { metaOf } from "./seo";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  applicationName: SITE.name,
  ...metaOf({ title: SITE.title, description: SITE.description, path: "/" }),
  icons: { icon: [{ url: "/icon.svg", type: "image/svg+xml" }], apple: "/icon-full.png" },
};

export const viewport: Viewport = {
  colorScheme: "dark light",
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#070708" },
    { media: "(prefers-color-scheme: light)", color: "#efece4" },
  ],
};

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
