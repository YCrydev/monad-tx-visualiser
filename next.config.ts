import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Add route transition optimizations
  reactStrictMode: true,
  experimental: {
    scrollRestoration: true
  },
  // Disable ESLint during builds
  eslint: {
    ignoreDuringBuilds: true,
  },
  // Optionally also disable TypeScript errors during builds
  typescript: {
    ignoreBuildErrors: true,
  },
  // Webpack config to handle client-side libraries
  webpack: (config) => {
    config.externals = config.externals || {};
    config.externals['three'] = 'three';
    return config;
  },
};

export default nextConfig;
