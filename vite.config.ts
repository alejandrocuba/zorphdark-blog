/// <reference types="vitest" />
import { defineConfig } from 'vite';
import analog from '@analogjs/platform';
import angular from '@analogjs/vite-plugin-angular';
import { nitro } from 'nitro/vite';
import tailwindcss from '@tailwindcss/vite';
import fs from 'node:fs';
import path from 'node:path';

interface GeneratedIndex {
  years: Array<{ year: number; count: number }>;
  tags: Array<{ name: string; slug: string; count: number }>;
  pages: Array<{ originalPath: string }>;
}

function getPrerenderRoutes(): string[] {
  const indexPath = path.resolve(import.meta.dirname, 'src/app/data/generated-index.json');
  const postsIndexPath = path.resolve(import.meta.dirname, 'public/data/posts-index.json');
  const baseRoutes = ['/', '/archivo', '/404'];
  if (!fs.existsSync(indexPath)) {
    return baseRoutes;
  }
  const index = JSON.parse(fs.readFileSync(indexPath, 'utf-8')) as GeneratedIndex;
  const routes = new Set<string>(baseRoutes);
  for (const y of index.years) {
    routes.add(`/${y.year}`);
  }
  for (const t of index.tags) {
    routes.add(`/etiqueta/${t.slug}`);
  }
  for (const pg of index.pages) {
    routes.add(pg.originalPath);
  }
  if (fs.existsSync(postsIndexPath)) {
    const posts = JSON.parse(fs.readFileSync(postsIndexPath, 'utf-8')) as Array<{ originalPath: string }>;
    for (const p of posts) {
      routes.add(p.originalPath);
    }
  }
  return Array.from(routes);
}

export default defineConfig(() => ({
  build: {
    target: ['es2022'],
  },
  optimizeDeps: {
    exclude: ['front-matter'],
  },
  resolve: {
    mainFields: ['module'],
  },
  plugins: [
    tailwindcss(),
    analog({
      static: true,
      prerender: {
        routes: getPrerenderRoutes(),
        sitemap: undefined,
      },
    }),
    angular(),
    nitro({
      preset: 'static',
      output: {
        dir: 'dist/analog',
        publicDir: 'dist/analog/public',
      },
      prerender: {
        failOnError: true,
      },
    }),
  ],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: [path.resolve(import.meta.dirname, 'src/test-setup.ts')],
    include: ['src/**/*.spec.ts'],
    reporters: ['default'],
  },
}));
