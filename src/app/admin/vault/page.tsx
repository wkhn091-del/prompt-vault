import type { Metadata } from "next";
import { AdminVaultApp } from "@/components/omek/AdminVaultApp";

export const metadata: Metadata = {
  title: "ניהול הכספת · Omek OS",
  robots: { index: false, follow: false },
};

export default function AdminVaultPage() {
  return <AdminVaultApp />;
}
