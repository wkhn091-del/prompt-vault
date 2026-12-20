"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { Eye, FileDown } from "lucide-react";
import { materialsPdfViewHref } from "../../lib/courses/materials";

export function MaterialLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  const isPdf = href.toLowerCase().endsWith(".pdf");

  if (!isPdf) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="font-semibold text-[#ffb35c] underline decoration-[#ffb35c]/40 underline-offset-2 hover:text-[#ffe0a8]"
      >
        {children}
      </a>
    );
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-2 align-top">
      <Link
        href={materialsPdfViewHref(href)}
        className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full border border-[#ffb35c]/50 bg-[#ff7a45]/15 px-2.5 text-[12px] font-bold text-[#ffe0a8]"
      >
        <Eye className="size-3.5" /> הצג PDF
      </Link>
      <a
        href={href}
        download
        className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full border border-[#c4a574]/45 bg-[#241a0e] px-2.5 text-[12px] font-bold text-[#ffe0a8]"
      >
        <FileDown className="size-3.5" /> הורדת PDF
      </a>
      <Link
        href={materialsPdfViewHref(href)}
        className="text-[13px] font-semibold text-[#ffb35c] underline decoration-[#ffb35c]/40 underline-offset-2 hover:text-[#ffe0a8]"
      >
        {children}
      </Link>
    </span>
  );
}
