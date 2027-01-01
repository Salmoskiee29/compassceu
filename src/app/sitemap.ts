import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { getCatalog } from "@/lib/catalog";
import { comingSoon } from "@/lib/site";

const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection(); // read the catalog per request, not at build time
  if (comingSoon) return [{ url: BASE_URL }];
  const pages = ["", "/courses", "/about", "/contact", "/verify", "/terms", "/privacy", "/refund-policy"].map((p) => ({
    url: `${BASE_URL}${p}`,
  }));
  const coursePages = (await getCatalog()).map((c) => ({ url: `${BASE_URL}/courses/${c.slug}` }));
  return [...pages, ...coursePages];
}
