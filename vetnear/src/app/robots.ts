import type { MetadataRoute } from "next";
import { SITE } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // /nearby and /admin are session/state-specific, not useful to index.
      disallow: ["/admin", "/partner", "/api", "/auth", "/account", "/my-pets", "/nearby", "/share", "/p/"],
    },
    sitemap: `${SITE.url}/sitemap.xml`,
    host: SITE.url,
  };
}
