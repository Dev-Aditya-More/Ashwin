import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: { root: process.cwd() },
  // 85 is for the large photos (home page and full-size view); everything else uses 75.
  images: { qualities: [75, 85] },
  // Scan Bill sends a (browser-shrunk) photo to a server action.
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  // The site moved from ashwin.world to ashwincreations.com. A permanent (308) redirect
  // keeps old links and Google rankings pointing at the new domain, page for page.
  async redirects() {
    return [
      // Portfolio categories used to be ?category= filters; each now has its own page.
      // Renamed ones first, then the rest map straight across.
      ...[
        ["kitchen", "modular-kitchen"],
        ["pooja-jali", "pooja-unit"],
        ["curtains", "curtains-blinds"],
      ].map(([from, to]) => ({
        source: "/portfolio",
        has: [{ type: "query" as const, key: "category", value: from }],
        destination: `/portfolio/${to}`,
        permanent: true,
      })),
      {
        source: "/portfolio",
        has: [{ type: "query", key: "category", value: "(?<cat>[a-z-]+)" }],
        destination: "/portfolio/:cat",
        permanent: true,
      },
      {
        source: "/:path*",
        has: [{ type: "host", value: "(www\\.)?ashwin\\.world" }],
        destination: "https://ashwincreations.com/:path*",
        permanent: true,
      },
      // One address for Google: the www copy of every page goes to the main one.
      {
        source: "/:path*",
        has: [{ type: "host", value: "www\\.ashwincreations\\.com" }],
        destination: "https://ashwincreations.com/:path*",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
