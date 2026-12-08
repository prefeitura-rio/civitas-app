import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import withMDX from '@next/mdx'
import remarkGfm from 'remark-gfm'

import { applyVolatileCssModuleNames } from './volatile-css-modules.mjs'

const appDir = dirname(fileURLToPath(import.meta.url))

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
  webpack: (config, { buildId, dev }) => {
    if (!dev) {
      applyVolatileCssModuleNames(config, buildId)
      // O cache persistente do webpack não considera funções nas opções do
      // loader; sem isso, um `.next/cache` reaproveitado repetiria os nomes.
      if (config.cache && typeof config.cache === 'object') {
        config.cache.version = [config.cache.version, buildId]
          .filter(Boolean)
          .join('|')
      }
    }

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
