import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import { viteSingleFile } from 'vite-plugin-singlefile';

/**
 * 單機版：每一頁打包成一個獨立的 .html（程式、樣式、標題字型都包在裡面），
 * 下載後點兩下就能打開，不用網路、不用 Firebase。
 * 用法：PAGE=index npx vite build -c vite.offline.config.ts（scripts/build-offline.mjs 會依序打包每一頁）
 */
const page = process.env.PAGE ?? 'index';

export default defineConfig({
  base: './',
  define: { 'import.meta.env.VITE_LOCAL_ONLY': JSON.stringify('1') },
  plugins: [viteSingleFile({ useRecommendedBuildConfig: false, removeViteModuleLoader: true })],
  build: {
    outDir: 'dist-offline',
    emptyOutDir: false,
    cssCodeSplit: false,
    // 標題書法字型包進網頁；內文楷書字型太大，放在旁邊的 fonts 資料夾（電腦有標楷體時根本不會用到）
    assetsInlineLimit: (file) => !file.includes('/fonts/kai/'),
    assetsDir: 'fonts',
    rollupOptions: {
      input: resolve(__dirname, `${page}.html`),
      output: { inlineDynamicImports: true, assetFileNames: 'fonts/[name][extname]' },
    },
  },
});
