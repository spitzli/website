import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/imprint", "/privacy", "/terms"].map(path => ({ url: `https://spitzli.cloud${path}` }));
}
