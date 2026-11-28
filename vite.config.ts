import path from 'node:path'

import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { configDefaults, defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'vendor-react',
              test: /node_modules\/(react|react-dom|react-router|scheduler)\//,
              priority: 30,
            },
            {
              name: 'vendor-supabase',
              test: /node_modules\/@supabase\//,
              priority: 25,
            },
            {
              name: 'vendor-query',
              test: /node_modules\/@tanstack\/(react-query|query-core)\//,
              priority: 22,
            },
            {
              name: 'vendor-table',
              test: /node_modules\/@tanstack\/(react-table|table-core)\//,
              priority: 20,
              includeDependenciesRecursively: false,
            },
            {
              name: 'vendor-charts',
              test: /node_modules\/(recharts|d3-[a-z-]+|victory-vendor)\//,
              priority: 20,
              includeDependenciesRecursively: false,
            },
            {
              name: 'vendor-radix',
              test: /node_modules\/(@radix-ui|radix-ui)\//,
              priority: 15,
            },
          ],
        },
      },
    },
  },
  test: {
    exclude: [
      ...configDefaults.exclude,
      'tests/e2e/**',
      'tests/e2e-local/**',
      'tests/prod/**',
    ],
  },
})
