import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { '/ws': { target: `http://localhost:${process.env.PORT ?? 3000}`, ws: true } },
  },
  build: { target: ['es2022', 'safari16', 'chrome107'], assetsInlineLimit: 2048 },
});
