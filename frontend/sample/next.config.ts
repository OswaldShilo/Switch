import path from 'node:path';
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Standalone sandbox, not a workspace member — pin the tracing root here so
  // Next.js doesn't get confused by the monorepo's pnpm-lock.yaml above it.
  outputFileTracingRoot: path.join(__dirname),
};

export default nextConfig;
