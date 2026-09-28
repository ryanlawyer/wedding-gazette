import type { NextConfig } from 'next'
import path from 'node:path'

const nextConfig: NextConfig = {
  // A lockfile in the parent folder otherwise makes Next pick the wrong workspace root.
  outputFileTracingRoot: path.join(__dirname),
}

export default nextConfig
