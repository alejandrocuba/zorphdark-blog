import { Injectable, inject } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { Meta, Title } from '@angular/platform-browser';
import { CANONICAL_ORIGIN, buildCanonicalUrl } from '../data/slug-utils';

export const DEFAULT_OG_IMAGE = `${CANONICAL_ORIGIN}/images/og-default.png`;
export const DEFAULT_OG_IMAGE_WIDTH = '1200';
export const DEFAULT_OG_IMAGE_HEIGHT = '630';

export interface SeoPayload {
  title: string;
  description: string;
  path: string;
  type?: 'website' | 'article';
  image?: string;
  imageAlt?: string;
  noindex?: boolean;
  publishedTime?: string;
  modifiedTime?: string;
  jsonLd?: Record<string, unknown> | Array<Record<string, unknown>>;
}

export function serializeJsonLd(data: Record<string, unknown> | Array<Record<string, unknown>>): string {
  return JSON.stringify(data).replaceAll('<', '\\u003c');
}

@Injectable({ providedIn: 'root' })
export class SeoMeta {
  private readonly doc = inject(DOCUMENT);
  private readonly titleService = inject(Title);
  private readonly meta = inject(Meta);

  private readonly defaultImage = DEFAULT_OG_IMAGE;
  private readonly jsonLdId = 'zorphdark-jsonld';

  update(payload: SeoPayload): void {
    const canonical = buildCanonicalUrl(payload.path);
    const ogImage = payload.image || this.defaultImage;
    const isDefaultImage = ogImage === this.defaultImage;
    const ogImageAlt = payload.imageAlt || payload.title;
    const ogType = payload.type || 'website';

    this.titleService.setTitle(payload.title);

    this.meta.updateTag({ name: 'description', content: payload.description });

    // Explicitly manage robots meta to prevent noindex leaking across SPA navigations
    if (payload.noindex) {
      this.meta.updateTag({ name: 'robots', content: 'noindex, follow' });
    } else {
      this.meta.removeTag('name="robots"');
    }

    // OpenGraph
    this.meta.updateTag({ property: 'og:site_name', content: 'ZorphDark' });
    this.meta.updateTag({ property: 'og:locale', content: 'es_ES' });
    this.meta.updateTag({ property: 'og:type', content: ogType });
    this.meta.updateTag({ property: 'og:title', content: payload.title });
    this.meta.updateTag({ property: 'og:description', content: payload.description });
    this.meta.updateTag({ property: 'og:url', content: canonical });
    this.meta.updateTag({ property: 'og:image', content: ogImage });
    this.meta.updateTag({ property: 'og:image:alt', content: ogImageAlt });

    if (isDefaultImage) {
      this.meta.updateTag({ property: 'og:image:width', content: DEFAULT_OG_IMAGE_WIDTH });
      this.meta.updateTag({ property: 'og:image:height', content: DEFAULT_OG_IMAGE_HEIGHT });
    } else {
      this.meta.removeTag('property="og:image:width"');
      this.meta.removeTag('property="og:image:height"');
    }

    // Twitter / X Cards
    this.meta.updateTag({ name: 'twitter:card', content: 'summary_large_image' });
    this.meta.updateTag({ name: 'twitter:title', content: payload.title });
    this.meta.updateTag({ name: 'twitter:description', content: payload.description });
    this.meta.updateTag({ name: 'twitter:image', content: ogImage });
    this.meta.updateTag({ name: 'twitter:image:alt', content: ogImageAlt });

    if (ogType === 'article' && payload.publishedTime) {
      this.meta.updateTag({ property: 'article:published_time', content: payload.publishedTime });
    } else {
      this.meta.removeTag('property="article:published_time"');
    }
    if (ogType === 'article' && payload.modifiedTime) {
      this.meta.updateTag({ property: 'article:modified_time', content: payload.modifiedTime });
    } else {
      this.meta.removeTag('property="article:modified_time"');
    }

    this.setCanonicalLink(canonical);
    this.setJsonLd(payload.jsonLd);
  }

  private setCanonicalLink(href: string): void {
    let link = this.doc.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!link) {
      link = this.doc.createElement('link');
      link.setAttribute('rel', 'canonical');
      this.doc.head.appendChild(link);
    }
    link.setAttribute('href', href);
  }

  private setJsonLd(data?: Record<string, unknown> | Array<Record<string, unknown>>): void {
    const existing = this.doc.head.querySelector(`script#${this.jsonLdId}`);
    if (!data) {
      existing?.remove();
      return;
    }
    const script = existing || this.doc.createElement('script');
    script.setAttribute('id', this.jsonLdId);
    script.setAttribute('type', 'application/ld+json');
    script.textContent = serializeJsonLd(data);
    if (!existing) {
      this.doc.head.appendChild(script);
    }
  }
}
