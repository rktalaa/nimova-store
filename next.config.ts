import type { NextConfig } from "next";

// Old Shopify paths that have no page of their own here go to their new home.
const nextConfig: NextConfig = {
  // Image uploads from the admin go through server actions; Vercel caps a request at 4.5 MB.
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  async redirects() {
    return [
      { source: "/collections", destination: "/collections/all", permanent: true },
      { source: "/collections/:handle((?!all$).*)", destination: "/collections/all", permanent: false },
      { source: "/blogs", destination: "/blogs/news", permanent: true },
    ];
  },
};

export default nextConfig;
