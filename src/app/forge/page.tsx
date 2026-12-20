import type { Metadata } from "next";
import { ForgeApp } from "@/components/omek/ForgeApp";

export const metadata: Metadata = {
  title: "המפעל · Omek OS | Prompt Vault",
  description: "ארכיטקט פרומפטים־על: חבילת בנייה שלמה בלחיצה.",
};

export default function ForgePage() {
  return <ForgeApp />;
}
