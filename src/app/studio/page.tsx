import type { Metadata } from "next";
import { StudioApp } from "@/components/omek/StudioApp";

export const metadata: Metadata = {
  title: "סטודיו · Omek OS | Prompt Vault",
  description: "מפעל דמואים, שער מוכן למכור וערכת סגירה ושיווק.",
};

export default function StudioPage() {
  return <StudioApp />;
}
