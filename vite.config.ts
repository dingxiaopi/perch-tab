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
  build: {
    outDir: 'dist-web',
    rolldownOptions: {
      output: {
        // 图标和组件登记信息本来各自成文件，首屏要下载几十个，弱网下明显变慢
        codeSplitting: {
          groups: [
            { name: 'icons', test: /node_modules[\\/]lucide-react/, minShareCount: 2 },
            {
              name: 'widgets',
              test: /src[\\/]widgets[\\/](?:[^\\/]+[\\/](?:index|messages)|define|registry|shell)\.tsx?$/,
            },
          ],
        },
      },
    },
  },
});
