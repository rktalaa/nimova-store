import type { NextConfig } from "next";

// Old Shopify paths that have no page of their own here go to their new home.
const nextConfig: NextConfig = {
  async redirects() {
    return [
      { source: "/collections", destination: "/collections/all", permanent: true },
      { source: "/collections/:handle((?!all$).*)", destination: "/collections/all", permanent: false },
      { source: "/blogs", destination: "/blogs/news", permanent: true },
    ];
  },
};

export default nextConfig;
