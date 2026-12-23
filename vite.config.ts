import { defineConfig } from 'vitest/config'

export default defineConfig({
  // Relative URLs, so the build also works from a subfolder of a web host.
  base: './',
  test: { include: ['tests/unit/**/*.test.ts'] },
})
