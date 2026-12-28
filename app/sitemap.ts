import type { MetadataRoute } from "next";
import { SITE_PAGES, SITE_URL } from "@/lib/site";
import institutionalPaths from "@/institutional/paths.json";

export default function sitemap(): MetadataRoute.Sitemap {
  const existingPages = SITE_PAGES.map((page) => ({
    url: page.path === "/" ? SITE_URL : `${SITE_URL}${page.path}`,
    lastModified: new Date(page.lastModified),
    changeFrequency: "monthly",
    priority: page.priority,
  }));
  const newPages = institutionalPaths
    .filter((path) => !SITE_PAGES.some((page) => page.path === path))
    .map((path) => ({ url: `${SITE_URL}${path}` }));
  return [...existingPages, ...newPages];
}
