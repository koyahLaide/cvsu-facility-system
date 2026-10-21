import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // Type errors fail the build on purpose: tsc is clean (exit 0), so any
  // future error should block a deploy instead of shipping silently.
  reactStrictMode: false,
  allowedDevOrigins: [
    "preview-chat-35c542c3-00cf-483f-9e54-2433495ba93e.space.z.ai",
    ".space.z.ai",
    "localhost",
  ],
  // Fix for Prisma with Turbopack - externalize these packages
  serverExternalPackages: ["@prisma/client", "prisma", ".prisma/client"],
};

export default nextConfig;
