import type { Metadata } from "next";
import { MaxApp } from "@/components/omek/MaxApp";

export const metadata: Metadata = {
  title: "Max · Omek OS | Prompt Vault",
  description: "תיאור אחד של העסק, ו-Max מריץ ברצף ערכת מותג, סקיל לבנייה, סקיל לסרטון השקה ותוכנית השקה.",
};

export default function MaxPage() {
  return <MaxApp />;
}
