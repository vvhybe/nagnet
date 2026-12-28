import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { SITE } from "../site";
import "./globals.css";

const title = `${SITE.name}: ${SITE.tagline.toLowerCase()}`;

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title,
  description: SITE.description,
  alternates: { canonical: "/" },
  openGraph: { title, description: SITE.description, url: "/", siteName: SITE.name, type: "website" },
  twitter: { card: "summary", title, description: SITE.description },
  icons: { icon: [{ url: "/icon.svg", type: "image/svg+xml" }], apple: "/icon-192.png" },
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
