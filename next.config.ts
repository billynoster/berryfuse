import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async redirects() {
    return [
      { source: "/shop", destination: "/flavors", permanent: false },
      { source: "/shop/:slug", destination: "/flavors/:slug", permanent: false },
      { source: "/retail", destination: "/retailers", permanent: true },
      { source: "/retail/:path*", destination: "/retailers", permanent: true },
    ];
  },
  async headers() {
    const noindex = [{ key: "X-Robots-Tag", value: "noindex" }];
    const privateArea = [
      ...noindex,
      { key: "Referrer-Policy", value: "no-referrer" },
      { key: "X-Frame-Options", value: "DENY" },
    ];
    return [
      { source: "/api/:path*", headers: noindex },
      { source: "/bag/:path*", headers: noindex },
      { source: "/review/:path*", headers: noindex },
      { source: "/admin/:path*", headers: privateArea },
      { source: "/retailers/:path+", headers: privateArea },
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
