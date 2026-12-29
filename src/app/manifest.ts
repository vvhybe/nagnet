import type { MetadataRoute } from "next";
import { SITE } from "../site";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITE.name,
    short_name: SITE.name,
    description: SITE.description,
    start_url: "/",
    display: "standalone",
    background_color: "#070708",
    theme_color: "#070708",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      // to the edge, for a phone that cuts its icons itself
      { src: "/icon-full.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
