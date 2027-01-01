import { InjectionToken } from '@angular/core';

export type ContentLoader = <T>(serverRelativePath: string, browserUrl: string) => Promise<T>;

/**
 * Abstraction over JSON loading so browser bundles never reference `node:fs` or `node:path`.
 * Browser defaults to `HttpClient`; server config overrides this token with disk reads.
 */
export const CONTENT_LOADER = new InjectionToken<ContentLoader>('CONTENT_LOADER');
