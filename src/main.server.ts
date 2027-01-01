import 'zone.js/node';
import '@angular/platform-server/init';
import { enableProdMode } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import type { BootstrapContext } from '@angular/platform-browser';
import { renderApplication } from '@angular/platform-server';
import { AppRoot } from './app/app';
import { config } from './app/app.config.server';

if (import.meta.env.PROD) {
  enableProdMode();
}

export function bootstrap(context: BootstrapContext) {
  return bootstrapApplication(AppRoot, config, context);
}

export default async function render(
  url: string,
  document: string,
  serverContext: { req?: unknown; res?: unknown },
) {
  const html = await renderApplication(bootstrap, {
    document,
    url: `${import.meta.env['VITE_ANALOG_PUBLIC_BASE_URL'] ?? ''}${url}`,
    platformProviders: [],
  });
  void serverContext;
  return html;
}
