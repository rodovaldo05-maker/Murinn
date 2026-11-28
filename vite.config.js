import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 3000,
    assetsInlineLimit: 0,
    rollupOptions: {
      input: { jogo: 'index.html', laboratorio: 'lab.html' },
    },
  },
  test: {
    include: ['tests/**/*.test.js'],
  },
});
