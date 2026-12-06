import type { NextConfig } from "next";

const supabaseHost =
  process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/^https?:\/\//, "").replace(
    /\/$/,
    "",
  ) || "";

const academyOrigin =
  process.env.NEXT_PUBLIC_ACADEMY_URL?.replace(/\/$/, "") ||
  "https://siteforge-mu-five.vercel.app";

/**
 * App CSP — single Supabase project host; Turnstile for captcha.
 * Kit iframes keep a separate CSP (wasm / cdn.jsdelivr).
 * Nonces for Next inline are not wired yet — keep 'unsafe-inline' for App Router.
 * Drop 'unsafe-eval' on the main app shell (kits still need it).
 */
const contentSecurityPolicy = [
  "default-src 'self'",
  "base-uri 'self'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "form-action 'self'",
  "script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://images.higgs.ai https://*.cloudfront.net https://*.supabase.co https://*.r2.dev",
  "media-src 'self' blob: https://*.cloudfront.net https://*.supabase.co https://*.r2.dev https://pub-86dc5b5484314368ac5436a674b0d919.r2.dev",
  `connect-src 'self' ${academyOrigin} ${
    supabaseHost
      ? `https://${supabaseHost} wss://${supabaseHost}`
      : "https://*.supabase.co wss://*.supabase.co"
  } https://challenges.cloudflare.com`,
  "font-src 'self' data:",
  "worker-src 'self' blob:",
  "frame-src 'self' https://challenges.cloudflare.com",
].join("; ");

const kitEmbedCsp = [
  "default-src 'self' data: blob:",
  "base-uri 'self'",
  "frame-ancestors 'self'",
  "object-src 'none'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval' https://cdn.jsdelivr.net",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "img-src 'self' data: blob: https:",
  "media-src 'self' data: blob: https:",
  "font-src 'self' data: https://fonts.gstatic.com",
  `connect-src 'self' https://cdn.jsdelivr.net ${
    supabaseHost ? `https://${supabaseHost}` : "https://*.supabase.co"
  } https://*.cloudfront.net`,
  "worker-src 'self' blob:",
].join("; ");

const noAiRobotsTag = {
  key: "X-Robots-Tag",
  value: "noai, noimageai, noindex, nofollow",
};

const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "X-DNS-Prefetch-Control", value: "off" },
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  noAiRobotsTag,
];

const kitEmbedHeaders = [
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Content-Security-Policy", value: kitEmbedCsp },
  noAiRobotsTag,
];

const demoPageCsp = [
  "default-src 'self' data: blob:",
  "base-uri 'self'",
  "frame-ancestors 'self'",
  "object-src 'none'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "img-src 'self' data: blob: https:",
  "media-src 'self' data: blob: https:",
  "font-src 'self' data: https://fonts.gstatic.com",
  "connect-src 'self' https://*.cloudfront.net https://d8j0ntlcm91z4.cloudfront.net https://images.higgs.ai",
  "worker-src 'self' blob:",
].join("; ");

const demoPageHeaders = [
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Content-Security-Policy", value: demoPageCsp },
  noAiRobotsTag,
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  productionBrowserSourceMaps: false,
  turbopack: {
    root: process.cwd(),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "images.higgs.ai" },
      { protocol: "https", hostname: "d8j0ntlcm91z4.cloudfront.net" },
    ],
  },
  async headers() {
    return [
      {
        source: "/embers-foundry.html",
        headers: demoPageHeaders,
      },
      {
        source: "/krung-travel.html",
        headers: demoPageHeaders,
      },
      {
        source:
          "/((?!kits(?:/|$)|embers-foundry\\.html$|krung-travel\\.html$).*)",
        headers: securityHeaders,
      },
      {
        source: "/kits/:path*",
        headers: kitEmbedHeaders,
      },
      {
        source: "/api/kit/:path*",
        headers: kitEmbedHeaders,
      },
    ];
  },
};

export default nextConfig;
