import { site } from "./lib/site";

export default function robots() {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin/", "/api/", "/tesekkurler"],
    },
    sitemap: `${site.url}/sitemap.xml`,
    host: new URL(site.url).host,
  };
}
