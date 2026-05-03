import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  typescript: {
    ignoreBuildErrors: true,
  },
  reactStrictMode: false,
  allowedDevOrigins: [
    "preview-chat-35c542c3-00cf-483f-9e54-2433495ba93e.space.z.ai",
    ".space.z.ai",
    "localhost",
  ],
};

export default nextConfig;
