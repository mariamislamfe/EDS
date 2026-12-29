import type { NextConfig } from "next";

// Neon Object Storage endpoint (public_read bucket) — product & content images
const storageHost = (() => {
  try {
    return new URL(process.env.AWS_ENDPOINT_URL_S3 ?? "").hostname;
  } catch {
    return undefined;
  }
})();

/**
 * The main list pages are static. When the address carries one of these filters,
 * the request goes to the page's dynamic twin (…/browse); anything else in the
 * address (fbclid, utm_…) still gets the static page.
 */
const FILTERS = ["q", "category", "sub", "brand", "year", "specialty", "audience", "min", "max", "stock", "type", "sort", "page", "subject", "view", "for"];
const FILTERED = ["/dentists", "/clinic-setup", "/shop", "/offers", "/students/:year"];

const nextConfig: NextConfig = {
  async rewrites() {
    return {
      beforeFiles: FILTERED.flatMap((source) => FILTERS.map((key) => ({ source, has: [{ type: "query" as const, key }], destination: `${source}/browse` }))),
      afterFiles: [], fallback: [],
    };
  },
  images: {
    formats: ["image/avif", "image/webp"],
    deviceSizes: [360, 480, 640, 828, 1080, 1280, 1600, 1920],
    imageSizes: [64, 96, 128, 192, 256, 320],
    minimumCacheTTL: 60 * 60 * 24 * 31,
    remotePatterns: [
      { protocol: "https", hostname: "assets.wuiltstore.com" },
      { protocol: "https", hostname: "**.neon.tech" },
      // clinic equipment photos from umsdental.com (United Medical Suppliers, same company)
      { protocol: "https", hostname: "pub-9d9e3d83b77c41fe8b99f6964d965daf.r2.dev" },
      ...(storageHost ? [{ protocol: "https" as const, hostname: storageHost }] : []),
    ],
  },
  experimental: {
    optimizePackageImports: ["lucide-react", "motion"],
    serverActions: { bodySizeLimit: "8mb" },
  },
  poweredByHeader: false,
  // the Brands pages are gone: old links open the shop filtered by that brand
  async redirects() {
    return [
      { source: "/brands", destination: "/shop", permanent: true },
      { source: "/brands/:slug", destination: "/shop/browse?brand=:slug", permanent: true },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
        ],
      },
    ];
  },
};

export default nextConfig;
