import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Decision #16 (research/v2/SUMMARY.md): all dashboards are user-scoped
  // dynamic data; `'use cache'` would block at build. Explicitly disabled
  // to make the choice visible (default is false but documenting locks intent).
  cacheComponents: false,
  env: {
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost/api',
  },
};

export default nextConfig;
