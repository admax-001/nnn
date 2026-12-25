import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  base: '/',
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  build: {
    outDir: path.resolve(__dirname, 'dist-peanut'),
    emptyOutDir: true,
    rollupOptions: {
      input: path.resolve(__dirname, 'peanut.html'),
      output: {
        entryFileNames: 'assets/peanut-[hash].js',
        chunkFileNames: 'assets/peanut-[name]-[hash].js',
        assetFileNames: 'assets/peanut-[hash][extname]',
      },
    },
  },
});
