/**
 * Copy real script bodies onto curriculum step ids so "העתק פורמט" works.
 *   node scripts/fill-curriculum-bodies.mjs
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const FILE = path.join(ROOT, "src/data/sites-bodies.json");
const bodies = JSON.parse(fs.readFileSync(FILE, "utf8"));

function take(id) {
  const t = (bodies[id] || "").trim();
  if (!t) throw new Error(`Source body missing: ${id}`);
  return t;
}

function mapText(title, lines) {
  return (
    `# ${title}\n\n` +
    `מפת שלבים — העתק את הסקריפט המתאים מכל שלב ברשימה.\n\n` +
    lines.map((l, i) => `${String(i + 1).padStart(2, "0")}. ${l}`).join("\n") +
    `\n`
  );
}

/** curriculumId → source body id OR inline string */
const MAP = {
  "prompt-how-doc": "m79-pvrmtym-ayk-kvtbym-prvmt",
  "prompt-noam-doc": "m79-pvrmtym-prvmt-nvam",
  // personal site — closest full format in archive
  "format-personal-doc": "m79-pvrmtym-pvrmt-achd-latr-bsysy",

  // UI curriculum ↔ method-ui scripts
  "ui-map": mapText("UI · מפת 7 שלבים", [
    "יסוד סטטי",
    "מעטפת Header/Hero/Footer",
    "אלמנטים ו-Art Direction",
    "תלת־ממד וציד נכסים",
    "המרות ואמון",
    "שוליים והשקה (404/OTP/OG)",
    "סגירה — אריזה, QA וגיליוטינת קופי",
  ]),
  "ui-01": "m79-ui-skrypt-1-mnva-h-ui-vhmykrv-asttykh-art-direc",
  "ui-02": "m79-ui-skrypt-1-2-hhyrv",
  "ui-03": "m79-ui-skrypt-1-3-almntym",
  "ui-04": "m79-ui-skrypt-1-4-mnva-htlt-mymd",
  "ui-05": "m79-ui-skrypt-2-ui-arkytktvrt-hmrvt-amvn-vhshvvah-t",
  "ui-06": "m79-ui-skrypt-3-ui-abtchh-shgyavt-vtbnyvt-tkshvr",
  "ui-07": "m79-ui-skrypt-6-ui-copy-gylyvtynt-hkvpy-tyhvr-h-a",

  // UX
  "ux-00": mapText("UX · מפת 7 שלבים", [
    "ליבה ואזור אישי",
    "הירו — 5 שניות ראשונות",
    "אלמנטים — טפסים וניווט",
    "תלת־מימד בתוך זרימת UX",
    "ביצועים ואבטחה",
    "מסירה ו-SLA",
    "ביקורת ו-AppSec",
  ]),
  "ux-01": "m79-ux-skrypt-1-bnyh-hbsysyt",
  "ux-02": "m79-ux-skrypt-1-2-hhyrv",
  "ux-03": "m79-ux-skrypt-1-3-almntym",
  "ux-04": "m79-ux-skrypt-1-4-mnva-htlt-mymd",
  "ux-05": "m79-ux-skrypt-2-ux-lvgykt-bytzvaym-abtchh-vsymvltzyh-a",
  "ux-06": "m79-ux-skrypt-4-ux-business-lvgykt-hmsyrh-h-sla",
  "ux-07": "m79-ux-skrypt-6-appsec-compliance-hprnvyh-shl-h-cis",

  // Animation — individual snippets + pack for niches
  "anim-00": mapText("אנימציה · מפת 7 שלבים", [
    "חשיפת טקסט",
    "גלילה ופרלקס",
    "אינטראקציה (מגנט / כרטיס 3D / סמן)",
    "טעינה ומעברים",
    "Marquee וגלריה",
    "חבילות נישה",
    "חבילות נועם ואבישי",
  ]),
  "anim-01": "m79-anymtzyh-chshypt-tkst-prymyvm",
  "anim-02": "m79-anymtzyh-hvpah-chlkh-bglylh",
  "anim-03": "m79-anymtzyh-kptvr-mgnty",
  "anim-04": "m79-anymtzyh-mrchp-am-msk-taynh-3d",
  "anim-05": "m79-anymtzyh-shvrt-tkst-rtzh-aynsvpyt",
  "anim-06": "animations",
  "anim-07": "animations",

  // Demo
  "demo-00": mapText("אתר דימו · מפת 5 שלבים", [
    "ליבה — ארכיטקטורת WOW",
    "סימולציית המרות",
    "פריסה וזכויות",
    "מכתץ הסגירה",
    "מבחן WOW",
  ]),
  "demo-01": "demo",
  "demo-02": "demo",
  "demo-03": "demo",
  "demo-04": "demo",
  "demo-05": "demo",

  // Landing
  "land-00": mapText("דף נחיתה · מפת 5 שלבים", [
    "ליבה",
    "מנוע המרות",
    "טפסים ו-Go-Live",
    "מסירה וקמפיינים",
    "מבקר המרות",
  ]),
  "land-01": "m79-nchyth-1-pvrmt-dp-nchyth",
  "land-02": "m79-nchyth-2-mnva-hmrvt-psykvlvgyh-tchrvtyt-v-ux",
  "land-03": "m79-nchyth-3-hgnt-tpsym-makbym-v-go-live",
  "land-04": "m79-nchyth-4-msyrh-kmpyynym-vrytyynr-avptymyztzyh",
  "land-05": "m79-nchyth-5-mbkr-hmrvt-tpsym-vabtcht-lydym",

  // Ecom Tier 1
  "e1-00": mapText("איקומרס Tier 1 · מפת 5 שלבים", [
    "ליבה",
    "חיפוש ועגלות",
    "המבצר והשקה",
    "מסירה",
    "מבקר מערכות",
  ]),
  "e1-01": "m79-aykvmrs-tier1-1-aykvmrs-klasy-tier-1",
  "e1-02":
    "m79-aykvmrs-tier1-aykvmrs-tier-1-chypvsh-chkm-aglvt-mtkdmvt-vbytzvaym",
  "e1-03": "m79-aykvmrs-tier1-3-aykvmrs-tier-1-hmbtzr-vhshkt-ank",
  "e1-04": "m79-aykvmrs-tier1-4-msyrh-lmarkt-gdvlh",
  "e1-05": "m79-aykvmrs-tier1-5-mbkr-hmarkvt-hrashy-appsec-logic-qa",

  // Ecom 3D
  "e3-00": mapText("איקומרס 3D · מפת 5 שלבים", [
    "ליבה",
    "ביצועי WebGL",
    "אבטחת רכוש",
    "מסירת שואורום",
    "ביקורת ורישוי",
  ]),
  "e3-01": "m79-aykvmrs-3d-1-aykvmrs-3d-aymrsyby-tier-2-3",
  "e3-02": "m79-aykvmrs-3d-2-aykvmrs-3d-tier-2-3-bytzvay-webgl-kytzvnyym",
  "e3-03": "ecom-3d",
  "e3-04": "m79-aykvmrs-3d-4-msyrt-shvavrvm-vrytyynr-prymyvm",
  "e3-05": "m79-aykvmrs-3d-5-bykvrt-webgl-abtcht-nksym-vryshvy",

  // Pre-sale filter
  "ps-00": mapText("סינון לפני מכירה · מפת 4 ביקורות", [
    "ביקורת כלקוח",
    "ביקורת אבטחה",
    "ביקורת משפטית",
    "ביקורת לדף נחיתה",
  ]),
  "ps-01": "m79-synvn-hpvrmt-shmtzyg-at-amv-klkvch",
  "ps-02": "m79-synvn-hpvrmt-shybdvk-at-habtchh-shl-hatr",
  "ps-03": "m79-synvn-hpvrmt-shybdvk-am-hatr-kshyr-kchvk",
  "ps-04": "m79-synvn-ldp-nchyth",
};

