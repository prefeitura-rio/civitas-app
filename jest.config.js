const nextJest = require('next/jest')

const createJestConfig = nextJest({
  // Provide the path to your Next.js app to load next.config.js and .env files
  dir: './',
})

const transpiledEsmPackages = [
  '@mapbox',
  '@deck\\.gl',
  '@loaders\\.gl',
  '@luma\\.gl',
  'deck\\.gl',
  'mapbox-gl',
  'react-markdown',
  'remark-.*',
  'unified',
  'micromark.*',
  'mdast-.*',
  'hast-.*',
  'unist-.*',
  'vfile.*',
  'bail',
  'trough',
  'devlop',
  'property-information',
  'space-separated-tokens',
  'comma-separated-tokens',
  'html-url-attributes',
  'decode-named-character-reference',
  'character-entities.*',
  'character-reference-invalid',
  'zwitch',
  'longest-streak',
  'ccount',
  'escape-string-regexp',
  'markdown-table',
  'trim-lines',
  '@ungap/structured-clone',
  'estree-util-is-identifier-name',
  'is-alphabetical',
  'is-alphanumerical',
  'is-decimal',
  'is-hexadecimal',
  'is-plain-obj',
  'parse-entities',
  'stringify-entities',
]

const transpilePattern = transpiledEsmPackages.join('|')
const transpilePnpmPattern = transpiledEsmPackages
  .map((pkg) => pkg.replace(/\//g, '\\+'))
  .join('|')

// Add any custom config to be passed to Jest
const customJestConfig = {
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
  testEnvironment: 'jsdom',
  testPathIgnorePatterns: ['<rootDir>/.next/', '<rootDir>/node_modules/', '<rootDir>/e2e/'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '^@mapbox/tiny-sdf$': '<rootDir>/src/__mocks__/@mapbox/tiny-sdf.js',
    '^deck\\.gl$': '<rootDir>/src/__mocks__/deck.gl.js',
    '^@deck\\.gl/(.*)$': '<rootDir>/src/__mocks__/@deck.gl/$1.js',
  },
  collectCoverageFrom: [
    'src/components/ui/**/*.{js,jsx,ts,tsx}',
    'src/components/custom/**/*.{js,jsx,ts,tsx}',
    'src/utils/**/*.{js,jsx,ts,tsx}',
    'src/lib/**/*.{js,jsx,ts,tsx}',
    '!src/**/*.d.ts',
    '!src/**/*.stories.{js,jsx,ts,tsx}',
    '!src/**/*.test.{js,jsx,ts,tsx}',
    '!src/**/*.spec.{js,jsx,ts,tsx}',
    '!src/**/index.ts',
    '!src/**/index.tsx',
  ],
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'lcov', 'html', 'json'],
  coverageThreshold: {
    global: {
      branches: 9,
      functions: 12,
      lines: 16,
      statements: 16,
    },
  },
}

const nextJestConfig = createJestConfig(customJestConfig)

// createJestConfig prepends '/node_modules/' to transformIgnorePatterns, so override it
// on the resolved config to allow transforming ESM dependencies (e.g. react-markdown).
module.exports = async () => {
  const resolvedConfig = await nextJestConfig()
  resolvedConfig.transformIgnorePatterns = [
    '^.+\\.module\\.(css|sass|scss)$',
    `node_modules/(?!\\.pnpm)(?!(${transpilePattern})/)`,
    `node_modules/\\.pnpm/(?!(${transpilePnpmPattern})(@|\\+|/))`,
  ]
  return resolvedConfig
}
