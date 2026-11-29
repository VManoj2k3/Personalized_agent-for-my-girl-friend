import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["better-sqlite3"],
  output: "standalone",
  experimental: { serverActions: { bodySizeLimit: "20mb" } },
};

export default nextConfig;
