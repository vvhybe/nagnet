import type { Metadata } from "next";
import { APP } from "../app";

const at = (path: string) => new URL(path, APP.url).href;

/** What search engines and shared links show of a page. Each page needs its own title, description and path. */
export function metaOf({ title, description, path }: { title: string; description: string; path: string }): Metadata {
  const images = [{ url: "/card.png", width: 1200, height: 630, alt: `${APP.name}: ${title}` }];
  return {
    title: `${title} | vvhybe`,
    description,
    alternates: { canonical: path },
    openGraph: { title, description, url: path, siteName: `vvhybe ${APP.name}`, type: "website", images },
    twitter: { card: "summary_large_image", title, description, images },
  };
}

/** The same for machines, in schema.org's words. On the front page only. */
export function Facts({ description }: { description: string }) {
  const site = { "@type": "WebSite", name: `vvhybe ${APP.name}`, alternateName: new URL(APP.url).host, url: at("/") };
  const app = {
    "@type": "WebApplication",
    name: `vvhybe ${APP.name}`,
    url: at("/"),
    description,
    image: at("/card.png"),
    applicationCategory: "UtilitiesApplication",
    operatingSystem: "Any",
    isAccessibleForFree: true,
    offers: { "@type": "Offer", price: 0, priceCurrency: "USD" },
    author: { "@type": "Person", name: "Yassine Bouba", url: "https://vvhybe.com" },
  };
  const text = JSON.stringify({ "@context": "https://schema.org", "@graph": [site, app] }).replaceAll("<", "\\u003c");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: text }} />;
}
