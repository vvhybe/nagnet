import type { MetadataRoute } from "next";
import { SITE } from "../site";

export const dynamic = "force-static";

export default (): MetadataRoute.Robots => ({
  rules: { userAgent: "*", allow: "/" },
  sitemap: new URL("/sitemap.xml", SITE.url).href,
});
