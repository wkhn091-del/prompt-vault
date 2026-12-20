import type { Metadata } from "next";
import { LibraryApp } from "@/components/omek/LibraryApp";

export const metadata: Metadata = {
  title: "ספריית־העל · Omek OS | Prompt Vault",
  description: "פורמטים, סקילים, שיעורים ותבניות עסקיות תחת חיפוש אחד.",
};

export default function LibraryPage() {
  return <LibraryApp />;
}
