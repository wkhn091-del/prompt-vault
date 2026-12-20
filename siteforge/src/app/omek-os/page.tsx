import type { Metadata } from "next";
import { Suspense } from "react";
import { Shell } from "../../components/Shell";
import { OmekOsProduct } from "../../components/omek/OmekOsProduct";

export const metadata: Metadata = {
  title: "Omek OS · SiteForge",
  description: "המערכת של Studio Omek: ספריית־על, מפעל פרומפטים, סטודיו דמואים ו־MCP אישי.",
  robots: { index: false, follow: false },
};

export default function OmekOsPage() {
  return (
    <Shell active="academy">
      <Suspense fallback={null}>
        <OmekOsProduct />
      </Suspense>
    </Shell>
  );
}
