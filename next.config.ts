import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async redirects() {
    return [
      { source: "/shop", destination: "/flavors", permanent: false },
      { source: "/shop/:slug", destination: "/flavors/:slug", permanent: false },
    ];
  },
  async headers() {
    const noindex = [{ key: "X-Robots-Tag", value: "noindex" }];
    return [
      { source: "/api/:path*", headers: noindex },
      { source: "/bag/:path*", headers: noindex },
      { source: "/review/:path*", headers: noindex },
      {
        source: "/story",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=0, s-maxage=300, stale-while-revalidate=60",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
