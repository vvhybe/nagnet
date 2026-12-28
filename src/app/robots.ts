import type { MetadataRoute } from "next";
import { APP } from "../app";

export const dynamic = "force-static";

export default (): MetadataRoute.Robots => ({
  rules: { userAgent: "*", allow: "/" },
  sitemap: new URL("/sitemap.xml", APP.url).href,
});
