import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Bake COMING_SOON in at build time so the proxy sees it on Netlify,
  // where build-time variables (netlify.toml) don't reach the runtime.
  env: {
    COMING_SOON: process.env.COMING_SOON ?? "true",
  },
  // Long courses are saved from the admin editor in one request.
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
