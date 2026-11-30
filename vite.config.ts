import { defineConfig } from 'vite';
import { resolve } from 'node:path';

const root = __dirname;

export default defineConfig({
  base: './',
  build: {
    rollupOptions: {
      input: {
        index: resolve(root, 'index.html'),
        display: resolve(root, 'display.html'),
        remote: resolve(root, 'remote.html'),
        student: resolve(root, 'student.html'),
        captain: resolve(root, 'captain.html'),
      },
    },
  },
});
