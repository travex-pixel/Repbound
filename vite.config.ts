import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

// Two entry pages: the game (/) and the Artist Studio (/artist-preview/).
export default defineConfig({
  plugins: [react()],
  build: {
    target: 'es2022',
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        studio: resolve(__dirname, 'artist-preview/index.html'),
      },
    },
  },
  server: { host: true, port: 5173 },
  preview: { port: 4173 },
});
