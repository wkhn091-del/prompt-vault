import type { Metadata } from "next";
import { PlannerApp } from "@/components/omek/PlannerApp";

export const metadata: Metadata = {
  title: "המתכנן · Omek OS | Prompt Vault",
  description: "בריף ללקוח בשישה שלבים: תוכנית עבודה ופרומפטים מוכנים ל־Claude, Cursor, ChatGPT ו־Google AI Studio.",
};

export default function PlannerPage() {
  return <PlannerApp />;
}
