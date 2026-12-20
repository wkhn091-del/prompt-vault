import type { MetadataRoute } from "next";
import { AI_ROBOTS_AGENTS } from "@/lib/ai-scraper-guard";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        disallow: "/",
      },
      ...AI_ROBOTS_AGENTS.map((userAgent) => ({
        userAgent,
        disallow: ["/"] as string[],
      })),
    ],
  };
}
