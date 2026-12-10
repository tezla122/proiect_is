import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'path';

const isVercel = process.env.VERCEL === '1';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    outDir: isVercel
      ? 'dist'
      : path.resolve(__dirname, '../src/main/resources/static'),
    emptyOutDir: isVercel
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true
      }
    }
  }
});
