import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';

// /api is passed through to the Express backend, so the app calls its own origin
const api = { '/api': { target: 'http://localhost:3001', changeOrigin: true } };

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': resolve(__dirname, './src') } },
  server: { port: 5173, proxy: api },
  preview: { port: 4173, proxy: api },
});
