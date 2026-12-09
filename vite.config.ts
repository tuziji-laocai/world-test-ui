import { defineConfig } from 'vite'

export default defineConfig({
  // Relative base so the built demo can live under any GitHub Pages path.
  base: './',
  build: {
    target: 'es2022',
    sourcemap: true,
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
        },
      },
    },
  },
})
