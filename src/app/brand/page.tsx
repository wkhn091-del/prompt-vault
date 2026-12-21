import type { Metadata } from "next";
import { BrandApp } from "@/components/omek/BrandApp";

export const metadata: Metadata = {
  title: "ערכת מותג · Omek OS | Prompt Vault",
  description: "צבעים, גופנים, תנועה וטון במקום אחד, וכל פורמט וסקיל נכתבים לפי המותג שלכם.",
};

export default function BrandPage() {
  return <BrandApp />;
}