let wrote = 0;
for (const [dest, src] of Object.entries(MAP)) {
  const text = typeof src === "string" && bodies[src] !== undefined ? take(src) : src;
  if (typeof text !== "string" || text.trim().length < 40) {
    throw new Error(`Bad body for ${dest}`);
  }
  bodies[dest] = text.trim();
  wrote++;
}

// Drive / file shelves — not copyable scripts; give clear Hebrew note + link hint
const DRIVE_NOTES = {
  "million-sites-book":
    "# Million Sites Book\n\nזה קובץ/ספר בתיקיית Drive — אין פורמט טקסט להעתקה כאן.\nפתח את הקישור מהכרטיס באקדמיה.\n",
  "motion-kit":
    "# Motion Kit\n\nחבילת קבצים ב-Drive — אין פרומפט טקסט מלא להעתקה כאן.\nפתח את הקישור מהכרטיס באקדמיה.\n",
  "drive-all":
    "# כל תיקיית האתרים\n\nזה קישור לתיקיית Drive הראשית — אין פורמט להעתקה.\nפתח את הקישור מהכרטיס באקדמיה.\n",
};
for (const [id, text] of Object.entries(DRIVE_NOTES)) {
  bodies[id] = text;
  wrote++;
}

fs.writeFileSync(FILE, JSON.stringify(bodies, null, 2) + "\n", "utf8");
console.log(`Wrote ${wrote} curriculum bodies → ${FILE}`);
