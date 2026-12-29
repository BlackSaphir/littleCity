import { defineConfig } from 'vitest/config'

export default defineConfig({
  // Relative URLs, so the build also works from a subfolder of a web host.
  base: './',
  test: {
    include: ['tests/unit/**/*.test.ts'],
    // Some tests simulate hours in the city, which takes longer than the usual 5 seconds on GitHub's computers.
    testTimeout: 30_000,
  },
})
