import type { MetadataRoute } from "next";
import { ANSWERS } from "../answers/answers";
import { SITE } from "../site";

export const dynamic = "force-static";

export default (): MetadataRoute.Sitemap =>
  ["/", ...ANSWERS.map((a) => `/${a.slug}`), "/privacy"].map((path) => ({ url: new URL(path, SITE.url).href }));
