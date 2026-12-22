import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import autoprefixer from 'autoprefixer';

export default defineConfig({
  base: './',
  plugins: [tailwindcss()],
  css: { postcss: { plugins: [autoprefixer()] } },
});
