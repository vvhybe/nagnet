import type { MetadataRoute } from "next";
import { APP } from "../app";

export const dynamic = "force-static";

/** Every page that search engines should know. Add yours: the tests visit each of them. */
const PAGES = ["/"];

export default (): MetadataRoute.Sitemap => PAGES.map((path) => ({ url: new URL(path, APP.url).href }));
