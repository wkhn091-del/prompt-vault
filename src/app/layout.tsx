import type { Metadata } from "next";
import { Outfit, Heebo, JetBrains_Mono, Syne } from "next/font/google";
import { AppEnter } from "@/components/AppEnter";
import { AuthKeepAlive } from "@/components/AuthKeepAlive";
import { PwaRegister } from "@/components/PwaRegister";
import "./globals.css";

const display = Outfit({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const heebo = Heebo({
  variable: "--font-heebo",
  subsets: ["hebrew", "latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const mono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
});

const syne = Syne({
  variable: "--font-syne",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: "Prompt Vault — Motion Showcase",
  description:
    "Paste AI website prompts. Auto-extract previews, titles, and categories. One-click copy.",
  // TODO(launch): remove robots noindex when going public.
  robots: { index: false, follow: false },
  icons: {
    icon: [
      { url: "/logo-m.svg", type: "image/svg+xml" },
      { url: "/favicon-32.png", type: "image/png", sizes: "32x32" },
    ],
    apple: [{ url: "/logo-m.png", type: "image/png" }],
    shortcut: ["/favicon-32.png"],
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${display.variable} ${heebo.variable} ${mono.variable} ${syne.variable} h-full antialiased`}
    >
      {/* TODO(launch): remove noindex meta when going public */}
      <head>
        <meta name="robots" content="noindex" />
      </head>
      <body className="min-h-full bg-black text-white">
        <AppEnter>
          {children}
          <AuthKeepAlive />
          <PwaRegister />
        </AppEnter>
      </body>
    </html>
  );
}
