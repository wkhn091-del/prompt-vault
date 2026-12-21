import type { Metadata } from "next";
import { SkillsApp } from "@/components/omek/SkillsApp";

export const metadata: Metadata = {
  title: "בונה הסקילים · Omek OS | Prompt Vault",
  description: "רעיון במשפט אחד, וסקיל מקצועי ל־Claude Code ול־Cursor: מערכת עיצוב, שלבי עבודה, רשימת בדיקה ופרומפט פתיחה.",
};

export default function SkillsPage() {
  return <SkillsApp />;
}
