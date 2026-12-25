import type { Metadata, Viewport } from "next";
import { HubApp } from "@/components/omek/HubApp";

export const metadata: Metadata = {
  title: "Omek AI · צ׳אט שעושה הכל",
  description: "Claude, GPT, Gemini ו-Grok במקום אחד, דרך המנוי שלכם או מפתח API. יצירה ועריכה של תמונות, Kolbo, Higgsfield, כל שרת MCP ותזכורות.",
};

export const viewport: Viewport = {
  themeColor: "#0b0908",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export default function AiPage() {
  return <HubApp />;
}
