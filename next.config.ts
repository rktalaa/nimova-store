import type { NextConfig } from "next";

// Old Shopify paths that have no page of their own here go to their new home.
const nextConfig: NextConfig = {
  // Image uploads from the admin go through server actions; Vercel caps a request at 4.5 MB.
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  // Store pictures are resized and turned into WebP by Vercel once, then kept for a month (see lib/img.ts).
  images: {
    formats: ["image/webp"],
    deviceSizes: [480, 750, 1080, 1440, 1920],
    imageSizes: [96, 200, 320, 480],
    minimumCacheTTL: 2678400,
    localPatterns: [{ pathname: "/media/**" }, { pathname: "/img/**" }],
  },
  async redirects() {
    return [
      { source: "/collections", destination: "/collections/all", permanent: true },
      { source: "/shop", destination: "/collections/all", permanent: true },
      { source: "/collections/:handle((?!all$).*)", destination: "/collections/all", permanent: false },
      { source: "/blogs", destination: "/blogs/news", permanent: true },
    ];
  },
};

export default nextConfig;
