import type { NextConfig } from "next";
import institutionalPaths from "./institutional/paths.json";

const nextConfig: NextConfig = {
  async rewrites() {
    return {
      beforeFiles: [{ source: "/", destination: "/index.html" }],
      afterFiles: [...institutionalPaths, "/convenios.html"]
        .filter((path) => path.endsWith(".html"))
        .map((destination) => ({ source: destination.slice(0, -5), destination })),
      fallback: [],
    };
  },
  async headers() {
    if (process.env.VERCEL_ENV === "production" || process.env.VIVACLIN_INDEXACAO === "1") {
      return [];
    }
    return [{ source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex" }] }];
  },
  images: {
    dangerouslyAllowSVG: true,
    contentDispositionType: "attachment",
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
    qualities: [100],
  },
};

export default nextConfig;
