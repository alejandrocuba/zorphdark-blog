import { TestBed } from '@angular/core/testing';
import { DOCUMENT } from '@angular/common';
import { describe, expect, it, beforeEach } from 'vitest';
import { ensureTestBed } from '../../test-setup';
import { SeoMeta, serializeJsonLd } from './seo-meta';

describe('SeoMeta', () => {
  let service: SeoMeta;
  let doc: Document;

  beforeEach(() => {
    ensureTestBed();
    TestBed.configureTestingModule({});
    service = TestBed.inject(SeoMeta);
    doc = TestBed.inject(DOCUMENT);
    doc.head.querySelectorAll('meta[name="robots"], link[rel="canonical"], script#zorphdark-jsonld').forEach((n) => n.remove());
  });

  it('escapes < characters in JSON-LD serialization', () => {
    const out = serializeJsonLd({ headline: 'Test </script><script>alert(1)</script>' });
    expect(out).not.toContain('</script>');
    expect(out).toContain('\\u003c/script>');
  });

  it('sets noindex meta and explicitly removes it on subsequent indexable routes', () => {
    service.update({
      title: 'Hidden',
      description: 'Desc',
      path: '/2025/01/hidden.html',
      noindex: true,
    });
    expect(doc.head.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex, follow');

    service.update({
      title: 'Public',
      description: 'Desc',
      path: '/2025/01/public.html',
      noindex: false,
    });
    expect(doc.head.querySelector('meta[name="robots"]')).toBeNull();
    expect(doc.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(
      'https://www.zorphdark.com/2025/01/public.html',
    );
  });

  it('replaces JSON-LD node deterministically without duplicating scripts', () => {
    service.update({
      title: 'One',
      description: 'D1',
      path: '/one.html',
      jsonLd: { '@type': 'BlogPosting', headline: 'One' },
    });
    service.update({
      title: 'Two',
      description: 'D2',
      path: '/two.html',
      jsonLd: { '@type': 'BlogPosting', headline: 'Two' },
    });
    const nodes = doc.head.querySelectorAll('script#zorphdark-jsonld');
    expect(nodes.length).toBe(1);
    expect(nodes[0].textContent).toContain('"Two"');
  });

  it('sets Twitter/X card meta tags and default OG image dimensions', () => {
    service.update({
      title: 'Card Test',
      description: 'Summary',
      path: '/2025/01/card.html',
    });
    expect(doc.head.querySelector('meta[name="twitter:card"]')?.getAttribute('content')).toBe('summary_large_image');
    expect(doc.head.querySelector('meta[name="twitter:title"]')?.getAttribute('content')).toBe('Card Test');
    expect(doc.head.querySelector('meta[property="og:image:alt"]')?.getAttribute('content')).toBe('Card Test');
    expect(doc.head.querySelector('meta[name="twitter:image:alt"]')?.getAttribute('content')).toBe('Card Test');
    expect(doc.head.querySelector('meta[property="og:image:width"]')?.getAttribute('content')).toBe('1200');
    expect(doc.head.querySelector('meta[property="og:image:height"]')?.getAttribute('content')).toBe('630');

    // Custom article image drops default width/height to avoid wrong aspect hints
    service.update({
      title: 'Custom Image',
      description: 'Summary',
      path: '/2025/01/custom.html',
      image: 'https://www.zorphdark.com/images/posts/demo.webp',
      imageAlt: 'Demo alt',
    });
    expect(doc.head.querySelector('meta[property="og:image:alt"]')?.getAttribute('content')).toBe('Demo alt');
    expect(doc.head.querySelector('meta[property="og:image:width"]')).toBeNull();
    expect(doc.head.querySelector('meta[property="og:image:height"]')).toBeNull();
  });
});
