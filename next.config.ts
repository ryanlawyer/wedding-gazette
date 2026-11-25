import type { NextConfig } from 'next'
import path from 'node:path'

const nextConfig: NextConfig = {
  // A lockfile in the parent folder otherwise makes Next pick the wrong workspace root.
  outputFileTracingRoot: path.join(__dirname),
  // Native / binary packages run from node_modules instead of being bundled.
  serverExternalPackages: ['sharp', 'heic-convert', 'libheif-js', 'playwright', 'playwright-core'],
  // Photo uploads (up to 25 MB) pass through middleware, which otherwise truncates bodies at 10 MB.
  experimental: { middlewareClientMaxBodySize: '26mb' },
  // The dev-only Next.js badge sits over the bottom-left tool on a phone-sized screen and intercepts taps.
  devIndicators: false,
}

export default nextConfig
