/// <reference types="vitest/config" />
import { execFileSync } from 'node:child_process'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath, URL } from 'node:url'

const port = Number(process.env.VITE_PORT ?? 5173)

function revision() {
  try {
    const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
    const head = git('rev-parse', '--short', 'HEAD')
    const changes = git('status', '--porcelain', '--', 'server', 'src', 'vite.config.ts', 'index.html', 'package*.json')
    return head + (changes ? '-dirty' : '')
  } catch {
    return 'unknown'
  }
}

export default defineConfig({
  define: { __FLOWER_BUILD__: JSON.stringify(revision()) },
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port,
    strictPort: true,
    host: '127.0.0.1',
  },
  preview: {
    port: port + 1,
    strictPort: true,
    host: '127.0.0.1',
  },
  build: {
    chunkSizeWarningLimit: 700,
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['server/**/*.test.ts', 'src/**/*.test.{ts,tsx}'],
    css: false,
  },
})
