import type { MetadataRoute } from "next";
import { SITE_URL } from "@/components/marketing/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const pages: { path: string; priority: number; changeFrequency: "weekly" | "monthly" | "yearly" }[] = [
    { path: "", priority: 1, changeFrequency: "weekly" },
    { path: "/prezzi", priority: 0.9, changeFrequency: "monthly" },
    { path: "/contatti", priority: 0.6, changeFrequency: "yearly" },
    { path: "/registrati", priority: 0.7, changeFrequency: "yearly" },
    { path: "/privacy", priority: 0.3, changeFrequency: "yearly" },
    { path: "/termini", priority: 0.3, changeFrequency: "yearly" },
    { path: "/dpa", priority: 0.3, changeFrequency: "yearly" },
  ];
  return pages.map((p) => ({
    url: `${SITE_URL}${p.path || "/"}`,
    changeFrequency: p.changeFrequency,
    priority: p.priority,
  }));
}
