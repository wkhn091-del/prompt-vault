import type { MetadataRoute } from "next";
import { AI_ROBOTS_AGENTS } from "@/lib/ai-scraper-guard";

// Keep site closed to general indexing; explicitly ban AI training/fetch bots.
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
