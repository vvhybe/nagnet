import type { Metadata } from "next";
import { SITE } from "../site";

/** What search engines and shared links show of a page. */
export function metaOf({ title, description, path }: { title: string; description: string; path: string }): Metadata {
  const images = [{ url: "/card.png", width: 1200, height: 630, alt: `${SITE.name}: ${SITE.title}` }];
  return {
    title: `${title} | ${SITE.by}`,
    description,
    alternates: { canonical: path },
    // as much of the text, and as large a picture, as they like to show
    robots: { index: true, "max-snippet": -1, "max-image-preview": "large" },
    openGraph: { title, description, url: path, siteName: SITE.name, type: "website", images },
    twitter: { card: "summary_large_image", title, description, images },
  };
}

const at = (path: string) => new URL(path, SITE.url).href;
/** The same for machines, in schema.org's words. */
export function Facts({ of }: { of: Record<string, unknown> }) {
  const text = JSON.stringify({ "@context": "https://schema.org", ...of }).replaceAll("<", "\\u003c");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: text }} />;
}
/** What it was called before, and what people look for. */
const ALSO = `${SITE.by} speed test`;
export const THE_SITE = {
  "@type": "WebSite",
  name: SITE.name,
  // what Google may call the site instead, if it doesn't take the name
  alternateName: [ALSO, new URL(SITE.url).host],
  url: at("/"),
  description: SITE.description,
};
export const THE_APP = {
  "@type": "WebApplication",
  name: SITE.name,
  alternateName: ALSO,
  url: at("/"),
  description: SITE.description,
  image: at("/card.png"),
  applicationCategory: "UtilitiesApplication",
  operatingSystem: "Any",
  browserRequirements: "Needs JavaScript",
  isAccessibleForFree: true,
  offers: { "@type": "Offer", price: 0, priceCurrency: "USD" },
  author: { "@type": "Person", name: "Yassine Bouba", url: "https://vvhybe.com" },
};
export const crumbs = (name: string, path: string) => ({
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: SITE.name, item: at("/") },
    { "@type": "ListItem", position: 2, name, item: at(path) },
  ],
});
