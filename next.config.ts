import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Jangan beri tahu dunia bahwa ini Next.js
  poweredByHeader: false,
  serverExternalPackages: ["@prisma/adapter-pg", "@prisma/adapter-better-sqlite3"],
};

export default nextConfig;
