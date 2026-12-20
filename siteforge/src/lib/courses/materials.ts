/** On-site academy PDF helpers — view page mirrors the stage-book pattern. */

const MATERIALS_PREFIX = "/academy/materials/";

export function isAcademyPdfHref(href: string): boolean {
  return (
    href.startsWith(MATERIALS_PREFIX) &&
    href.toLowerCase().endsWith(".pdf") &&
    !href.includes("..")
  );
}

/** Dedicated viewer URL (like `/academy/.../book/...`). */
export function materialsPdfViewHref(href: string): string {
  return `/academy/pdf?src=${encodeURIComponent(href)}`;
}

export function parseMaterialsPdfSrc(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    decoded = raw;
  }
  if (!isAcademyPdfHref(decoded)) return null;
  return decoded;
}

/** Encode path segments so Hebrew filenames load in iframes/object. */
export function encodeMaterialsPath(href: string): string {
  if (!href.startsWith(MATERIALS_PREFIX)) return href;
  const rest = href.slice(MATERIALS_PREFIX.length);
  return (
    MATERIALS_PREFIX +
    rest
      .split("/")
      .map((seg) => encodeURIComponent(seg))
      .join("/")
  );
}

export function materialsFileLabel(href: string): string {
  const name = href.slice(MATERIALS_PREFIX.length).replace(/\.pdf$/i, "");
  try {
    return decodeURIComponent(name);
  } catch {
    return name;
  }
}
