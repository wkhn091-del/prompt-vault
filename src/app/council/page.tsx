import type { Metadata } from "next";
import { CouncilApp } from "@/components/omek/CouncilApp";

export const metadata: Metadata = {
  title: "חדר המלחמה · Omek OS | Prompt Vault",
  description: "ארבעה מודלים מתווכחים בזמן אמת ומשאירים תוצר אחד שעובד: אתר, סרטון, קוד או קמפיין.",
};

export default function CouncilPage() {
  return <CouncilApp />;
}
