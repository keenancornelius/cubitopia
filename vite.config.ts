import { defineConfig } from 'vite';
import { resolve } from 'path';

export default defineConfig({
  cacheDir: './node_modules/.vite',
  // GitHub Pages deploys to https://<user>.github.io/<repo>/
  // Set base dynamically: use '/' for local dev, repo name for production
  base: process.env.GITHUB_ACTIONS ? '/cubitopia/' : '/',
  build: {
    rollupOptions: {
      // index.html = full strategy game; arena.html = Arena battler (Legion Arcade embed target)
      input: {
        main: resolve(__dirname, 'index.html'),
        arena: resolve(__dirname, 'arena.html'),
      },
    },
  },
});
