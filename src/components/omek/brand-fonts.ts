import {
  Alef,
  Assistant,
  Bellefair,
  David_Libre,
  Frank_Ruhl_Libre,
  Heebo,
  Karantina,
  Noto_Serif_Hebrew,
  Rubik,
  Secular_One,
  Suez_One,
  Varela_Round,
} from "next/font/google";

/* Self-hosted Hebrew fonts for the brand preview (no third-party requests, so the site's CSP stays strict).
   next/font needs literal options on every call. */
const heebo = Heebo({ subsets: ["hebrew"], display: "swap", preload: false });
const assistant = Assistant({ subsets: ["hebrew"], display: "swap", preload: false });
const rubik = Rubik({ subsets: ["hebrew"], display: "swap", preload: false });
const frank = Frank_Ruhl_Libre({ subsets: ["hebrew"], display: "swap", preload: false });
const noto = Noto_Serif_Hebrew({ subsets: ["hebrew"], display: "swap", preload: false });
const secular = Secular_One({ subsets: ["hebrew"], weight: "400", display: "swap", preload: false });
const varela = Varela_Round({ subsets: ["hebrew"], weight: "400", display: "swap", preload: false });
const suez = Suez_One({ subsets: ["hebrew"], weight: "400", display: "swap", preload: false });
const alef = Alef({ subsets: ["hebrew"], weight: ["400", "700"], display: "swap", preload: false });
const karantina = Karantina({ subsets: ["hebrew"], weight: ["400", "700"], display: "swap", preload: false });
const bellefair = Bellefair({ subsets: ["hebrew"], weight: "400", display: "swap", preload: false });
const david = David_Libre({ subsets: ["hebrew"], weight: ["400", "700"], display: "swap", preload: false });

export const BRAND_FONT_FAMILY: Record<string, string> = {
  Heebo: heebo.style.fontFamily,
  Assistant: assistant.style.fontFamily,
  Rubik: rubik.style.fontFamily,
  "Frank Ruhl Libre": frank.style.fontFamily,
  "Noto Serif Hebrew": noto.style.fontFamily,
  "Secular One": secular.style.fontFamily,
  "Varela Round": varela.style.fontFamily,
  "Suez One": suez.style.fontFamily,
  Alef: alef.style.fontFamily,
  Karantina: karantina.style.fontFamily,
  Bellefair: bellefair.style.fontFamily,
  "David Libre": david.style.fontFamily,
};

export function brandFont(name: string, fallback = "sans-serif"): string {
  return BRAND_FONT_FAMILY[name] ? `${BRAND_FONT_FAMILY[name]}, ${fallback}` : `"${name}", ${fallback}`;
}
