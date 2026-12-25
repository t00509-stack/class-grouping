// 打包單機版：dist-offline/ 底下每一頁都是獨立的 .html，可以直接點兩下打開
import { execSync } from 'node:child_process';
import { copyFileSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const pages = ['index', 'remote', 'display', 'student', 'captain'];
rmSync('dist-offline', { recursive: true, force: true });
for (const page of pages) {
  execSync('npx vite build -c vite.offline.config.ts --logLevel warn', { stdio: 'inherit', env: { ...process.env, PAGE: page } });
  // 樣式包進網頁後，內文字型的相對路徑要改成從網頁所在的資料夾算起
  const file = `dist-offline/${page}.html`;
  writeFileSync(file, readFileSync(file, 'utf8').replaceAll('url(./kai-', 'url(./fonts/kai-'));
}
copyFileSync('scripts/offline-readme.txt', 'dist-offline/使用說明.txt');
