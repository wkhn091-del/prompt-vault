import { SitesLibraryApp } from "@/components/SitesApp";
import { getSiteBodyMeta } from "@/lib/omek/site-body-meta";

export const metadata = {
  title: "Academy · תקיית האתרים | Prompt Vault",
  description: "Website build playbooks from Drive — copy-ready scripts and guides.",
};

export default function WebsitesPage() {
  // Only flags reach the browser — the format texts stay on the server and are
  // copied through /api/os/asset/[id] for users whose plan allows them.
  return <SitesLibraryApp bodyMeta={getSiteBodyMeta()} />;
}
