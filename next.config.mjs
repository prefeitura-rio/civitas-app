import { copyFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import withMDX from '@next/mdx'
import remarkGfm from 'remark-gfm'

const require = createRequire(import.meta.url)
const appDir = dirname(fileURLToPath(import.meta.url))
copyFileSync(
  require.resolve('pdfjs-dist/build/pdf.worker.min.mjs'),
  join(appDir, 'public/pdf.worker.min.mjs'),
)

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  // Keep trailing slashes on BFF proxy paths
  skipTrailingSlashRedirect: true,
  pageExtensions: ['js', 'jsx', 'mdx', 'ts', 'tsx'],
  // Optimize build performance
  swcMinify: true,

  // Reduce bundle size
  compress: true,
  poweredByHeader: false,
  webpack: (config) => {
    // `false` deixa o factory do módulo indefinido e o React Refresh quebra
    // com "originalFactory is undefined". O stub é um módulo de verdade.
    const stub = join(appDir, 'stubs/empty-module.js')
    config.resolve.alias.canvas = stub
    config.resolve.alias.encoding = stub
    config.resolve.alias['@napi-rs/canvas'] = stub
    return config
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'api.mapbox.com',
      },
      {
        protocol: 'https',
        hostname: 'app.tixxi.rio',
      },
      {
        protocol: 'https',
        hostname: 'storage.googleapis.com',
      },
    ],
  },
}

export default withMDX({
  extension: /\.mdx?$/,
  options: {
    remarkPlugins: [remarkGfm],
    rehypePlugins: [],
  },
})(nextConfig)
