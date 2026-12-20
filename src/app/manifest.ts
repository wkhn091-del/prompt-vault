import type { MetadataRoute } from "next";

/** Installed app opens Vault home; Learn is a shortcut + in-app nav. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Prompt Vault",
    short_name: "Vault",
    description:
      "Prompt Vault — Motion Showcase. Install once; open Learn from the app when you want academy.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#000000",
    theme_color: "#000000",
    lang: "he",
    dir: "rtl",
    categories: ["education", "productivity"],
    icons: [
      {
        src: "/icons/icon-192-v2.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512-v2.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512-v2.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "Learn",
        short_name: "Learn",
        description: "Open SiteForge academy",
        url: "/go/academy",
        icons: [{ src: "/icons/icon-192-v2.png", sizes: "192x192" }],
      },
      {
        name: "Vault",
        short_name: "Vault",
        description: "Prompt gallery home",
        url: "/",
        icons: [{ src: "/icons/icon-192-v2.png", sizes: "192x192" }],
      },
      {
        name: "Animations",
        short_name: "Kits",
        url: "/animations",
        icons: [{ src: "/icons/icon-192-v2.png", sizes: "192x192" }],
      },
    ],
  };
}
