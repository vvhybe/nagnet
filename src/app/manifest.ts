import type { MetadataRoute } from "next";
import { APP, SEARCH } from "../app";

export const dynamic = "force-static";

export default (): MetadataRoute.Manifest => ({
  name: `vvhybe ${APP.name}`,
  short_name: APP.name,
  description: SEARCH.description,
  start_url: "/",
  display: "standalone",
  background_color: "#070708",
  theme_color: "#070708",
  icons: [
    { src: APP.icon, sizes: "any", type: "image/svg+xml" },
    { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
    { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
  ],
});
