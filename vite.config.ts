import { weatherDefine } from './weather.config.ts';
import { fileURLToPath, URL } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// 网页预览模式：与浏览器插件共用同一套 src，只是入口不同（根目录 index.html）。
export default defineConfig({
  plugins: [react(), tailwindcss()],
  define: weatherDefine,
  publicDir: 'src/public',
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: { host: 'localhost', port: 3001 },
  build: { outDir: 'dist-web' },
});
