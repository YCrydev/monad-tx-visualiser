import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Add route transition optimizations
  reactStrictMode: true,
  swcMinify: true,
  experimental: {
    scrollRestoration: true
  }
};

export default nextConfig;
