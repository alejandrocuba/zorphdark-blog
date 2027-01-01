import { mergeApplicationConfig, ApplicationConfig } from '@angular/core';
import { provideServerRendering } from '@angular/platform-server';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { appConfig } from './app.config';
import { CONTENT_LOADER, type ContentLoader } from './data/content-loader';

const serverContentLoader: ContentLoader = async <T>(serverRelativePath: string): Promise<T> => {
  const fullPath = resolve(process.cwd(), serverRelativePath);
  const raw = await readFile(fullPath, 'utf-8');
  return JSON.parse(raw) as T;
};

const serverConfig: ApplicationConfig = {
  providers: [
    provideServerRendering(),
    { provide: CONTENT_LOADER, useValue: serverContentLoader },
  ],
};

export const config = mergeApplicationConfig(appConfig, serverConfig);
