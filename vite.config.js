import { defineConfig } from 'vite';

// base './' so the built site works from any sub-path (GitHub Pages, Netlify, etc.)
export default defineConfig({
  base: './',
  server: { port: 5173, open: false },
});
