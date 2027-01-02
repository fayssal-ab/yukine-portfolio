import type { NextConfig } from "next";

// Canonical public origin, fixed at build time. Netlify sets URL to the main
// site address (never the per-deploy permalink); AUTH_URL wins if set.
const siteUrl =
  process.env.AUTH_URL ||
  (process.env.CONTEXT === "production" ? process.env.URL : "") ||
  "";

const WEHAAAM = "https://wehaaam--for-you-always-2aaec2.netlify.app/wehaaam";

// Short links on this domain, also used as connections on the Discord profile.
const SHORT_LINKS = [
  { host: "instagram.yukinee.me", to: "https://www.instagram.com/fay55al" },
  { host: "kick.yukinee.me", to: "https://kick.com/yuuukine" },
];

const nextConfig: NextConfig = {
  images: { formats: ["image/avif", "image/webp"] },
  env: { CANONICAL_SITE_URL: siteUrl },
  async redirects() {
    return SHORT_LINKS.map(({ host, to }) => ({
      source: "/:path*",
      has: [{ type: "host" as const, value: host }],
      destination: to,
      permanent: false,
    }));
  },
  // A separate static site, hosted on its own and shown under this domain.
  async rewrites() {
    return {
      beforeFiles: [
        { source: "/wehaaam", destination: `${WEHAAAM}/index.html` },
        { source: "/wehaaam2027", destination: `${WEHAAAM}/2027/index.html` },
        { source: "/wehaaam/gift", destination: `${WEHAAAM}/gift/index.html` },
        { source: "/wehaaam/:path*", destination: `${WEHAAAM}/:path*` },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
};

export default nextConfig;
