import { defineConfig } from 'vitest/config';
import angular from '@analogjs/vite-plugin-angular';
import path from 'node:path';

export default defineConfig({
  plugins: [angular({ jit: true })],
  resolve: {
    mainFields: ['module'],
    dedupe: [
      '@angular/core',
      '@angular/common',
      '@angular/compiler',
      '@angular/forms',
      '@angular/platform-browser',
      '@angular/router',
    ],
  },
  test: {
    globals: true,
    pool: 'forks',
    environment: 'jsdom',
    setupFiles: [path.resolve(import.meta.dirname, 'src/test-setup.ts')],
    include: ['src/**/*.spec.ts'],
    reporters: ['default'],
    server: {
      deps: {
        inline: ['@angular/core', '@angular/common', '@angular/forms', '@angular/platform-browser', '@angular/router'],
      },
    },
  },
});
