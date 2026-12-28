import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // the saved renders are read with fs, so ship them with the image routes
  outputFileTracingIncludes: {
    "/api/img/[id]": ["./public/renders/**"],
    "/api/preview": ["./public/renders/**"],
    // the ZK circuit and proving key, read with fs by /api/generate
    "/api/generate": ["./zk/**"],
  },
  serverExternalPackages: ["snarkjs", "circomlibjs", "ffjavascript"],
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
