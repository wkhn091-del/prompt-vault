import type { Metadata } from "next";
import { UpgradeApp } from "@/components/omek/UpgradeApp";

export const metadata: Metadata = {
  title: "מסלולים · Omek OS | Prompt Vault",
  description: "טעימה, קורס ו־Pro — דרך SiteForge, עם אותו חשבון.",
};

export default function UpgradePage() {
  return <UpgradeApp />;
}
