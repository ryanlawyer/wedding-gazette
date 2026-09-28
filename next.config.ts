import type { NextConfig } from 'next'
import path from 'node:path'

const nextConfig: NextConfig = {
  // A lockfile in the parent folder otherwise makes Next pick the wrong workspace root.
  outputFileTracingRoot: path.join(__dirname),
  // Native / binary packages run from node_modules instead of being bundled.
  serverExternalPackages: ['sharp', 'heic-convert', 'libheif-js', 'playwright', 'playwright-core'],
}

export default nextConfig
