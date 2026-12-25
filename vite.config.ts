import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@': path.resolve(__dirname, './src') },
  },
  build: { target: 'esnext' },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
    include: ['tests/**/*.test.{ts,tsx}', 'src/**/*.test.ts'],
    // The property tests build hundreds of machines each, and a busy CI runner needs longer than 5 s.
    testTimeout: 20000,
    coverage: { include: ['src/core/**/*.ts'] },
  },
})
