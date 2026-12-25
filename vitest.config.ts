import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

const path = (name: string) => fileURLToPath(new URL(name, import.meta.url))

export default defineConfig({
  resolve: {
    alias: {
      '@': path('./src'),
      // It only stops a server file from getting into the browser, and tests are neither.
      'server-only': path('./test/empty.ts'),
    },
  },
  test: {
    include: ['test/**/*.test.{ts,tsx}'],
    unstubEnvs: true,
    unstubGlobals: true,
    restoreMocks: true,
    coverage: {
      include: ['src/**', 'app/api/**', 'proxy.ts'],
      // These draw with WebGL and make sound, so e2e covers them too.
      exclude: ['src/film/{Cinema.tsx,stage.ts,shaders.ts,drawing.ts,sound.ts}'],
      // Dragging, colors and the offline mode need a real browser: e2e covers them.
      thresholds: { lines: 90, functions: 90, branches: 80, statements: 90 },
    },
  },
})
