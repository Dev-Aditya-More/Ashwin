import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Scan Bill sends a (browser-shrunk) photo to a server action.
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  // The site moved from ashwin.world to ashwincreations.com. A permanent (308) redirect
  // keeps old links and Google rankings pointing at the new domain, page for page.
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "(www\\.)?ashwin\\.world" }],
        destination: "https://ashwincreations.com/:path*",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
